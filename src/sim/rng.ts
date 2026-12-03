/** Seeded randomness: the same string always gives the same numbers. Pure, no DOM. */
export function hashString(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

/** A generator with its whole state exposed as one 32-bit number, so a save can freeze and restore it. */
export type Rng = (() => number) & { state: number }

/** mulberry32: small, fast, good enough for a game. Returns a function giving floats in [0, 1). */
export function makeRng(seed: string | number): Rng {
  let a = typeof seed === 'string' ? hashString(seed) : seed >>> 0
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return Object.defineProperty(next, 'state', { get: () => a, set: (v: number) => void (a = v >>> 0) }) as Rng
}

/** Smooth value noise in [0, 1) on a 2D lattice, summed over two octaves. */
export function makeNoise(seed: string) {
  const s = hashString(seed)
  const lattice = (x: number, y: number) => makeRng(s ^ Math.imul(x, 374761393) ^ Math.imul(y, 668265263))()
  const smooth = (t: number) => t * t * (3 - 2 * t)
  const octave = (x: number, y: number) => {
    const x0 = Math.floor(x), y0 = Math.floor(y)
    const tx = smooth(x - x0), ty = smooth(y - y0)
    const top = lattice(x0, y0) * (1 - tx) + lattice(x0 + 1, y0) * tx
    const bot = lattice(x0, y0 + 1) * (1 - tx) + lattice(x0 + 1, y0 + 1) * tx
    return top * (1 - ty) + bot * ty
  }
  return (x: number, y: number) => (octave(x, y) * 2 + octave(x * 2.1, y * 2.1)) / 3
}
