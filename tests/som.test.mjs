import { SOM, sample } from '../src/sims/som/som.ts'
import { rng } from '../src/platform/rng.ts'
import assert from 'node:assert/strict'
import test from 'node:test'

const train = (shape, steps, seed = 3, g = 10) => {
  const rand = rng(seed + 100), m = new SOM(g, g, seed)
  const pts = Array.from({ length: 300 }, () => sample(shape, rand))
  const before = m.quantError(pts)
  for (let i = 0; i < steps; i++) m.train(...sample(shape, rand))
  return { m, pts, before }
}

test('training reduces quantization error and unfolds the map on a square', () => {
  const { m, pts, before } = train('square', 6000)
  const after = m.quantError(pts)
  assert.ok(after < before * 0.5, `QE ${before.toFixed(3)} -> ${after.toFixed(3)}`)
  assert.ok(m.topoError(pts) < 0.2, 'topographic error ' + m.topoError(pts))
  const xs = Array.from({ length: 100 }, (_, k) => m.w[2 * k]), ys = Array.from({ length: 100 }, (_, k) => m.w[2 * k + 1])
  assert.ok(Math.min(...xs) < 0.15 && Math.max(...xs) > 0.85 && Math.min(...ys) < 0.15 && Math.max(...ys) > 0.85, 'map spans the square')
})

test('the map follows a ring: no unit stays in the hole', () => {
  const { m } = train('ring', 8000)
  const inHole = Array.from({ length: 100 }, (_, k) => Math.hypot(m.w[2 * k] - 0.5, m.w[2 * k + 1] - 0.5)).filter((d) => d < 0.12).length
  assert.ok(inHole <= 3, `${inHole} units in the hole`)
})

test('deterministic for a given seed and finite', () => {
  const a = train('blobs', 1500).m.w, b = train('blobs', 1500).m.w
  assert.deepEqual(Array.from(a), Array.from(b))
  assert.ok(a.every(Number.isFinite))
})

test('schedules anneal toward their floors', () => {
  const m = new SOM(6, 6, 1, 0.5, 5)
  const s0 = m.sigma, l0 = m.lr
  m.t = 50000
  assert.ok(m.sigma < s0 && m.sigma >= 0.9 && m.lr < l0 && m.lr >= 0.5 * 0.25 - 1e-9)
})
