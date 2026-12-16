import { type ButtonHTMLAttributes, type ReactNode, useId } from 'react'

export function Btn({
  primary,
  active,
  className = '',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean; active?: boolean }) {
  return <button type="button" className={`btn ${primary ? 'primary' : ''} ${active ? 'active' : ''} ${className}`} {...rest} />
}

export function Panel({ title, children, className = '' }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`panel ${className}`}>
      {title && <h3 className="label">{title}</h3>}
      {children}
    </section>
  )
}

export function Slider({
  label, value, min, max, step = 1, onChange, format = String, disabled,
}: {
  label: string; value: number; min: number; max: number; step?: number
  onChange: (v: number) => void; format?: (v: number) => string; disabled?: boolean
}) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label}<output>{format(value)}</output></label>
      <input id={id} type="range" min={min} max={max} step={step} value={value} disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  )
}

export function Segmented<T extends string | number>({
  label, value, options, onChange,
}: {
  label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void
}) {
  return (
    <div className="field" role="group" aria-label={label}>
      <span className="label">{label}</span>
      <div className="segmented">
        {options.map((o) => (
          <button key={String(o.value)} type="button" aria-pressed={o.value === value}
            className={o.value === value ? 'active' : ''} onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

export function Stat({ label, value }: { label: string; value: ReactNode }) {
  return <div className="stat"><span>{label}</span><b>{value}</b></div>
}

/** Play / step / reset bar. Sticks to the bottom of the screen on phones for thumb reach. */
export function Transport({
  running, onToggle, onStep, onReset, children,
}: {
  running: boolean; onToggle: () => void; onStep?: () => void; onReset: () => void; children?: ReactNode
}) {
  return (
    <div className="transport">
      <Btn primary onClick={onToggle} aria-label={running ? 'Pause' : 'Play'}>{running ? '❚❚ Pause' : '▶ Play'}</Btn>
      {onStep && <Btn onClick={onStep} aria-label="Step once">⏭ Step</Btn>}
      <Btn onClick={onReset} aria-label="Reset">↺ Reset</Btn>
      {children}
    </div>
  )
}

export interface Series { label: string; color: string; data: number[] }

/** Lightweight SVG line chart with a shared vertical scale starting at `min`. */
export function LineChart({ series, min = 0, height = 72, title }: { series: Series[]; min?: number; height?: number; title: string }) {
  const all = series.flatMap((s) => s.data).filter(Number.isFinite)
  const max = Math.max(min + 1e-9, ...all)
  const n = Math.max(2, ...series.map((s) => s.data.length))
  const pts = (d: number[]) =>
    d.map((v, i) => `${((i * 300) / (n - 1)).toFixed(1)},${(height - 2 - ((height - 4) * (v - min)) / (max - min)).toFixed(1)}`).join(' ')
  return (
    <figure className="chart">
      <figcaption>
        <span>{title}</span>
        <span className="legend">
          {series.map((s) => (
            <span key={s.label} style={{ color: s.color }}>● {s.label} <b>{s.data.length ? fmt(s.data[s.data.length - 1]) : '–'}</b></span>
          ))}
        </span>
      </figcaption>
      <svg viewBox={`0 0 300 ${height}`} preserveAspectRatio="none" role="img" aria-label={title} style={{ height }}>
        {series.map((s) => s.data.length > 1 && (
          <polyline key={s.label} points={pts(s.data)} fill="none" stroke={s.color} strokeWidth="2" vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
    </figure>
  )
}

export const fmt = (v: number) => (Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 1 ? v.toFixed(2) : v.toFixed(3))
