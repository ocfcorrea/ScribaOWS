"""Extrai quadros locais e monta o relatório Word sem enviar mídia à rede."""
from __future__ import annotations

import argparse
import json
import math
import re
import sys
import uuid
from datetime import datetime
from pathlib import Path

import av
from PIL import ImageChops, ImageStat
from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt

try:
    from worker.errors import safe_worker_error
except ModuleNotFoundError:  # execução como script isolado no worker empacotado
    from errors import safe_worker_error

STAMP = re.compile(r"^\[(\d{2}):(\d{2}):(\d{2})\]\s*(.*)$")
ANY_STAMP = re.compile(r"\[(\d{2}):(\d{2}):(\d{2})\]")
XML_ILLEGAL = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\ud800-\udfff\ufffe\uffff]")


def clean_text(value: object) -> str:
    """Remove caracteres que não podem ser serializados em XML 1.0/Word."""
    return XML_ILLEGAL.sub("", str(value))


def emit(kind: str, **data: object) -> None:
    sys.stdout.buffer.write((json.dumps({"schemaVersion": 1, "type": kind, **data}, ensure_ascii=False) + "\n").encode("utf-8"))
    sys.stdout.buffer.flush()


def clock(seconds: float) -> str:
    total = max(0, int(seconds))
    return f"{total // 3600:02d}:{total // 60 % 60:02d}:{total % 60:02d}"


def seconds_from_stamp(match: re.Match[str]) -> int:
    return int(match[1]) * 3600 + int(match[2]) * 60 + int(match[3])


def shift_stamps(contents: str, offset: float) -> str:
    if not offset:
        return contents
    return ANY_STAMP.sub(lambda match: f"[{clock(seconds_from_stamp(match) + offset)}]", contents)


def frame_at(container: av.container.InputContainer, stream: av.video.stream.VideoStream, target: float):
    container.seek(max(0, int(target / float(stream.time_base))), stream=stream, backward=True)
    for frame in container.decode(stream):
        if frame.time is not None and frame.time >= target - 0.15:
            return frame
    return None


def read_visual_text(image_path: Path, ocr_engine) -> str:
    if ocr_engine is None:
        return ""
    result = ocr_engine(str(image_path))
    texts = getattr(result, "txts", None) or ()
    scores = getattr(result, "scores", None) or ()
    lines = [text.strip() for text, score in zip(texts, scores) if score >= 0.45 and text.strip()]
    return "\n".join(lines)[:6000]


def capture_video(source: Path, folder: Path, file_index: int, file_count: int, offset: float, ocr_engine=None) -> tuple[list[dict], float, bool]:
    captures: list[dict] = []
    with av.open(str(source)) as container:
        stream = next((item for item in container.streams if item.type == "video"), None)
        duration = float(container.duration or 0) / av.time_base
        if stream is None:
            return captures, duration, False
        if stream.duration and stream.time_base:
            duration = max(duration, float(stream.duration * stream.time_base))
        duration = max(0.1, duration)
        previous = None
        next_time = 0.0
        interval = max(4.0, duration / 120.0)
        while next_time < duration:
            frame = frame_at(container, stream, next_time)
            if frame is None:
                break
            actual = float(frame.time if frame.time is not None else next_time)
            image = frame.to_image().convert("RGB")
            image.thumbnail((1920, 1080))
            sample = image.convert("L").resize((128, 72))
            changed = previous is None
            if previous is not None:
                difference = ImageChops.difference(previous, sample)
                changed = ImageStat.Stat(difference).mean[0] >= 6
            if changed:
                destination = folder / f"gravacao_{file_index:02d}_{clock(actual).replace(':', '-')}.jpg"
                image.save(destination, format="JPEG", quality=91, optimize=True)
                captures.append({"path": str(destination), "file_index": file_index, "local_seconds": actual, "global_seconds": offset + actual, "ocr_text": read_visual_text(destination, ocr_engine)})
                previous = sample
            next_time += interval
            emit("visual-progress", index=file_index, count=file_count, seconds=min(next_time, duration), duration=duration)
    return captures, duration, True


