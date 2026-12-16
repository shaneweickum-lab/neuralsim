import { memo, useCallback, useRef, useState, type PointerEvent } from 'react'
import { Btn, LineChart, Panel, Slider, Stat } from '../../platform/ui'
import { pointerFrac, useBump, useCanvas, useFrameLoop } from '../../platform/hooks'
import { rng } from '../../platform/rng'
import { Hopfield as Net, PRESETS, SIDE, N, corrupt } from './hopfield'

const ON = '#e9a35a', OFF = '#0c121a'
const CAPACITY = Math.floor(0.138 * N)

const Thumb = memo(function Thumb({ p, label, onClick }: { p: Int8Array; label: string; onClick: () => void }) {
  const d = Array.from(p, (v, k) => (v > 0 ? `M${k % SIDE} ${Math.floor(k / SIDE)}h1v1h-1z` : '')).join('')
  return (
    <button type="button" className="thumb" onClick={onClick} aria-label={label}>
      <svg viewBox={`0 0 ${SIDE} ${SIDE}`} shapeRendering="crispEdges"><rect width={SIDE} height={SIDE} fill={OFF} /><path d={d} fill={ON} /></svg>
    </button>
  )
})

export default function Hopfield() {
  const net = useRef(new Net())
  const state = useRef<Int8Array>(Int8Array.from({ length: N }, () => -1))
  const rand = useRef(rng(7))
  const energy = useRef<number[]>([])
  const quiet = useRef(0)
  const paint = useRef<1 | -1 | null>(null)
  const [recalling, setRecalling] = useState(false)
  const [noise, setNoise] = useState(0.2)
  const [msg, setMsg] = useState('Load a shape or draw one with your finger.')
  const bump = useBump()

  const draw = useCallback(() => {
    const c = canvas.current
    if (!c || !c.width) return
    const g = c.getContext('2d')!, k = c.width / SIDE, s = state.current
    g.fillStyle = OFF; g.fillRect(0, 0, c.width, c.height)
    for (let i = 0; i < N; i++) {
      g.fillStyle = s[i] > 0 ? ON : '#141e29'
      g.fillRect((i % SIDE) * k + 1, Math.floor(i / SIDE) * k + 1, k - 2, k - 2)
    }
  }, [])
  const canvas = useCanvas(draw)

  const setState = (p: ArrayLike<number>, text?: string) => {
    state.current = Int8Array.from(p); energy.current = []; quiet.current = 0
    setRecalling(false); if (text) setMsg(text); draw(); bump()
  }

  useFrameLoop(() => {
    const h = net.current, s = state.current
    let flips = 0
    for (let k = 0; k < 6; k++) if (h.update(s, Math.floor(rand.current() * N))) flips++
    quiet.current = flips ? 0 : quiet.current + 6
    energy.current.push(h.energy(s)); if (energy.current.length > 200) energy.current.shift()
    if (quiet.current >= N && h.isStable(s)) {
      setRecalling(false)
      const ov = h.overlaps(s), best = ov.reduce((b, v, i) => (Math.abs(v) > Math.abs(ov[b]) ? i : b), 0)
      if (!ov.length) setMsg('Settled. No memories stored yet, so it found a blank attractor.')
      else if (Math.abs(ov[best]) > 0.97) setMsg(ov[best] < 0 ? `Settled on the inverted copy of memory ${best + 1}. Every memory has a negative twin.` : `Recalled memory ${best + 1}.`)
      else setMsg('Settled on a blend that matches no stored memory (a spurious attractor).')
    }
    draw(); bump()
  }, recalling)

  const cellAt = (e: PointerEvent) => {
    const { x, y } = pointerFrac(e)
    const col = Math.floor(x * SIDE), row = Math.floor(y * SIDE)
    return col < 0 || row < 0 || col >= SIDE || row >= SIDE ? -1 : row * SIDE + col
  }
  const stroke = (e: PointerEvent) => {
    const i = cellAt(e)
    if (i < 0 || paint.current === null || state.current[i] === paint.current) return
    state.current[i] = paint.current
    setRecalling(false); energy.current = []; draw(); bump()
  }

  const h = net.current, s = state.current
  const ov = h.overlaps(s), best = ov.length ? ov.reduce((b, v, i) => (Math.abs(v) > Math.abs(ov[b]) ? i : b), 0) : -1

  return (
    <div className="sim">
      <div className="stage">
        <Panel className="flush" title="Network state: 100 neurons">
          <canvas ref={canvas} className="draw" style={{ aspectRatio: "1", maxWidth: 560, margin: "0 auto" }} aria-label="10 by 10 grid of neuron states; tap or drag to draw"
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); const i = cellAt(e); if (i >= 0) { paint.current = state.current[i] > 0 ? -1 : 1; stroke(e) } }}
            onPointerMove={stroke} onPointerUp={() => { paint.current = null }} onPointerCancel={() => { paint.current = null }} />
          <p className="hint" style={{ padding: '10px 14px' }} role="status">{msg}</p>
        </Panel>
        <div className="transport">
          <Btn primary onClick={() => { setRecalling(!recalling); if (!recalling) setMsg('Recalling: neurons update one at a time…') }}>{recalling ? '❚❚ Stop' : '▶ Recall'}</Btn>
          <Btn onClick={() => setState(corrupt(state.current, noise, rand.current), `Flipped ${Math.round(noise * 100)}% of the neurons.`)}>⚡ Scramble</Btn>
          <Btn onClick={() => setState(Int8Array.from({ length: N }, () => -1), 'Cleared the grid. Memories are untouched.')}>Clear grid</Btn>
        </div>
        <Panel>
          <div className="stats">
            <Stat label="Energy" value={h.energy(s).toFixed(2)} />
            <Stat label="Memories" value={`${h.memories.length} / ~${CAPACITY}`} />
            <Stat label="Closest" value={best >= 0 ? `#${best + 1} · ${Math.round(Math.abs(ov[best]) * 100)}%` : '–'} />
          </div>
          <LineChart title="Energy while recalling" min={Math.min(0, ...energy.current)} series={[{ label: 'energy', color: '#e9a35a', data: energy.current }]} />
        </Panel>
      </div>
      <div className="side">
        <Panel title="Shapes to load">
          <div className="row">{Object.entries(PRESETS).map(([k, p]) => <Btn key={k} onClick={() => setState(p, `Loaded ${k}. Press Store to teach it to the network.`)}>{k}</Btn>)}</div>
          <Btn primary onClick={() => { net.current.store(state.current); setMsg(`Stored as memory ${net.current.memories.length}.`); bump() }}>＋ Store this pattern</Btn>
        </Panel>
        <Panel title="Damage">
          <Slider label="Scramble amount" value={noise} min={0} max={0.5} step={0.05} format={(v) => Math.round(v * 100) + '%'} onChange={setNoise} />
          <p className="hint">At 50% the grid is pure static and carries no information about the memory.</p>
        </Panel>
        <Panel title="Memories">
          {h.memories.length === 0 && <p className="hint">Nothing stored yet.</p>}
          <div className="thumbs">{h.memories.map((m, i) => <Thumb key={i} p={m} label={`Load memory ${i + 1}`} onClick={() => setState(m, `Loaded memory ${i + 1}.`)} />)}</div>
          {h.memories.length > CAPACITY && <p className="hint" style={{ color: '#ff8396' }}>Over capacity. Recall will often fail.</p>}
          <Btn onClick={() => { net.current.clear(); setMsg('Forgot everything.'); bump() }} disabled={!h.memories.length}>Forget all</Btn>
        </Panel>
      </div>
    </div>
  )
}
