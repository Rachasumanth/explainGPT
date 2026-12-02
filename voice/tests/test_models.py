import hashlib
import io
import tempfile
import unittest
from dataclasses import replace
from pathlib import Path
from unittest import mock

from voice_service import models

ONNX = b"fake onnx bytes"
CONF = b'{"audio": {"sample_rate": 22050}}'


def fake_model(onnx: bytes = ONNX) -> models.VoiceModel:
    return replace(
        models.DEFAULT_VOICE,
        id="test-voice",
        base_url="https://example.invalid/voices",
        onnx_sha256=hashlib.sha256(onnx).hexdigest(),
        json_sha256=hashlib.sha256(CONF).hexdigest(),
    )


def fake_urlopen(served: dict[str, bytes], requested: list[str]):
    def opener(url, timeout=0):
        requested.append(url)
        return io.BytesIO(served[url.rsplit("/", 1)[1]])

    return opener


class ModelTests(unittest.TestCase):
    def test_default_voice_checksums_are_sha256(self):
        for h in (models.DEFAULT_VOICE.onnx_sha256, models.DEFAULT_VOICE.json_sha256):
            self.assertRegex(h, r"^[0-9a-f]{64}$")

    def test_downloads_once_and_verifies(self):
        m = fake_model()
        requested: list[str] = []
        with tempfile.TemporaryDirectory() as d, mock.patch.object(
            models.urllib.request, "urlopen", fake_urlopen({m.onnx_name: ONNX, m.json_name: CONF}, requested)
        ):
            path = models.ensure_model(m, Path(d))
            self.assertEqual(path.read_bytes(), ONNX)
            self.assertEqual(models.sample_rate_of(path), 22050)
            self.assertEqual(len(requested), 2)
            models.ensure_model(m, Path(d))
            self.assertEqual(len(requested), 2, "second start must not download again")

    def test_checksum_mismatch_deletes_the_download_and_fails(self):
        m = fake_model()
        requested: list[str] = []
        with tempfile.TemporaryDirectory() as d, mock.patch.object(
            models.urllib.request, "urlopen", fake_urlopen({m.onnx_name: b"tampered", m.json_name: CONF}, requested)
        ):
            with self.assertRaises(RuntimeError):
                models.ensure_model(m, Path(d))
            self.assertEqual(list(Path(d).glob("*.onnx*")), [])

    def test_a_corrupt_local_file_is_fetched_again(self):
        m = fake_model()
        requested: list[str] = []
        with tempfile.TemporaryDirectory() as d, mock.patch.object(
            models.urllib.request, "urlopen", fake_urlopen({m.onnx_name: ONNX, m.json_name: CONF}, requested)
        ):
            (Path(d) / m.onnx_name).write_bytes(b"half a file")
            path = models.ensure_model(m, Path(d))
            self.assertEqual(path.read_bytes(), ONNX)

    def test_plain_http_is_refused(self):
        m = replace(fake_model(), base_url="http://example.invalid/voices")
        with tempfile.TemporaryDirectory() as d, self.assertRaises(ValueError):
            models.ensure_model(m, Path(d))


if __name__ == "__main__":
    unittest.main()
