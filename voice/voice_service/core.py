"""Request rules shared by the local HTTP server and the Lambda handler.

No numpy and no Piper here, so the Lambda can answer /health without loading either.
"""

from __future__ import annotations

from collections import OrderedDict
from threading import Lock
from typing import TYPE_CHECKING, Any

from .presets import ALIASES, DEFAULT_PRESET, PRESETS

if TYPE_CHECKING:
    from .engine import Synthesis

MAX_TEXT_CHARS = 2000
MAX_BODY_BYTES = 8 * 1024
CACHE_SIZE = 64
MIN_SPEED, MAX_SPEED = 0.5, 2.0


class RequestError(Exception):
    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status = status
        self.message = message


class LruCache:
    def __init__(self, size: int = CACHE_SIZE):
        self.size = size
        self._items: OrderedDict[tuple, tuple[bytes, Synthesis]] = OrderedDict()
        self._lock = Lock()
        self.hits = 0

    def get(self, key: tuple):
        with self._lock:
            item = self._items.get(key)
            if item is not None:
                self._items.move_to_end(key)
                self.hits += 1
            return item

    def put(self, key: tuple, value: tuple[bytes, Synthesis]) -> None:
        with self._lock:
            self._items[key] = value
            self._items.move_to_end(key)
            while len(self._items) > self.size:
                self._items.popitem(last=False)

    def __len__(self) -> int:
        return len(self._items)


def parse_synthesize(req: Any, voice_ids: Any, default_voice: str) -> tuple[str, str | None, str, float]:
    """Validates a /synthesize body. Returns (text, emotion, voice id, speed)."""
    if not isinstance(req, dict):
        raise RequestError(400, "body must be a JSON object")
    text = req.get("text")
    if not isinstance(text, str) or not text.strip():
        raise RequestError(400, "text is required")
    if len(text) > MAX_TEXT_CHARS:
        raise RequestError(413, "text too long")
    emotion = req.get("emotion")
    if emotion is not None and not isinstance(emotion, str):
        raise RequestError(400, "emotion must be a string")
    voice = req.get("voice")
    if voice is not None and not isinstance(voice, str):
        raise RequestError(400, "voice must be a string")
    voice_id = voice or default_voice
    if voice_id not in voice_ids:
        raise RequestError(400, "unknown voice")
    speed = req.get("speed", 1.0)
    if isinstance(speed, bool) or not isinstance(speed, (int, float)) or speed != speed:
        raise RequestError(400, "speed must be a number")
    speed = min(MAX_SPEED, max(MIN_SPEED, float(speed)))
    return text, emotion, voice_id, speed


def presets_payload() -> list[dict]:
    return [
        {
            "name": p.name,
            "default": p.name == DEFAULT_PRESET,
            "aliases": sorted(a for a, t in ALIASES.items() if t == p.name),
            "lengthScale": p.length_scale,
            "noiseScale": p.noise_scale,
            "noiseW": p.noise_w,
            "pitchSemitones": p.pitch_semitones,
            "pitchRange": p.pitch_range,
            "endRise": p.end_rise,
            "questionRise": p.question_rise,
        }
        for p in PRESETS.values()
    ]
