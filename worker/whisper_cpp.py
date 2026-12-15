from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import tempfile
import wave
from datetime import datetime
from pathlib import Path
from typing import Any
from uuid import uuid4

from worker.transcribe import emit, safe_stem, subtitle_documents, timestamp


def _frames(value: Any) -> list[Any]:
    if value is None:
        return []
    return value if isinstance(value, list) else [value]


def _audio_to_wav(source: Path, destination: Path) -> float:
    import av

    with av.open(str(source)) as container:
        audio_streams = [stream for stream in container.streams if stream.type == "audio"]
        if not audio_streams:
            raise ValueError("O arquivo selecionado não contém uma faixa de áudio.")
        duration = float(container.duration or 0) / av.time_base
        if duration > 0:
            required = int(duration * 16000 * 2 * 1.25) + 64 * 1024 * 1024
            if shutil.disk_usage(destination.parent).free < required:
                raise OSError("Espaço insuficiente para preparar o áudio temporário.")
        resampler = av.AudioResampler(format="s16", layout="mono", rate=16000)
        with wave.open(str(destination), "wb") as wav_file:
            wav_file.setnchannels(1)
            wav_file.setsampwidth(2)
            wav_file.setframerate(16000)
            for frame in container.decode(audio=audio_streams[0].index):
                for converted in _frames(resampler.resample(frame)):
                    wav_file.writeframesraw(converted.to_ndarray().tobytes())
            for converted in _frames(resampler.resample(None)):
                wav_file.writeframesraw(converted.to_ndarray().tobytes())
    return duration


def build_cli_command(
    executable: Path,
    model_path: Path,
    wav_path: Path,
    output_base: Path,
    language: str | None,
    force_cpu: bool,
    threads: int | None = None,
) -> list[str]:
    command = [
        str(executable), "-m", str(model_path), "-f", str(wav_path),
        "-of", str(output_base), "-oj", "-pp", "-bs", "5",
        "-l", language or "auto",
        "-t", str(max(1, min(8, threads or os.cpu_count() or 2))),
    ]
    if force_cpu:
        command.append("-ng")
    return command


def _run_cli(
    executable: Path,
    model_path: Path,
    wav_path: Path,
    output_base: Path,
    language: str | None,
    force_cpu: bool,
    file_index: int,
    file_count: int,
    duration: float,
) -> tuple[int, str | None]:
    command = build_cli_command(executable, model_path, wav_path, output_base, language, force_cpu)

    process = subprocess.Popen(
        command,
        stdin=subprocess.DEVNULL,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
        errors="replace",
        shell=False,
        creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
    )
    gpu_name: str | None = None
    last_percent = -1
    assert process.stderr is not None
    for line in process.stderr:
        # The pinned build reports the selected backend's vendor/device
        # description, which provides a useful GPU name without querying
        # vendor-specific utilities.
        match = re.search(r"found GPU device \d+:\s*(.+?)\s*\(type:\s*\d+,\s*cnt:", line, re.IGNORECASE)
        if match and not force_cpu:
            gpu_name = match.group(1).strip()[:160]
            emit("device-info", phase="speech", device="vulkan", gpuName=gpu_name)
        elif re.search(r"no GPU found", line, re.IGNORECASE) and not force_cpu:
            emit("device-info", phase="speech", device="cpu", gpuName=None)
        progress = re.search(r"progress\s*=\s*(\d{1,3})\s*%", line, re.IGNORECASE)
        if progress:
            percent = min(100, int(progress.group(1)))
            if percent != last_percent:
                last_percent = percent
                emit(
                    "progress",
                    index=file_index,
                    count=file_count,
                    percent=percent,
                    duration=duration,
                    device="cpu" if force_cpu else "vulkan" if gpu_name else "cpu",
                    gpuName=gpu_name,
                )
    return process.wait(), gpu_name


