import { goalNormal, goalsOf, type Field } from '../model/rink'
import type { Scenario, Vec } from '../model/types'

export type FreeView = 'all' | 'top' | 'coach' | 'goal'

export interface FreeOrbit {
  x: number
  y: number
  az: number
  el: number
  dist: number
}

export const FREE_FOV = 50
export const FREE_EL_MIN = 0.04
export const FREE_EL_MAX = 1.5
export const FREE_DIST_MIN = 2
export const FREE_DIST_MAX = 80
const EYE_HEIGHT = 2.4
const VIEW_SPAN = 2 * Math.tan(((FREE_FOV / 2) * Math.PI) / 180)

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

export function contentBounds(s: Scenario, f: Field) {
  const pts: Vec[] = [...s.players.map((p) => p.pos), ...(s.cones ?? []).map((c) => c.pos), ...goalsOf(s).map((g) => g.pos)]
  if (!pts.length) return { x0: -f.halfLength, x1: f.halfLength, y0: -f.halfWidth, y1: f.halfWidth }
  const pad = 2
  return {
    x0: Math.max(-f.halfLength, Math.min(...pts.map((p) => p.x)) - pad),
    x1: Math.min(f.halfLength, Math.max(...pts.map((p) => p.x)) + pad),
    y0: Math.max(-f.halfWidth, Math.min(...pts.map((p) => p.y)) - pad),
    y1: Math.min(f.halfWidth, Math.max(...pts.map((p) => p.y)) + pad),
  }
}

export function clampTarget(o: FreeOrbit, f: Field) {
  o.x = clamp(o.x, -f.halfLength - 2, f.halfLength + 2)
  o.y = clamp(o.y, -f.halfWidth - 2, f.halfWidth + 2)
}

function fromEye(target: Vec, eye: Vec, height: number): FreeOrbit {
  const dx = eye.x - target.x
  const dz = eye.y - target.y
  const flat = Math.hypot(dx, dz)
  return { x: target.x, y: target.y, az: Math.atan2(dx, dz), el: Math.atan2(height, flat), dist: Math.hypot(flat, height) }
}

export function freeView(view: FreeView, s: Scenario, f: Field, aspect: number): FreeOrbit | null {
  const b = contentBounds(s, f)
  const center = { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 }
  const w = b.x1 - b.x0
  const h = b.y1 - b.y0
  if (view === 'all' || view === 'top') {
    const el = view === 'top' ? FREE_EL_MAX - 0.02 : 0.95
    const turn = aspect > 1 && h > w * 1.15
    const across = turn ? h : w
    const deep = turn ? w : h
    const need = Math.max(across / Math.max(0.3, aspect), deep * Math.sin(el)) / VIEW_SPAN
    const az = turn ? Math.PI / 2 : 0
    const lift = view === 'top' ? 0 : deep * 0.1
    const o = { ...center, az, el, dist: clamp(need * (view === 'top' ? 1.22 : 1.1), 7, FREE_DIST_MAX) }
    panBy(o, 0, lift)
    return o
  }
  if (view === 'coach') {
    const coach = s.players.find((p) => p.role === 'C')
    const goals = goalsOf(s)
    const sides = [
      { x: center.x, y: f.halfWidth - 0.6 },
      { x: center.x, y: -f.halfWidth + 0.6 },
      { x: f.halfLength - 0.6, y: center.y },
      { x: -f.halfLength + 0.6, y: center.y },
    ]
    const clear = (p: Vec) => Math.min(Infinity, ...goals.map((g) => Math.hypot(g.pos.x - p.x, g.pos.y - p.y)))
    const side = sides.reduce((a, c) => (clear(c) > clear(a) ? c : a))
    const eye = coach && Math.hypot(coach.pos.x - center.x, coach.pos.y - center.y) >= 5 ? coach.pos : side
    return fromEye(center, eye, EYE_HEIGHT)
  }
  const goals = goalsOf(s)
  if (!goals.length) return null
  const g = goals.reduce((a, c) => (Math.hypot(c.pos.x - center.x, c.pos.y - center.y) < Math.hypot(a.pos.x - center.x, a.pos.y - center.y) ? c : a))
  const n = goalNormal(g)
  const eye = { x: g.pos.x - n.x * 3.2, y: g.pos.y - n.y * 3.2 }
  const look = { x: clamp(g.pos.x + n.x * 9, -f.halfLength, f.halfLength), y: clamp(g.pos.y + n.y * 9, -f.halfWidth, f.halfWidth) }
  return fromEye(look, eye, 2.4)
}

export function panBy(o: FreeOrbit, right: number, forward: number) {
  const fx = -Math.sin(o.az)
  const fz = -Math.cos(o.az)
  o.x += Math.cos(o.az) * right + fx * forward
  o.y += -Math.sin(o.az) * right + fz * forward
}
