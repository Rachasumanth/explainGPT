"""Local TTS HTTP service. Standard library server, loopback only."""

from __future__ import annotations

import json
import logging
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from .core import MAX_BODY_BYTES, LruCache, RequestError, parse_synthesize, presets_payload
from .engine import Engine, to_wav
from .models import DEFAULT_VOICE, VoiceModel
from .presets import resolve_preset

HOST = "127.0.0.1"
PORT = 8765
ALLOWED_ORIGINS = {"http://localhost:5173", "http://localhost:5174"}

log = logging.getLogger("voice")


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
            self._json(200, {"ok": True, "engine": "piper", "voice": s.default_voice, "voiceName": s.models[s.default_voice].name, "sampleRate": eng.sample_rate, "alignments": eng.alignments})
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
            self._json(200, presets_payload())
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
        return parse_synthesize(req, self.server.engines, self.server.default_voice)


def default_models() -> dict[str, VoiceModel]:
    return {DEFAULT_VOICE.id: DEFAULT_VOICE}
