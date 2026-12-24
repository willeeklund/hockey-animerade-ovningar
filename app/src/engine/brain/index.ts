import type { Vec } from '../../model/types'
import { add, mul } from '../vec'
import { hold, playerById, SPEEDS, type Intent, type PlayerRt, type PuckRt, type World } from '../world'
import { carrierDecision } from './carrier'
import { defendIntent } from './defence'
import { goalieDecision } from './goalie'
import { keepAwayCarrier, keepAwayDefend, keepAwaySupport } from './possession'
import { closestTo, fielded, focusPuck, keepAway, other, type BotDecision } from './sight'
import { supportIntent, supportPlayerDecision } from './support'

export { markIntent } from './defence'
export { goalieIntent, goalieSpot } from './goalie'
export { attackGoalRef, focusPuck, guardGoal, keepAway, type BotAct, type GoalRef } from './sight'

const support = (w: World, p: PlayerRt, puck: Vec, carrierId: string | null): Intent => (keepAway(w, p.team) ? keepAwaySupport(w, p, puck) : supportIntent(w, p, puck, carrierId))

const defend = (w: World, p: PlayerRt, puck: Vec, carrierId: string | null, press = true): Intent =>
  keepAway(w, other(p.team)) ? keepAwayDefend(w, p, puck, carrierId, press) : defendIntent(w, p, puck, carrierId, press)

const chase = (puck: PuckRt, speed: number): Intent => ({ target: add(puck.pos, mul(puck.vel, 0.3)), speed, face: puck.pos })

function looseIntent(w: World, p: PlayerRt, puck: PuckRt): Intent {
  const chaser = closestTo(fielded(w, p.team), puck.pos)[0]
  const forMate = puck.intended !== p.id && playerById(w, puck.intended)?.team === p.team
  if (chaser?.id === p.id && !forMate) return chase(puck, SPEEDS.fast)
  if (puck.intended === p.id) return chase(puck, SPEEDS.normal)
  return puck.lastTeam === p.team ? support(w, p, puck.pos, null) : defend(w, p, puck.pos, null)
}

export function botDecision(w: World, p: PlayerRt): BotDecision {
  const puck = focusPuck(w, p)
  if (p.role === 'G') return goalieDecision(w, p, puck)
  if (!puck) return { intent: hold(p) }
  if (p.support) return supportPlayerDecision(w, p, puck)
  const carrier = playerById(w, puck.carrierId)
  if (!carrier) return { intent: looseIntent(w, p, puck) }
  if (carrier.id === p.id && carrier.role !== 'C') return keepAway(w, p.team) ? keepAwayCarrier(w, p) : carrierDecision(w, p)
  const fixed = carrier.support || carrier.role === 'C'
  const id = carrier.role === 'C' && !carrier.support ? null : carrier.id
  const at = fixed ? puck.pos : carrier.pos
  return { intent: carrier.team === p.team ? support(w, p, at, id) : defend(w, p, at, id, !fixed) }
}
