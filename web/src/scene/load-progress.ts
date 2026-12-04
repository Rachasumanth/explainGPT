// Progress of the start-up download (RS-10). The classroom and the teacher are most of the bytes, so each file reports as a
// share of its own size and the files are weighted by how much of the wait they are. Pure, so it can be tested.

export interface LoadProgress {
  /** Bytes of one file as the loader reports them. A missing total counts as no progress until the file is done. */
  report(file: string, loaded: number, total: number): void;
  done(file: string): void;
  fraction(): number;
}

export function createLoadProgress(weights: Record<string, number>, onChange: (fraction: number) => void): LoadProgress {
  const sum = Object.values(weights).reduce((a, b) => a + b, 0) || 1;
  const frac = new Map<string, number>();
  let last = -1;
  const total = () => {
    let t = 0;
    for (const [file, w] of Object.entries(weights)) t += w * (frac.get(file) ?? 0);
    return Math.min(1, t / sum);
  };
  const emit = () => {
    const f = total();
    // Never goes backwards, and a change under half a percent is not worth a repaint.
    if (f > last + 0.005 || (f === 1 && last !== 1)) {
      last = f;
      onChange(f);
    }
  };
  return {
    report(file, loaded, size) {
      if (!(file in weights) || !(size > 0)) return;
      const next = Math.min(0.99, Math.max(0, loaded / size));
      if (next > (frac.get(file) ?? 0)) frac.set(file, next);
      emit();
    },
    done(file) {
      if (!(file in weights)) return;
      frac.set(file, 1);
      emit();
    },
    fraction: total,
  };
}
