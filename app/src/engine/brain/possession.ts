import { clampToField } from '../../model/rink'
import type { Vec } from '../../model/types'
import { add, dist, lerp, mul, norm, sub } from '../vec'
import { hold, SPEEDS, type Intent, type PlayerRt, type World } from '../world'
import { arrive, canPassTo, closestTo, matesOf, nearestDist, other, pairUp, rivalSkaters, skaters, type BotDecision } from './sight'

function openSpot(w: World, p: PlayerRt, carrierPos: Vec | null): Vec {
  const opps = rivalSkaters(w, p.team)
  const mates = matesOf(w, p)
  const f = w.field
  const area = w.scenario.settings.area
  const step = area ? 1.5 : 2.5
  const xs = [area ? Math.min(area.x0, area.x1) + 1 : -f.halfLength + 2, area ? Math.max(area.x0, area.x1) - 1 : f.halfLength - 2]
  const ys = [area ? Math.min(area.y0, area.y1) + 1 : -f.halfWidth + 2, area ? Math.max(area.y0, area.y1) - 1 : f.halfWidth - 2]
  let best = p.pos
  let bestScore = -Infinity
  for (let x = xs[0]; x <= xs[1]; x += step) {
    for (let y = ys[0]; y <= ys[1]; y += step) {
      const c = { x, y }
      if (clampToField(f, c, 1.5).normal) continue
      let score = Math.min(8, nearestDist(c, opps)) - 0.25 * dist(c, p.pos)
      for (const q of mates) {
        const d = dist(c, q.pos)
        if (d < 5) score -= 5 - d
      }
      if (carrierPos) {
        const d = dist(c, carrierPos)
        if (d < 5) score -= (5 - d) * 1.5
        if (d > 16) score -= (d - 16) * 0.5
        if (canPassTo(w, carrierPos, c, opps, 1.4)) score += 2
      }
      if (score > bestScore) {
        bestScore = score
        best = c
      }
    }
  }
  return best
}

export function keepAwayCarrier(w: World, p: PlayerRt): BotDecision {
  const opps = rivalSkaters(w, p.team)
  const mates = matesOf(w, p)
  const canAct = w.t - p.holdSince > 0.5 && w.t - p.lastDecision > 0.3
  const space = (pos: Vec) => Math.min(6, nearestDist(pos, opps))
  if (canAct && mates.length > 0) {
    const mine = space(p.pos)
    const pressured = nearestDist(p.pos, opps) < 2.5
    let best: PlayerRt | undefined
    let bestScore = -Infinity
    for (const q of mates) {
      const d = dist(p.pos, q.pos)
      if (d < 3 || d > 16) continue
      if (!canPassTo(w, p.pos, q.pos, opps, 1.4)) continue
      const s = space(q.pos)
      if (s > bestScore) {
        bestScore = s
        best = q
      }
    }
    const quick = !!w.scenario.settings.area && w.t - p.holdSince > 1.2
    if (best && (bestScore > mine + 1.5 || (pressured && bestScore > 2.5) || quick)) {
      return { intent: hold(p), act: { kind: 'pass', to: best } }
    }
  }
  const target = openSpot(w, p, null)
  return { intent: { target, speed: arrive(p, target, SPEEDS.normal) } }
}

export function keepAwaySupport(w: World, p: PlayerRt, carrierPos: Vec): Intent {
  const target = openSpot(w, p, carrierPos)
  return { target, speed: arrive(p, target, SPEEDS.fast * 0.85), face: carrierPos }
}

export function keepAwayDefend(w: World, p: PlayerRt, carrierPos: Vec, carrierId: string | null, press: boolean): Intent {
  const defenders = skaters(w, p.team)
  const presser = press ? closestTo(defenders, carrierPos)[0] : undefined
  if (presser?.id === p.id) return { target: add(carrierPos, mul(norm(sub(p.pos, carrierPos)), 0.6)), speed: SPEEDS.fast, face: carrierPos }
  const attackers = closestTo(skaters(w, other(p.team)).filter((a) => a.id !== carrierId), carrierPos)
  const man = pairUp(attackers, defenders.filter((d) => d.id !== presser?.id)).get(p.id)
  const target = man ? lerp(man.pos, carrierPos, 0.3) : lerp(p.pos, carrierPos, 0.4)
  return { target, speed: arrive(p, target, SPEEDS.fast), face: carrierPos }
}
