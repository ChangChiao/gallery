export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export const lerp = (a, b, t) => (1 - t) * a + t * b;
/** Wraps an angle to -PI..PI. */
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** Share of the remaining distance to cover in dt seconds, independent of frame rate. */
export const ease = (dt, rate) => 1 - Math.exp(-dt * rate);
