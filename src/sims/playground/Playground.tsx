import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Btn, LineChart, Panel, Segmented, Slider, Stat, Transport } from '../../platform/ui'
import { useBump, useCanvas, useFrameLoop } from '../../platform/hooks'
import { rng } from '../../platform/rng'
import { FEATURES, makeData, splitData, toFeatures, type Dataset, type Point } from './data'
import { MLP, type Act } from './mlp'

const POS = [233, 163, 90], NEG = [106, 168, 255]
const GRID = 44
const datasets: { value: Dataset; label: string }[] = [
  { value: 'circle', label: 'Circle' }, { value: 'xor', label: 'XOR' }, { value: 'gauss', label: 'Blobs' },
  { value: 'spiral', label: 'Spiral' }, { value: 'line', label: 'Line' },
]
const acts: { value: Act; label: string }[] = [
  { value: 'tanh', label: 'tanh' }, { value: 'relu', label: 'ReLU' }, { value: 'sigmoid', label: 'sigmoid' }, { value: 'linear', label: 'linear' },
]

interface Run { net: MLP; train: Point[]; test: Point[]; trX: number[][]; trY: number[]; teX: number[][]; teY: number[]; epoch: number; lossTr: number[]; lossTe: number[]; order: number[] }

export default function Playground() {
  const [dataset, setDataset] = useState<Dataset>('circle')
  const [noise, setNoise] = useState(0.1)
  const [features, setFeatures] = useState([true, true, false, false, false, false, false])
  const [hidden, setHidden] = useState([4])
  const [act, setAct] = useState<Act>('tanh')
  const [logLr, setLogLr] = useState(-0.7) // lr = 10^logLr
  const [speed, setSpeed] = useState(3)
  const [seed, setSeed] = useState(1)
  const [running, setRunning] = useState(true)
  const bump = useBump()
  const run = useRef<Run | null>(null)
  const heat = useRef<HTMLCanvasElement | null>(null)
  const lr = 10 ** logLr
  const nIn = features.filter(Boolean).length

  const build = useCallback(() => {
    const pts = makeData(dataset, 200, noise, seed * 977)
    const { train, test } = splitData(pts)
    const fx = (p: Point[]) => p.map((q) => toFeatures(q.x, q.y, features))
    const trX = fx(train), trY = train.map((p) => p.label)
    const net = new MLP([nIn, ...hidden, 1], act, seed * 31 + hidden.length)
    run.current = { net, train, test, trX, trY, teX: fx(test), teY: test.map((p) => p.label), epoch: 0, lossTr: [net.loss(trX, trY)], lossTe: [], order: trX.map((_, i) => i) }
    run.current.lossTe.push(net.loss(run.current.teX, run.current.teY))
  }, [dataset, noise, features, hidden, act, seed, nIn])

  const draw = useCallback(() => {
    const r = run.current, c = canvas.current
    if (!r || !c || !c.width) return
    const g = c.getContext('2d')!
    if (!heat.current) { heat.current = document.createElement('canvas'); heat.current.width = heat.current.height = GRID }
    const hg = heat.current.getContext('2d')!, im = hg.createImageData(GRID, GRID)
    for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) {
      const x = ((i + 0.5) / GRID) * 2 - 1, y = 1 - ((j + 0.5) / GRID) * 2
      const p = r.net.predict(toFeatures(x, y, features))
      const k = Math.abs(p - 0.5) * 2 // confidence
      const col = p > 0.5 ? POS : NEG, base = 16 + 6 * (1 - k)
      for (let q = 0; q < 3; q++) im.data[4 * (j * GRID + i) + q] = base + (col[q] - base) * 0.62 * k
      im.data[4 * (j * GRID + i) + 3] = 255
    }
    hg.putImageData(im, 0, 0)
    g.imageSmoothingEnabled = true
    g.drawImage(heat.current, 0, 0, c.width, c.height)
    // faint axes
    g.strokeStyle = 'rgb(255 255 255 / .05)'; g.lineWidth = 1
    g.beginPath(); g.moveTo(c.width / 2, 0); g.lineTo(c.width / 2, c.height); g.moveTo(0, c.height / 2); g.lineTo(c.width, c.height / 2); g.stroke()
    const rad = Math.max(3, c.width / 110)
    const plot = (pts: Point[], test: boolean) => {
      for (const p of pts) {
        const x = ((p.x + 1) / 2) * c.width, y = (1 - (p.y + 1) / 2) * c.height
        g.beginPath(); g.arc(x, y, rad, 0, 7)
        const col = p.label ? POS : NEG
        if (test) { g.strokeStyle = `rgb(${col})`; g.lineWidth = rad * 0.5; g.stroke(); g.fillStyle = 'rgb(9 13 19 / .75)'; g.fill() }
        else { g.fillStyle = `rgb(${col})`; g.fill(); g.strokeStyle = 'rgb(255 255 255 / .85)'; g.lineWidth = 1; g.stroke() }
      }
    }
    plot(r.train, false); plot(r.test, true)
  }, [features])
  const canvas = useCanvas(draw)

  useEffect(() => { build(); draw(); bump() }, [build, draw, bump])

  const train = useCallback((epochs: number) => {
    const r = run.current
    if (!r) return
    const rand = rng(r.epoch + 1)
    for (let e = 0; e < epochs; e++) {
      for (let i = r.order.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [r.order[i], r.order[j]] = [r.order[j], r.order[i]] }
      for (let i = 0; i < r.order.length; i += 10) {
        const idx = r.order.slice(i, i + 10)
        r.net.step(idx.map((k) => r.trX[k]), idx.map((k) => r.trY[k]), lr)
      }
      r.epoch++
    }
    r.lossTr.push(r.net.loss(r.trX, r.trY)); r.lossTe.push(r.net.loss(r.teX, r.teY))
    if (r.lossTr.length > 300) { r.lossTr.shift(); r.lossTe.shift() }
    draw(); bump()
  }, [lr, draw, bump])

  useFrameLoop(() => train(speed), running)

  const r = run.current
  const setLayer = (i: number, n: number) => setHidden(hidden.map((v, k) => (k === i ? Math.max(1, Math.min(8, n)) : v)))
  const toggleFeature = (i: number) => {
    const next = features.map((v, k) => (k === i ? !v : v))
    if (next.some(Boolean)) setFeatures(next)
  }
  const hintLayers = useMemo(() => (hidden.length === 0 ? 'No hidden layers: a single neuron, so only straight boundaries.' : ''), [hidden])

  return (
    <div className="sim">
      <div className="stage">
        <Panel className="flush" title="Decision boundary">
          <canvas ref={canvas} style={{ aspectRatio: '1' }} aria-label="Heat map of the network's predictions over the plane, with training and test points" />
          <div className="row" style={{ padding: '10px 14px' }}>
            <span className="hint"><b style={{ color: 'rgb(233 163 90)' }}>●</b> class A <b style={{ color: 'rgb(106 168 255)' }}>●</b> class B · filled = train, ring = test</span>
          </div>
        </Panel>
        <Transport running={running} onToggle={() => setRunning(!running)}
          onStep={() => { setRunning(false); train(1) }}
          onReset={() => { setSeed((s) => s + 1); setRunning(true) }} />
        <Panel>
          <div className="stats">
            <Stat label="Epoch" value={r?.epoch ?? 0} />
            <Stat label="Train acc" value={r ? (r.net.accuracy(r.trX, r.trY) * 100).toFixed(0) + '%' : '–'} />
            <Stat label="Test acc" value={r ? (r.net.accuracy(r.teX, r.teY) * 100).toFixed(0) + '%' : '–'} />
          </div>
          <LineChart title="Loss (lower is better)" series={[
            { label: 'train', color: '#e9a35a', data: r?.lossTr ?? [] },
            { label: 'test', color: '#6aa8ff', data: r?.lossTe ?? [] },
          ]} />
        </Panel>
      </div>

      <div className="side">
        <Panel title="Data">
          <Segmented label="Dataset" value={dataset} options={datasets} onChange={setDataset} />
          <Slider label="Noise" value={noise} min={0} max={0.5} step={0.05} format={(v) => v.toFixed(2)} onChange={setNoise} />
        </Panel>
        <Panel title="Inputs the network sees">
          <div className="segmented" role="group" aria-label="Input features">
            {FEATURES.map((f, i) => (
              <button key={f.key} type="button" aria-pressed={features[i]} className={features[i] ? 'active' : ''} onClick={() => toggleFeature(i)}>{f.label}</button>
            ))}
          </div>
        </Panel>
        <Panel title="Network">
          {hidden.map((n, i) => (
            <div className="row" key={i}>
              <span className="hint" style={{ flex: 1 }}>Hidden layer {i + 1}</span>
              <Btn aria-label={`Fewer neurons in layer ${i + 1}`} onClick={() => setLayer(i, n - 1)} disabled={n <= 1}>−</Btn>
              <output style={{ minWidth: 60, textAlign: 'center' }}>{n} neuron{n > 1 ? 's' : ''}</output>
              <Btn aria-label={`More neurons in layer ${i + 1}`} onClick={() => setLayer(i, n + 1)} disabled={n >= 8}>+</Btn>
              <Btn aria-label={`Remove layer ${i + 1}`} onClick={() => setHidden(hidden.filter((_, k) => k !== i))}>✕</Btn>
            </div>
          ))}
          <Btn onClick={() => setHidden([...hidden, 4])} disabled={hidden.length >= 4}>+ Add hidden layer</Btn>
          {hintLayers && <p className="hint">{hintLayers}</p>}
          <NetDiagram net={r?.net} labels={FEATURES.filter((_, i) => features[i]).map((f) => f.label)} />
        </Panel>
        <Panel title="Training">
          <Segmented label="Activation" value={act} options={acts} onChange={setAct} />
          <Slider label="Learning rate" value={logLr} min={-3} max={0.5} step={0.1} format={() => lr.toFixed(lr < 0.1 ? 3 : 2)} onChange={setLogLr} />
          <Slider label="Speed (epochs per frame)" value={speed} min={1} max={20} onChange={setSpeed} />
          <Btn onClick={() => { setSeed((s) => s + 1); setRunning(true) }}>🎲 New data and weights</Btn>
        </Panel>
      </div>
    </div>
  )
}

