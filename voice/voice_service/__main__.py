import logging
import os
import sys
import time

from .engine import Engine
from .models import DEFAULT_VOICE, ensure_model, sample_rate_of
from .presets import PRESETS
from .server import HOST, PORT, VoiceHTTPServer, default_models


def load_engine() -> Engine:
    from piper import PiperVoice

    path = ensure_model()
    alignments = True
    try:
        voice = PiperVoice.load(path, include_alignments=True)
    except Exception:
        # Without the onnx package alignments are off and word times are estimated.
        alignments = False
        voice = PiperVoice.load(path)
    return Engine(voice, DEFAULT_VOICE.id, sample_rate_of(path), alignments)


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s voice %(message)s", datefmt="%H:%M:%S")
    port = int(os.environ.get("VOICE_PORT", PORT))
    started = time.perf_counter()
    engine = load_engine()
    # The first run is slow (session setup), so do it before the app asks.
    engine.synthesize("Ready.", PRESETS["warm"])
    server = VoiceHTTPServer(port, {DEFAULT_VOICE.id: engine}, default_models(), DEFAULT_VOICE.id)
    logging.info("listening on http://%s:%d, voice %s, alignments %s, ready in %.1fs", HOST, port, DEFAULT_VOICE.id, engine.alignments, time.perf_counter() - started)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
