import { attackSide } from '../../model/rink'
import type { Vec } from '../../model/types'
import { add, clamp, dist, dot, mul, norm, sub } from '../vec'
import { wallBlocks } from '../walls'
import { hold, SPEEDS, type Intent, type PlayerRt, type PuckRt, type World } from '../world'
import { arrive, attackGoalRef, canPassTo, closestTo, depthOf, fielded, latOf, local, nearestDist, opponentsOf, type BotDecision, type GoalRef } from './sight'

function pointSpot(w: World, p: PlayerRt, ds: PlayerRt[], carrierPos: Vec, dirX: number): Vec {
  const sorted = [...ds].sort((a, b) => a.pos.y - b.pos.y || a.id.localeCompare(b.id))
  const wide = w.field.halfWidth * 0.47
  const y = sorted.length === 1 ? (carrierPos.y > 0 ? -4 : 4) : sorted[0]?.id === p.id ? -wide : wide
  const blue = w.field.blueLineX
  let x = carrierPos.x - dirX * 9
  if (blue !== null) {
    const offBlue = dirX * (blue + 1.5)
    if ((carrierPos.x - offBlue) * dirX > 0) x = dirX > 0 ? Math.max(x, offBlue) : Math.min(x, offBlue)
  }
  return { x: clamp(x, -(w.field.goalLineX - 3), w.field.goalLineX - 3), y }
}

function netSpot(g: GoalRef, p: PlayerRt, fs: PlayerRt[], carrierPos: Vec): Vec {
  const away = latOf(g, carrierPos) < 0 ? 1 : -1
  const spots = [local(g, 2.3, away * 0.6), local(g, 4, away * 4), local(g, 9.5, 0)]
  const i = Math.max(0, closestTo(fs, spots[0]).findIndex((q) => q.id === p.id))
  return spots[Math.min(i, spots.length - 1)]
}

function rushLane(w: World, p: PlayerRt, fs: PlayerRt[], carrierPos: Vec, dirX: number): Vec {
  const nearest = (lanes: number[], y: number) => lanes.reduce((a, b) => (Math.abs(b - y) < Math.abs(a - y) ? b : a))
  const wide = w.field.halfWidth * 0.6
  const lanes = [-wide, 0, wide]
  const free = lanes.filter((l) => l !== nearest(lanes, carrierPos.y))
  const order = [...fs].sort((a, b) => a.pos.y - b.pos.y || a.id.localeCompare(b.id))
  const i = Math.max(0, order.findIndex((q) => q.id === p.id))
  const y = order.length === 1 ? nearest(free, p.pos.y) : free[Math.min(i, free.length - 1)]
  return { x: clamp(carrierPos.x + dirX * 3, -(w.field.goalLineX - 5), w.field.goalLineX - 5), y }
}

export function supportIntent(w: World, p: PlayerRt, carrierPos: Vec, carrierId: string | null): Intent {
  const g = attackGoalRef(w, p.team, carrierPos)
  const dirX = attackSide(p.team, w.scenario.settings) === 'right' ? 1 : -1
  const mates = fielded(w, p.team).filter((q) => q.id !== carrierId)
  const fs = mates.filter((q) => q.role === 'F')
  const nearGoal = Math.abs(depthOf(g, carrierPos)) < Math.min(13, w.field.goalLineX * 0.6)
  const target =
    p.role === 'D'
      ? pointSpot(w, p, mates.filter((q) => q.role === 'D'), carrierPos, dirX)
      : nearGoal
        ? netSpot(g, p, fs, carrierPos)
        : rushLane(w, p, fs, carrierPos, dirX)
  return { target, speed: arrive(p, target, SPEEDS.fast * 0.9), face: carrierPos }
}

const SUPPORT_HOLD = 0.7
const SUPPORT_SLIDE = 3.5

export function supportPlayerDecision(w: World, p: PlayerRt, puck: PuckRt): BotDecision {
  const anchor = p.anchor ?? p.pos
  const n = norm(sub({ x: 0, y: 0 }, anchor))
  const along = { x: -n.y, y: n.x }
  if (puck.carrierId === p.id) {
    const opps = opponentsOf(w, p.team)
    const patient = w.t - p.holdSince > SUPPORT_HOLD * 3
    const mates = fielded(w, p.team).filter((q) => canPassTo(w, p.pos, q.pos, opps, patient ? 0.6 : 1.2) && !wallBlocks(p.pos, q.pos, w.goalWalls))
    const best = mates.sort((a, b) => nearestDist(b.pos, opps.filter((o) => o.role !== 'G')) - nearestDist(a.pos, opps.filter((o) => o.role !== 'G')))[0]
    if (best && w.t - p.holdSince > SUPPORT_HOLD && w.t - p.lastDecision > 0.3) return { intent: hold(p, best.pos), act: { kind: 'pass', to: best } }
    if (best) return { intent: hold(p, best.pos) }
    const mate = fielded(w, p.team).sort((a, b) => dist(a.pos, p.pos) - dist(b.pos, p.pos))[0]
    if (!mate) return { intent: hold(p) }
    const side = dot(sub(mate.pos, anchor), along) >= 0 ? 1 : -1
    const target = add(anchor, mul(along, side * SUPPORT_SLIDE * 1.3))
    return { intent: { target, speed: arrive(p, target, SPEEDS.slow), face: mate.pos } }
  }
  if (!puck.carrierId && dist(puck.pos, p.pos) < 2.5 && dist(puck.pos, anchor) < 4) {
    return { intent: { target: puck.pos, speed: SPEEDS.normal, face: puck.pos } }
  }
  const slide = clamp(dot(sub(puck.pos, anchor), along) * 0.6, -SUPPORT_SLIDE, SUPPORT_SLIDE)
  const target = add(anchor, mul(along, slide))
  return { intent: { target, speed: arrive(p, target, SPEEDS.normal), face: puck.pos } }
}
