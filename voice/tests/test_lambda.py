import base64
import contextlib
import io
import json
import unittest
import wave
from types import SimpleNamespace

from tests.fakes import fake_engine
from voice_service import lambda_handler as lh


def event(method, path, body=None, b64=False, **extra):
    raw = body if isinstance(body, str) or body is None else json.dumps(body)
    if b64 and raw is not None:
        raw = base64.b64encode(raw.encode()).decode()
    return {"rawPath": path, "requestContext": {"http": {"method": method, "path": path}}, "body": raw, "isBase64Encoded": b64, **extra}


CTX = SimpleNamespace(aws_request_id="req-123")


def call(ev):
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        res = lh.handler(ev, CTX)
    return res, out.getvalue()


class LambdaHandlerTest(unittest.TestCase):
    def setUp(self):
        lh._engine = fake_engine()
        lh._cache = lh.LruCache()

    def tearDown(self):
        lh._engine = None

    def test_health_does_not_load_the_model(self):
        lh._engine = None
        res, _ = call(event("GET", "/tts/health"))
        body = json.loads(res["body"])
        self.assertEqual(res["statusCode"], 200)
        self.assertTrue(body["ok"])
        self.assertEqual(body["voiceName"], "Jenny (Dioco)")
        self.assertFalse(body["loaded"])
        self.assertIsNone(lh._engine)

    def test_voices_name_the_credit_the_license_asks_for(self):
        res, _ = call(event("GET", "/guest/tts/voices"))
        voices = json.loads(res["body"])
        self.assertEqual(voices[0]["name"], "Jenny (Dioco)")
        self.assertTrue(voices[0]["default"])

    def test_presets(self):
        res, _ = call(event("GET", "/tts/presets"))
        names = [p["name"] for p in json.loads(res["body"])]
        self.assertIn("warm", names)

    def test_synthesize_returns_base64_wav_with_word_times(self):
        res, _ = call(event("POST", "/tts/synthesize", {"text": "Hello there. How are you?", "emotion": "happy"}))
        self.assertEqual(res["statusCode"], 200)
        self.assertTrue(res["isBase64Encoded"])
        self.assertEqual(res["headers"]["content-type"], "audio/wav")
        self.assertEqual(res["headers"]["x-preset"], "excited")
        times = json.loads(res["headers"]["x-word-times"])
        self.assertEqual(len(times), 5)
        with wave.open(io.BytesIO(base64.b64decode(res["body"]))) as w:
            self.assertEqual((w.getnchannels(), w.getsampwidth(), w.getframerate()), (1, 2, 22050))
            self.assertAlmostEqual(w.getnframes() * 1000 / 22050, int(res["headers"]["x-audio-ms"]), delta=2)

    def test_guest_route_and_base64_request_body(self):
        res, _ = call(event("POST", "/guest/tts/synthesize", {"text": "Hi."}, b64=True))
        self.assertEqual(res["statusCode"], 200)

    def test_same_request_comes_from_the_cache(self):
        call(event("POST", "/tts/synthesize", {"text": "Same line."}))
        _, log = call(event("POST", "/tts/synthesize", {"text": "Same line."}))
        self.assertEqual(lh._cache.hits, 1)
        self.assertIn('"cache":"hit"', log)

    def test_rejects_bad_requests_without_touching_the_engine(self):
        lh._engine = None  # a call that reached the engine would try to load Piper and fail with 500
        cases = [
            (event("POST", "/tts/synthesize", "not json"), 400),
            (event("POST", "/tts/synthesize", {"text": "  "}), 400),
            (event("POST", "/tts/synthesize", {"text": "x", "speed": "fast"}), 400),
            (event("POST", "/tts/synthesize", {"text": "x", "voice": "other"}), 400),
            (event("POST", "/tts/synthesize", [1, 2]), 400),
            (event("POST", "/tts/synthesize", {"text": "a" * 2001}), 413),
            (event("POST", "/tts/synthesize", {"text": "a", "pad": "b" * 9000}), 413),
            (event("POST", "/tts/synthesize", "%%%", b64=False, isBase64Encoded=True), 400),
        ]
        for ev, want in cases:
            res, _ = call(ev)
            self.assertEqual(res["statusCode"], want, ev["body"][:40] if ev["body"] else ev)

    def test_unknown_route_and_wrong_method(self):
        self.assertEqual(call(event("GET", "/tts/nope"))[0]["statusCode"], 404)
        self.assertEqual(call(event("GET", "/tts/synthesize"))[0]["statusCode"], 405)
        self.assertEqual(call(event("POST", "/tts/health"))[0]["statusCode"], 404)

    def test_logs_carry_the_request_id_and_lengths_but_never_the_text(self):
        secret = "my private sentence about cats"
        res, log = call(event("POST", "/tts/synthesize", {"text": secret}))
        self.assertEqual(res["statusCode"], 200)
        self.assertNotIn("private", log)
        entry = json.loads(log.strip().splitlines()[-1])
        self.assertEqual(entry["requestId"], "req-123")
        self.assertEqual(entry["chars"], len(secret))
        self.assertEqual(entry["status"], 200)

    def test_engine_failure_answers_generic_500_and_logs_a_structured_error(self):
        class Boom:
            def synthesize(self, *a, **k):
                raise ValueError("secret detail with the text inside")

        lh._engine = Boom()
        res, log = call(event("POST", "/tts/synthesize", {"text": "Hello."}))
        self.assertEqual(res["statusCode"], 500)
        self.assertEqual(json.loads(res["body"]), {"error": "synthesis failed"})
        self.assertNotIn("secret detail", log)
        err = json.loads(log.strip().splitlines()[0])
        self.assertEqual((err["event"], err["requestId"], err["error"]), ("voice.error", "req-123", "ValueError"))

    def test_audio_too_big_for_a_lambda_response_is_413(self):
        old = lh.MAX_WAV_BYTES
        lh.MAX_WAV_BYTES = 1000
        try:
            res, _ = call(event("POST", "/tts/synthesize", {"text": "A fairly long line that makes more than a thousand bytes of audio."}))
        finally:
            lh.MAX_WAV_BYTES = old
        self.assertEqual(res["statusCode"], 413)


if __name__ == "__main__":
    unittest.main()
