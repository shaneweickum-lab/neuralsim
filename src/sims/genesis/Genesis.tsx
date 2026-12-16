import { useCallback, useEffect, useRef, useState } from 'react'
import Engine from './worker?worker'
import { Btn, LineChart, Panel, Segmented, Stat, Transport } from '../../platform/ui'
import { useCanvas } from '../../platform/hooks'
import { W, H, defaults, type Cell, type Config } from './core'
import './genesis.css'

type Frame = {
  tick: number; cells: number[][]; fields: Float64Array[]; history: number[][]; c?: Cell
  running: boolean; speed: number; cfg: Config; births: number; deaths: number; roots: number; verified?: string
}
type Replay = { model: string; config: Config; ticks: number; hash: string }

const colors = ['#6de9c4', '#91bcff', '#e9b374', '#bb9af9', '#75d6ef', '#e997ad']
const layers = [['Nutrients', '#69ebbf'], ['Toxins', '#ff8396'], ['Signals', '#af98ff']] as const
const senses = ['Energy', 'Mass', 'Food L', 'Food R', 'Toxin L', 'Toxin R', 'Signal L', 'Signal R']
const actions = ['Drive', 'Turn', 'Uptake', 'Signal', 'Toxin', 'Divide']
const labels = ['Seed', 'Mutation probability', 'Nutrient abundance', 'Diffusion per neighbor']
const limits = [4294967295, 1, 4, 0.25]
const CW = 1600, CH = 1120

const bg = document.createElement('canvas')
bg.width = W; bg.height = H
const bgCtx = bg.getContext('2d')!

function draw(canvas: HTMLCanvasElement, f: Frame, on: boolean[]) {
  const g = canvas.getContext('2d')!, im = bgCtx.createImageData(W, H)
  for (let i = 0; i < W * H; i++) {
    const [n, t, s] = f.fields.map((a, j) => (on[j] ? Math.tanh(a[i] * [0.18, 0.6, 15][j]) : 0))
    im.data.set([6 + 10 * n + 86 * t + 37 * s, 14 + 54 * n + 10 * t + 34 * s, 23 + 42 * n + 24 * t + 88 * s, 255], 4 * i)
  }
  bgCtx.putImageData(im, 0, 0)
  // Model space is a fixed 1600×1120 picture, scaled to whatever the device canvas is.
  g.setTransform(canvas.width / CW, 0, 0, canvas.height / CH, 0, 0)
  g.imageSmoothingEnabled = true
  g.drawImage(bg, 0, 0, CW, CH)
  g.fillStyle = '#b9e5ff35'
  for (let i = 0; i < CW; i += 40) for (let j = 0; j < CH; j += 40) g.fillRect(i, j, 2, 2)
  for (const [x, y, a, root, , m] of f.cells) {
    g.save(); g.translate(x * 16, y * 16); g.rotate(a)
    const color = colors[root % 6], r = 3 + Math.sqrt(m)
    g.strokeStyle = color; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-8, 0); g.bezierCurveTo(-14, -7, -15, 7, -21, 0); g.stroke()
    g.beginPath(); g.roundRect(-r * 1.85, -r, r * 3.7, 2 * r, r); g.fillStyle = color + '88'; g.fill(); g.stroke()
    g.fillStyle = color; g.beginPath(); g.arc(r * 0.72, 0, 2.6, 0, 7); g.fill()
    g.restore()
  }
  if (f.c) {
    const x = f.c.x * 16, y = f.c.y * 16
    g.strokeStyle = 'white'; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, 27, 0, 7); g.stroke()
    g.fillStyle = 'white'; g.font = 'bold 21px monospace'; g.fillText('#' + f.c.id, Math.min(x + 29, 1510), Math.max(25, y - 24))
  }
}

