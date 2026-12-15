"""Decodificação local compatível com PyAV 19, sem parâmetros removidos."""
from __future__ import annotations

import io
from pathlib import Path
from typing import BinaryIO

import av
import numpy as np


def decode_audio(source: Path | BinaryIO, sampling_rate: int = 16000) -> np.ndarray:
    """Entrega mono float32 ao Whisper; descarrega também o final do resampler."""
    resampler = av.AudioResampler(format="fltp", layout="mono", rate=sampling_rate)
    with io.BytesIO() as samples:
        # Path impede que um nome local seja interpretado como URL pelo FFmpeg.
        with av.open(source, mode="r", options={"protocol_whitelist": "file"}) as container:
            if not container.streams.audio:
                raise ValueError("O arquivo selecionado não contém uma faixa de áudio.")
            for frame in container.decode(audio=0):
                frame.pts = None
                for converted in resampler.resample(frame):
                    samples.write(converted.to_ndarray().tobytes())
            for converted in resampler.resample(None):
                samples.write(converted.to_ndarray().tobytes())
        audio = np.frombuffer(samples.getvalue(), dtype=np.float32)
    if audio.size == 0:
        raise ValueError("A faixa de áudio está vazia.")
    return audio