def add_field(paragraph, instruction: str, placeholder: str = "") -> None:
    run = paragraph.add_run()
    begin = OxmlElement("w:fldChar")
    begin.set(qn("w:fldCharType"), "begin")
    text = OxmlElement("w:instrText")
    text.set(qn("xml:space"), "preserve")
    text.text = instruction
    separate = OxmlElement("w:fldChar")
    separate.set(qn("w:fldCharType"), "separate")
    end = OxmlElement("w:fldChar")
    end.set(qn("w:fldCharType"), "end")
    for element in (begin, text, separate):
        run._r.append(element)
    if placeholder:
        paragraph.add_run(placeholder)
    paragraph.add_run()._r.append(end)


def add_capture(document: Document, item: dict, joined: bool) -> None:
    timestamp = clock(item["global_seconds"] if joined else item["local_seconds"])
    caption = document.add_paragraph(style="Caption")
    caption.add_run(clean_text(f"[{timestamp}] Captura da apresentação — gravação {item['file_index']}"))
    paragraph = document.add_paragraph()
    paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
    paragraph.add_run().add_picture(item["path"], width=Inches(5.8))
    if item.get("ocr_text"):
        document.add_paragraph(clean_text(f"[{timestamp}] Texto na tela (OCR, confira na imagem): {item['ocr_text']}"))


def read_capture_manifest(manifest: Path, output: Path, inputs: list[Path]) -> tuple[list[dict], list[float]]:
    if not manifest.is_file() or not manifest.is_relative_to(output):
        raise ValueError("Manifesto de capturas indisponível na pasta de saída.")
    data = json.loads(manifest.read_text(encoding="utf-8"))
    if data.get("files") != [item.name for item in inputs]:
        raise ValueError("As capturas não correspondem às gravações selecionadas.")
    durations = data.get("durations")
    captures = data.get("captures")
    if not isinstance(durations, list) or len(durations) != len(inputs) or any(not isinstance(value, (int, float)) or not math.isfinite(value) or value < 0 for value in durations):
        raise ValueError("Duração inválida no manifesto de capturas.")
    if not isinstance(captures, list) or len(captures) > len(inputs) * 1000:
        raise ValueError("Lista de capturas inválida.")
    for item in captures:
        if not isinstance(item, dict) or not isinstance(item.get("path"), str) or not isinstance(item.get("file_index"), int) or not 1 <= item["file_index"] <= len(inputs):
            raise ValueError("Captura inválida no manifesto.")
        image = Path(item["path"]).resolve(strict=True)
        if not image.is_file() or image.suffix.lower() != ".jpg" or not image.is_relative_to(output):
            raise ValueError("Imagem de captura inválida.")
        item["path"] = str(image)
        for field in ("local_seconds", "global_seconds"):
            if not isinstance(item.get(field), (int, float)) or not math.isfinite(item[field]) or item[field] < 0:
                raise ValueError("Timestamp inválido no manifesto de capturas.")
        if not isinstance(item.get("ocr_text", ""), str) or len(item.get("ocr_text", "")) > 6000:
            raise ValueError("Texto visual inválido no manifesto de capturas.")
    return captures, durations


def add_markdown(document: Document, contents: str, offset: float = 0.0) -> None:
    for raw in contents.splitlines():
        line = clean_text(shift_stamps(raw.strip(), offset))
        if not line:
            continue
        if line.startswith("#"):
            level = min(3, len(line) - len(line.lstrip("#")) + 1)
            document.add_heading(line.lstrip("# "), level=level)
        elif line.startswith(("- ", "* ")):
            document.add_paragraph(line[2:], style="List Bullet")
        else:
            document.add_paragraph(line)


