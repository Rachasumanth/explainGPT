import unittest

import numpy as np

from tests.fakes import SAMPLES_PER_CHAR, SR, fake_engine
from voice_service.engine import clean_text, map_word_times, to_wav
from voice_service.presets import PRESETS


class EngineTests(unittest.TestCase):
    def test_word_times_pair_every_word_with_a_start(self):
        text = "Water moves. Does it stop?"
        out = fake_engine().synthesize(text, PRESETS["neutral"])
        self.assertEqual([c for c, _ in out.word_times], [0, 6, 13, 18, 21])
        times = [t for _, t in out.word_times]
        self.assertEqual(times, sorted(times))
        self.assertGreater(times[0], 0)

    def test_word_offsets_index_the_text_as_sent(self):
        # The client splits long lines and indexes into what it sent, whitespace included.
        out = fake_engine().synthesize("  Water   moves.", PRESETS["neutral"])
        self.assertEqual([c for c, _ in out.word_times], [2, 10])

    def test_second_sentence_starts_after_the_first_plus_the_pause(self):
        out = fake_engine().synthesize("Hi. Go.", PRESETS["neutral"])
        first_len = SAMPLES_PER_CHAR * (len("Hi.") + 2)
        pause = int(SR * PRESETS["neutral"].pause_ms / 1000)
        expect_ms = (first_len + pause + SAMPLES_PER_CHAR) * 1000 / SR
        self.assertAlmostEqual(out.word_times[1][1], expect_ms, delta=2)

    def test_speed_shortens_audio_and_passes_length_scale(self):
        eng = fake_engine()
        eng.synthesize("Hello there.", PRESETS["neutral"], 2.0)
        self.assertAlmostEqual(eng.voice.calls[-1]["cfg"].length_scale, 0.5)

    def test_word_count_mismatch_interpolates(self):
        # "3" is spoken as one word, "three point five" would be three groups.
        times = map_word_times("It costs 3.5 now", [0, 100, 200, 300, 400, 500])
        self.assertEqual(len(times), 5)  # It, costs, 3, 5, now
        self.assertEqual(times[0], (0, 0))
        ms = [t for _, t in times]
        self.assertEqual(ms, sorted(ms))
        self.assertLessEqual(ms[-1], 500)

    def test_no_words_gives_no_times(self):
        self.assertEqual(map_word_times("...", [0, 100]), [])
        self.assertEqual(map_word_times("hello", []), [])

    def test_without_alignments_word_times_still_come_back(self):
        out = fake_engine(alignments=False).synthesize("Water moves around.", PRESETS["neutral"])
        self.assertEqual(len(out.word_times), 3)
        ms = [t for _, t in out.word_times]
        self.assertEqual(ms, sorted(ms))
        self.assertLess(ms[-1], len(out.audio) * 1000 / SR)

    def test_peak_is_normalised_and_audio_is_mono_float(self):
        out = fake_engine().synthesize("One two three.", PRESETS["excited"])
        self.assertEqual(out.audio.ndim, 1)
        self.assertAlmostEqual(float(np.abs(out.audio).max()), 0.9, delta=0.01)

    def test_empty_synthesis_is_a_short_silence(self):
        eng = fake_engine()
        eng.voice.synthesize = lambda *a, **k: iter(())
        out = eng.synthesize("...", PRESETS["warm"])
        self.assertEqual(out.word_times, [])
        self.assertGreater(len(out.audio), 0)
        self.assertEqual(float(np.abs(out.audio).max()), 0.0)

    def test_presets_change_the_inference_knobs(self):
        eng = fake_engine()
        eng.synthesize("Same words.", PRESETS["excited"])
        eng.synthesize("Same words.", PRESETS["calm"])
        a, b = (c["cfg"] for c in eng.voice.calls)
        self.assertLess(a.length_scale, b.length_scale)
        self.assertNotEqual(a.noise_scale, b.noise_scale)

    def test_clean_text(self):
        self.assertEqual(clean_text("a\u0000b \n\t c"), "a b c")

    def test_wav_is_22khz_mono_16bit(self):
        import io
        import wave

        wav = to_wav(np.zeros(SR // 2, dtype=np.float32), SR)
        w = wave.open(io.BytesIO(wav))
        self.assertEqual((w.getframerate(), w.getnchannels(), w.getsampwidth(), w.getnframes()), (22050, 1, 2, SR // 2))


if __name__ == "__main__":
    unittest.main()
