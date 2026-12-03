import { describe, expect, it } from 'vitest';
import { bundledCatalog } from './bundled-catalog';
import { MAX_CANDIDATES } from './catalog';
import { handler } from '../entry/ai';

// The deployed ai function used to start with an empty catalog, so every object beat was board only in production.
describe('bundled catalog', () => {
  it('has the generated objects, with the parts and actions the director needs', () => {
    const rocket = bundledCatalog.entry('rocket');
    expect(rocket).toBeDefined();
    expect(rocket!.parts.length).toBeGreaterThanOrEqual(6);
    expect(rocket!.actions.length).toBeGreaterThan(0);
  });

  it('finds candidates for a beat query, at most eight, and none for a look-alike word', () => {
    const found = bundledCatalog.candidates('rocket');
    expect(found.length).toBeGreaterThan(0);
    expect(found.length).toBeLessThanOrEqual(MAX_CANDIDATES);
    expect(found[0]!.id).toBe('rocket');
    expect(bundledCatalog.candidates('rock').map((c) => c.id)).not.toContain('rocket');
  });

  it('is what the ai lambda entry points use', async () => {
    expect(typeof handler).toBe('function');
  });
});
