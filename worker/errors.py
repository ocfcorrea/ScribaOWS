"""Mensagens e códigos estáveis sem caminhos, nomes ou conteúdo do usuário."""
from __future__ import annotations

import errno


def safe_worker_error(error: BaseException, phase: str) -> tuple[str, str]:
    if isinstance(error, OSError) and error.errno == errno.ENOSPC:
        return "ERR_DISK_FULL", "Não há espaço livre suficiente para concluir esta etapa. Libere espaço e tente novamente."
    if isinstance(error, PermissionError):
        return "ERR_OUTPUT_WRITE", "O aplicativo não tem permissão para acessar um arquivo ou a pasta de saída."
    if isinstance(error, FileNotFoundError):
        return "ERR_FILE_NOT_FOUND", "Um arquivo necessário deixou de estar disponível. Confira a seleção e tente novamente."
    if phase == "speech" and error.__class__.__module__.startswith("av."):
        return "ERR_INPUT_DECODE", "Não foi possível ler o áudio ou vídeo selecionado. Confira o formato e a integridade do arquivo."
    if phase == "speech":
        return "ERR_TRANSCRIBE", "A transcrição não foi concluída. Confira o mecanismo local, o modelo e o arquivo selecionado."
    return "ERR_REPORT", "Não foi possível extrair capturas ou montar o documento. Confira os componentes e tente novamente."
