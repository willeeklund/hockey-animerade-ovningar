import { createWorld, step } from '../engine/simulate'
import { dist, wrapAngle } from '../engine/vec'
import { DT, playerById, type PlayerRt, type World } from '../engine/world'
import { goalCenter, attackSide } from '../model/rink'
import type { Action, Frame, Scenario, SimEvent, Team, Vec } from '../model/types'

export const MATCH_SECONDS = 300
const GOAL_PAUSE = 2.5
const MAX_STEPS_PER_FRAME = 4
const HOLD_BEFORE_CHOICE = 0.3
const SECONDS_BETWEEN = 5
const SECONDS_BETWEEN_NEAR = 1.2
const NEAR_GOAL = 16
const SKATE_MAX = 8

export type Choice = { kind: 'shoot'; aim: number } | { kind: 'pass'; to: string } | { kind: 'skate'; to: Vec }

export interface PendingChoice {
  playerId: string
  nearGoal: boolean
}

interface Body {
  pos: Vec
  heading: number
}

export interface LiveMatch {
  scenario: Scenario
  world: World
  seed: number
  clock: number
  score: Record<Team, number>
  goalPause: number
  carry: number
  prev: Map<string, Body>
  over: boolean
  auto: boolean
  choice: PendingChoice | null
  choices: number
  chosenAt: number
  passedTo: string | null
}

const bodies = (w: World) => new Map<string, Body>([...w.roster.map((p) => [p.id, { pos: p.pos, heading: p.heading }] as const), ...w.pucks.map((k) => [k.id, { pos: k.pos, heading: 0 }] as const)])

function faceOff(m: LiveMatch) {
  m.world = createWorld({ ...m.scenario, settings: { ...m.scenario.settings, autonomous: true, seed: m.seed++ } })
  m.prev = bodies(m.world)
  m.chosenAt = -SECONDS_BETWEEN
  m.passedTo = null
}

export function createMatch(scenario: Scenario, seed = 1): LiveMatch {
  const m = { scenario, seed, clock: MATCH_SECONDS, score: { home: 0, away: 0 }, goalPause: 0, carry: 0, over: false, auto: false, choice: null, choices: 0 } as LiveMatch
  faceOff(m)
  return m
}

export const attackedGoal = (m: LiveMatch) => goalCenter(m.world.field, attackSide('home', m.world.scenario.settings))

const isSkater = (p: PlayerRt | undefined): p is PlayerRt => !!p && p.team === 'home' && p.role !== 'G'

function findChoice(m: LiveMatch): PendingChoice | null {
  const w = m.world
  const carrier = playerById(w, w.pucks[0].carrierId)
  if (m.auto || !isSkater(carrier) || carrier.idx < carrier.actions.length) return null
  if (w.t - carrier.holdSince < HOLD_BEFORE_CHOICE) return null
  const nearGoal = dist(carrier.pos, attackedGoal(m)) < NEAR_GOAL
  const wait = !nearGoal ? SECONDS_BETWEEN : m.passedTo === carrier.id ? 0 : SECONDS_BETWEEN_NEAR
  return w.t - m.chosenAt >= wait ? { playerId: carrier.id, nearGoal } : null
}

export function choose(m: LiveMatch, c: Choice) {
  const w = m.world
  const p = playerById(w, m.choice?.playerId ?? null)
  if (!p) return
  const base = { id: `val-${++m.choices}`, playerId: p.id }
  let action: Action
  if (c.kind === 'shoot') action = { ...base, kind: 'shoot', goal: attackSide('home', w.scenario.settings), aim: c.aim }
  else if (c.kind === 'pass') action = { ...base, kind: 'pass', toPlayerId: c.to }
  else {
    const d = dist(p.pos, c.to)
    const k = Math.min(1, SKATE_MAX / Math.max(d, 0.01))
    const to = { x: p.pos.x + (c.to.x - p.pos.x) * k, y: p.pos.y + (c.to.y - p.pos.y) * k }
    action = { ...base, kind: 'skate', path: [{ ...p.pos }, to], speed: 'fast' }
  }
  p.actions = [action]
  p.idx = 0
  p.idxStart = w.t
  p.pathS = 0
  m.passedTo = c.kind === 'pass' ? c.to : null
  m.chosenAt = w.t
  m.choice = null
}

function stepMatch(m: LiveMatch): SimEvent[] {
  if (m.goalPause > 0) {
    m.goalPause -= DT
    if (m.goalPause <= 0) faceOff(m)
    else m.prev = bodies(m.world)
    return []
  }
  const w = m.world
  m.prev = bodies(w)
  const seen = w.events.length
  step(w)
  for (const p of w.roster) {
    if (!p.actions.length || p.idx < p.actions.length) continue
    p.actions = []
    p.idx = 0
  }
  m.clock = Math.max(0, m.clock - DT)
  const events = w.events.slice(seen)
  if (events.some((e) => e.kind === 'goal')) {
    const right = w.pucks.some((k) => k.inGoal && k.pos.x > 0)
    m.score[right === (w.scenario.settings.homeAttacks === 'right') ? 'home' : 'away']++
    m.goalPause = GOAL_PAUSE
  }
  if (m.clock === 0) m.over = true
  else if (m.goalPause <= 0) m.choice = findChoice(m)
  return events
}

export function advanceMatch(m: LiveMatch, dt: number): SimEvent[] {
  if (m.over || m.choice) return []
  m.carry = Math.min(m.carry + dt, DT * MAX_STEPS_PER_FRAME)
  const events: SimEvent[] = []
  while (m.carry >= DT && !m.over && !m.choice) {
    m.carry -= DT
    events.push(...stepMatch(m))
  }
  return events
}

export function matchFrame(m: LiveMatch): Frame {
  const k = m.over || m.choice ? 1 : m.carry / DT
  const between = (id: string, now: Vec) => {
    const a = m.prev.get(id)?.pos ?? now
    return { x: a.x + (now.x - a.x) * k, y: a.y + (now.y - a.y) * k }
  }
  const players: Frame['players'] = {}
  for (const p of m.world.roster) {
    const h0 = m.prev.get(p.id)?.heading ?? p.heading
    players[p.id] = { ...between(p.id, p.pos), h: h0 + wrapAngle(p.heading - h0) * k }
  }
  const pucks: Frame['pucks'] = {}
  for (const q of m.world.pucks) pucks[q.id] = { ...between(q.id, q.pos), c: q.carrierId }
  return { t: m.world.t, players, pucks }
}
