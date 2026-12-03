/** Hex math on axial coordinates (q, r), pointy-top, tile width 1 (matches the Kenney Hexagon Kit). */
export interface Hex {
  q: number
  r: number
}

const ROW = Math.sqrt(3) / 2 // distance between hex rows when the tile width is 1

export function hexToWorld({ q, r }: Hex): { x: number; z: number } {
  return { x: q + r / 2, z: r * ROW }
}

export function hexDistance(a: Hex, b: Hex): number {
  const dq = a.q - b.q
  const dr = a.r - b.r
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2
}

/** All hexes within `radius` of `center`, center included. */
export function hexesInRadius(center: Hex, radius: number): Hex[] {
  const out: Hex[] = []
  for (let dq = -radius; dq <= radius; dq++) {
    for (let dr = Math.max(-radius, -dq - radius); dr <= Math.min(radius, -dq + radius); dr++) {
      out.push({ q: center.q + dq, r: center.r + dr })
    }
  }
  return out
}
