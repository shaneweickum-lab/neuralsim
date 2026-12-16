import { gauss, rng } from '../../platform/rng.ts'

export type Shape = 'square' | 'ring' | 'blobs'

export function sample(shape: Shape, rand: () => number): [number, number] {
  if (shape === 'square') return [0.06 + rand() * 0.88, 0.06 + rand() * 0.88]
  if (shape === 'ring') {
    const r = 0.26 + rand() * 0.16, a = rand() * 2 * Math.PI
    return [0.5 + r * Math.cos(a), 0.5 + r * Math.sin(a)]
  }
  const c = [[0.22, 0.25], [0.78, 0.3], [0.5, 0.78]][Math.floor(rand() * 3)]
  return [c[0] + gauss(rand) * 0.06, c[1] + gauss(rand) * 0.06]
}

/** Kohonen self-organizing map on a gx × gy grid of 2-D weight vectors.
 *  Learning rate and neighborhood radius anneal toward floors as `t` grows. */
export class SOM {
  gx: number
  gy: number
  w: Float64Array
  t = 0
  lr0: number
  sigma0: number
  constructor(gx: number, gy: number, seed: number, lr0 = 0.4, sigma0 = 4) {
    this.gx = gx; this.gy = gy; this.lr0 = lr0; this.sigma0 = sigma0
    const rand = rng(seed)
    this.w = Float64Array.from({ length: gx * gy * 2 }, () => 0.3 + rand() * 0.4)
  }
  get lr() { return this.lr0 * (0.25 + 0.75 * Math.exp(-this.t / 2500)) }
  get sigma() { return Math.max(0.9, this.sigma0 * Math.exp(-this.t / 1800)) }

  bmu(x: number, y: number, skip = -1) {
    let best = -1, bd = Infinity
    for (let k = 0; k < this.gx * this.gy; k++) {
      if (k === skip) continue
      const dx = this.w[2 * k] - x, dy = this.w[2 * k + 1] - y, d = dx * dx + dy * dy
      if (d < bd) { bd = d; best = k }
    }
    return best
  }
  train(x: number, y: number) {
    const b = this.bmu(x, y), bx = b % this.gx, by = Math.floor(b / this.gx)
    const lr = this.lr, s2 = 2 * this.sigma * this.sigma
    for (let k = 0; k < this.gx * this.gy; k++) {
      const dx = (k % this.gx) - bx, dy = Math.floor(k / this.gx) - by
      const h = Math.exp(-(dx * dx + dy * dy) / s2)
      if (h < 1e-3) continue
      this.w[2 * k] += lr * h * (x - this.w[2 * k])
      this.w[2 * k + 1] += lr * h * (y - this.w[2 * k + 1])
    }
    this.t++
    return b
  }
  /** Mean distance from each sample to its best-matching unit. */
  quantError(pts: [number, number][]) {
    let s = 0
    for (const [x, y] of pts) { const b = this.bmu(x, y); s += Math.hypot(this.w[2 * b] - x, this.w[2 * b + 1] - y) }
    return s / Math.max(1, pts.length)
  }
  /** Fraction of samples whose two best units are not grid neighbors (lower = better folded). */
  topoError(pts: [number, number][]) {
    let bad = 0
    for (const [x, y] of pts) {
      const a = this.bmu(x, y), b = this.bmu(x, y, a)
      if (Math.max(Math.abs((a % this.gx) - (b % this.gx)), Math.abs(Math.floor(a / this.gx) - Math.floor(b / this.gx))) > 1) bad++
    }
    return bad / Math.max(1, pts.length)
  }
}
