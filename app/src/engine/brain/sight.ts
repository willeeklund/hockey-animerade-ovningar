import { attackSide, defendSide, goalCenter, goalNormal, goalSide, nearestGoal } from '../../model/rink'
import type { Goal, Side, Team, Vec } from '../../model/types'
import { add, dist, distToSegment, dot, mul, sub } from '../vec'
import { wallBlocks } from '../walls'
import type { Intent, PlayerRt, PuckRt, World } from '../world'

export type BotAct = { kind: 'pass'; to: PlayerRt } | { kind: 'shoot' }

export interface BotDecision {
  intent: Intent
  act?: BotAct
}

export interface GoalRef {
  pos: Vec
  n: Vec
  perp: Vec
  goal?: Goal
}

export const other = (team: Team): Team => (team === 'home' ? 'away' : 'home')

export const skaters = (w: World, team: Team) => w.players.filter((p) => p.team === team && p.role !== 'G' && p.role !== 'C')
export const fielded = (w: World, team: Team) => skaters(w, team).filter((p) => !p.support)
export const opponentsOf = (w: World, team: Team) => w.players.filter((p) => p.team !== team && p.role !== 'C' && !p.support)
export const rivalSkaters = (w: World, team: Team) => opponentsOf(w, team).filter((o) => o.role !== 'G')
export const matesOf = (w: World, p: PlayerRt) => skaters(w, p.team).filter((q) => q.id !== p.id)

export function refOf(g: Goal): GoalRef {
  const n = goalNormal(g)
  return { pos: g.pos, n, perp: { x: -n.y, y: n.x }, goal: g }
}

function virtualGoal(w: World, side: Side): GoalRef {
  const n = { x: side === 'left' ? 1 : -1, y: 0 }
  return { pos: goalCenter(w.field, side), n, perp: { x: -n.y, y: n.x } }
}

export function attackGoalRef(w: World, team: Team, from: Vec): GoalRef {
  const side = attackSide(team, w.scenario.settings)
  const g = nearestGoal(w.goals, from, side)
  return g ? refOf(g) : virtualGoal(w, side)
}

export function ownGoalRef(w: World, team: Team, near: Vec): GoalRef {
  const side = defendSide(team, w.scenario.settings)
  const g = nearestGoal(w.goals, near, side)
  return g ? refOf(g) : virtualGoal(w, side)
}

export const keepAway = (w: World, team: Team) => !w.goals.some((g) => goalSide(g) === attackSide(team, w.scenario.settings))
export const guardGoal = (w: World, p: PlayerRt) => nearestGoal(w.goals, p.pos)

export const depthOf = (g: GoalRef, p: Vec) => dot(sub(p, g.pos), g.n)
export const latOf = (g: GoalRef, p: Vec) => dot(sub(p, g.pos), g.perp)
export const local = (g: GoalRef, depth: number, lat: number) => add(g.pos, add(mul(g.n, depth), mul(g.perp, lat)))

export function arrive(p: PlayerRt, target: Vec, max: number) {
  return Math.min(max, Math.sqrt(2 * 4 * dist(p.pos, target)) + 0.3)
}

export const laneOpen = (a: Vec, b: Vec, blockers: PlayerRt[], margin: number) => blockers.every((o) => distToSegment(o.pos, a, b) > margin)

export const canPassTo = (w: World, from: Vec, to: Vec, blockers: PlayerRt[], margin: number) => laneOpen(from, to, blockers, margin) && !wallBlocks(from, to, w.walls)

export function nearestDist(pos: Vec, others: PlayerRt[]) {
  let d = Infinity
  for (const o of others) d = Math.min(d, dist(pos, o.pos))
  return d
}

export const ranked = (players: PlayerRt[], cost: (p: PlayerRt) => number) => [...players].sort((a, b) => cost(a) - cost(b) || a.id.localeCompare(b.id))

export const closestTo = (players: PlayerRt[], pos: Vec) => ranked(players, (p) => dist(p.pos, pos))

export function pairUp(men: PlayerRt[], defenders: PlayerRt[], at: (man: PlayerRt) => Vec = (man) => man.pos): Map<string, PlayerRt> {
  const free = [...defenders]
  const pairs = new Map<string, PlayerRt>()
  for (const man of men) {
    const spot = at(man)
    let best = -1
    for (let i = 0; i < free.length; i++) if (best < 0 || dist(free[i].pos, spot) < dist(free[best].pos, spot)) best = i
    if (best < 0) break
    pairs.set(free[best].id, man)
    free.splice(best, 1)
  }
  return pairs
}

export function focusPuck(w: World, p: PlayerRt): PuckRt | undefined {
  const live = w.pucks.filter((k) => !k.inGoal)
  const mine = live.find((k) => k.carrierId === p.id)
  if (mine) return mine
  let best: PuckRt | undefined
  let bestD = Infinity
  for (const k of live) {
    const d = dist(p.pos, k.pos) - (k.carrierId ? 0 : 0.01)
    if (d < bestD) {
      bestD = d
      best = k
    }
  }
  return best
}
