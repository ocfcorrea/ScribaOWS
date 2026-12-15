"""Verifica saída de legendas sem baixar modelos ou ler mídia pessoal."""
from __future__ import annotations

import tempfile
import unittest
import wave
import json
import os
import subprocess
import sys
import numpy as np
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import av
from PIL import Image

from worker.transcribe import check_installation, transcribe_one
from worker.audio import decode_audio


class FakeModel:
    def transcribe(self, _source, **_options):
        assert isinstance(_source, np.ndarray) and _source.dtype == np.float32
        segments = [
            SimpleNamespace(start=0.25, end=1.5, text="Primeira fala sintética."),
            SimpleNamespace(start=1.75, end=2.5, text="Segunda fala sintética."),
        ]
        return segments, SimpleNamespace(language="pt")


class SubtitleTest(unittest.TestCase):
    def test_direct_script_probe_without_pythonpath(self) -> None:
        environment = dict(os.environ)
        environment.pop("PYTHONPATH", None)
        with tempfile.TemporaryDirectory() as directory:
            probe = subprocess.run(
                [sys.executable, str(Path(__file__).resolve().parents[1] / "worker" / "transcribe.py"),
                 "--check", "--device", "cpu", "--download-root", directory],
                env=environment, capture_output=True, timeout=60, check=True,
            )
        self.assertTrue(json.loads(probe.stdout)["transcriptionReady"])

    def test_decoder_resamples_stereo_and_flushes_tail(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            media = Path(directory) / "synthetic.wav"
            samples = np.full((8000, 2), 8192, dtype=np.int16)
            with wave.open(str(media), "wb") as wav:
                wav.setnchannels(2)
                wav.setsampwidth(2)
                wav.setframerate(8000)
                wav.writeframes(samples.tobytes())
            audio = decode_audio(media)
            self.assertEqual(audio.shape, (16000,))
            self.assertEqual(audio.dtype, np.float32)
            self.assertTrue(np.isfinite(audio).all())
            self.assertGreater(float(audio.mean()), 0.2)
            self.assertLess(float(audio.mean()), 0.4)

    def test_cpu_probe_does_not_require_nvidia(self) -> None:
        with patch('worker.transcribe.get_cuda_device_count', side_effect=AssertionError('CUDA não deve ser consultado')):
            result = check_installation(probe_cuda=False)
        self.assertTrue(result['transcriptionReady'])
        self.assertFalse(result['cudaAvailable'])

    def test_transcription_exports_srt_and_vtt_from_segment_times(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            media = root / "synthetic.wav"
            with wave.open(str(media), "wb") as wav:
                wav.setnchannels(1)
                wav.setsampwidth(2)
                wav.setframerate(16000)
                wav.writeframes(b"\0\0" * 48000)
            transcript = transcribe_one(FakeModel(), media, root, "pt", 1, 1, "cpu", True)
            self.assertIn("[00:00:00] Primeira fala sintética.", transcript.read_text(encoding="utf-8"))
            self.assertIn("00:00:00,250 --> 00:00:01,500", transcript.with_suffix(".srt").read_text(encoding="utf-8"))
            self.assertIn("00:00:01.750 --> 00:00:02.500", transcript.with_suffix(".vtt").read_text(encoding="utf-8"))

    def test_decoder_rejects_video_without_audio(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            media = Path(directory) / "synthetic.mp4"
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
            with self.assertRaisesRegex(ValueError, "não contém uma faixa de áudio"):
                decode_audio(media)


if __name__ == "__main__":
    unittest.main()
