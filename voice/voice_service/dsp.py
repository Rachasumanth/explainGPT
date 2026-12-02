"""Pitch pass for the presets: TD-PSOLA driven by an autocorrelation F0 track.

It moves the pitch of voiced stretches without changing duration or formants much,
so the word times Piper reports stay valid. numpy only.
"""

from __future__ import annotations

import numpy as np

HOP_MS = 10
WIN_MS = 40
F_MIN = 70.0
F_MAX = 420.0
VOICED_THRESHOLD = 0.45
RISE_MS = 350
# Keeps a grain from being stretched so far that the overlap-add leaves gaps.
MAX_RATIO = 1.5
MIN_RATIO = 1 / 1.5


def estimate_f0(x: np.ndarray, sr: int) -> np.ndarray:
    """F0 in Hz per 10 ms hop. 0 means unvoiced. Frame i is centred at i*hop + win/2."""
    hop = sr * HOP_MS // 1000
    win = sr * WIN_MS // 1000
    n = (len(x) - win) // hop + 1 if len(x) >= win else 0
    if n <= 0:
        return np.zeros(0)
    idx = np.arange(win)[None, :] + hop * np.arange(n)[:, None]
    w = np.hanning(win)
    frames = x[idx] * w
    energy = np.sqrt((frames**2).mean(axis=1))
    nfft = 1 << (2 * win - 1).bit_length()
    spec = np.fft.rfft(frames, nfft, axis=1)
    ac = np.fft.irfft(spec * np.conj(spec), nfft, axis=1)[:, :win]
    wspec = np.fft.rfft(w, nfft)
    wac = np.fft.irfft(wspec * np.conj(wspec), nfft)[:win]
    # Dividing by the window's own autocorrelation removes the bias towards short lags.
    ac = ac / (wac[None, :] + 1e-12)
    ac = ac / (ac[:, :1] + 1e-12)

    lo = int(sr / F_MAX)
    hi = min(int(sr / F_MIN), win - 2)
    seg = ac[:, lo : hi + 1]
    peak = seg.max(axis=1)
    local_max = np.zeros_like(seg, dtype=bool)
    local_max[:, 1:-1] = (seg[:, 1:-1] >= seg[:, :-2]) & (seg[:, 1:-1] >= seg[:, 2:])
    # The first strong peak, not the highest, so 2x the period is not picked by mistake.
    strong = local_max & (seg >= 0.9 * peak[:, None])
    k = np.where(strong.any(axis=1), strong.argmax(axis=1), seg.argmax(axis=1))
    rows = np.arange(n)
    kc = np.clip(k, 1, seg.shape[1] - 2)
    a, b, c = seg[rows, kc - 1], seg[rows, kc], seg[rows, kc + 1]
    denom = a - 2 * b + c
    shift = np.divide(0.5 * (a - c), denom, out=np.zeros_like(denom), where=np.abs(denom) > 1e-9)
    lag = lo + kc + np.clip(shift, -1, 1)
    gate = 0.08 * energy.max() if energy.size else 0.0
    voiced = (seg[rows, kc] > VOICED_THRESHOLD) & (energy > gate)
    f0 = np.where(voiced, sr / lag, 0.0)
    return _median(f0)


def _median(f0: np.ndarray, radius: int = 2) -> np.ndarray:
    out = np.zeros_like(f0)
    for i in range(len(f0)):
        if f0[i] <= 0:
            continue
        near = f0[max(0, i - radius) : i + radius + 1]
        near = near[near > 0]
        out[i] = float(np.median(near))
    return out


def f0_stats(x: np.ndarray, sr: int) -> dict[str, float]:
    """Mean F0 in Hz and its spread in semitones, over voiced frames. For tests and proofs."""
    f0 = estimate_f0(x, sr)
    v = f0[f0 > 0]
    if v.size < 3:
        return {"mean_hz": 0.0, "median_hz": 0.0, "std_semitones": 0.0, "voiced_ratio": 0.0}
    st = 12 * np.log2(v / np.median(v))
    return {
        "mean_hz": float(v.mean()),
        "median_hz": float(np.median(v)),
        "std_semitones": float(st.std()),
        "voiced_ratio": float(v.size / f0.size),
    }


def _voiced_runs(f0: np.ndarray) -> list[tuple[int, int]]:
    """Inclusive frame ranges of voiced frames, bridging one-frame gaps."""
    voiced = f0 > 0
    for i in range(1, len(voiced) - 1):
        if not voiced[i] and voiced[i - 1] and voiced[i + 1]:
            voiced[i] = True
    runs: list[tuple[int, int]] = []
    start = None
    for i, v in enumerate(voiced):
        if v and start is None:
            start = i
        elif not v and start is not None:
            runs.append((start, i - 1))
            start = None
    if start is not None:
        runs.append((start, len(voiced) - 1))
    return runs


