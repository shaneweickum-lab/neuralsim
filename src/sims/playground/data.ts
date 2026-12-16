import { gauss, rng } from '../../platform/rng.ts'

export type Dataset = 'circle' | 'xor' | 'gauss' | 'spiral' | 'line'
export interface Point { x: number; y: number; label: 0 | 1 }

/** n points in [-1, 1]². `noise` (0..0.5) jitters positions. Deterministic for a given seed. */
export function makeData(kind: Dataset, n: number, noise: number, seed: number): Point[] {
  const rand = rng(seed)
  const jit = () => gauss(rand) * noise * 0.4
  const pts: Point[] = []
  while (pts.length < n) {
    const i = pts.length
    let x = 0, y = 0, label: 0 | 1 = 0
    switch (kind) {
      case 'circle': {
        label = (i % 2) as 0 | 1
        const r = label ? rand() * 0.4 : 0.62 + rand() * 0.33
        const t = rand() * 2 * Math.PI
        x = r * Math.cos(t); y = r * Math.sin(t)
        break
      }
      case 'xor': {
        x = rand() * 2 - 1; y = rand() * 2 - 1
        if (Math.abs(x) < 0.08 || Math.abs(y) < 0.08) continue
        label = x * y > 0 ? 1 : 0
        break
      }
      case 'gauss': {
        label = (i % 2) as 0 | 1
        const c = label ? 0.5 : -0.5
        x = c + gauss(rand) * 0.22; y = c + gauss(rand) * 0.22
        break
      }
      case 'spiral': {
        label = (i % 2) as 0 | 1
        const t = 0.12 + rand() * 0.88
        const a = t * 3.5 * Math.PI + label * Math.PI
        x = t * 0.95 * Math.cos(a); y = t * 0.95 * Math.sin(a)
        break
      }
      case 'line': {
        x = rand() * 2 - 1; y = rand() * 2 - 1
        if (Math.abs(x + y) < 0.15) continue
        label = x + y > 0 ? 1 : 0
        break
      }
    }
    if (kind !== 'xor' && kind !== 'line') { x += jit(); y += jit() } else { x += jit() * 0.5; y += jit() * 0.5 }
    pts.push({ x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y)), label })
  }
  // Shuffle so generation order (which can alternate labels) never leaks into a split.
  for (let i = pts.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [pts[i], pts[j]] = [pts[j], pts[i]] }
  return pts
}

/** 50/50 train/test split. */
export function splitData(pts: Point[]) {
  return { train: pts.filter((_, i) => i % 2 === 0), test: pts.filter((_, i) => i % 2 === 1) }
}

export const FEATURES = [
  { key: 'x', label: 'x', fn: (x: number) => x },
  { key: 'y', label: 'y', fn: (_x: number, y: number) => y },
  { key: 'x2', label: 'x²', fn: (x: number) => x * x },
  { key: 'y2', label: 'y²', fn: (_x: number, y: number) => y * y },
  { key: 'xy', label: 'xy', fn: (x: number, y: number) => x * y },
  { key: 'sx', label: 'sin 3x', fn: (x: number) => Math.sin(3 * x) },
  { key: 'sy', label: 'sin 3y', fn: (_x: number, y: number) => Math.sin(3 * y) },
] as const

export const toFeatures = (x: number, y: number, on: boolean[]) =>
  FEATURES.flatMap((f, i) => (on[i] ? [f.fn(x, y)] : []))
