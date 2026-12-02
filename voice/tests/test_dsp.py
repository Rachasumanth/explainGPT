import unittest

import numpy as np

from tests.fakes import SR
from voice_service.dsp import estimate_f0, f0_stats, shape_pitch


def voiced_signal(seconds: float = 1.5, base: float = 140.0, wobble: float = 0.1) -> np.ndarray:
    t = np.arange(int(SR * seconds)) / SR
    f = base * (1 + wobble * np.sin(2 * np.pi * 1.5 * t))
    phase = 2 * np.pi * np.cumsum(f) / SR
    return (sum(np.sin(k * phase) / k for k in range(1, 12)) * 0.2).astype(np.float32)


class DspTests(unittest.TestCase):
    def test_f0_of_a_steady_tone(self):
        x = voiced_signal(wobble=0.0)
        self.assertAlmostEqual(f0_stats(x, SR)["median_hz"], 140.0, delta=2.0)

    def test_noise_is_unvoiced(self):
        rng = np.random.default_rng(1)
        x = (rng.standard_normal(SR) * 0.1).astype(np.float32)
        self.assertLess(f0_stats(x, SR)["voiced_ratio"], 0.15)

    def test_silence_and_short_input_do_not_crash(self):
        self.assertEqual(len(estimate_f0(np.zeros(100, dtype=np.float32), SR)), 0)
        z = np.zeros(SR, dtype=np.float32)
        self.assertTrue(np.array_equal(shape_pitch(z, SR, 3.0, 1.3, []), z))

    def test_shift_moves_median_and_keeps_length(self):
        x = voiced_signal()
        base = f0_stats(x, SR)["median_hz"]
        for semis in (3.0, -3.0):
            y = shape_pitch(x, SR, semis, 1.0, [])
            self.assertEqual(len(y), len(x))
            got = f0_stats(y, SR)["median_hz"]
            self.assertAlmostEqual(got / base, 2 ** (semis / 12), delta=0.03)

    def test_range_scales_the_spread(self):
        x = voiced_signal(wobble=0.12)
        base = f0_stats(x, SR)["std_semitones"]
        wide = f0_stats(shape_pitch(x, SR, 0, 1.5, []), SR)["std_semitones"]
        flat = f0_stats(shape_pitch(x, SR, 0, 0.5, []), SR)["std_semitones"]
        self.assertGreater(wide, base * 1.3)
        self.assertLess(flat, base * 0.7)

    def test_end_rise_lifts_the_last_stretch(self):
        x = voiced_signal(wobble=0.0, seconds=1.0)
        y = shape_pitch(x, SR, 0, 1.0, [(0, len(x), 0.25)])
        tail = f0_stats(y[-SR // 10 :], SR)["median_hz"]
        head = f0_stats(y[: SR // 4], SR)["median_hz"]
        self.assertGreater(tail, head * 1.15)

    def test_no_change_returns_the_same_signal(self):
        x = voiced_signal()
        self.assertTrue(np.array_equal(shape_pitch(x, SR, 0.0, 1.0, []), x))

    def test_output_stays_finite_and_bounded(self):
        x = voiced_signal()
        y = shape_pitch(x, SR, 4.0, 1.6, [(0, len(x), 0.2)])
        self.assertTrue(np.isfinite(y).all())
        self.assertLess(float(np.abs(y).max()), 2 * float(np.abs(x).max()))


if __name__ == "__main__":
    unittest.main()
