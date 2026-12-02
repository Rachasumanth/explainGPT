"""Emotion presets for the local voice.

Every preset changes the Piper inference knobs (speaking rate, generator noise,
phoneme width noise) and then a pitch pass (shift, contour range, phrase-end rise).
"""

from dataclasses import dataclass


@dataclass(frozen=True)
class Preset:
    name: str
    # Piper: above 1 is slower. Divided by `speed` from the request.
    length_scale: float
    noise_scale: float
    noise_w: float
    # Mean pitch shift in semitones, applied to the voiced parts only.
    pitch_semitones: float
    # Contour range around the utterance median. 1 keeps it, 1.3 exaggerates, 0.8 flattens.
    pitch_range: float
    # Extra F0 at the end of each sentence, as a fraction, ramped over the last 350 ms.
    end_rise: float
    question_rise: float
    # Silence between sentences.
    pause_ms: int


PRESETS: dict[str, Preset] = {
    p.name: p
    for p in (
        Preset("warm", 1.04, 0.62, 0.80, 0.0, 1.10, 0.00, 0.08, 230),
        Preset("excited", 0.88, 0.76, 0.90, 2.2, 1.40, 0.05, 0.14, 140),
        Preset("curious", 1.00, 0.68, 0.85, 1.0, 1.25, 0.10, 0.20, 240),
        Preset("calm", 1.14, 0.45, 0.60, -1.2, 0.75, -0.04, 0.04, 340),
        Preset("storytelling", 1.08, 0.72, 0.95, -0.4, 1.45, -0.02, 0.10, 400),
        Preset("emphasizing", 1.06, 0.55, 0.70, -1.6, 1.30, -0.05, 0.06, 360),
        # The model's own defaults, no pitch pass.
        Preset("neutral", 1.00, 0.50, 0.333, 0.0, 1.00, 0.00, 0.00, 250),
    )
}

DEFAULT_PRESET = "warm"

# The spec lists the first group. The rest map the other emotions the teacher can show.
ALIASES: dict[str, str] = {
    "happy": "excited",
    "enthusiastic": "excited",
    "amazed": "excited",
    "question": "curious",
    "wonder": "curious",
    "soothing": "calm",
    "serious": "emphasizing",
    "focused": "emphasizing",
    "empathetic": "warm",
    "reassuring": "calm",
    "warm_welcome": "warm",
    "skeptical": "emphasizing",
    "pondering": "storytelling",
}


def resolve_preset(emotion: str | None) -> Preset:
    key = (emotion or "").strip().lower().replace(" ", "_").replace("-", "_")
    if key in PRESETS:
        return PRESETS[key]
    return PRESETS[ALIASES.get(key, DEFAULT_PRESET)]