function Network({ c }: { c: Cell }) {
  const y = (j: number, i: number) => 19 + i * (j === 2 ? 29 : 21)
  return (
    <svg viewBox="0 0 300 184" className="gn-net" role="img" aria-label="The selected cell's neural network">
      {[c.input, c.h, c.out].map((arr, j) => arr.map((v, i) => (
        <g key={j + '-' + i}>
          {j < 2 && Array.from({ length: j ? 6 : 8 }, (_, k) => {
            const w = c.g[(j ? 136 : 0) + k * (j ? 9 : 17) + 1 + i]
            return <line key={k} x1={62 + j * 86} x2={148 + j * 86} y1={y(j, i)} y2={y(j + 1, k)} stroke={v * w < 0 ? '#ff829a' : '#69ebcf'} opacity={0.09 + Math.abs(v * w) * 0.64} />
          })}
        </g>
      )))}
      {[c.input, c.h, c.out].map((arr, j) => arr.map((v, i) => (
        <g key={j + '-' + i}>
          <title>{(j === 0 ? senses[i] : j === 1 ? 'Memory ' + (i + 1) : actions[i]) + ' ' + v.toFixed(4)}</title>
          <circle cx={62 + j * 86} cy={y(j, i)} r="6" fill="#101922" stroke="#486073" />
          <circle cx={62 + j * 86} cy={y(j, i)} r="5.5" fill={v < 0 ? '#ff829a' : '#64efd2'} opacity={0.15 + 0.85 * Math.abs(v)} />
          {j !== 1 && <text x={j ? 248 : 0} y={y(j, i) + 4}>{j ? actions[i] : senses[i]}</text>}
        </g>
      )))}
    </svg>
  )
}

