/** Shared mutable environment state - updated by Lighting each frame, read by materials. */
export const environment = {
  /** 0 = full day, 1 = full night */
  night: 0,
  /** sun elevation factor 0..1 */
  sun: 1,
}

export function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t
}
