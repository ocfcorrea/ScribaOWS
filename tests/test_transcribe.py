"""Verifica saída de legendas sem baixar modelos ou ler mídia pessoal."""
from __future__ import annotations

import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import av
from PIL import Image

from worker.transcribe import check_installation, transcribe_one


class FakeModel:
    def transcribe(self, _source, **_options):
        segments = [
            SimpleNamespace(start=0.25, end=1.5, text="Primeira fala sintética."),
            SimpleNamespace(start=1.75, end=2.5, text="Segunda fala sintética."),
        ]
        return segments, SimpleNamespace(language="pt")


class SubtitleTest(unittest.TestCase):
    def test_cpu_probe_does_not_require_nvidia(self) -> None:
        with patch('worker.transcribe.get_cuda_device_count', side_effect=AssertionError('CUDA não deve ser consultado')):
            result = check_installation(probe_cuda=False)
        self.assertTrue(result['transcriptionReady'])
        self.assertFalse(result['cudaAvailable'])

    def test_transcription_exports_srt_and_vtt_from_segment_times(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            media = root / "synthetic.mp4"
            with av.open(str(media), "w") as container:
                stream = container.add_stream("mpeg4", rate=1)
                stream.width = 320
                stream.height = 180
                stream.pix_fmt = "yuv420p"
                for _ in range(3):
                    for packet in stream.encode(av.VideoFrame.from_image(Image.new("RGB", (320, 180), "blue"))):
                        container.mux(packet)
                for packet in stream.encode():
                    container.mux(packet)
            transcript = transcribe_one(FakeModel(), media, root, "pt", 1, 1, "cpu", True)
            self.assertIn("[00:00:00] Primeira fala sintética.", transcript.read_text(encoding="utf-8"))
            self.assertIn("00:00:00,250 --> 00:00:01,500", transcript.with_suffix(".srt").read_text(encoding="utf-8"))
            self.assertIn("00:00:01.750 --> 00:00:02.500", transcript.with_suffix(".vtt").read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
