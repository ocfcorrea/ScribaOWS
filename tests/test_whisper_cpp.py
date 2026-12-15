"""Testes puros para argumentos do whisper.cpp; não abre gravações reais."""
from pathlib import Path
import unittest

from worker.whisper_cpp import build_cli_command


class WhisperCppCommandTest(unittest.TestCase):
    def command(self, language=None, force_cpu=False):
        return build_cli_command(
            Path("whisper-cli.exe"), Path("model.bin"), Path("input.wav"),
            Path("result"), language, force_cpu, threads=4,
        )

    def test_auto_inclui_idioma_auto(self):
        command = self.command()
        self.assertEqual(command[command.index("-l") + 1], "auto")
        self.assertNotIn("-ng", command)

    def test_idioma_manual_e_cpu_sao_repassados(self):
        command = self.command("pt", force_cpu=True)
        self.assertEqual(command[command.index("-l") + 1], "pt")
        self.assertIn("-ng", command)

    def test_linguagem_automatica_em_cpu(self):
        command = self.command(force_cpu=True)
        self.assertEqual(command[command.index("-l") + 1], "auto")
        self.assertIn("-ng", command)


if __name__ == "__main__":
    unittest.main()
