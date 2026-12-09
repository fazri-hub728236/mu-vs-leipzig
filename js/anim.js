// anim.js — pure helpers for time-driven motion.
// Everything here is a function of its arguments: no clock, no Math.random.

export const TAU = Math.PI * 2;

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const invLerp = (a, b, x) => (b === a ? 0 : (x - a) / (b - a));
export const remap = (x, a, b, c, d) => lerp(c, d, clamp(invLerp(a, b, x)));
export const smooth = (x) => x * x * (3 - 2 * x);

export const ease = {
  in: (x) => x * x * x,
  out: (x) => 1 - (1 - x) ** 3,
  inOut: (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2),
  back: (x) => 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2,
  elastic: (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 2 ** (-9 * x) * Math.sin((x * 10 - 0.75) * (TAU / 3)) + 1),
};

/** 0..1 ramp between t0 and t1 with an ease. */
export const ramp = (t, t0, t1, fn = ease.inOut) => fn(clamp(invLerp(t0, t1, t)));

/** Deterministic hash of an integer (and an optional salt) to [0, 1). */
export function hash(n, salt = 0) {
  let h = (Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(salt | 0, 0xc2b2ae35)) >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b) >>> 0;
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Seeded PRNG (mulberry32). Call once at build time, never per frame. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth 1D value noise in [-1, 1], continuous in t. */
export function noise(t, seed = 0) {
  const i = Math.floor(t);
  const f = t - i;
  const a = hash(i, seed) * 2 - 1;
  const b = hash(i + 1, seed) * 2 - 1;
  return lerp(a, b, smooth(f));
}

/** Blink amount 0..1 (1 = shut) at time t. Blinks every 2.6–4.6 s, 0.16 s long. */
export function blink(t, seed = 0) {
  const period = 2.6 + hash(seed, 7) * 2.0;
  const k = Math.floor((t + hash(seed, 3) * period) / period);
  const start = k * period - hash(seed, 3) * period + hash(k, seed) * 0.8;
  const x = (t - start) / 0.16;
  if (x < 0 || x > 1) return 0;
  return Math.sin(Math.PI * x);
}

/** Small eye darts: {x, y} held for ~0.5–1.2 s at a time. */
export function saccade(t, seed = 0, amp = 1) {
  const slot = Math.floor(t * 1.3 + hash(seed, 11));
  const k = clamp((t * 1.3 + hash(seed, 11) - slot) * 8);
  const px = hash(slot - 1, seed) - 0.5, py = hash(slot - 1, seed + 1) - 0.5;
  const nx = hash(slot, seed) - 0.5, ny = hash(slot, seed + 1) - 0.5;
  return { x: lerp(px, nx, k) * 0.35 * amp, y: lerp(py, ny, k) * 0.2 * amp };
}

/** Piecewise keys [[t, value], ...] with easing between them. */
export function keyed(t, keys, fn = ease.inOut) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i][0]) {
      const [t0, v0] = keys[i - 1];
      const [t1, v1] = keys[i];
      return lerp(v0, v1, fn(clamp(invLerp(t0, t1, t))));
    }
  }
  return keys[keys.length - 1][1];
}

/** Bounce of a looping hop: 0 on the ground, 1 at the top. */
export const hop = (t, rate = 2, phase = 0) => Math.abs(Math.sin(Math.PI * (t * rate + phase)));
