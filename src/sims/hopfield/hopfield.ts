export const SIDE = 10
export const N = SIDE * SIDE

/** Classic Hopfield network: symmetric weights, no self-connections, ±1 neurons,
 *  Hebbian storage, asynchronous updates. Each update can only lower (or keep) the energy. */
export class Hopfield {
  n: number
  w: Float64Array
  memories: Int8Array[] = []
  constructor(n = N) {
    this.n = n
    this.w = new Float64Array(n * n)
  }
  store(p: ArrayLike<number>) {
    const { n, w } = this
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) w[i * n + j] += (p[i] * p[j]) / n
    this.memories.push(Int8Array.from(p))
  }
  clear() {
    this.w.fill(0)
    this.memories = []
  }
  field(s: ArrayLike<number>, i: number) {
    let h = 0
    const row = i * this.n
    for (let j = 0; j < this.n; j++) h += this.w[row + j] * s[j]
    return h
  }
  energy(s: ArrayLike<number>) {
    let e = 0
    for (let i = 0; i < this.n; i++) e -= 0.5 * s[i] * this.field(s, i)
    return e
  }
  /** Update neuron i in place. Returns true if it flipped. */
  update(s: Int8Array, i: number) {
    const h = this.field(s, i)
    const next = h > 0 ? 1 : h < 0 ? -1 : s[i]
    if (next === s[i]) return false
    s[i] = next
    return true
  }
  isStable(s: Int8Array) {
    for (let i = 0; i < this.n; i++) {
      const h = this.field(s, i)
      if ((h > 0 && s[i] < 0) || (h < 0 && s[i] > 0)) return false
    }
    return true
  }
  /** Overlap in [-1, 1] between a state and each stored memory. */
  overlaps(s: ArrayLike<number>) {
    return this.memories.map((m) => {
      let d = 0
      for (let i = 0; i < this.n; i++) d += m[i] * s[i]
      return d / this.n
    })
  }
}

export function corrupt(p: ArrayLike<number>, fraction: number, rand: () => number) {
  const out = Int8Array.from(p)
  const idx = Array.from({ length: out.length }, (_, i) => i)
  for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]] }
  for (let k = 0; k < Math.round(fraction * out.length); k++) out[idx[k]] *= -1
  return out
}

/** Run random-order asynchronous updates until stable (or the sweep limit). */
export function settle(h: Hopfield, s: Int8Array, rand: () => number, maxSweeps = 50) {
  const order = Array.from({ length: h.n }, (_, i) => i)
  for (let sweep = 0; sweep < maxSweeps; sweep++) {
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]] }
    let flips = 0
    for (const i of order) if (h.update(s, i)) flips++
    if (!flips) return sweep
  }
  return maxSweeps
}

const grid = (f: (r: number, c: number) => boolean) =>
  Int8Array.from({ length: N }, (_, k) => (f(Math.floor(k / SIDE), k % SIDE) ? 1 : -1))

/** Built-in shapes so a lesson can start with one tap. */
export const PRESETS: Record<string, Int8Array> = {
  X: grid((r, c) => r === c || r + c === 9 || r === c + 1 || r + 1 === c),
  O: grid((r, c) => { const d = Math.hypot(r - 4.5, c - 4.5); return d >= 3 && d <= 4.4 }),
  '+': grid((r, c) => r === 4 || r === 5 || c === 4 || c === 5),
  Z: grid((r, c) => r <= 1 || r >= 8 || r + c === 9 || r + c === 10),
  H: grid((r, c) => c <= 1 || c >= 8 || r === 4 || r === 5),
  T: grid((r, c) => r <= 1 || c === 4 || c === 5),
}