def make_report(output: Path, inputs: list[Path], transcript_paths: list[Path], clean_paths: list[Path], summary_paths: list[Path], captures: list[dict], durations: list[float], joined: bool) -> Path:
    document = Document()
    section = document.sections[0]
    section.top_margin = Inches(0.85)
    section.bottom_margin = Inches(0.8)
    section.left_margin = section.right_margin = Inches(0.9)
    normal = document.styles["Normal"]
    normal.font.name = "Times New Roman"
    normal.font.size = Pt(11)
    for style_name in ("Title", "Heading 1", "Heading 2", "Heading 3", "Caption"):
        document.styles[style_name].font.name = "Times New Roman"
    document.add_heading("Relatório da aula ou reunião", 0)
    document.add_paragraph("Transcrição automática e síntese gerada por IA. Revise a fidelidade com as gravações originais.")
    document.add_paragraph(f"Gravações: {len(inputs)}. Duração aproximada: {clock(sum(durations))}. Linha do tempo: {'consolidada' if joined else 'por gravação'}.")
    document.add_paragraph("Sumário", style="Subtitle")
    add_field(document.add_paragraph(), ' TOC \\o "1-3" \\h \\z \\u ', "Abra no Word e atualize o sumário para preencher os números de página.")
    document.add_heading("1. Metadados e resumo executivo", 1)
    document.add_paragraph(f"Quantidade de gravações: {len(inputs)}. Duração aproximada: {clock(sum(durations))}.")
    document.add_paragraph("O tema e a conclusão devem ser conferidos no resumo gerado a seguir. Quando não aparecerem na fala, não são inferidos das imagens.")
    document.add_heading("2. Ata detalhada por blocos temáticos", 1)
    for index, summary_path in enumerate(summary_paths, start=1):
        document.add_heading(clean_text(f"Gravação {index}: {inputs[index - 1].name}"), 2)
        add_markdown(document, summary_path.read_text(encoding="utf-8"), sum(durations[:index - 1]) if joined else 0)
    document.add_heading("3. Pontos de atenção, dúvidas e próximos passos", 1)
    document.add_paragraph("Veja as seções de perguntas, decisões e próximos passos de cada gravação na ata acima. Verifique os trechos [inaudível] e as capturas cuja tela esteja [ilegível].")
    document.add_heading("4. Transcrição com capturas", 1)
    offset = 0.0
    for index, (source, transcript) in enumerate(zip(inputs, transcript_paths), start=1):
        document.add_heading(clean_text(f"Gravação {index}: {source.name}"), 2)
        reviewed = transcript.stem.endswith("_corrigida")
        document.add_paragraph("Texto corrigido na revisão. O TXT reconhecido automaticamente foi preservado separadamente para conferência com o áudio." if reviewed else "Texto reconhecido automaticamente, preservado para conferência com o áudio.")
        pending = sorted((item for item in captures if item["file_index"] == index), key=lambda item: item["local_seconds"])
        position = 0
        for line in transcript.read_text(encoding="utf-8").splitlines():
            match = STAMP.match(line)
            if not match:
                continue
            local_seconds = seconds_from_stamp(match)
            while position < len(pending) and pending[position]["local_seconds"] <= local_seconds:
                add_capture(document, pending[position], joined)
                position += 1
            stamp = clock(local_seconds + offset if joined else local_seconds)
            document.add_paragraph(clean_text(f"[{stamp}] {match[4]}"))
        while position < len(pending):
            add_capture(document, pending[position], joined)
            position += 1
        offset += durations[index - 1]
    document.add_heading("5. Transcrição limpa", 1)
    for index, clean_path in enumerate(clean_paths, start=1):
        document.add_heading(clean_text(f"Gravação {index}: {inputs[index - 1].name}"), 2)
        document.add_paragraph("Texto revisado automaticamente; confira a fidelidade com o áudio e a transcrição original.")
        for line in clean_path.read_text(encoding="utf-8").splitlines():
            document.add_paragraph(clean_text(shift_stamps(line, sum(durations[:index - 1]) if joined else 0)))
    footer = section.footer.paragraphs[0]
    footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
    add_field(footer, " PAGE ")
    settings = document.settings.element
    update = OxmlElement("w:updateFields")
    update.set(qn("w:val"), "true")
    settings.append(update)
    destination = output / f"relatorio_completo_{datetime.now():%Y%m%d_%H%M%S}_{uuid.uuid4().hex[:6]}.docx"
    document.save(destination)
    return destination


