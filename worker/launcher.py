"""Entrypoint único dos workers para o instalador Windows."""
from __future__ import annotations

import json
import sys

def main() -> int:
    if len(sys.argv) < 2 or sys.argv[1] not in {"speech", "report"}:
        print("Worker inválido.", file=sys.stderr)
        return 2
    kind = sys.argv[1]
    sys.argv = [sys.argv[0], *sys.argv[2:]]
    if kind == "speech":
        try:
            from worker import transcribe
            return transcribe.run()
        except ImportError:
            if "--check" in sys.argv:
                print(json.dumps({"transcriptionReady": False, "cudaAvailable": False, "failureReason": "import-failed", "failureType": "ImportError"}))
            else:
                print(json.dumps({"type": "error", "message": "O mecanismo de fala incluído no aplicativo não pôde ser carregado neste computador."}))
            return 1
    from worker import report
    try:
        return report.main()
    except Exception as error:
        report.emit("error", message=str(error) if isinstance(error, ValueError) else "Não foi possível extrair capturas ou montar o DOCX. Confira os arquivos e o espaço disponível.")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
