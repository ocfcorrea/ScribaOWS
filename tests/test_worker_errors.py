import errno
import unittest

from worker.errors import safe_worker_error


class WorkerErrorTest(unittest.TestCase):
    def test_disk_full_has_safe_stable_code(self):
        code, message = safe_worker_error(OSError(errno.ENOSPC, "secret-path.mp4"), "report")
        self.assertEqual(code, "ERR_DISK_FULL")
        self.assertNotIn("secret-path", message)

    def test_permission_error_does_not_expose_path(self):
        code, message = safe_worker_error(PermissionError("C:/Users/name/private"), "speech")
        self.assertEqual(code, "ERR_OUTPUT_WRITE")
        self.assertNotIn("private", message)

    def test_error_codes_are_phase_specific(self):
        speech_code, _ = safe_worker_error(ValueError("input"), "speech")
        report_code, _ = safe_worker_error(ValueError("input"), "report")
        self.assertEqual(speech_code, "ERR_TRANSCRIBE")
        self.assertEqual(report_code, "ERR_REPORT")


if __name__ == "__main__":
    unittest.main()