def _pitch_marks(y: np.ndarray, sr: int, f0_at, s0: int, s1: int) -> list[int]:
    t0 = sr / f0_at(s0)
    end = min(s1, s0 + int(t0) + 1)
    marks = [s0 + int(np.argmax(y[s0:end]))]
    while True:
        t = sr / f0_at(marks[-1])
        expected = marks[-1] + t
        if expected > s1:
            break
        lo = max(int(expected - 0.2 * t), marks[-1] + int(0.6 * t))
        hi = min(int(expected + 0.2 * t) + 1, len(y))
        if hi <= lo:
            break
        marks.append(lo + int(np.argmax(y[lo:hi])))
    return marks


def shape_pitch(
    x: np.ndarray,
    sr: int,
    semitones: float = 0.0,
    pitch_range: float = 1.0,
    sentences: list[tuple[int, int, float]] | None = None,
) -> np.ndarray:
    """Return `x` with the pitch of voiced stretches reshaped. Same length as the input.

    semitones: shift of the whole contour.
    pitch_range: exponent applied to the deviation from the utterance median.
    sentences: (start, end, rise) in samples. The last voiced stretch of each gets a ramp
        of `rise` (a fraction of F0) over its final 350 ms.
    """
    sentences = sentences or []
    if abs(semitones) < 1e-6 and abs(pitch_range - 1) < 1e-6 and not any(abs(r) > 1e-6 for _, _, r in sentences):
        return x
    f0 = estimate_f0(x, sr)
    runs = _voiced_runs(f0)
    if not runs:
        return x
    hop = sr * HOP_MS // 1000
    win = sr * WIN_MS // 1000
    centres = np.arange(len(f0)) * hop + win // 2
    voiced = f0 > 0
    median = float(np.median(f0[voiced]))
    shift = 2.0 ** (semitones / 12.0)

    # Filled so interpolation across a bridged gap stays defined.
    filled = np.interp(centres, centres[voiced], f0[voiced])

    def f0_at(t: float) -> float:
        return float(np.interp(t, centres, filled))

    ramps: list[tuple[float, float, float]] = []
    for s, e, rise in sentences:
        if abs(rise) < 1e-6:
            continue
        last = None
        for a, b in runs:
            end_sample = centres[b] + hop // 2
            if s <= end_sample <= e:
                last = (a, b)
        if last is None:
            continue
        run_start = centres[last[0]] - hop // 2
        run_end = centres[last[1]] + hop // 2
        ramps.append((max(run_start, run_end - sr * RISE_MS / 1000), run_end, rise))

    def target(t: float, f_in: float) -> float:
        f = median * (f_in / median) ** pitch_range * shift
        for a, b, rise in ramps:
            if a <= t <= b:
                u = (t - a) / max(b - a, 1.0)
                f *= 1 + rise * (u * u * (3 - 2 * u))
        return f_in * min(MAX_RATIO, max(MIN_RATIO, f / f_in))

    n = len(x)
    ola = np.zeros(n + 4 * sr // 100)
    keep = np.ones(n)
    for a, b in runs:
        s0 = max(0, int(centres[a] - hop // 2))
        s1 = min(n - 1, int(centres[b] + hop // 2))
        if s1 - s0 < 3 * sr // F_MAX:
            continue
        seg = x[s0 : s1 + 1]
        y = x if seg.max() >= -seg.min() else -x
        marks = _pitch_marks(y, sr, f0_at, s0, s1)
        if len(marks) < 3:
            continue
        marks_a = np.asarray(marks)
        periods = np.array([sr / f0_at(m) for m in marks])
        first_half = int(periods[0])
        last_half = int(periods[-1])
        lo_edge = max(0, marks[0] - first_half)
        hi_edge = min(n, marks[-1] + last_half)
        # The original fades out where the grains fade in, so no dip or click at the run edges.
        rise = 0.5 - 0.5 * np.cos(np.pi * np.arange(marks[0] - lo_edge) / max(first_half, 1))
        keep[lo_edge : marks[0]] = np.minimum(keep[lo_edge : marks[0]], 1 - rise)
        fall_len = hi_edge - marks[-1]
        fall = 0.5 + 0.5 * np.cos(np.pi * np.arange(fall_len) / max(last_half, 1))
        keep[marks[-1] : hi_edge] = np.minimum(keep[marks[-1] : hi_edge], 1 - fall)
        keep[marks[0] : marks[-1]] = 0.0

        t = float(marks[0])
        while t <= marks[-1]:
            k = int(np.clip(np.searchsorted(marks_a, t), 0, len(marks) - 1))
            if k > 0 and abs(marks_a[k - 1] - t) < abs(marks_a[k] - t):
                k -= 1
            f_in = f0_at(t)
            f_out = target(t, f_in)
            period = periods[k]
            half = max(2, int(period))
            lo = marks[k] - half
            grain = np.zeros(2 * half)
            src_lo, src_hi = max(0, lo), min(n, marks[k] + half)
            grain[src_lo - lo : src_hi - lo] = x[src_lo:src_hi]
            grain *= np.hanning(2 * half + 1)[:-1]
            grain *= (sr / f_out) / period
            dst = int(round(t)) - half
            d0, d1 = max(0, dst), min(len(ola), dst + 2 * half)
            if d1 > d0:
                ola[d0:d1] += grain[d0 - dst : d1 - dst]
            t += sr / f_out
    return x * keep + ola[:n]
