import http.client
import io
import json
import logging
import threading
import unittest
import wave

from tests.fakes import fake_engine
from voice_service.models import DEFAULT_VOICE
from voice_service.server import HOST, VoiceHTTPServer, default_models

SECRET_TEXT = "the quick brown fox keeps this secret sentence"


class ServerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.engine = fake_engine()
        cls.server = VoiceHTTPServer(0, {DEFAULT_VOICE.id: cls.engine}, default_models(), DEFAULT_VOICE.id)
        cls.port = cls.server.server_address[1]
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()

    def call(self, method, path, body=None, headers=None, raw=None):
        conn = http.client.HTTPConnection(HOST, self.port, timeout=30)
        payload = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
        h = dict(headers or {})
        if payload is not None:
            h.setdefault("Content-Type", "application/json")
        conn.request(method, path, body=payload, headers=h)
        r = conn.getresponse()
        data = r.read()
        conn.close()
        return r, data

    def test_binds_to_loopback_only(self):
        self.assertEqual(self.server.server_address[0], "127.0.0.1")

    def test_health(self):
        r, data = self.call("GET", "/health")
        self.assertEqual(r.status, 200)
        health = json.loads(data)
        self.assertTrue(health["ok"])
        # The license asks for this credit wherever the voice speaks, and the web app reads it from here.
        self.assertEqual(health["voiceName"], "Jenny (Dioco)")

    def test_voices_and_presets(self):
        _, data = self.call("GET", "/voices")
        voices = json.loads(data)
        self.assertEqual(voices[0]["id"], DEFAULT_VOICE.id)
        self.assertEqual(voices[0]["sampleRate"], 22050)
        _, data = self.call("GET", "/presets")
        presets = json.loads(data)
        self.assertEqual({p["name"] for p in presets}, {"warm", "excited", "curious", "calm", "storytelling", "emphasizing", "neutral"})
        self.assertIn("happy", next(p for p in presets if p["name"] == "excited")["aliases"])
        self.assertEqual([p["name"] for p in presets if p["default"]], ["warm"])

    def test_synthesize_returns_wav_and_word_times(self):
        r, data = self.call("POST", "/synthesize", {"text": "Water moves around.", "emotion": "happy"})
        self.assertEqual(r.status, 200)
        self.assertEqual(r.getheader("Content-Type"), "audio/wav")
        self.assertEqual(r.getheader("x-preset"), "excited")
        w = wave.open(io.BytesIO(data))
        self.assertEqual((w.getframerate(), w.getnchannels()), (22050, 1))
        times = json.loads(r.getheader("x-word-times"))
        self.assertEqual([c for c, _ in times], [0, 6, 12])

    def test_unknown_emotion_uses_the_default_preset(self):
        r, _ = self.call("POST", "/synthesize", {"text": "Hello there.", "emotion": "grumpy"})
        self.assertEqual(r.getheader("x-preset"), "warm")

    def test_text_over_2000_chars_is_413(self):
        r, _ = self.call("POST", "/synthesize", {"text": "a" * 2001})
        self.assertEqual(r.status, 413)

    def test_2000_chars_is_accepted(self):
        r, _ = self.call("POST", "/synthesize", {"text": ("ab " * 700)[:2000]})
        self.assertEqual(r.status, 200)

    def test_body_over_8kb_is_413_without_reading_it(self):
        r, _ = self.call("POST", "/synthesize", raw=b"{" + b" " * 9000 + b"}")
        self.assertEqual(r.status, 413)

    def test_bad_requests_are_400(self):
        cases = [
            {"raw": b"not json"},
            {"body": []},
            {"body": {}},
            {"body": {"text": "   "}},
            {"body": {"text": 5}},
            {"body": {"text": "hi", "emotion": 3}},
            {"body": {"text": "hi", "speed": "fast"}},
            {"body": {"text": "hi", "voice": "nope"}},
        ]
        for c in cases:
            r, _ = self.call("POST", "/synthesize", c.get("body"), raw=c.get("raw"))
            self.assertEqual(r.status, 400, c)

    def test_speed_is_clamped(self):
        before = len(self.engine.voice.calls)
        self.call("POST", "/synthesize", {"text": "Clamp me please.", "emotion": "neutral", "speed": 99})
        self.assertAlmostEqual(self.engine.voice.calls[before]["cfg"].length_scale, 0.5)

    def test_foreign_origin_is_refused(self):
        for method, path in (("GET", "/health"), ("POST", "/synthesize")):
            r, _ = self.call(method, path, {"text": "hi there"} if method == "POST" else None, {"Origin": "http://evil.example"})
            self.assertEqual(r.status, 403, path)

    def test_app_origins_and_no_origin_are_accepted(self):
        for origin in ("http://localhost:5173", "http://localhost:5174"):
            r, _ = self.call("POST", "/synthesize", {"text": "hi there"}, {"Origin": origin})
            self.assertEqual(r.status, 200)
            self.assertEqual(r.getheader("Access-Control-Allow-Origin"), origin)
            self.assertIn("x-word-times", r.getheader("Access-Control-Expose-Headers"))
        r, _ = self.call("GET", "/health")
        self.assertIsNone(r.getheader("Access-Control-Allow-Origin"))

    def test_preflight(self):
        r, _ = self.call("OPTIONS", "/synthesize", headers={"Origin": "http://localhost:5173"})
        self.assertEqual(r.status, 204)
        r, _ = self.call("OPTIONS", "/synthesize", headers={"Origin": "http://evil.example"})
        self.assertEqual(r.status, 403)

    def test_unknown_route_and_wrong_method(self):
        self.assertEqual(self.call("GET", "/nope")[0].status, 404)
        self.assertEqual(self.call("GET", "/synthesize")[0].status, 405)
        self.assertEqual(self.call("POST", "/health", {})[0].status, 404)

    def test_repeat_request_is_served_from_the_cache(self):
        body = {"text": "Cache this exact sentence.", "emotion": "calm"}
        self.call("POST", "/synthesize", body)
        calls = len(self.engine.voice.calls)
        hits = self.server.cache.hits
        r, _ = self.call("POST", "/synthesize", body)
        self.assertEqual(r.status, 200)
        self.assertEqual(len(self.engine.voice.calls), calls)
        self.assertEqual(self.server.cache.hits, hits + 1)
        # A different emotion is a different entry.
        self.call("POST", "/synthesize", {**body, "emotion": "excited"})
        self.assertEqual(len(self.engine.voice.calls), calls + 1)

    def test_cache_keeps_the_last_64(self):
        cache = self.server.cache
        for i in range(70):
            self.call("POST", "/synthesize", {"text": f"Sentence number {i}.", "emotion": "neutral"})
        self.assertLessEqual(len(cache), 64)
        calls = len(self.engine.voice.calls)
        self.call("POST", "/synthesize", {"text": "Sentence number 69.", "emotion": "neutral"})
        self.assertEqual(len(self.engine.voice.calls), calls)
        self.call("POST", "/synthesize", {"text": "Sentence number 0.", "emotion": "neutral"})
        self.assertEqual(len(self.engine.voice.calls), calls + 1)

    def test_logs_never_contain_the_text(self):
        with self.assertLogs("voice", level="INFO") as cm:
            self.call("POST", "/synthesize", {"text": SECRET_TEXT})
            self.call("POST", "/synthesize", {"text": SECRET_TEXT, "emotion": "bad"})
            self.call("POST", "/synthesize", {"text": "x" * 2500})
            logging.getLogger("voice").info("sentinel")
        joined = "\n".join(cm.output)
        self.assertNotIn("secret", joined)
        self.assertNotIn("quick", joined)
        self.assertIn("chars=", joined)

    def test_engine_failure_is_a_generic_500(self):
        original = self.engine.voice.synthesize

        def boom(*a, **k):
            raise RuntimeError("secret internals /home/x")

        self.engine.voice.synthesize = boom
        try:
            r, data = self.call("POST", "/synthesize", {"text": "This will fail."})
        finally:
            self.engine.voice.synthesize = original
        self.assertEqual(r.status, 500)
        self.assertNotIn(b"internals", data)


if __name__ == "__main__":
    unittest.main()
