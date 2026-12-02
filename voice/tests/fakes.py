"""A stand-in for piper.PiperVoice that makes a harmonic tone per sentence."""

import re
from types import SimpleNamespace

import numpy as np

from voice_service.engine import Engine

SR = 22050
SAMPLES_PER_CHAR = 2048


def tone(n: int, f0: float = 150.0) -> np.ndarray:
    t = np.arange(n) / SR
    phase = 2 * np.pi * f0 * t
    x = sum(np.sin(k * phase) / k for k in range(1, 10)) * 0.2
    env = np.minimum(1, np.minimum(t, t[::-1]) * 40)
    return (x * env).astype(np.float32)


class FakeVoice:
    def __init__(self, alignments: bool = True):
        self.calls: list[dict] = []
        self.alignments = alignments

    def synthesize(self, text, syn_config=None, include_alignments=False):
        self.calls.append({"text": text, "cfg": syn_config})
        for sentence in re.findall(r"[^.!?]+[.!?]?", text):
            sentence = sentence.strip()
            if not sentence:
                continue
            phonemes = ["^"] + list(sentence) + ["$"]
            aligns = [SimpleNamespace(phoneme=p, num_samples=SAMPLES_PER_CHAR) for p in phonemes]
            audio = tone(SAMPLES_PER_CHAR * len(phonemes))
            yield SimpleNamespace(
                audio_float_array=audio,
                phonemes=phonemes[1:-1],
                phoneme_alignments=aligns if include_alignments and self.alignments else None,
            )


def fake_engine(alignments: bool = True) -> Engine:
    return Engine(FakeVoice(alignments), "fake-voice", SR, alignments)
