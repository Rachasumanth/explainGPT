"""Voice model download with checksum verification."""

from __future__ import annotations

import hashlib
import json
import os
import sys
import urllib.request
from dataclasses import dataclass
from pathlib import Path

MODELS_DIR = Path(__file__).resolve().parent.parent / "models"


@dataclass(frozen=True)
class VoiceModel:
    id: str
    name: str
    lang: str
    license: str
    license_url: str
    base_url: str
    onnx_sha256: str
    json_sha256: str

    @property
    def onnx_name(self) -> str:
        return f"{self.id}.onnx"

    @property
    def json_name(self) -> str:
        return f"{self.id}.onnx.json"


# Female English voice. The checksums are the Hugging Face LFS hashes, checked again after download.
DEFAULT_VOICE = VoiceModel(
    id="en_GB-jenny_dioco-medium",
    name="Jenny (Dioco)",
    lang="en-GB",
    license="Jenny (Dioco) dataset license: commercial use allowed, the voice must be credited as Jenny (Dioco)",
    license_url="https://github.com/dioco-group/jenny-tts-dataset",
    base_url="https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_GB/jenny_dioco/medium",
    onnx_sha256="62ba183a504cfcd8816ec1b50ee856ed318ccc9dd22fd0bedd7d839c95dfa20e",
    json_sha256="2d28804145e37cf6b277d17417769a2c84f6e4157273678dfe495240cc6e00e9",
)


def sha256_of(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def _fetch(url: str, dest: Path, expected: str) -> None:
    if not url.startswith("https://"):
        raise ValueError("model downloads must use https")
    tmp = dest.with_suffix(dest.suffix + ".part")
    print(f"voice: downloading {dest.name}", file=sys.stderr, flush=True)
    with urllib.request.urlopen(url, timeout=60) as r, tmp.open("wb") as out:
        while True:
            block = r.read(1 << 20)
            if not block:
                break
            out.write(block)
    got = sha256_of(tmp)
    if got != expected:
        tmp.unlink(missing_ok=True)
        raise RuntimeError(f"checksum mismatch for {dest.name}: expected {expected}, got {got}")
    os.replace(tmp, dest)


def ensure_model(model: VoiceModel = DEFAULT_VOICE, models_dir: Path = MODELS_DIR) -> Path:
    """Returns the .onnx path, downloading and verifying it on first use."""
    models_dir.mkdir(parents=True, exist_ok=True)
    for name, sha in ((model.onnx_name, model.onnx_sha256), (model.json_name, model.json_sha256)):
        dest = models_dir / name
        if dest.exists() and sha256_of(dest) == sha:
            continue
        if dest.exists():
            print(f"voice: {name} failed its checksum, fetching it again", file=sys.stderr, flush=True)
        _fetch(f"{model.base_url}/{name}", dest, sha)
    return models_dir / model.onnx_name


def sample_rate_of(onnx_path: Path) -> int:
    cfg = json.loads(Path(str(onnx_path) + ".json").read_text())
    return int(cfg["audio"]["sample_rate"])
