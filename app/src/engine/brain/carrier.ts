import { clampToField } from '../../model/rink'
import type { Vec } from '../../model/types'
import { clamp, dist, dot, sub } from '../vec'
import { wallBlocks } from '../walls'
import { hold, SPEEDS, type PlayerRt, type World } from '../world'
import { attackGoalRef, canPassTo, depthOf, laneOpen, latOf, local, matesOf, nearestDist, rivalSkaters, type BotDecision, type GoalRef } from './sight'

const BREAKAWAY = { shot: 6.5, pressure: 3.2, pressedRange: 14 }
const SHOT = { sure: 7, range: 14, lane: 1 }
const PASS = { least: 3, most: 28, lane: 1.6, gain: 4, pressure: 1.7, pressedLoss: 2 }

interface Look {
  g: GoalRef
  rivals: PlayerRt[]
  depth: number
  lat: number
  toGoal: number
  ready: boolean
}

function look(w: World, p: PlayerRt): Look {
  const g = attackGoalRef(w, p.team, p.pos)
  return {
    g,
    rivals: rivalSkaters(w, p.team),
    depth: depthOf(g, p.pos),
    lat: latOf(g, p.pos),
    toGoal: dist(p.pos, g.pos),
    ready: w.t - p.holdSince > 0.5 && w.t - p.lastDecision > 0.3,
  }
}

const seesGoal = (w: World, p: PlayerRt, l: Look) => Math.abs(l.lat) < l.depth * 1.6 + 1 && !wallBlocks(p.pos, l.g.pos, w.walls)

const shoot = (l: Look): BotDecision => ({ intent: { target: l.g.pos, speed: SPEEDS.normal }, act: { kind: 'shoot' } })

const isAlone = (w: World, l: Look) => l.depth > 0.8 && l.depth < w.field.goalLineX && l.rivals.every((o) => depthOf(l.g, o.pos) > l.depth)

function breakaway(w: World, p: PlayerRt, l: Look): BotDecision {
  const pressed = nearestDist(p.pos, l.rivals) < BREAKAWAY.pressure
  const inRange = l.depth < BREAKAWAY.shot || (pressed && l.toGoal < BREAKAWAY.pressedRange)
  if (l.ready && inRange && seesGoal(w, p, l)) return shoot(l)
  return { intent: { target: local(l.g, BREAKAWAY.shot - 1.5, clamp(l.lat * 0.3, -1.5, 1.5)), speed: SPEEDS.fast } }
}

function shot(w: World, p: PlayerRt, l: Look): BotDecision | null {
  if (!l.ready || l.depth <= 0.8) return null
  const open = l.toGoal < SHOT.sure || (l.toGoal < Math.min(SHOT.range, w.field.goalLineX * 0.7) && laneOpen(p.pos, l.g.pos, l.rivals, SHOT.lane))
  return open && seesGoal(w, p, l) ? shoot(l) : null
}

function pass(w: World, p: PlayerRt, l: Look): BotDecision | null {
  if (!l.ready) return null
  const value = (pos: Vec) => -dist(pos, l.g.pos) + Math.min(4, nearestDist(pos, l.rivals)) * 1.5
  const mine = value(p.pos)
  let best: PlayerRt | undefined
  let bestScore = -Infinity
  for (const q of matesOf(w, p)) {
    const d = dist(p.pos, q.pos)
    if (d < PASS.least || d > PASS.most || !canPassTo(w, p.pos, q.pos, l.rivals, PASS.lane)) continue
    const s = value(q.pos)
    if (s > bestScore) {
      bestScore = s
      best = q
    }
  }
  const pressed = nearestDist(p.pos, l.rivals) < PASS.pressure
  const better = bestScore > mine + PASS.gain || (pressed && bestScore > mine - PASS.pressedLoss)
  return best && better ? { intent: hold(p), act: { kind: 'pass', to: best } } : null
}

function route(w: World, p: PlayerRt, l: Look): Vec {
  if (l.depth <= 6) return local(l.g, 7, l.lat > 0 ? 3 : -3)
  const ahead = l.rivals
    .filter((o) => -dot(sub(o.pos, p.pos), l.g.n) > -0.5 && dist(o.pos, p.pos) < 5)
    .sort((a, b) => dist(a.pos, p.pos) - dist(b.pos, p.pos))[0]
  if (!ahead) return local(l.g, 5.5, l.lat * (l.toGoal > 15 ? 0.6 : 0.3))
  const aheadLat = latOf(l.g, ahead.pos)
  const side = l.lat >= aheadLat ? 1 : -1
  return clampToField(w.field, local(l.g, l.depth - 4, aheadLat + side * 3.5), w.field.halfWidth * 0.2).pos
}

export function carrierDecision(w: World, p: PlayerRt): BotDecision {
  const l = look(w, p)
  if (isAlone(w, l)) return breakaway(w, p, l)
  return shot(w, p, l) ?? pass(w, p, l) ?? { intent: { target: route(w, p, l), speed: SPEEDS.fast * 0.92 } }
}
