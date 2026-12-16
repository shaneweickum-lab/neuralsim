import { useEffect, useReducer, useRef, type RefObject } from 'react'

/** Calls `cb(dtMs)` every animation frame while `active`. Cleans up on unmount,
 *  so leaving a simulation page stops its work completely. */
export function useFrameLoop(cb: (dt: number) => void, active: boolean) {
  const ref = useRef(cb)
  useEffect(() => {
    ref.current = cb
  })
  useEffect(() => {
    if (!active) return
    let id = 0
    let last = performance.now()
    const frame = (t: number) => {
      ref.current(Math.min(t - last, 100))
      last = t
      id = requestAnimationFrame(frame)
    }
    id = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(id)
  }, [active])
}

/** Force a React re-render (for stats/charts) while models live in refs. */
export function useBump() {
  const [, bump] = useReducer((n: number) => n + 1, 0)
  return bump as () => void
}

/** Keeps a canvas' pixel size matched to its CSS size × devicePixelRatio (max 2).
 *  `onResize` should redraw. Height follows the CSS aspect-ratio. */
export function useCanvas(onResize: () => void): RefObject<HTMLCanvasElement | null> {
  const ref = useRef<HTMLCanvasElement>(null)
  const cb = useRef(onResize)
  useEffect(() => {
    cb.current = onResize
  })
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const fit = () => {
      const r = c.getBoundingClientRect()
      if (!r.width) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      c.width = Math.round(r.width * dpr)
      c.height = Math.round(r.height * dpr)
      cb.current()
    }
    const ro = new ResizeObserver(fit)
    ro.observe(c)
    fit()
    return () => ro.disconnect()
  }, [])
  return ref
}

/** Pointer position inside a canvas as 0..1 fractions. */
export function pointerFrac(e: { clientX: number; clientY: number; currentTarget: Element }) {
  const r = e.currentTarget.getBoundingClientRect()
  return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }
}
