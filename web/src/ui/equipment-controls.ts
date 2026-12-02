import type { IconName } from './icons';

export interface EquipmentControl {
  label: string;
  icon: IconName;
  /** Argument of `equipment.waterCycle`. */
  mode: 'sun' | 'rain' | 'all' | 'reset';
}

// Items whose diorama has its own buttons. The pill shows while one of them is on the table (UI-16).
const CONTROLS: Record<string, readonly EquipmentControl[]> = {
  'water_cycle-showcase': [
    { label: 'Sun', icon: 'sun', mode: 'sun' },
    { label: 'Rain', icon: 'rain', mode: 'rain' },
    { label: 'Cycle', icon: 'cycle', mode: 'all' },
    { label: 'Reset', icon: 'reset', mode: 'reset' },
  ],
};

export function equipmentControlsFor(entryId: string | undefined): readonly EquipmentControl[] {
  return entryId && Object.hasOwn(CONTROLS, entryId) ? CONTROLS[entryId]! : [];
}
