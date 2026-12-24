import type { Field } from '../model/rink'
import type { WallSet } from './walls'
import type { Action, Goal, Role, Scenario, SimEvent, Team, Vec } from '../model/types'

export const DT = 1 / 30

export const SPEEDS = { slow: 3.2, normal: 5.6, fast: 7.6 }
export const STICK_REACH = 0.75
export const PASS_SPEED = 15
export const SHOT_SPEED = 27
export const GOALIE_CORE = 0.5
export const GOALIE_REACH = 0.85

export interface PlayerRt {
  id: string
  team: Team
  role: Role
  neutral?: boolean
  support?: boolean
  anchor?: Vec
  pos: Vec
  vel: Vec
  heading: number
  actions: Action[]
  idx: number
  idxStart: number
  pathS: number
  holdSince: number
  lastDecision: number
  lastPoke: number
  backward: boolean
  queue: boolean
}

export interface PuckRt {
  id: string
  pos: Vec
  vel: Vec
  carrierId: string | null
  noPickup: Record<string, number>
  intended: string | null
  inGoal: boolean
  lastTeam: Team | null
  scripted: boolean
  wasInZone: Partial<Record<Team, boolean>>
  spare: boolean
  freeSince: number | null
  lift: boolean
}

export interface Intent {
  target: Vec
  speed: number
  face?: Vec
  scripted?: boolean
  back?: boolean
}

export interface Boost {
  speed: number
  poke: number
}

export type DefenceStyle = 'man' | 'cover'

export interface World {
  boost?: Partial<Record<Team, Boost>>
  defence?: Partial<Record<Team, DefenceStyle>>
  t: number
  players: PlayerRt[]
  roster: PlayerRt[]
  pucks: PuckRt[]
  pool: PuckRt[]
  cones: Vec[]
  walls: WallSet
  goalWalls: WallSet
  bodyWalls: WallSet
  goals: Goal[]
  rng: () => number
  events: SimEvent[]
  scenario: Scenario
  field: Field
  tidy: boolean
  actionEnds: Record<string, number>
}

export function playerById(w: World, id: string | null) {
  return id ? w.players.find((p) => p.id === id) : undefined
}

export function puckCarriedBy(w: World, playerId: string) {
  return w.pucks.find((k) => k.carrierId === playerId)
}

export const benched = (p: PlayerRt) => {
  const a = p.actions[p.idx]
  return p.queue && a?.kind === 'wait' && !a.untilPuck
}

export function hold(p: PlayerRt, face?: Vec): Intent {
  return { target: p.pos, speed: 0, face }
}
