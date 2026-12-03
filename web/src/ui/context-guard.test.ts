import { describe, expect, it, vi } from 'vitest';
import { watchGraphicsContext } from './context-guard';

describe('graphics context guard', () => {
  it('shows a message while the context is lost and clears it when it is back', () => {
    const canvas = new EventTarget();
    const stage = { setError: vi.fn(), setReady: vi.fn() };
    watchGraphicsContext(canvas, stage);
    canvas.dispatchEvent(new Event('webglcontextlost'));
    expect(stage.setError).toHaveBeenCalledTimes(1);
    expect(stage.setError.mock.calls[0]![0]).toMatch(/graphics driver/);
    expect(stage.setReady).not.toHaveBeenCalled();
    canvas.dispatchEvent(new Event('webglcontextrestored'));
    expect(stage.setReady).toHaveBeenCalledTimes(1);
  });

  it('stops listening when told to', () => {
    const canvas = new EventTarget();
    const stage = { setError: vi.fn(), setReady: vi.fn() };
    watchGraphicsContext(canvas, stage)();
    canvas.dispatchEvent(new Event('webglcontextlost'));
    expect(stage.setError).not.toHaveBeenCalled();
  });
});
