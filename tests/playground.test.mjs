import { MLP } from '../src/sims/playground/mlp.ts'
import { makeData, splitData, toFeatures } from '../src/sims/playground/data.ts'
import assert from 'node:assert/strict'
import test from 'node:test'

const feats = (pts, on = [true, true, false, false, false, false, false]) => pts.map((p) => toFeatures(p.x, p.y, on))

test('backprop gradients match numerical gradients', () => {
  for (const act of ['tanh', 'sigmoid', 'linear']) {
    const net = new MLP([2, 4, 3, 1], act, 7)
    const pts = makeData('xor', 12, 0.1, 3)
    const xs = feats(pts), ys = pts.map((p) => p.label)
    const { gW, gB } = net.grads(xs, ys)
    const eps = 1e-5
    for (const [params, grad] of [[net.W, gW], [net.B, gB]]) {
      for (let l = 0; l < params.length; l++) {
        for (let i = 0; i < params[l].length; i++) {
          const v = params[l][i]
          params[l][i] = v + eps; const hi = net.loss(xs, ys)
          params[l][i] = v - eps; const lo = net.loss(xs, ys)
          params[l][i] = v
          const num = (hi - lo) / (2 * eps)
          assert.ok(Math.abs(num - grad[l][i]) < 1e-6, `${act} layer ${l} idx ${i}: numeric ${num} vs backprop ${grad[l][i]}`)
        }
      }
    }
  }
})

function train(kind, sizes, on, epochs, lr, act = 'tanh') {
  const pts = makeData(kind, 200, 0.05, 11)
  const xs = feats(pts, on), ys = pts.map((p) => p.label)
  const net = new MLP(sizes, act, 5)
  for (let e = 0; e < epochs; e++) for (let i = 0; i < xs.length; i += 10) net.step(xs.slice(i, i + 10), ys.slice(i, i + 10), lr)
  return { net, xs, ys }
}

test('a single neuron learns a linearly separable set', () => {
  const { net, xs, ys } = train('line', [2, 1], [true, true, false, false, false, false, false], 200, 0.3)
  assert.ok(net.accuracy(xs, ys) > 0.95)
})

test('a single neuron cannot solve circle but a hidden layer can', () => {
  const on = [true, true, false, false, false, false, false]
  const flat = train('circle', [2, 1], on, 200, 0.2)
  assert.ok(flat.net.accuracy(flat.xs, flat.ys) < 0.8)
  const deep = train('circle', [2, 6, 1], on, 600, 0.3)
  assert.ok(deep.net.accuracy(deep.xs, deep.ys) > 0.93, 'accuracy ' + deep.net.accuracy(deep.xs, deep.ys))
})

test('hidden layer solves xor', () => {
  const { net, xs, ys } = train('xor', [2, 6, 1], [true, true, false, false, false, false, false], 600, 0.3)
  assert.ok(net.accuracy(xs, ys) > 0.93, 'accuracy ' + net.accuracy(xs, ys))
})

test('feature engineering: x*y alone separates xor', () => {
  const { net, xs, ys } = train('xor', [1, 1], [false, false, false, false, true, false, false], 200, 0.5)
  assert.ok(net.accuracy(xs, ys) > 0.97)
})

test('datasets are deterministic, balanced and in bounds', () => {
  for (const k of ['circle', 'xor', 'gauss', 'spiral', 'line']) {
    const a = makeData(k, 100, 0.2, 9), b = makeData(k, 100, 0.2, 9)
    assert.deepEqual(a, b)
    assert.ok(a.every((p) => Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1))
    const pos = a.filter((p) => p.label).length
    assert.ok(pos > 25 && pos < 75, `${k} balance ${pos}`)
  }
})

test('train and test splits both contain both classes, in similar proportion', () => {
  for (const k of ['circle', 'xor', 'gauss', 'spiral', 'line']) {
    const { train, test } = splitData(makeData(k, 200, 0.1, 977))
    for (const [name, set] of [['train', train], ['test', test]]) {
      const pos = set.filter((p) => p.label).length / set.length
      assert.ok(pos > 0.3 && pos < 0.7, `${k} ${name} split is ${Math.round(pos * 100)}% class A`)
    }
  }
})
