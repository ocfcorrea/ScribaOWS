from __future__ import annotations

import argparse
import gc
import json
import os
import re
import sys
import uuid
from datetime import datetime
from pathlib import Path
from typing import Any

try:
    from worker.errors import safe_worker_error
except ModuleNotFoundError:  # execução como script isolado no worker empacotado
    from errors import safe_worker_error

ALLOWED_MODELS = {"tiny", "base", "small", "medium", "large-v3", "large-v3-turbo"}
_DLL_HANDLES: list[Any] = []


def emit(kind: str, **data: Any) -> None:
    sys.stdout.buffer.write((json.dumps({"schemaVersion": 1, "type": kind, **data}, ensure_ascii=False) + "\n").encode("utf-8"))
    sys.stdout.buffer.flush()


def register_nvidia_dll_directories() -> None:
    if os.name != "nt":
        return
    runtime_root = Path(getattr(sys, "_MEIPASS", sys.prefix))
    site_packages = (runtime_root / "nvidia") if getattr(sys, "frozen", False) else (runtime_root / "Lib" / "site-packages" / "nvidia")
    search_paths = []
    for component in ("cublas", "cudnn", "cuda_runtime", "cuda_nvrtc"):
        dll_dir = site_packages / component / "bin"
        if dll_dir.is_dir():
            _DLL_HANDLES.append(os.add_dll_directory(str(dll_dir)))
            search_paths.append(str(dll_dir))
    if search_paths:
        os.environ["PATH"] = os.pathsep.join(search_paths + [os.environ.get("PATH", "")])


def get_cuda_device_count() -> int:
    register_nvidia_dll_directories()
    import ctranslate2

    return ctranslate2.get_cuda_device_count()


def check_installation(probe_cuda: bool = True) -> dict[str, Any]:
    result: dict[str, Any] = {"transcriptionReady": False, "cudaAvailable": False}
    try:
        import faster_whisper  # noqa: F401
        # Importar os pacotes não basta: exercita a API usada no processamento.
        import io
        import wave
        from worker.audio import decode_audio
        from faster_whisper.vad import get_speech_timestamps
        with io.BytesIO() as synthetic:
            with wave.open(synthetic, "wb") as wav:
                wav.setnchannels(1)
                wav.setsampwidth(2)
                wav.setframerate(16000)
                wav.writeframes(b"\0\0" * 16000)
            synthetic.seek(0)
            get_speech_timestamps(decode_audio(synthetic))
        result["transcriptionReady"] = True
        if probe_cuda:
            try:
                result["cudaAvailable"] = get_cuda_device_count() > 0
            except Exception:
                result["cudaAvailable"] = False
    except Exception as error:
        result["failureReason"] = "speech-probe-failed"
        result["failureType"] = type(error).__name__
    return result


def timestamp(seconds: float) -> str:
    total = max(0, int(seconds))
    hours, remainder = divmod(total, 3600)
    minutes, secs = divmod(remainder, 60)
    return f"{hours:02d}:{minutes:02d}:{secs:02d}"


def subtitle_timestamp(seconds: float, separator: str) -> str:
    milliseconds = max(0, round(seconds * 1000))
    hours, remainder = divmod(milliseconds, 3_600_000)
    minutes, remainder = divmod(remainder, 60_000)
    secs, millis = divmod(remainder, 1000)
    return f"{hours:02d}:{minutes:02d}:{secs:02d}{separator}{millis:03d}"


def subtitle_documents(segments: list[tuple[float, float, str]]) -> tuple[str, str]:
    srt = []
    vtt = ["WEBVTT", ""]
    for index, (start, end, text) in enumerate(segments, start=1):
        end = max(end, start + 0.1)
        srt.extend([str(index), f"{subtitle_timestamp(start, ',')} --> {subtitle_timestamp(end, ',')}", text, ""])
        vtt.extend([f"{subtitle_timestamp(start, '.')} --> {subtitle_timestamp(end, '.')}", text, ""])
    return "\n".join(srt) + "\n", "\n".join(vtt) + "\n"


def safe_stem(path: Path) -> str:
    stem = re.sub(r'[<>:"/\\|?*\x00-\x1f]', "_", path.stem).strip(" .")
    return (stem[:100] or "gravacao")


