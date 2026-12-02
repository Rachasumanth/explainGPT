"""Piper wrapper: text and preset in, shaped audio and word times out."""

from __future__ import annotations

import re
import threading
from dataclasses import dataclass, field

import numpy as np

from .dsp import shape_pitch
from .presets import Preset

# Same idea as WORD_RE in web/src/audio/timing.ts: a letter or digit, then letters, digits, ' and -.
WORD_RE = re.compile(r"[^\W_](?:[^\W_]|['\u2019-])*")
PUNCT = set(",.;:!?\u2014\u2013\u2026\"'()-")
PEAK = 0.9


@dataclass
class Sentence:
    audio: np.ndarray
    # Sample offsets of each spoken word group inside `audio`.
    word_starts: list[int]
    question: bool


@dataclass
class Synthesis:
    audio: np.ndarray
    sample_rate: int
    # (charIndex, startMs) per word of the input text.
    word_times: list[tuple[int, int]] = field(default_factory=list)
    sentences: int = 0


def sentence_from_chunk(chunk) -> Sentence:
    audio = np.asarray(chunk.audio_float_array, dtype=np.float32).reshape(-1)
    phonemes = list(chunk.phonemes)
    question = next((p for p in reversed(phonemes) if p.strip()), "") == "?"
    aligns = getattr(chunk, "phoneme_alignments", None)
    starts: list[int] = []
    if aligns:
        total = sum(int(a.num_samples) for a in aligns)
        scale = len(audio) / total if total else 1.0
        offset = 0.0
        in_word = False
        for a in aligns:
            p = a.phoneme
            if p == " ":
                in_word = False
            elif p not in ("^", "$") and p not in PUNCT and not in_word:
                starts.append(int(offset * scale))
                in_word = True
            offset += int(a.num_samples)
    else:
        # No alignments: spread the word groups over the audio by phoneme count.
        groups: list[int] = []
        cur = 0
        for p in phonemes:
            if p == " ":
                if cur:
                    groups.append(cur)
                cur = 0
            elif p not in PUNCT and p not in ("^", "$"):
                cur += 1
        if cur:
            groups.append(cur)
        total = sum(groups) or 1
        acc = 0
        for g in groups:
            starts.append(int(len(audio) * 0.04 + acc / total * len(audio) * 0.92))
            acc += g
    return Sentence(audio, starts, question)


def map_word_times(text: str, starts_ms: list[float]) -> list[tuple[int, int]]:
    """Pair every word of `text` with a start time. Counts rarely match exactly (numbers,
    abbreviations), so then the group starts are interpolated over the word index."""
    words = [m.start() for m in WORD_RE.finditer(text)]
    if not words or not starts_ms:
        return []
    g, w = len(starts_ms), len(words)
    if g == w:
        return [(c, int(round(t))) for c, t in zip(words, starts_ms)]
    out: list[tuple[int, int]] = []
    for j, c in enumerate(words):
        pos = j * g / w
        lo = int(pos)
        hi = min(lo + 1, g - 1)
        t = starts_ms[lo] + (starts_ms[hi] - starts_ms[lo]) * (pos - lo)
        out.append((c, int(round(t))))
    return out


def clean_text(text: str) -> str:
    text = "".join(ch if ch.isprintable() or ch in "\n\t" else " " for ch in text)
    return re.sub(r"\s+", " ", text).strip()


class Engine:
    """`voice` is a piper.PiperVoice, or anything with the same `synthesize` and `config` shape."""

    def __init__(self, voice, voice_id: str, sample_rate: int, alignments: bool):
        self.voice = voice
        self.voice_id = voice_id
        self.sample_rate = sample_rate
        self.alignments = alignments
        self._lock = threading.Lock()

    def synthesize(self, text: str, preset: Preset, speed: float = 1.0) -> Synthesis:
        from piper import SynthesisConfig

        original = text
        text = clean_text(text)
        cfg = SynthesisConfig(
            length_scale=preset.length_scale / speed,
            noise_scale=preset.noise_scale,
            noise_w_scale=preset.noise_w,
        )
        sr = self.sample_rate
        # One synthesis at a time: two CPUs, and espeak is not meant to run concurrently.
        with self._lock:
            chunks = list(self.voice.synthesize(text, cfg, include_alignments=self.alignments))
        sentences = [sentence_from_chunk(c) for c in chunks if len(c.audio_float_array)]
        # Word offsets are reported against the text as the caller sent it, whitespace included.
        return assemble(original, sentences, preset, speed, sr)


def assemble(text: str, sentences: list[Sentence], preset: Preset, speed: float, sr: int) -> Synthesis:
    if not sentences:
        return Synthesis(np.zeros(sr // 10, dtype=np.float32), sr, [], 0)
    gap = np.zeros(int(sr * preset.pause_ms / 1000 / speed), dtype=np.float32)
    parts: list[np.ndarray] = []
    spans: list[tuple[int, int, float]] = []
    starts_ms: list[float] = []
    pos = 0
    for i, s in enumerate(sentences):
        starts_ms += [(pos + st) * 1000 / sr for st in s.word_starts]
        spans.append((pos, pos + len(s.audio), preset.question_rise if s.question else preset.end_rise))
        parts.append(s.audio)
        pos += len(s.audio)
        if i < len(sentences) - 1:
            parts.append(gap)
            pos += len(gap)
    audio = np.concatenate(parts).astype(np.float32)
    try:
        audio = shape_pitch(audio, sr, preset.pitch_semitones, preset.pitch_range, spans).astype(np.float32)
    except Exception:  # the plain voice is better than no voice
        pass
    peak = float(np.abs(audio).max())
    if peak > 0:
        audio = audio * (PEAK / peak)
    return Synthesis(audio, sr, map_word_times(text, starts_ms), len(sentences))


def to_wav(audio: np.ndarray, sr: int) -> bytes:
    import io
    import wave

    pcm = (np.clip(audio, -1, 1) * 32767).astype("<i2").tobytes()
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(pcm)
    return buf.getvalue()
