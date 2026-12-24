import { defendSide, goalSide } from '../../model/rink'
import type { Vec } from '../../model/types'
import { add, clamp, dist, dot, len, mul, norm, sub } from '../vec'
import { hold, playerById, type Intent, type PlayerRt, type PuckRt, type World } from '../world'
import { depthOf, guardGoal, other, refOf, skaters, type BotDecision, type GoalRef } from './sight'

const SHOT_REACT_SPEED = 15
const HOLD_SECONDS = 1.5

export function goalieIntent(w: World, p: PlayerRt, k: PuckRt | undefined): Intent {
  const goal = guardGoal(w, p)
  const puck = k?.pos
  if (!goal) return hold(p, puck)
  if (k && !k.carrierId && len(k.vel) > SHOT_REACT_SPEED) return { target: p.pos, speed: 0, face: puck }
  const g = refOf(goal)
  if (!puck) return { target: add(g.pos, mul(g.n, 0.8)), speed: 3, face: add(g.pos, mul(g.n, 10)) }
  const carrier = playerById(w, k?.carrierId ?? null)
  const alone = carrier && (p.neutral || carrier.team !== p.team) && skaters(w, p.neutral ? other(carrier.team) : p.team).every((q) => depthOf(g, q.pos) > depthOf(g, carrier.pos))
  const challenge = !!alone && depthOf(g, puck) < 16
  return { target: goalieSpot(g, puck, challenge), speed: challenge ? 5 : 4, face: puck }
}

export function goalieSpot(g: Omit<GoalRef, 'goal'>, puck: Vec, challenge = false): Vec {
  const dir = norm(sub(puck, g.pos))
  const dx = Math.max(0.35, dot(dir, g.n))
  const fixed = norm(add(mul(g.n, dx), mul(g.perp, dot(dir, g.perp))))
  const depth = challenge ? clamp(dist(puck, g.pos) * 0.35, 0.6, 2.8) : clamp(dist(puck, g.pos) * 0.08, 0.6, 1.3)
  return add(g.pos, mul(fixed, depth))
}

export function goalieDecision(w: World, p: PlayerRt, puck: PuckRt | undefined): BotDecision {
  const intent = goalieIntent(w, p, puck)
  const goal = guardGoal(w, p)
  if (!goal || puck?.carrierId !== p.id || w.t - p.holdSince <= HOLD_SECONDS) return { intent }
  const g = refOf(goal)
  const team = defendSide('home', w.scenario.settings) === goalSide(goal) ? 'home' : 'away'
  const mate = skaters(w, team)
    .filter((q) => depthOf(g, q.pos) > 0.5)
    .sort((a, b) => dist(a.pos, p.pos) - dist(b.pos, p.pos))[0]
  return mate ? { intent, act: { kind: 'pass', to: mate } } : { intent }
}
