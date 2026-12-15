"""Verifica capturas e DOCX usando somente mídia sintética."""
from __future__ import annotations

import tempfile
import json
import subprocess
import sys
import unittest
import zipfile
from pathlib import Path

import av
from PIL import Image, ImageDraw, ImageFont
from docx import Document
from rapidocr import RapidOCR

from worker.report import capture_video, clean_text, make_report, read_visual_text


def synthetic_video(destination: Path) -> None:
    with av.open(str(destination), "w") as container:
        stream = container.add_stream("mpeg4", rate=1)
        stream.width = 320
        stream.height = 180
        stream.pix_fmt = "yuv420p"
        for second in range(8):
            frame = av.VideoFrame.from_image(Image.new("RGB", (320, 180), "red" if second < 4 else "blue"))
            for packet in stream.encode(frame):
                container.mux(packet)
        for packet in stream.encode():
            container.mux(packet)


class ReportTest(unittest.TestCase):
    def test_clean_text_remove_caracteres_invalidos_para_xml(self) -> None:
        self.assertEqual(clean_text("ok\x00\x01\x0b\x0c\ud800fim"), "okfim")

    def test_ocr_lê_texto_sintético_localmente(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            image_path = Path(directory) / "slide.png"
            image = Image.new("RGB", (1280, 720), "white")
            draw = ImageDraw.Draw(image)
            font = ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 54)
            draw.text((100, 120), "Pauta da reuniao", font=font, fill="black")
            image.save(image_path)
            self.assertIn("Pauta da reuniao", read_visual_text(image_path, RapidOCR()))

    def test_docx_reutiliza_manifesto_validado_com_ocr(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            video = root / "sintetico.mp4"
            synthetic_video(video)
            image_path = root / "captura.jpg"
            Image.new("RGB", (320, 180), "white").save(image_path)
            transcript = root / "original.txt"
            clean = root / "limpa.txt"
            summary = root / "resumo.md"
            for item in (transcript, clean):
                item.write_text("[00:00:02] Texto falado sintético.\n", encoding="utf-8")
            summary.write_text("# Pauta\nTexto\x00 sintético.\n", encoding="utf-8")
            manifest = root / "capturas.json"
            manifest.write_text(json.dumps({"files": [video.name], "durations": [8.0], "captures": [{"path": str(image_path), "file_index": 1, "local_seconds": 0.0, "global_seconds": 0.0, "ocr_text": "Prazo\x00 sintético"}]}), encoding="utf-8")
            worker = Path(__file__).resolve().parents[1] / "worker" / "report.py"
            result = subprocess.run([sys.executable, str(worker), "--mode", "complete", "--input", str(video), "--output-dir", str(root), "--transcript", str(transcript), "--clean", str(clean), "--summary", str(summary), "--capture-manifest", str(manifest)], capture_output=True, text=True, check=True)
            self.assertIn('"type": "result"', result.stdout)
            document = Document(next(root.glob("relatorio_completo_*.docx")))
            self.assertIn("Prazo sintético", "\n".join(paragraph.text for paragraph in document.paragraphs))
            self.assertIn("Texto sintético.", "\n".join(paragraph.text for paragraph in document.paragraphs))

    def test_probe_reports_dependencies_ready(self) -> None:
        worker = Path(__file__).resolve().parents[1] / "worker" / "report.py"
        result = subprocess.run([sys.executable, str(worker), "--probe"], capture_output=True, text=True, check=True)
        self.assertIn('"ready": true', result.stdout)

    def test_capture_mode_cli(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            video = root / "sintetico.mp4"
            synthetic_video(video)
            worker = Path(__file__).resolve().parents[1] / "worker" / "report.py"
            result = subprocess.run(
                [sys.executable, str(worker), "--mode", "screenshots", "--input", str(video), "--output-dir", str(root)],
                capture_output=True, text=True, check=True,
            )
            self.assertIn('"type": "result"', result.stdout)
            self.assertEqual(len(list(root.glob("capturas_*.json"))), 1)
            self.assertEqual(len(list(root.glob("capturas_*/*.jpg"))), 2)

    def test_interleaved_images_and_word_fields(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            video = root / "aula_sintetica.mp4"
            synthetic_video(video)
            folder = root / "capturas"
            folder.mkdir()
            captures, duration, has_video = capture_video(video, folder, 1, 1, 0)
            self.assertTrue(has_video)
            self.assertEqual(len(captures), 2)
            self.assertEqual(round(duration), 8)
            transcript = root / "original.txt"
            clean = root / "limpa.txt"
            summary = root / "pautas.md"
            transcript.write_text("[00:00:00] Slide inicial.\n[00:00:05] Slide seguinte.\n", encoding="utf-8")
            clean.write_text("[00:00:00] Slide inicial.\n[00:00:05] Slide seguinte.\n", encoding="utf-8")
            summary.write_text("# Resumo executivo\nDois slides sintéticos.\n", encoding="utf-8")
            destination = make_report(root, [video], [transcript], [clean], [summary], captures, [duration], True)
            document = Document(destination)
            paragraphs = [paragraph.text for paragraph in document.paragraphs]
            first_image = next(index for index, paragraph in enumerate(document.paragraphs) if paragraph._p.xpath(".//w:drawing"))
            first_speech = next(index for index, value in enumerate(paragraphs) if "[00:00:00] Slide inicial." in value)
            second_image = next(index for index, paragraph in enumerate(document.paragraphs) if index > first_image and paragraph._p.xpath(".//w:drawing"))
            second_speech = next(index for index, value in enumerate(paragraphs) if "[00:00:05] Slide seguinte." in value)
            self.assertLess(first_image, first_speech)
            self.assertLess(first_speech, second_image)
            self.assertLess(second_image, second_speech)
            with zipfile.ZipFile(destination) as archive:
                body = archive.read("word/document.xml").decode("utf-8")
                settings = archive.read("word/settings.xml").decode("utf-8")
                footer = archive.read("word/footer1.xml").decode("utf-8")
                self.assertIn('TOC \\o "1-3"', body)
                self.assertIn("w:updateFields", settings)
                self.assertIn(" PAGE ", footer)
                self.assertEqual(len([name for name in archive.namelist() if name.startswith("word/media/")]), 2)

    def test_second_recording_uses_consolidated_timestamps(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            videos = [root / f"sintetico_{index}.mp4" for index in (1, 2)]
            transcripts = [root / f"transcricao_{index}.txt" for index in (1, 2)]
            clean = [root / f"limpa_{index}.txt" for index in (1, 2)]
            summaries = [root / f"pautas_{index}.md" for index in (1, 2)]
            folder = root / "capturas"
            folder.mkdir()
            captures = []
            durations = []
            for index, video in enumerate(videos, start=1):
                synthetic_video(video)
                pictures, duration, _ = capture_video(video, folder, index, 2, sum(durations))
                captures.extend(pictures)
                durations.append(duration)
                transcripts[index - 1].write_text("[00:00:05] Fala sintética.\n", encoding="utf-8")
                clean[index - 1].write_text("[00:00:05] Fala sintética.\n", encoding="utf-8")
                summaries[index - 1].write_text("# Resumo executivo\n[00:00:05] Pauta sintética.\n", encoding="utf-8")
            document = Document(make_report(root, videos, transcripts, clean, summaries, captures, durations, True))
            contents = "\n".join(paragraph.text for paragraph in document.paragraphs)
            self.assertIn("[00:00:13] Fala sintética.", contents)
            self.assertIn("[00:00:13] Pauta sintética.", contents)
            self.assertIn("[00:00:12] Captura da apresentação", contents)


if __name__ == "__main__":
    unittest.main()
