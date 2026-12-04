// RS-8: how much the scene may ask of the device at the start. Pure, the numbers come from `navigator` and `matchMedia`.
// The adaptive steps in `quality.ts` still run from this starting point, in both directions.

export interface DeviceInfo {
  width: number;
  height: number;
  /** `matchMedia('(pointer: coarse)')`. */
  coarsePointer: boolean;
  /** `navigator.deviceMemory` in GB. Undefined in Safari and Firefox. */
  deviceMemory?: number;
  /** `navigator.hardwareConcurrency`. */
  cores?: number;
  devicePixelRatio: number;
}

export type ProfileName = 'low' | 'standard';

export interface DeviceProfile {
  name: ProfileName;
  /** Why it is `low`, for the status block and the tests. Empty for `standard`. */
  reason: string;
  /** Pixel ratio the first frame renders at. */
  startPixelRatio: number;
  /** Highest ratio the adaptive step may climb back to. */
  maxPixelRatio: number;
  /** Feature level to start at, see `TIER_NAMES`: 0 everything on, 3 no AO, no bloom, 1024 shadows. */
  startLevel: number;
}

export const LOW_START_RATIO = 1.5;
export const LOW_START_LEVEL = 3;
const STANDARD_MAX_RATIO = 2;
// Tablets at or under these are treated as low power. Phones are low power whatever they report.
const LOW_MEMORY_GB = 4;
const LOW_CORES = 4;
const PHONE_SHORT_SIDE = 500;

export function profileFor(d: DeviceInfo): DeviceProfile {
  const dpr = Number.isFinite(d.devicePixelRatio) && d.devicePixelRatio > 0 ? d.devicePixelRatio : 1;
  const shortSide = Math.min(d.width, d.height);
  const phone = shortSide < PHONE_SHORT_SIDE && d.coarsePointer;
  const weakTablet =
    d.coarsePointer && ((d.deviceMemory !== undefined && d.deviceMemory <= LOW_MEMORY_GB) || (d.cores !== undefined && d.cores <= LOW_CORES));
  if (phone || weakTablet) {
    return {
      name: 'low',
      reason: phone ? 'phone' : 'low-power tablet',
      startPixelRatio: Math.min(dpr, LOW_START_RATIO),
      maxPixelRatio: Math.min(dpr, STANDARD_MAX_RATIO),
      startLevel: LOW_START_LEVEL,
    };
  }
  const max = Math.min(dpr, STANDARD_MAX_RATIO);
  return { name: 'standard', reason: '', startPixelRatio: max, maxPixelRatio: max, startLevel: 0 };
}

/** Reads the running browser. */
export function readDevice(win: Window = window): DeviceInfo {
  const nav = win.navigator as Navigator & { deviceMemory?: number };
  return {
    width: win.innerWidth,
    height: win.innerHeight,
    coarsePointer: win.matchMedia?.('(pointer: coarse)').matches ?? false,
    deviceMemory: nav.deviceMemory,
    cores: nav.hardwareConcurrency,
    devicePixelRatio: win.devicePixelRatio || 1,
  };
}
