import { template } from '../../editor/templates'
import { goalieSpot } from '../../engine/brain'
import { mulberry32 } from '../../engine/vec'
import { attackSide, clampToField, FIELDS, goalAcross, goalNormal, goalsOf, nearestGoal } from '../../model/rink'
import type { Action, Player, Scenario, Vec } from '../../model/types'
import type { Drill, Move, Spot } from './types'

const JITTER = 0.5

const HOME_IDS = ['h1', 'h2', 'h3', 'h4', 'h5']
const AWAY_IDS = ['a1', 'a2', 'a3', 'a4', 'a5']

const ZONE_LABELS = ['C', 'LW', 'LD']

export function lineup(skaters: 3 | 5): Scenario {
  if (skaters === 5) return template('5v5')
  const s = template('zone3v3')
  return { ...s, players: s.players.map((p) => (p.role === 'G' ? p : { ...p, label: ZONE_LABELS[Number(p.id[1]) - 1] })) }
}

function toZone(p: Vec, end: number): Vec {
  const { goalLineX, goalY } = FIELDS.zone
  return clampToField(FIELDS.zone, { x: p.x - end * (FIELDS.full.goalLineX - goalLineX), y: p.y + goalY }, 1).pos
}

export const setupOf = (d: Drill, seed: number) => d.setups[(seed - 1) % d.setups.length]

function movesOf({ path, speed }: Move, p: Player, at: (s: Spot) => Vec): Action[] {
  const own = { playerId: p.id }
  const skate: Action[] = [
    { ...own, id: `${p.id}-start`, kind: 'wait', seconds: 0.1 },
    { ...own, id: `${p.id}-skate`, kind: 'skate', speed, path: [p.pos, ...path.map(at)] },
  ]
  return p.team === 'home' ? [...skate, { ...own, id: `${p.id}-ready`, kind: 'wait', seconds: 2.5, untilPuck: true }] : skate
}

export function situation(d: Drill, seed: number, look: Scenario['settings']): Scenario {
  const rng = mulberry32(seed * 7 + 3)
  const small = d.size === 'zone'
  const settings = { ...look, layout: small ? ('zone' as const) : undefined, seed, offside: false }
  const full = template('5v5')
  const base = small ? { ...full, settings, players: full.players.map((p) => (p.role === 'G' ? { ...p, pos: toZone(p.pos, Math.sign(p.pos.x)) } : p)) } : full
  const end = d.control === 'attack' ? 1 : -1
  const setup = setupOf(d, seed)
  const flip = Math.floor((seed - 1) / d.setups.length) % 2 ? -1 : 1
  const at = ([x, y]: Spot, j = JITTER) => {
    const p = { x: x + (rng() * 2 - 1) * j, y: flip * (y + (rng() * 2 - 1) * j) }
    return small ? toZone(p, end) : p
  }
  const roleOf = (p: Player, i: number, n: number): Player => ({ ...p, role: n > 3 ? p.role : i < 3 ? 'F' : 'D' })
  const place = (ids: string[], spots: Spot[], heading: number) =>
    spots.map((s, i) => ({ ...roleOf(base.players.find((p) => p.id === ids[i])!, i, spots.length), pos: at(s), heading }))
  const defending = d.control !== 'attack'
  const home = place(HOME_IDS, setup.home, 0)
  const away = place(AWAY_IDS, setup.away, Math.PI)
  const carrier = defending ? away[0] : home[0]
  const goal = nearestGoal(goalsOf(base), carrier.pos, attackSide(carrier.team, base.settings))!
  const ready = goalieSpot({ pos: goal.pos, n: goalNormal(goal), perp: goalAcross(goal) }, carrier.pos)
  const keepers = base.players
    .filter((p) => p.role === 'G')
    .map((p) => (p.team === carrier.team ? p : { ...p, pos: setup.goalie ? at(setup.goalie, 0.1) : ready, heading: Math.atan2(carrier.pos.y - ready.y, carrier.pos.x - ready.x) }))
  const actions = (setup.moves ?? []).flatMap((move) => movesOf(move, [...home, ...away].find((p) => p.id === move.who)!, (p) => at(p, 0.2)))
  return {
    ...base,
    actions,
    players: [...home, ...away, ...keepers],
    pucks: [{ id: 'k1', pos: { x: carrier.pos.x + (defending ? -0.7 : 0.7), y: carrier.pos.y } }],
    settings,
  }
}

export function castOf(d: Drill, look: Scenario['settings']): Scenario {
  const all = d.setups.map((_, i) => situation(d, i + 1, look))
  return { ...all[0], players: [...new Map(all.flatMap((s) => s.players.map((p) => [p.id, p] as const))).values()] }
}
