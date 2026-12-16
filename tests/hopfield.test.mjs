import { Hopfield, PRESETS, corrupt, settle, N } from '../src/sims/hopfield/hopfield.ts'
import { rng } from '../src/platform/rng.ts'
import assert from 'node:assert/strict'
import test from 'node:test'

test('presets are distinct, mixed-sign 100-cell patterns', () => {
  const names = Object.keys(PRESETS)
  assert.equal(names.length, 6)
  for (const k of names) {
    assert.equal(PRESETS[k].length, N)
    const on = PRESETS[k].filter((v) => v > 0).length
    assert.ok(on > 15 && on < 70, `${k} has ${on} active cells`)
  }
})

test('recalls stored patterns from 15% corruption', () => {
  const h = new Hopfield(), rand = rng(1)
  const keys = ['X', 'O', '+']
  for (const k of keys) h.store(PRESETS[k])
  let ok = 0, total = 0
  for (const k of keys) for (let t = 0; t < 10; t++) {
    const s = corrupt(PRESETS[k], 0.15, rand)
    settle(h, s, rand)
    total++
    if (s.every((v, i) => v === PRESETS[k][i])) ok++
  }
  assert.ok(ok / total >= 0.9, `recalled ${ok}/${total}`)
})

test('energy never increases under asynchronous updates', () => {
  const h = new Hopfield(), rand = rng(5)
  for (const k of ['X', 'O', 'Z', 'H']) h.store(PRESETS[k])
  const s = corrupt(PRESETS.X, 0.4, rand)
  let e = h.energy(s)
  for (let step = 0; step < 2000; step++) {
    h.update(s, Math.floor(rand() * N))
    const next = h.energy(s)
    assert.ok(next <= e + 1e-9, `energy rose ${e} -> ${next}`)
    e = next
  }
})

test('stored patterns are fixed points while under capacity; overload destroys them', () => {
  const h = new Hopfield()
  for (const k of ['X', 'O', '+']) h.store(PRESETS[k])
  for (const k of ['X', 'O', '+']) assert.ok(h.isStable(PRESETS[k]))
  const rand = rng(9), big = new Hopfield()
  const pats = Array.from({ length: 40 }, () => Int8Array.from({ length: N }, () => (rand() < 0.5 ? -1 : 1)))
  for (const p of pats) big.store(p)
  const stable = pats.filter((p) => big.isStable(p)).length
  assert.ok(stable < 20, `${stable}/40 random patterns still stable past capacity`)
})

test('settle terminates and reports convergence', () => {
  const h = new Hopfield(), rand = rng(2)
  h.store(PRESETS.O)
  const s = corrupt(PRESETS.O, 0.3, rand)
  assert.ok(settle(h, s, rand) < 50)
  assert.ok(h.isStable(s))
})