def transcribe_one(
    model: Any,
    input_path: Path,
    output_dir: Path,
    language: str | None,
    file_index: int,
    file_count: int,
    device: str,
    export_subtitles: bool = False,
) -> Path:
    import av

    with av.open(str(input_path)) as container:
        duration = float(container.duration or 0) / av.time_base

    created = datetime.now().strftime("%Y%m%d_%H%M%S")
    destination = output_dir / f"{safe_stem(input_path)}_{created}_{uuid.uuid4().hex[:6]}_transcricao.txt"
    temporary = destination.with_suffix(".part")
    subtitle_segments: list[tuple[float, float, str]] = []
    subtitle_temporary: list[tuple[Path, Path]] = []

    emit("file-start", index=file_index, count=file_count, duration=duration, device=device)
    from worker.audio import decode_audio
    # faster-whisper 1.2.1 passa metadata_errors a av.open, removido no PyAV 19.
    # A entrada ndarray usa a decodificação compatível sem alterar a biblioteca.
    audio = decode_audio(input_path)
    segments, info = model.transcribe(
        audio,
        language=language,
        beam_size=5,
        vad_filter=True,
        condition_on_previous_text=True,
    )

    try:
        with temporary.open("x", encoding="utf-8", newline="\n") as output:
            output.write(f"Idioma detectado: {info.language}\n")
            output.write(f"Duração aproximada: {timestamp(duration)}\n\n")
            for segment in segments:
                clean_text = segment.text.strip()
                if clean_text:
                    output.write(f"[{timestamp(segment.start)}] {clean_text}\n")
                    if export_subtitles:
                        subtitle_segments.append((float(segment.start), float(segment.end), clean_text))
                percent = min(100, int((segment.end / duration) * 100)) if duration > 0 else 0
                emit("progress", index=file_index, count=file_count, percent=percent, device=device)
            output.flush()
            os.fsync(output.fileno())
        if export_subtitles:
            srt, vtt = subtitle_documents(subtitle_segments)
            for suffix, contents in ((".srt", srt), (".vtt", vtt)):
                target = destination.with_suffix(suffix)
                partial = target.with_name(target.name + ".part")
                subtitle_temporary.append((partial, target))
                partial.write_text(contents, encoding="utf-8", newline="\n")
        for partial, target in subtitle_temporary:
            os.replace(partial, target)
        os.replace(temporary, destination)
        emit("file-complete", output=str(destination))
        return destination
    except Exception:
        try:
            temporary.unlink(missing_ok=True)
            for partial, _ in subtitle_temporary:
                partial.unlink(missing_ok=True)
        except OSError:
            pass
        raise


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(add_help=False)
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--input", action="append", default=[])
    parser.add_argument("--output-dir")
    parser.add_argument("--model", default="small", choices=sorted(ALLOWED_MODELS))
    parser.add_argument("--device", choices=("auto", "cuda", "cpu"), default="auto")
    parser.add_argument("--backend", choices=("faster-whisper", "whisper.cpp"), default="faster-whisper")
    parser.add_argument("--whisper-cli")
    parser.add_argument("--whisper-model")
    parser.add_argument("--temp-dir")
    parser.add_argument("--language", default="auto")
    parser.add_argument("--download-root", required=True)
    parser.add_argument("--revision")
    parser.add_argument("--export-subtitles", action="store_true")
    return parser.parse_args()


