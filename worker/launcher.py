"""Entrypoint único dos workers para o instalador Windows."""
from __future__ import annotations

import sys

from worker import report, transcribe


def main() -> int:
    if len(sys.argv) < 2 or sys.argv[1] not in {"speech", "report"}:
        print("Worker inválido.", file=sys.stderr)
        return 2
    kind = sys.argv[1]
    sys.argv = [sys.argv[0], *sys.argv[2:]]
    if kind == "speech":
        return transcribe.run()
    try:
        return report.main()
    except Exception as error:
        report.emit("error", message=str(error) if isinstance(error, ValueError) else "Não foi possível extrair capturas ou montar o DOCX. Confira os arquivos e o espaço disponível.")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