def main() -> int:
    if sys.argv[1:] == ["--probe"]:
        try:
            import rapidocr
            model_dir = Path(rapidocr.__file__).parent / "models"
            ready = all((model_dir / name).is_file() for name in ("PP-OCRv6_det_small.onnx", "PP-OCRv6_rec_small.onnx", "ch_ppocr_mobile_v2.0_cls_mobile.onnx"))
        except ImportError:
            ready = False
        emit("probe", ready=ready, ocrReady=ready)
        return 0
    parser = argparse.ArgumentParser()
    parser.add_argument("--mode", choices=("screenshots", "complete"), required=True)
    parser.add_argument("--input", action="append", required=True)
    parser.add_argument("--transcript", action="append", default=[])
    parser.add_argument("--clean", action="append", default=[])
    parser.add_argument("--summary", action="append", default=[])
    parser.add_argument("--output-dir", required=True)
    parser.add_argument("--join-timeline", action="store_true")
    parser.add_argument("--capture-manifest")
    parser.add_argument("--allow-no-video", action="store_true")
    args = parser.parse_args()
    output = Path(args.output_dir).resolve(strict=True)
    inputs = [Path(value).resolve(strict=True) for value in args.input]
    if not output.is_dir() or any(not item.is_file() for item in inputs):
        raise ValueError("Arquivos de entrada ou pasta de saída indisponíveis.")
    transcript_paths = [Path(value).resolve(strict=True) for value in args.transcript]
    clean_paths = [Path(value).resolve(strict=True) for value in args.clean]
    summary_paths = [Path(value).resolve(strict=True) for value in args.summary]
    if args.mode == "complete" and (len(transcript_paths) != len(inputs) or len(clean_paths) != len(inputs) or len(summary_paths) != len(inputs)):
        raise ValueError("Faltam transcrições ou resumos para montar o documento completo.")
    if args.capture_manifest:
        manifest = Path(args.capture_manifest).resolve(strict=True)
        captures, durations = read_capture_manifest(manifest, output, inputs)
    else:
        from rapidocr import RapidOCR
        folder = output / f"capturas_{datetime.now():%Y%m%d_%H%M%S}_{uuid.uuid4().hex[:6]}"
        folder.mkdir()
        captures: list[dict] = []
        durations: list[float] = []
        offset = 0.0
        video_count = 0
        ocr_engine = RapidOCR()
        for index, source in enumerate(inputs, start=1):
            emit("status", message=f"Procurando mudanças visuais na gravação {index} de {len(inputs)}.")
            pictures, duration, has_video = capture_video(source, folder, index, len(inputs), offset, ocr_engine)
            captures.extend(pictures)
            durations.append(duration)
            offset += duration
            video_count += int(has_video)
            emit("capture-complete", index=index, count=len(inputs), captures=len(captures))
        if args.mode == "screenshots" and not video_count and not args.allow_no_video:
            raise ValueError("Nenhuma gravação selecionada contém vídeo para extrair capturas.")
        manifest = output / f"capturas_{datetime.now():%Y%m%d_%H%M%S}_{uuid.uuid4().hex[:6]}.json"
        manifest.write_text(json.dumps({"files": [item.name for item in inputs], "durations": durations, "captures": captures}, ensure_ascii=False, indent=2), encoding="utf-8")
        visual_notes = output / f"texto_dos_slides_{datetime.now():%Y%m%d_%H%M%S}_{uuid.uuid4().hex[:6]}.md"
        visual_notes.write_text("# Texto reconhecido nas capturas (OCR)\n\nConfira cada trecho na imagem original.\n\n" + "\n\n".join(f"## [{clock(item['global_seconds'] if args.join_timeline else item['local_seconds'])}] Gravação {item['file_index']}\n\n{item['ocr_text']}" for item in captures if item["ocr_text"]) + "\n", encoding="utf-8")
    document = make_report(output, inputs, transcript_paths, clean_paths, summary_paths, captures, durations, args.join_timeline) if args.mode == "complete" else None
    emit("result", captures=len(captures), manifest=str(manifest), document=str(document) if document else None)
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as error:
        code, message = safe_worker_error(error, "report")
        emit("error", code=code, message=message)
        raise SystemExit(1)