def transcribe_with_whisper_cpp(
    executable: Path,
    model_path: Path,
    inputs: list[Path],
    output_dir: Path,
    language: str | None,
    export_subtitles: bool,
    force_cpu: bool = False,
    temp_root: Path | None = None,
) -> list[Path]:
    if not executable.is_file() or not model_path.is_file():
        raise FileNotFoundError("O mecanismo Vulkan ou o modelo local não foi encontrado.")

    completed: list[Path] = []
    base_temp_root = temp_root
    for index, input_path in enumerate(inputs, start=1):
        created = datetime.now().strftime("%Y%m%d_%H%M%S")
        destination = output_dir / f"{safe_stem(input_path)}_{created}_{uuid4().hex[:6]}_transcricao.txt"
        temporary = destination.with_suffix(".part")
        subtitle_segments: list[tuple[float, float, str]] = []
        subtitle_temporary: list[tuple[Path, Path]] = []

        emit("status", message="Preparando o áudio local para transcrição.", device="cpu" if force_cpu else "unknown")
        try:
            if base_temp_root is not None:
                base_temp_root.mkdir(parents=True, exist_ok=True)
            with tempfile.TemporaryDirectory(prefix="audio-", dir=str(base_temp_root) if base_temp_root else None) as temporary_dir:
                work_dir = Path(temporary_dir)
                wav_path = work_dir / "audio.wav"
                output_base = work_dir / "resultado"
                duration = _audio_to_wav(input_path, wav_path)
                emit(
                    "file-start",
                    index=index,
                    count=len(inputs),
                    duration=duration,
                    device="cpu" if force_cpu else "unknown",
                )
                return_code, gpu_name = _run_cli(
                    executable,
                    model_path,
                    wav_path,
                    output_base,
                    language,
                    force_cpu,
                    index,
                    len(inputs),
                    duration,
                )
                result_path = output_base.with_suffix(".json")
                if return_code != 0 or not result_path.is_file():
                    if force_cpu:
                        raise RuntimeError("O mecanismo de fala não concluiu a gravação.")
                    emit("status", message="A GPU Vulkan não concluiu esta gravação; tentando novamente pela CPU.", device="cpu")
                    result_path.unlink(missing_ok=True)
                    force_cpu = True
                    return_code, _ = _run_cli(
                        executable,
                        model_path,
                        wav_path,
                        output_base,
                        language,
                        True,
                        index,
                        len(inputs),
                        duration,
                    )
                    gpu_name = None
                    if return_code != 0 or not result_path.is_file():
                        raise RuntimeError("O mecanismo de fala não concluiu a gravação.")

                result = json.loads(result_path.read_text(encoding="utf-8"))
                segments = result.get("transcription")
                if not isinstance(segments, list):
                    raise ValueError("O mecanismo de fala retornou um resultado inválido.")

                detected_language = (result.get("result") or {}).get("language") or language or "não identificado"
                with temporary.open("x", encoding="utf-8", newline="\n") as output:
                    output.write(f"Idioma detectado: {detected_language}\n")
                    output.write(f"Duração aproximada: {timestamp(duration)}\n\n")
                    for segment in segments:
                        text = str(segment.get("text", "")).strip()
                        offsets = segment.get("offsets") or {}
                        start_ms = max(0, int(offsets.get("from", 0)))
                        end_ms = max(start_ms, int(offsets.get("to", start_ms)))
                        if text:
                            output.write(f"[{timestamp(start_ms / 1000)}] {text}\n")
                            if export_subtitles:
                                subtitle_segments.append((start_ms / 1000, end_ms / 1000, text))
                    output.flush()
                    os.fsync(output.fileno())

                if not force_cpu and not gpu_name:
                    emit("device-info", phase="speech", device="cpu", gpuName=None)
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
                emit("progress", index=index, count=len(inputs), percent=100, duration=duration, device="vulkan" if gpu_name else "cpu", gpuName=gpu_name)
                emit("file-complete", output=str(destination))
                completed.append(destination)
        except Exception:
            try:
                temporary.unlink(missing_ok=True)
                for partial, _ in subtitle_temporary:
                    partial.unlink(missing_ok=True)
            except OSError:
                pass
            raise

    return completed