def run() -> int:
    args = parse_args()
    if args.check:
        print(json.dumps(check_installation(probe_cuda=args.device != "cpu")))
        return 0

    if not args.input or not args.output_dir:
        emit("error", message="Selecione uma gravação e uma pasta de saída.")
        return 2

    inputs = [Path(item).resolve(strict=True) for item in args.input]
    if any(not path.is_file() for path in inputs):
        emit("error", message="Um dos arquivos selecionados não está disponível.")
        return 2
    output_dir = Path(args.output_dir).resolve(strict=True)
    if not output_dir.is_dir():
        emit("error", message="A pasta de saída não está disponível.")
        return 2
    if args.model not in ALLOWED_MODELS:
        emit("error", message="O modelo selecionado não é permitido.")
        return 2

    if args.backend == "whisper.cpp":
        if not args.whisper_cli or not args.whisper_model:
            emit("error", message="O mecanismo Vulkan e o modelo de fala não estão preparados.")
            return 2
        from worker.whisper_cpp import transcribe_with_whisper_cpp

        try:
            output_paths = transcribe_with_whisper_cpp(
                Path(args.whisper_cli).resolve(strict=True),
                Path(args.whisper_model).resolve(strict=True),
                inputs,
                output_dir,
                None if args.language == "auto" else args.language,
                args.export_subtitles,
                force_cpu=args.device == "cpu",
                temp_root=Path(args.temp_dir).resolve() if args.temp_dir else None,
            )
            emit("complete", count=len(output_paths), device="whisper.cpp")
            return 0
        except Exception as error:
            print(f"Transcrição Vulkan interrompida: {type(error).__name__}", file=sys.stderr)
            emit("error", message="Não foi possível transcrever com o mecanismo Vulkan. Confira o modelo, o driver gráfico e o espaço disponível.")
            return 1

    register_nvidia_dll_directories()
    from faster_whisper import WhisperModel

    device = args.device
    if device == "auto":
        try:
            device = "cuda" if get_cuda_device_count() > 0 else "cpu"
        except Exception:
            device = "cpu"

    attempts = [device]
    if args.device == "auto" and device == "cuda":
        attempts.append("cpu")

    download_root = str(Path(args.download_root).resolve())
    model = None
    selected_device = device
    for attempt_index, selected_device in enumerate(attempts):
        try:
            emit("status", message="Carregando modelo local de reconhecimento de fala.", device=selected_device)
            if selected_device == "cuda":
                compute_type = "float16"
            else:
                import ctranslate2
                supported_types = ctranslate2.get_supported_compute_types("cpu")
                compute_type = "int8" if "int8" in supported_types else "float32"
            model = WhisperModel(args.model, device=selected_device, compute_type=compute_type, download_root=download_root, revision=args.revision)
        except Exception as error:
            if attempt_index + 1 < len(attempts):
                emit("status", message="GPU indisponível; continuando pela CPU.", device="cpu")
                continue
            print(f"Transcrição interrompida: {type(error).__name__}", file=sys.stderr)
            code, message = safe_worker_error(error, "speech")
            emit("error", code=code, message=message)
            return 1
    if model is None:
        return 1

    completed_paths: set[Path] = set()
    for index, input_path in enumerate(inputs, start=1):
        if input_path in completed_paths:
            continue
        try:
            transcribe_one(model, input_path, output_dir, None if args.language == "auto" else args.language, index, len(inputs), selected_device, args.export_subtitles)
            completed_paths.add(input_path)
        except Exception as error:
            if args.device == "auto" and selected_device == "cuda":
                # A GPU may initialize successfully and still fail during inference
                # (for example, if available VRAM is exhausted). Retry this file on CPU.
                print(f"Falha durante inferência CUDA ({type(error).__name__}); tentando CPU.", file=sys.stderr)
                emit("status", message="A GPU não conseguiu concluir a gravação. Tentando novamente pela CPU; o processo pode demorar mais.", device="cpu")
                del model
                gc.collect()
                try:
                    import ctranslate2
                    supported_types = ctranslate2.get_supported_compute_types("cpu")
                    cpu_compute_type = "int8" if "int8" in supported_types else "float32"
                    model = WhisperModel(args.model, device="cpu", compute_type=cpu_compute_type, download_root=download_root, revision=args.revision)
                    selected_device = "cpu"
                    transcribe_one(model, input_path, output_dir, None if args.language == "auto" else args.language, index, len(inputs), selected_device, args.export_subtitles)
                    completed_paths.add(input_path)
                    continue
                except Exception as cpu_error:
                    error = cpu_error
            print(f"Transcrição interrompida: {type(error).__name__}", file=sys.stderr)
            code, message = safe_worker_error(error, "speech")
            emit("error", code=code, message=message)
            return 1
    emit("complete", count=len(completed_paths), device=selected_device)
    return 0


if __name__ == "__main__":
    raise SystemExit(run())
