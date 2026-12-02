import { describe, expect, it } from 'vitest';
import { equipmentControlsFor } from './equipment-controls';

describe('equipment controls', () => {
  it('gives the water cycle showcase Sun, Rain, Cycle and Reset', () => {
    expect(equipmentControlsFor('water_cycle-showcase').map((c) => c.label)).toEqual(['Sun', 'Rain', 'Cycle', 'Reset']);
    expect(equipmentControlsFor('water_cycle-showcase').map((c) => c.mode)).toEqual(['sun', 'rain', 'all', 'reset']);
  });

  it('shows nothing for plain equipment, other water cycle variants or no item', () => {
    expect(equipmentControlsFor('beaker-250ml-water-f80-grad')).toEqual([]);
    expect(equipmentControlsFor('water_cycle-alpine')).toEqual([]);
    expect(equipmentControlsFor(undefined)).toEqual([]);
    expect(equipmentControlsFor('__proto__')).toEqual([]);
  });
});
