"""Local TTS HTTP service. Standard library server, loopback only."""

from __future__ import annotations

import json
import logging
import time
from collections import OrderedDict
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Lock

from .engine import Engine, Synthesis, to_wav
from .models import DEFAULT_VOICE, VoiceModel
from .presets import ALIASES, DEFAULT_PRESET, PRESETS, resolve_preset

HOST = "127.0.0.1"
PORT = 8765
MAX_TEXT_CHARS = 2000
MAX_BODY_BYTES = 8 * 1024
CACHE_SIZE = 64
MIN_SPEED, MAX_SPEED = 0.5, 2.0
ALLOWED_ORIGINS = {"http://localhost:5173", "http://localhost:5174"}

log = logging.getLogger("voice")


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


class VoiceHTTPServer(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True

    def __init__(self, port: int, engines: dict[str, Engine], models: dict[str, VoiceModel], default_voice: str):
        # The bind address is a constant on purpose: this service must never listen on a network interface.
        super().__init__((HOST, port), Handler)
        self.engines = engines
        self.models = models
        self.default_voice = default_voice
        self.cache = LruCache()


class Handler(BaseHTTPRequestHandler):
    server: VoiceHTTPServer
    protocol_version = "HTTP/1.1"
    server_version = "explaingpt-voice"

    # The default logger prints the request line and client address. We log our own, without text.
    def log_message(self, format, *args):  # noqa: A002
        pass

    # --- helpers

    def send_response(self, code, message=None):
        self._status = code
        super().send_response(code, message)

    def _origin_ok(self) -> bool:
        origin = self.headers.get("Origin")
        return origin is None or origin in ALLOWED_ORIGINS

    def _cors(self) -> None:
        origin = self.headers.get("Origin")
        if origin in ALLOWED_ORIGINS:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Expose-Headers", "x-word-times, x-preset, x-audio-ms")

    def _send(self, status: int, body: bytes, content_type: str, extra: dict[str, str] | None = None) -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        if self.close_connection:
            self.send_header("Connection", "close")
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self._cors()
        self.end_headers()
        self.wfile.write(body)

    def _json(self, status: int, data) -> None:
        self._send(status, json.dumps(data).encode(), "application/json")

    def _error(self, status: int, message: str, close: bool = False) -> None:
        if close:
            self.close_connection = True
        self._json(status, {"error": message})

    def _done(self, route: str, started: float, **fields) -> None:
        status = getattr(self, "_status", 0)
        extra = " ".join(f"{k}={v}" for k, v in fields.items())
        log.info("%s %s %d %dms %s", self.command, route, status, (time.perf_counter() - started) * 1000, extra)

    # --- routes

    def do_OPTIONS(self):  # noqa: N802
        if not self._origin_ok():
            return self._error(403, "origin not allowed")
        self.send_response(204)
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "content-type")
        self.send_header("Access-Control-Max-Age", "600")
        self.send_header("Content-Length", "0")
        self._cors()
        self.end_headers()

    def do_GET(self):  # noqa: N802
        started = time.perf_counter()
        route = self.path.split("?", 1)[0]
        if not self._origin_ok():
            self._error(403, "origin not allowed")
            return self._done(route, started)
        s = self.server
        if route == "/health":
            eng = s.engines[s.default_voice]
            self._json(200, {"ok": True, "engine": "piper", "voice": s.default_voice, "sampleRate": eng.sample_rate, "alignments": eng.alignments})
        elif route == "/voices":
            self._json(
                200,
                [
                    {
                        "id": vid,
                        "name": s.models[vid].name,
                        "lang": s.models[vid].lang,
                        "sampleRate": s.engines[vid].sample_rate,
                        "license": s.models[vid].license,
                        "licenseUrl": s.models[vid].license_url,
                        "default": vid == s.default_voice,
                    }
                    for vid in s.engines
                ],
            )
        elif route == "/presets":
            self._json(
                200,
                [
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
                ],
            )
        elif route == "/synthesize":
            self._error(405, "use POST")
        else:
            self._error(404, "not found")
        self._done(route, started)

    def do_POST(self):  # noqa: N802
        started = time.perf_counter()
        route = self.path.split("?", 1)[0]
        if route != "/synthesize":
            return self._error(404, "not found", close=True)
        if not self._origin_ok():
            self._error(403, "origin not allowed", close=True)
            return self._done(route, started)
        raw_len = self.headers.get("Content-Length")
        if raw_len is None:
            self._error(411, "content-length required", close=True)
            return self._done(route, started)
        try:
            length = int(raw_len)
        except ValueError:
            self._error(400, "bad content-length", close=True)
            return self._done(route, started)
        if length < 0:
            self._error(400, "bad content-length", close=True)
            return self._done(route, started)
        if length > MAX_BODY_BYTES:
            # Not read, so close the connection instead of leaving the body in the pipe.
            self._error(413, "request too large", close=True)
            return self._done(route, started, bytes=length)
        body = self.rfile.read(length)
        try:
            req = json.loads(body)
        except (ValueError, UnicodeDecodeError):
            self._error(400, "body must be JSON")
            return self._done(route, started)
        try:
            text, emotion, voice_id, speed = self._parse(req)
        except RequestError as e:
            self._error(e.status, e.message)
            return self._done(route, started)
        preset = resolve_preset(emotion)
        key = (voice_id, preset.name, round(speed, 3), text)
        cache = self.server.cache
        hit = cache.get(key)
        cached = hit is not None
        try:
            if hit is None:
                synth = self.server.engines[voice_id].synthesize(text, preset, speed)
                hit = (to_wav(synth.audio, synth.sample_rate), synth)
                cache.put(key, hit)
        except Exception as e:  # never send internals to the client
            log.error("synthesis failed: %s", type(e).__name__)
            self._error(500, "synthesis failed")
            return self._done(route, started, chars=len(text))
        wav, synth = hit
        headers = {"x-preset": preset.name, "x-audio-ms": str(int(len(synth.audio) * 1000 / synth.sample_rate))}
        if synth.word_times:
            headers["x-word-times"] = json.dumps([[c, t] for c, t in synth.word_times], separators=(",", ":"))
        self._send(200, wav, "audio/wav", headers)
        self._done(route, started, chars=len(text), preset=preset.name, cache="hit" if cached else "miss", audio_ms=headers["x-audio-ms"])

    def _parse(self, req):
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
        voice_id = voice or self.server.default_voice
        if voice_id not in self.server.engines:
            raise RequestError(400, "unknown voice")
        speed = req.get("speed", 1.0)
        if isinstance(speed, bool) or not isinstance(speed, (int, float)) or speed != speed:
            raise RequestError(400, "speed must be a number")
        speed = min(MAX_SPEED, max(MIN_SPEED, float(speed)))
        return text, emotion, voice_id, speed


def default_models() -> dict[str, VoiceModel]:
    return {DEFAULT_VOICE.id: DEFAULT_VOICE}
