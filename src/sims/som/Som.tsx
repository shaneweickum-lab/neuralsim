import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { Btn, LineChart, Panel, Segmented, Slider, Stat, Transport } from '../../platform/ui'
import { pointerFrac, useBump, useCanvas, useFrameLoop } from '../../platform/hooks'
import { rng } from '../../platform/rng'
import { SOM, sample, type Shape } from './som'

type Mode = Shape | 'draw'
const modes: { value: Mode; label: string }[] = [
  { value: 'square', label: 'Square' }, { value: 'ring', label: 'Ring' }, { value: 'blobs', label: 'Blobs' }, { value: 'draw', label: '✎ Draw' },
]
const MAX_DRAWN = 1500

export default function Som() {
  const [mode, setMode] = useState<Mode>('square')
  const [size, setSize] = useState(12)
  const [logLr, setLogLr] = useState(-0.4)
  const [sigma, setSigma] = useState(5)
  const [speed, setSpeed] = useState(12)
  const [seed, setSeed] = useState(1)
  const [running, setRunning] = useState(true)
  const bump = useBump()
  const som = useRef(new SOM(size, size, 1))
  const rand = useRef(rng(99))
  const drawn = useRef<[number, number][]>([])
  const shown = useRef<[number, number][]>([])
  const last = useRef<{ s: [number, number]; b: number } | null>(null)
  const qe = useRef<number[]>([])
  const metrics = useRef({ qe: 0, te: 0 })
  const frames = useRef(0)
  const dragging = useRef(false)

  const refreshShown = useCallback(() => {
    if (mode === 'draw') shown.current = drawn.current.slice(-600)
    else { const r = rng(4321); shown.current = Array.from({ length: 500 }, () => sample(mode, r)) }
  }, [mode])

  const draw = useCallback(() => {
    const c = canvas.current
    if (!c || !c.width) return
    const g = c.getContext('2d')!, m = som.current, W = c.width, px = (v: number) => v * W
    g.fillStyle = '#0c121a'; g.fillRect(0, 0, W, c.height)
    g.fillStyle = '#37495b'
    const r = Math.max(1.5, W / 260)
    for (const [x, y] of shown.current) { g.beginPath(); g.arc(px(x), px(y), r, 0, 7); g.fill() }
    g.lineWidth = Math.max(1, W / 420); g.strokeStyle = 'rgb(200 215 230 / .55)'
    g.beginPath()
    for (let j = 0; j < m.gy; j++) for (let i = 0; i < m.gx; i++) {
      const k = j * m.gx + i
      if (i + 1 < m.gx) { g.moveTo(px(m.w[2 * k]), px(m.w[2 * k + 1])); g.lineTo(px(m.w[2 * k + 2]), px(m.w[2 * k + 3])) }
      if (j + 1 < m.gy) { const q = k + m.gx; g.moveTo(px(m.w[2 * k]), px(m.w[2 * k + 1])); g.lineTo(px(m.w[2 * q]), px(m.w[2 * q + 1])) }
    }
    g.stroke()
    // node colors follow grid position, so tangles and folds are easy to see
    for (let k = 0; k < m.gx * m.gy; k++) {
      g.fillStyle = `hsl(${((k % m.gx) / m.gx) * 300} 75% ${45 + 25 * Math.floor(k / m.gx) / m.gy}%)`
      g.beginPath(); g.arc(px(m.w[2 * k]), px(m.w[2 * k + 1]), r * 1.9, 0, 7); g.fill()
    }
    const l = last.current
    if (l) {
      g.strokeStyle = '#fff'; g.lineWidth = Math.max(1.5, W / 300)
      g.beginPath(); g.arc(px(l.s[0]), px(l.s[1]), r * 3, 0, 7); g.moveTo(px(l.s[0]), px(l.s[1])); g.lineTo(px(m.w[2 * l.b]), px(m.w[2 * l.b + 1])); g.stroke()
    }
  }, [])
  const canvas = useCanvas(draw)

  // rebuild the map when the grid size, data set or seed changes
  useEffect(() => {
    som.current = new SOM(size, size, seed * 17 + size, 10 ** logLr, sigma)
    qe.current = []; last.current = null; frames.current = 0
    refreshShown(); draw(); bump()
    // lr and sigma are applied live by the effect below, so they are deliberately not dependencies here
  }, [size, seed, mode, refreshShown, draw, bump])
  useEffect(() => { som.current.lr0 = 10 ** logLr; som.current.sigma0 = sigma }, [logLr, sigma])

  const trainSteps = useCallback((n: number) => {
    const m = som.current
    for (let i = 0; i < n; i++) {
      let s: [number, number]
      if (mode === 'draw') { if (!drawn.current.length) break; s = drawn.current[Math.floor(rand.current() * drawn.current.length)] }
      else s = sample(mode, rand.current)
      last.current = { s, b: m.train(s[0], s[1]) }
    }
    if (frames.current++ % 8 === 0 && shown.current.length) {
      const pts = shown.current.slice(0, 150)
      metrics.current = { qe: m.quantError(pts), te: m.topoError(pts) }
      qe.current.push(metrics.current.qe); if (qe.current.length > 300) qe.current.shift()
    }
    draw(); bump()
  }, [mode, draw, bump])

  useFrameLoop(() => trainSteps(speed), running)

  const addPoint = (e: PointerEvent) => {
    if (mode !== 'draw' || !dragging.current) return
    const { x, y } = pointerFrac(e)
    if (x < 0 || y < 0 || x > 1 || y > 1) return
    for (let k = 0; k < 3; k++) drawn.current.push([x + (rand.current() - 0.5) * 0.02, y + (rand.current() - 0.5) * 0.02])
    if (drawn.current.length > MAX_DRAWN) drawn.current.splice(0, drawn.current.length - MAX_DRAWN)
    refreshShown(); if (!running) draw()
  }

  const m = som.current
  return (
    <div className="sim">
      <div className="stage">
        <Panel className="flush" title={mode === 'draw' ? 'Drag across the plane to add data' : 'Neurons on a sheet, stretched over the data'}>
          <canvas ref={canvas} className={mode === 'draw' ? 'draw' : ''} style={{ aspectRatio: '1' }} aria-label="Self-organizing map grid fitted over the data points"
            onPointerDown={(e) => { if (mode === 'draw') { e.currentTarget.setPointerCapture(e.pointerId); dragging.current = true; addPoint(e) } }}
            onPointerMove={addPoint} onPointerUp={() => { dragging.current = false }} onPointerCancel={() => { dragging.current = false }} />
          <p className="hint" style={{ padding: '10px 14px' }}>Colored dots are neurons; colors follow their position on the grid. Gray dots are data. The white ring is the latest sample and the neuron that won it.</p>
        </Panel>
        <Transport running={running} onToggle={() => setRunning(!running)} onStep={() => { setRunning(false); trainSteps(1) }} onReset={() => { setSeed((s) => s + 1); setRunning(true) }} />
        <Panel>
          <div className="stats">
            <Stat label="Samples seen" value={m.t} />
            <Stat label="Radius σ" value={m.sigma.toFixed(2)} />
            <Stat label="Learn rate" value={m.lr.toFixed(3)} />
            <Stat label="Topo error" value={(metrics.current.te * 100).toFixed(0) + '%'} />
          </div>
          <LineChart title="Quantization error (distance to nearest neuron)" series={[{ label: 'QE', color: '#b19afa', data: qe.current }]} />
        </Panel>
      </div>
      <div className="side">
        <Panel title="Data">
          <Segmented label="Shape" value={mode} options={modes} onChange={setMode} />
          {mode === 'draw' && <Btn onClick={() => { drawn.current = []; refreshShown(); draw(); bump() }}>Clear drawn data</Btn>}
        </Panel>
        <Panel title="Map">
          <Slider label="Grid size" value={size} min={5} max={20} format={(v) => `${v} × ${v}`} onChange={setSize} />
          <Slider label="Starting neighborhood radius" value={sigma} min={0.5} max={8} step={0.5} onChange={setSigma} />
          <Slider label="Starting learning rate" value={logLr} min={-2} max={0} step={0.1} format={() => (10 ** logLr).toFixed(2)} onChange={setLogLr} />
          <Slider label="Speed (samples per frame)" value={speed} min={1} max={60} onChange={setSpeed} />
          <p className="hint">Both radius and rate shrink as training goes on, so the map first spreads out, then fine-tunes.</p>
        </Panel>
      </div>
    </div>
  )
}
