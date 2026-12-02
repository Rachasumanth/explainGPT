import unittest

from voice_service.presets import ALIASES, PRESETS, resolve_preset

SPEC_PRESETS = {"warm", "excited", "curious", "calm", "storytelling", "emphasizing", "neutral"}


class PresetTests(unittest.TestCase):
    def test_has_exactly_the_spec_presets(self):
        self.assertEqual(set(PRESETS), SPEC_PRESETS)

    def test_default_is_warm(self):
        self.assertEqual(resolve_preset(None).name, "warm")
        self.assertEqual(resolve_preset("").name, "warm")
        self.assertEqual(resolve_preset("no such emotion").name, "warm")

    def test_spec_aliases(self):
        expected = {
            "happy": "excited",
            "enthusiastic": "excited",
            "amazed": "excited",
            "question": "curious",
            "wonder": "curious",
            "soothing": "calm",
            "serious": "emphasizing",
            "focused": "emphasizing",
            "empathetic": "warm",
        }
        for alias, preset in expected.items():
            self.assertEqual(resolve_preset(alias).name, preset, alias)

    def test_case_and_spacing_are_forgiven(self):
        self.assertEqual(resolve_preset(" Happy ").name, "excited")
        self.assertEqual(resolve_preset("warm-welcome").name, "warm")

    def test_every_alias_points_at_a_preset(self):
        for alias, target in ALIASES.items():
            self.assertIn(target, PRESETS, alias)

    def test_presets_differ_in_rate_and_pitch(self):
        keys = {(p.length_scale, p.pitch_semitones, p.pitch_range, p.end_rise) for p in PRESETS.values()}
        self.assertEqual(len(keys), len(PRESETS))
        self.assertLess(PRESETS["excited"].length_scale, PRESETS["calm"].length_scale)
        self.assertGreater(PRESETS["excited"].pitch_semitones, PRESETS["calm"].pitch_semitones)
        self.assertGreater(PRESETS["curious"].question_rise, PRESETS["calm"].question_rise)


if __name__ == "__main__":
    unittest.main()
