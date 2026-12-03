"""AWS Lambda entry for the teacher voice, behind API Gateway (HTTP API, payload 2.0).

Same routes and rules as the local server (`server.py`), minus Origin checks: API Gateway has already authorized the caller.
The model is loaded on the first synthesis, not at import, so /health answers fast on a cold start.
"""

from __future__ import annotations

import base64
import binascii
import json
import time
from pathlib import Path

from .core import MAX_BODY_BYTES, LruCache, RequestError, parse_synthesize, presets_payload
from .models import DEFAULT_VOICE, MODELS_DIR

# A Lambda response is capped at 6 MB and base64 adds a third, so 4.4 MB of WAV is the most one answer can carry.
# The web app sends at most about 300 characters per request, which is well under 1 MB.
MAX_WAV_BYTES = 4_400_000
SAMPLE_RATE_FALLBACK = 22050

_engine = None
_cache = LruCache()


def _log(event: str, **fields) -> None:
    # Lengths, names and timings only. Never the text, so it can go to CloudWatch (SEC-403).
    print(json.dumps({"event": event, **fields}, separators=(",", ":")), flush=True)


def _build_info() -> dict:
    try:
        return json.loads((MODELS_DIR / "build.json").read_text())
    except (OSError, ValueError):
        return {}


def _sample_rate() -> int:
    try:
        cfg = json.loads((MODELS_DIR / f"{DEFAULT_VOICE.id}.onnx.json").read_text())
        return int(cfg["audio"]["sample_rate"])
    except (OSError, ValueError, KeyError):
        return SAMPLE_RATE_FALLBACK


def _load_engine():
    global _engine
    if _engine is None:
        from piper import PiperVoice

        from .engine import Engine

        path = MODELS_DIR / DEFAULT_VOICE.onnx_name
        if not path.exists():
            raise RuntimeError("voice model missing from the package")
        # build-voice.mjs marks the w_ceil tensor as an output, so alignments work without the onnx package.
        _engine = Engine(PiperVoice.load(path), DEFAULT_VOICE.id, _sample_rate(), bool(_build_info().get("alignments", True)))
    return _engine


def _response(status: int, body: bytes | str, content_type: str, extra: dict[str, str] | None = None) -> dict:
    headers = {"content-type": content_type, "cache-control": "no-store", "x-content-type-options": "nosniff", **(extra or {})}
    if isinstance(body, bytes):
        return {"statusCode": status, "headers": headers, "isBase64Encoded": True, "body": base64.b64encode(body).decode("ascii")}
    return {"statusCode": status, "headers": headers, "body": body}


def _json(status: int, data) -> dict:
    return _response(status, json.dumps(data), "application/json")


def _route(event: dict) -> tuple[str, str]:
    http = event.get("requestContext", {}).get("http", {})
    path = event.get("rawPath") or http.get("path") or ""
    # Anonymous visitors use /guest/tts/..., signed in users /tts/.... Both reach the same code.
    path = path.removeprefix("/guest").removeprefix("/tts")
    return str(http.get("method", "")).upper(), path.rstrip("/") or "/"


def _body(event: dict) -> bytes:
    raw = event.get("body") or ""
    if event.get("isBase64Encoded"):
        try:
            data = base64.b64decode(raw, validate=True)
        except (binascii.Error, ValueError):
            raise RequestError(400, "body must be JSON")
    else:
        data = raw.encode("utf-8")
    if len(data) > MAX_BODY_BYTES:
        raise RequestError(413, "request too large")
    return data


def _synthesize(event: dict, log: dict) -> dict:
    from .engine import to_wav
    from .presets import resolve_preset

    data = _body(event)
    try:
        req = json.loads(data)
    except (ValueError, UnicodeDecodeError):
        raise RequestError(400, "body must be JSON")
    text, emotion, voice_id, speed = parse_synthesize(req, (DEFAULT_VOICE.id,), DEFAULT_VOICE.id)
    preset = resolve_preset(emotion)
    log.update(chars=len(text), preset=preset.name)
    key = (voice_id, preset.name, round(speed, 3), text)
    hit = _cache.get(key)
    log["cache"] = "hit" if hit else "miss"
    if hit is None:
        synth = _load_engine().synthesize(text, preset, speed)
        hit = (to_wav(synth.audio, synth.sample_rate), synth)
        if len(hit[0]) > MAX_WAV_BYTES:
            raise RequestError(413, "text too long for one request")
        _cache.put(key, hit)
    wav, synth = hit
    audio_ms = int(len(synth.audio) * 1000 / synth.sample_rate)
    headers = {"x-preset": preset.name, "x-audio-ms": str(audio_ms)}
    if synth.word_times:
        headers["x-word-times"] = json.dumps([[c, t] for c, t in synth.word_times], separators=(",", ":"))
    log["audio_ms"] = audio_ms
    return _response(200, wav, "audio/wav", headers)


def handler(event, context):
    started = time.perf_counter()
    method, route = _route(event)
    log: dict = {"requestId": getattr(context, "aws_request_id", ""), "route": route, "method": method}
    status = 500
    try:
        if route == "/health" and method == "GET":
            info = _build_info()
            out = _json(200, {
                "ok": True,
                "engine": "piper",
                "voice": DEFAULT_VOICE.id,
                "voiceName": DEFAULT_VOICE.name,
                "sampleRate": _sample_rate(),
                "alignments": bool(info.get("alignments", True)),
                "loaded": _engine is not None,
            })
        elif route == "/voices" and method == "GET":
            out = _json(200, [{
                "id": DEFAULT_VOICE.id,
                "name": DEFAULT_VOICE.name,
                "lang": DEFAULT_VOICE.lang,
                "sampleRate": _sample_rate(),
                "license": DEFAULT_VOICE.license,
                "licenseUrl": DEFAULT_VOICE.license_url,
                "default": True,
            }])
        elif route == "/presets" and method == "GET":
            out = _json(200, presets_payload())
        elif route == "/synthesize":
            out = _synthesize(event, log) if method == "POST" else _json(405, {"error": "use POST"})
        else:
            out = _json(404, {"error": "not found"})
    except RequestError as e:
        out = _json(e.status, {"error": e.message})
    except Exception as e:  # noqa: BLE001 - nothing from inside may reach the caller
        _log("voice.error", requestId=log["requestId"], route=route, error=type(e).__name__)
        out = _json(500, {"error": "synthesis failed"})
    status = out["statusCode"]
    _log("voice.request", **log, status=status, ms=int((time.perf_counter() - started) * 1000))
    return out
