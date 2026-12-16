import { gauss, rng } from '../../platform/rng.ts'

export type Act = 'tanh' | 'relu' | 'sigmoid' | 'linear'

const f: Record<Act, (x: number) => number> = {
  tanh: Math.tanh,
  relu: (x) => (x > 0 ? x : 0),
  sigmoid: (x) => 1 / (1 + Math.exp(-x)),
  linear: (x) => x,
}
// Derivatives written in terms of the activation's output y = f(z).
const df: Record<Act, (y: number) => number> = {
  tanh: (y) => 1 - y * y,
  relu: (y) => (y > 0 ? 1 : 0),
  sigmoid: (y) => y * (1 - y),
  linear: () => 1,
}
const sigmoid = f.sigmoid

/** Fully connected binary classifier: hidden layers use `act`, the single output is a sigmoid
 *  trained with binary cross-entropy. sizes = [inputs, ...hidden, 1]. Weight layout: W[l][j*in + i]. */
export class MLP {
  W: Float64Array[] = []
  B: Float64Array[] = []
  sizes: number[]
  act: Act
  constructor(sizes: number[], act: Act, seed: number) {
    this.sizes = sizes
    this.act = act
    const rand = rng(seed)
    for (let l = 1; l < sizes.length; l++) {
      const nin = sizes[l - 1], nout = sizes[l]
      const scale = Math.sqrt((act === 'relu' ? 2 : 1) / nin)
      this.W.push(Float64Array.from({ length: nin * nout }, () => gauss(rand) * scale))
      this.B.push(new Float64Array(nout))
    }
  }

  /** Returns every layer's activations (index 0 is the input). Last entry is [p]. */
  activations(x: ArrayLike<number>): number[][] {
    const a: number[][] = [Array.from(x)]
    const L = this.W.length
    for (let l = 0; l < L; l++) {
      const nin = this.sizes[l], nout = this.sizes[l + 1], w = this.W[l], b = this.B[l], prev = a[l]
      const g = l === L - 1 ? sigmoid : f[this.act]
      const out = new Array<number>(nout)
      for (let j = 0; j < nout; j++) {
        let s = b[j]
        for (let i = 0; i < nin; i++) s += w[j * nin + i] * prev[i]
        out[j] = g(s)
      }
      a.push(out)
    }
    return a
  }

  predict(x: ArrayLike<number>): number {
    const a = this.activations(x)
    return a[a.length - 1][0]
  }

  loss(xs: ArrayLike<number>[], ys: number[]): number {
    let s = 0
    for (let n = 0; n < xs.length; n++) {
      const p = Math.min(1 - 1e-7, Math.max(1e-7, this.predict(xs[n])))
      s -= ys[n] ? Math.log(p) : Math.log(1 - p)
    }
    return s / Math.max(1, xs.length)
  }

  accuracy(xs: ArrayLike<number>[], ys: number[]): number {
    let ok = 0
    for (let n = 0; n < xs.length; n++) ok += this.predict(xs[n]) > 0.5 === !!ys[n] ? 1 : 0
    return ok / Math.max(1, xs.length)
  }

  /** Mean gradient of the BCE loss over a batch (backpropagation). */
  grads(xs: ArrayLike<number>[], ys: number[]) {
    const L = this.W.length
    const gW = this.W.map((w) => new Float64Array(w.length))
    const gB = this.B.map((b) => new Float64Array(b.length))
    for (let n = 0; n < xs.length; n++) {
      const a = this.activations(xs[n])
      // For sigmoid + cross-entropy the output error simplifies to (p - y).
      let delta = [a[L][0] - ys[n]]
      for (let l = L - 1; l >= 0; l--) {
        const nin = this.sizes[l], nout = this.sizes[l + 1], w = this.W[l]
        for (let j = 0; j < nout; j++) {
          gB[l][j] += delta[j]
          for (let i = 0; i < nin; i++) gW[l][j * nin + i] += delta[j] * a[l][i]
        }
        if (l > 0) {
          const back = new Array<number>(nin).fill(0)
          for (let i = 0; i < nin; i++) {
            let s = 0
            for (let j = 0; j < nout; j++) s += w[j * nin + i] * delta[j]
            back[i] = s * df[this.act](a[l][i])
          }
          delta = back
        }
      }
    }
    const k = 1 / Math.max(1, xs.length)
    for (const g of gW) for (let i = 0; i < g.length; i++) g[i] *= k
    for (const g of gB) for (let i = 0; i < g.length; i++) g[i] *= k
    return { gW, gB }
  }

  /** One SGD step on a minibatch. */
  step(xs: ArrayLike<number>[], ys: number[], lr: number) {
    const { gW, gB } = this.grads(xs, ys)
    for (let l = 0; l < this.W.length; l++) {
      for (let i = 0; i < this.W[l].length; i++) this.W[l][i] -= lr * gW[l][i]
      for (let i = 0; i < this.B[l].length; i++) this.B[l][i] -= lr * gB[l][i]
    }
  }
}
