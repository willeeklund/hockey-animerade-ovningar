import { bestHole, openChance } from '../engine/duelPlay'
import { cellTarget, netView } from '../engine/netView'
import { dist } from '../engine/vec'
import type { PlayerRt, World } from '../engine/world'
import type { Goal, Vec } from '../model/types'
import { AIM_JITTER, attackedGoal, blockerOf, depthOf, goalieOf, postSeal, stickOf, type Aim, type LiveMatch } from './liveMatch'

const SPREAD = [-AIM_JITTER / 2, 0, AIM_JITTER / 2]

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
export const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length)

function goalieView(w: World, goal: Goal, from: Vec) {
  const g = goalieOf(w, goal)
  return netView(goal, from, g && { pos: g.pos, heading: g.heading, scale: 1 })
}

export function chanceAt(m: LiveMatch, shooter: PlayerRt, goal: Goal, aim: Aim, view = goalieView(m.world, goal, stickOf(shooter))) {
  const from = stickOf(shooter)
  if (depthOf(goal, from) < 0.4 || blockerOf(m.world, goal, shooter, from, aim.lat)) return 0
  const d = dist(from, goal.pos)
  return (1 - m.rules.save) * (1 - postSeal(goal, from, goalieOf(m.world, goal))) * mean(SPREAD.flatMap((a) => SPREAD.map((b) => openChance(view, d, aim.lat + a, Math.max(0.04, aim.z + b)))))
}

export function bestAim(m: LiveMatch, shooter: PlayerRt): Aim & { chance: number } {
  const goal = attackedGoal(m, shooter.team)
  const view = goalieView(m.world, goal, stickOf(shooter))
  const hole = bestHole(view)
  const aim = hole ? cellTarget(goal, hole.i, hole.j) : { lat: 0, z: 0.6 }
  return { lat: aim.lat, z: aim.z, chance: chanceAt(m, shooter, goal, aim, view) }
}
