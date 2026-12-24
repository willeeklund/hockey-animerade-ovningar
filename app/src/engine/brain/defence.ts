import type { Vec } from '../../model/types'
import { markPosition } from '../marking'
import { add, clamp, dist, dot, len, lerp, mul, norm, sub } from '../vec'
import { playerById, SPEEDS, type DefenceStyle, type Intent, type PlayerRt, type World } from '../world'
import { arrive, closestTo, depthOf, fielded, focusPuck, latOf, local, other, ownGoalRef, pairUp, ranked, type GoalRef } from './sight'

const GAP_HOLD = 1.8

export function markIntent(w: World, p: PlayerRt, man: PlayerRt): Intent {
  const puck = focusPuck(w, man)
  const own = ownGoalRef(w, p.team, man.pos)
  const mark = markPosition({
    field: w.field,
    ownGoal: own.pos,
    ownGoalNormal: own.n,
    man: man.pos,
    manVel: man.vel,
    puck: puck?.pos ?? null,
    manHasPuck: puck?.carrierId === man.id,
    self: p.pos,
  })
  const toGoal = norm(sub(own.pos, man.pos))
  const gap = dot(sub(p.pos, man.pos), toGoal)
  if (puck?.carrierId === man.id && gap > GAP_HOLD && dot(p.vel, toGoal) > 1 && dist(p.pos, own.pos) > 3) {
    const retreat = dot(man.vel, toGoal) - 1.25 * (gap - GAP_HOLD)
    if (retreat < 0) return { target: mark.pos, speed: Math.min(SPEEDS.fast, -retreat), face: puck.pos, back: true }
    return { target: add(man.pos, mul(toGoal, gap + 1.2)), speed: Math.min(SPEEDS.fast, retreat + 1), face: puck.pos, back: true }
  }
  const speed = Math.min(SPEEDS.fast, len(man.vel) + 2.5 * dist(p.pos, mark.pos))
  if (puck?.carrierId === man.id && gap > 0 && dot(man.vel, toGoal) > 2) {
    return { target: mark.pos, speed, face: lerp(man.pos, sub(p.pos, mul(toGoal, 3)), 0.5), back: true }
  }
  return { target: mark.pos, speed, face: mark.face, back: true }
}

interface Shape {
  w: World
  p: PlayerRt
  g: GoalRef
  puck: Vec
  carrier: PlayerRt | undefined
  defenders: PlayerRt[]
  attackers: PlayerRt[]
  press: boolean
}

function shapeOf(w: World, p: PlayerRt, puck: Vec, carrierId: string | null, press: boolean): Shape {
  const g = ownGoalRef(w, p.team, puck)
  const attackers = closestTo(fielded(w, other(p.team)).filter((a) => a.id !== carrierId), g.pos)
  return { w, p, g, puck, carrier: playerById(w, carrierId), defenders: fielded(w, p.team), attackers, press }
}

function pressPuck({ g, puck }: Shape): Intent {
  const gap = clamp(dist(puck, g.pos) * 0.06, 1.4, 2.2)
  return { target: add(puck, mul(norm(sub(g.pos, puck)), gap)), speed: SPEEDS.fast, face: puck, back: true }
}

function manToMan(s: Shape): Intent {
  const { w, p, g, puck, carrier, defenders, attackers } = s
  const presser = s.press ? closestTo(defenders, puck)[0] : undefined
  if (presser?.id === p.id) return carrier && p.actions.length > 0 ? markIntent(w, p, carrier) : pressPuck(s)
  const man = pairUp(attackers, defenders.filter((d) => d.id !== presser?.id)).get(p.id)
  const slot = add(g.pos, mul(g.n, 5))
  if (!man) return { target: slot, speed: arrive(p, slot, SPEEDS.normal), face: puck }
  const target = lerp(add(man.pos, mul(norm(sub(g.pos, man.pos)), 1.8)), slot, 0.2)
  return { target, speed: arrive(p, target, SPEEDS.fast), face: puck, back: true }
}

const BEATEN = 5
const RUSH = 6
const LANE = { share: 0.45, deep: 1.2, least: 2.5 }
const HOME = { depth: 4, reach: 6 }
const LAST = { gap: 1.6, perM: 0.09, most: 3.6, close: 7 }

const isBeaten = ({ g, puck }: Shape, d: PlayerRt) => depthOf(g, d.pos) > depthOf(g, puck) + 0.5 && dist(d.pos, g.pos) > dist(puck, g.pos)

function coverPass({ p, g, puck }: Shape, mate: PlayerRt): Intent {
  const lane = lerp(puck, mate.pos, LANE.share)
  const depth = Math.max(LANE.least, Math.min(depthOf(g, puck), depthOf(g, mate.pos)) - LANE.deep)
  const target = local(g, depth, latOf(g, lane))
  return { target, speed: arrive(p, target, SPEEDS.fast), face: puck, back: true }
}

function holdLastLine({ p, g, puck }: Shape, carrier: PlayerRt, out: number): Intent {
  const lead = add(puck, mul(carrier.vel, 0.35))
  const target = add(lead, mul(norm(sub(g.pos, lead)), Math.min(LAST.most, LAST.gap + LAST.perM * (out - LAST.close))))
  return { target, speed: Math.min(SPEEDS.fast, len(carrier.vel) + 2 * dist(p.pos, target)), face: puck, back: true }
}

function cover(s: Shape): Intent {
  const { w, p, g, puck, carrier, defenders, attackers } = s
  const own = g.pos
  const home = defenders.filter((d) => !isBeaten(s, d))
  const alone = home.length === 1 && home[0].id === p.id
  const mate = alone ? attackers.find((a) => dist(a.pos, own) < dist(puck, own) + RUSH && depthOf(g, a.pos) > 0) : undefined
  if (mate) return coverPass(s, mate)

  const presser = ranked(defenders, (d) => dist(d.pos, puck) + (isBeaten(s, d) ? BEATEN : 0))[0]
  const out = dist(puck, own)
  if (presser?.id === p.id) return carrier && alone && out > LAST.close ? holdLastLine(s, carrier, out) : pressPuck(s)

  const caughtUpIce = (d: PlayerRt) => isBeaten(s, d) && dist(d.pos, own) > HOME.reach
  if (caughtUpIce(p)) return { target: local(g, HOME.depth, clamp(latOf(g, p.pos) * 0.3, -2, 2)), speed: SPEEDS.fast, face: puck }

  const markOf = (a: PlayerRt) => markPosition({ field: w.field, ownGoal: own, ownGoalNormal: g.n, man: a.pos, manVel: a.vel, puck, manHasPuck: false })
  const man = pairUp(attackers, ranked(defenders, () => 0).filter((d) => d.id !== presser?.id && !caughtUpIce(d)), (a) => markOf(a).pos).get(p.id)
  if (man) {
    const mark = markOf(man)
    return { target: mark.pos, speed: Math.min(SPEEDS.fast, len(man.vel) + 2.5 * dist(p.pos, mark.pos)), face: mark.face, back: true }
  }
  const target = local(g, HOME.depth, clamp(latOf(g, puck) * 0.25, -2, 2))
  return { target, speed: arrive(p, target, SPEEDS.fast), face: puck, back: true }
}

const STYLES: Record<DefenceStyle, (s: Shape) => Intent> = { man: manToMan, cover }

export function defendIntent(w: World, p: PlayerRt, puck: Vec, carrierId: string | null, press: boolean): Intent {
  return STYLES[w.defence?.[p.team] ?? 'man'](shapeOf(w, p, puck, carrierId, press))
}