export default function Genesis() {
  const [f, setFrame] = useState<Frame>()
  const [on, setOn] = useState([true, true, false])
  const [edit, setEdit] = useState<Config>(defaults)
  const [msg, setMsg] = useState('')
  const worker = useRef<Worker | null>(null)
  const target = useRef<Replay | null>(null)
  const latest = useRef<Frame>(undefined)
  const wasRunning = useRef(false)
  const post = useCallback((d: object) => worker.current?.postMessage(d), [])

  const redraw = useCallback(() => {
    const c = canvas.current
    if (latest.current && c && c.width) draw(c, latest.current, onRef.current)
  }, [])
  const canvas = useCanvas(redraw)
  const onRef = useRef(on)

  // The simulation worker lives exactly as long as this page: terminated on unmount.
  useEffect(() => {
    const w = new Engine()
    worker.current = w
    w.onmessage = ({ data: d }) => {
      if (d.file) {
        const a = document.createElement('a')
        a.href = URL.createObjectURL(new Blob([JSON.stringify(d.file, null, 2)], { type: 'application/json' }))
        a.download = 'Genesis-' + d.file.ticks + '.json'
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 5000)
        return
      }
      latest.current = d; setFrame(d)
      if (!d.verified && target.current && d.tick === target.current.ticks && !d.running) { setMsg('Checking replay…'); w.postMessage({ verify: true }) }
      if (d.verified) { setMsg(d.verified === target.current?.hash ? 'Replay verified · ' + d.verified : 'Replay hash mismatch'); target.current = null }
    }
    w.postMessage({})
    // Pause while the tab is hidden (not during replay verification, which must run to completion).
    const vis = () => {
      if (document.hidden) { if (latest.current?.running && !target.current) { wasRunning.current = true; w.postMessage({ run: false }) } }
      else if (wasRunning.current) { wasRunning.current = false; w.postMessage({ run: true }) }
    }
    document.addEventListener('visibilitychange', vis)
    return () => { document.removeEventListener('visibilitychange', vis); w.terminate(); worker.current = null }
  }, [])

  useEffect(() => { onRef.current = on; redraw() }, [on, f, redraw])

  const reset = (cfg: Config) => { target.current = null; setMsg(''); post({ cfg, run: false }) }
  const loadReplay = async (file?: File) => {
    if (!file) return
    try {
      const d = JSON.parse(await file.text())
      if (d.model !== 'genesis-1' || !Number.isSafeInteger(d.ticks) || d.ticks < 0 || !Number.isInteger(d.config.seed) ||
        !Object.keys(defaults).every((k, i) => Number.isFinite(d.config[k]) && d.config[k] >= 0 && d.config[k] <= limits[i])) throw Error()
      target.current = d; setMsg('Replaying to tick ' + d.ticks + '…')
      post({ cfg: d.config, run: false, replay: d.ticks })
    } catch { setMsg('That file is not a valid Genesis replay.') }
  }

  if (!f) return <div className="notice">Initializing Microcosm…</div>
  const c = f.c
  return (
    <div className="sim genesis">
      <div className="stage">
        <Panel className="flush" title="Culture chamber">
          <canvas ref={canvas} style={{ aspectRatio: `${CW} / ${CH}` }} aria-label="Culture chamber with swimming cells; tap a cell to inspect it"
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect(), x = ((e.clientX - r.left) * W) / r.width, y = ((e.clientY - r.top) * H) / r.height
              let best = Infinity, id = 0
              for (const a of f.cells) { const d = (x - a[0]) ** 2 + (y - a[1]) ** 2; if (d < best) { id = a[4]; best = d } }
              post({ id })
            }} />
          <div className="gn-layers">
            {layers.map(([name, color], j) => (
              <button key={name} type="button" aria-pressed={on[j]} className={`btn ${on[j] ? 'on' : ''}`} onClick={() => setOn(on.map((v, k) => (k === j ? !v : v)))}>
                <b style={{ color }}>●</b> {name}
              </button>
            ))}
          </div>
        </Panel>
        {msg && <Btn className="gn-msg" onClick={() => setMsg('')} aria-label="Dismiss message"><span>{msg}</span><span>×</span></Btn>}
        <Transport running={f.running} onToggle={() => post({ run: !f.running })} onStep={() => post({ step: true })} onReset={() => reset(f.cfg)}>
          <Segmented label="Speed" value={f.speed} options={[1, 2, 4, 8].map((v) => ({ value: v, label: v + '×' }))} onChange={(speed) => post({ speed })} />
        </Transport>
        <Panel>
          <div className="stats">
            <Stat label="Seed" value={f.cfg.seed} />
            <Stat label="Tick" value={String(f.tick).padStart(7, '0')} />
            <Stat label="Births" value={f.births} />
            <Stat label="Deaths" value={f.deaths} />
          </div>
          <LineChart title="Population" series={[{ label: 'cells', color: '#70e0c3', data: f.history.map((r) => r[1]) }]} />
          <LineChart title="Diversity · surviving lineages" series={[{ label: 'lineages', color: '#b19afa', data: f.history.map((r) => r[2]) }]} />
        </Panel>
      </div>

      <div className="side">
        <Panel title="Organism inspector">
          {c ? (
            <>
              <h2><b style={{ color: colors[c.root % 6] }}>◉</b> Cell #{c.id}</h2>
              <p className="hint">Lineage #{c.root} · Generation {c.gen} · Age {c.age}</p>
              {['Energy', 'Biomass'].map((name, j) => (
                <div key={name} className={`gn-meter ${j ? 'm' : ''}`}>
                  <div><span>{name}</span><b className="stat-b">{(j ? c.m : c.e).toFixed(2)} / {j ? 6 : 10}</b></div>
                  <progress max={j ? 6 : 10} value={j ? c.m : c.e} />
                </div>
              ))}
              <p className="label">Neural activity · 8 → 8 recurrent → 6</p>
              <Network c={c} />
              <div className="gn-legend"><b>● Positive</b><b style={{ color: '#ff829a' }}>● Negative</b></div>
              <p className="label">Action requests</p>
              {actions.map((a, j) => <div key={a} className="gn-action">{a}<b>{c.out[j].toFixed(3)}</b></div>)}
            </>
          ) : <p className="hint">Population extinct. Reset to restart.</p>}
        </Panel>
        <Panel title="Experiment">
          <form className="gn-field" style={{ gap: 12 }} onSubmit={(e) => { e.preventDefault(); reset(edit) }}>
            {(Object.keys(defaults) as (keyof Config)[]).map((k, j) => (
              <label key={k} className="gn-field">{labels[j]}
                <input required type="number" inputMode="decimal" min="0" max={limits[j]} step={j ? 'any' : 1} value={edit[k]} onChange={(e) => setEdit({ ...edit, [k]: Number(e.target.value) })} />
              </label>
            ))}
            <Btn primary type="submit">Apply &amp; reset</Btn>
          </form>
          <div className="row">
            <Btn onClick={() => post({ export: true })}>↓ Export replay</Btn>
          </div>
          <label className="gn-field">Load replay JSON
            <input type="file" accept=".json,application/json" onChange={(e) => { void loadReplay(e.target.files?.[0]); e.target.value = '' }} />
          </label>
          <p className="hint">Artificial-life model. Real bacteria lack neurons. Behavior emerges only if the evolving controllers produce it. Speed and display never affect the model.</p>
        </Panel>
      </div>
    </div>
  )
}