/** Weights as lines: width = magnitude, orange positive, blue negative. */
function NetDiagram({ net, labels }: { net?: MLP; labels: string[] }) {
  if (!net) return null
  const cols = net.sizes.length, W = 300, H = 40 + Math.max(...net.sizes) * 26
  const x = (l: number) => 26 + (l * (W - 52)) / (cols - 1)
  const y = (l: number, i: number) => H / 2 + (i - (net.sizes[l] - 1) / 2) * 26
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Network diagram" style={{ maxHeight: 260 }}>
      {net.W.map((w, l) => Array.from({ length: net.sizes[l + 1] }, (_, j) => Array.from({ length: net.sizes[l] }, (_, i) => {
        const v = w[j * net.sizes[l] + i]
        return <line key={`${l}-${j}-${i}`} x1={x(l)} y1={y(l, i)} x2={x(l + 1)} y2={y(l + 1, j)} stroke={v > 0 ? 'rgb(233 163 90)' : 'rgb(106 168 255)'} strokeWidth={Math.min(4, 0.3 + Math.abs(v) * 1.6)} opacity={0.75} />
      })))}
      {net.sizes.map((n, l) => Array.from({ length: n }, (_, i) => (
        <g key={`${l}-${i}`}>
          <circle cx={x(l)} cy={y(l, i)} r={7} fill="#0c121a" stroke="#486073" />
          {l === 0 && <text x={x(l) - 11} y={y(l, i) + 4} textAnchor="end" fontSize="10" fill="#93a5b7">{labels[i]}</text>}
        </g>
      )))}
    </svg>
  )
}
