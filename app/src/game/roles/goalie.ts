import { goalieSpot } from '../../engine/brain'
import { netView } from '../../engine/netView'
import { add, dist, distToSegment, dot, mul, norm, sub } from '../../engine/vec'
import { goalAcross, goalNormal } from '../../model/rink'
import type { Vec } from '../../model/types'
import { clamp01 } from '../chance'
import { attackedGoal, depthOf, type Choice, type LiveMatch } from '../liveMatch'
import { byLoss, type Option, type Role, type Stars } from './role'

const DEPTHS = [0.5, 0.9, 1.3, 1.8, 2.4, 3]

function read(s: LiveMatch, pos: Vec) {
  const w = s.world
  const puck = w.pucks[0].pos
  const goal = attackedGoal(s, 'away')
  const view = netView(goal, puck, { pos, heading: Math.atan2(puck.y - pos.y, puck.x - pos.x), scale: 1 })
  const g = { pos: goal.pos, n: goalNormal(goal), perp: goalAcross(goal) }
  const mates = w.players.filter((p) => p.team === 'away' && p.role !== 'G' && p.id !== w.pucks[0].carrierId && depthOf(goal, p.pos) > 0 && dist(p.pos, goal.pos) < 10)
  let across = 0
  for (const q of mates) {
    if (w.players.some((o) => o.team === 'home' && o.role !== 'G' && distToSegment(o.pos, puck, q.pos) < 0.9)) continue
    const time = dist(puck, q.pos) / 15 + 0.35
    across = Math.max(across, 0.6 * clamp01((dist(pos, goalieSpot(g, q.pos)) - time * 3.5) / 1.2))
  }
  const deke = dist(pos, puck) < 1.8 ? 0.35 : 0
  return { open: view.open + view.tight / 2, across, deke, value: 1 - view.open - view.tight / 2 - across - deke }
}

const spotOf = (s: LiveMatch, c: Choice): Vec => (c.kind === 'skate' ? c.to : attackedGoal(s, 'away').pos)

function candidates(s: LiveMatch): Choice[] {
  const goal = attackedGoal(s, 'away')
  const dir = norm(sub(s.world.pucks[0].pos, goal.pos))
  return DEPTHS.map((d) => ({ kind: 'skate', to: add(goal.pos, mul(dir, d)) }))
}

function why(s: LiveMatch, mine: Option, stars: Stars): string {
  const to = spotOf(s, mine.choice)
  const puck = s.world.pucks[0]
  const goal = attackedGoal(s, 'away')
  const r = read(s, to)
  if (stars === 3) return 'Bra! Du täckte nästan hela målet.'
  if (r.deke) return 'Du gick ut för långt. Då kan skytten åka runt dig.'
  if (r.across > 0.1) return 'Du hinner inte tillbaka om de passar tvärs över.'
  const line = norm(sub(puck.pos, goal.pos))
  const off = Math.abs(dot(sub(to, goal.pos), { x: -line.y, y: line.x }))
  if (off > 0.35) return 'Du stod snett. Ställ dig mitt emellan pucken och målet.'
  return 'Du stod för långt in. Kliv ut, så syns mindre av målet.'
}

export const goalie: Role = {
  candidates,
  value: (s, choice) => ({ choice, value: read(s, spotOf(s, choice)).value, kept: 1 }),
  stars: byLoss(0.07, 0.2),
  skill: () => 'goalie',
  why,
  advice: () => 'Bättre: ställ dig på linjen mellan pucken och målet.',
  lesson: () => ({ text: 'Målvakten ställer sig på linjen mellan pucken och målet, och kliver ut lite. Då syns mindre av målet för skytten.', show: null }),
}
