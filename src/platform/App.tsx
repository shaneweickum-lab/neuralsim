import { Component, Suspense, lazy, useEffect, useMemo, type CSSProperties, type ReactNode } from 'react'
import { Link, usePath } from './router'
import { findSim, sims, type SimMeta } from './registry'

class Boundary extends Component<{ children: ReactNode }, { error?: Error }> {
  state: { error?: Error } = {}
  static getDerivedStateFromError(error: Error) { return { error } }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="notice" role="alert">
        <h2>This simulation hit an error</h2>
        <p>{this.state.error.message}</p>
        <button className="btn primary" onClick={() => location.reload()}>Reload</button>
      </div>
    )
  }
}

const accent = (hue: number) => ({ '--hue': hue }) as CSSProperties

function Home() {
  useEffect(() => { document.title = 'NeuralSim · Interactive neural network labs' }, [])
  return (
    <>
      <section className="hero">
        <p className="label">Neural network labs</p>
        <h1>See a network think.</h1>
        <p>Pick a lab. Change one thing. Watch what happens. Each simulation runs live in your browser, on your phone or your laptop, and only one runs at a time.</p>
      </section>
      <div className="cards">
        {sims.map((s) => (
          <Link key={s.id} to={`/sims/${s.id}`} className="card" style={accent(s.hue)}>
            <span className="label">{s.kicker}</span>
            <h2>{s.title}</h2>
            <p>{s.blurb}</p>
            <span className="meta"><b className="pill">{s.level}</b>{s.tags.map((t) => <span key={t} className="tag">{t}</span>)}</span>
          </Link>
        ))}
      </div>
    </>
  )
}

function SimPage({ sim }: { sim: SimMeta }) {
  const Sim = useMemo(() => lazy(sim.load), [sim])
  const i = sims.indexOf(sim)
  const next = sims[(i + 1) % sims.length]
  useEffect(() => { document.title = `${sim.title} · NeuralSim` }, [sim])
  return (
    <div style={accent(sim.hue)}>
      <div className="sim-head">
        <p className="label">{sim.kicker}</p>
        <h1>{sim.title}</h1>
      </div>
      {/* key remounts the sim on navigation so its loops and workers are torn down */}
      <Boundary key={sim.id}>
        <Suspense fallback={<div className="notice">Loading simulation…</div>}>
          <Sim />
        </Suspense>
      </Boundary>
      <section className="try">
        <h2>Try this</h2>
        <ol>{sim.tryThis.map((t) => <li key={t}>{t}</li>)}</ol>
      </section>
      <nav className="next"><Link to={`/sims/${next.id}`}>Next lab: {next.title} →</Link></nav>
    </div>
  )
}

export default function App() {
  const path = usePath()
  const m = path.match(/^\/sims\/([\w-]+)\/?$/)
  const sim = m ? findSim(m[1]) : undefined
  return (
    <>
      <header className="top">
        <Link to="/" className="brand"><span aria-hidden>✺</span> NeuralSim</Link>
        <nav aria-label="Labs">
          {sims.map((s) => (
            <Link key={s.id} to={`/sims/${s.id}`} aria-current={sim?.id === s.id ? 'page' : undefined}>{s.title.split(' ')[0]}</Link>
          ))}
        </nav>
      </header>
      <main>
        {path === '/' ? <Home /> : sim ? <SimPage sim={sim} /> : (
          <div className="notice"><h2>Page not found</h2><p><Link to="/">Back to the labs</Link></p></div>
        )}
      </main>
      <footer className="foot">Models run entirely in your browser. Nothing is sent anywhere.</footer>
    </>
  )
}
