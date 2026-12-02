/** Longest frame time that still counts as real time. A longer gap (hidden tab, debugger) is a stall, not animation time. */
export const WALL_DT_MAX = 5;

/** Frame time for things that last a fixed wall-clock time: board wipes, camera moves, her walk. */
export const wallClockDt = (raw: number): number => Math.min(Math.max(raw, 0), WALL_DT_MAX);
