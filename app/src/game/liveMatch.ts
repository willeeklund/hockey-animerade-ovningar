import { createWorld, step } from '../engine/simulate'
import { shotResult, type ShotResult } from '../engine/duelPlay'
import { GOAL_HEIGHT } from '../engine/netView'
import { add, dist, distToSegment, dot, fromAngle, mul, norm, sub, wrapAngle } from '../engine/vec'
import { DT, playerById, SHOT_SPEED, STICK_REACH, type PlayerRt, type World } from '../engine/world'
import { attackSide, goalAcross, goalNormal, goalPoint, nearestGoal, RINK } from '../model/rink'
import type { Action, Frame, Goal, Scenario, SimEvent, Team, Vec } from '../model/types'

export const MATCH_SECONDS = 300
const GOAL_PAUSE = 2.5
const MAX_STEPS_PER_FRAME = 4
const HOLD_BEFORE_CHOICE = 0.3
const SECONDS_BETWEEN = 2.5
const SECONDS_BETWEEN_NEAR = 1
const NEAR_GOAL = 16
const MIN_DEPTH = 1.5
const SHOT_SPOT = { depth: 7.5, lateral: 3 }
const AIM_JITTER = 0.09
const BLOCK_RADIUS = 0.35
const OUTCOME_SECONDS = 1.3
const PUCK_HEIGHT = 0.04

export type Outcome = ShotResult | 'block'

export interface Aim {
  lat: number
  z: number
}

export interface Flight extends Aim {
  goal: Goal
  stopperId: string | null
  result: Outcome
  startDepth: number
  stopDepth: number
}

export type Choice = ({ kind: 'shoot' } & Aim) | { kind: 'pass'; to: string } | { kind: 'skate'; to: Vec }

export interface PendingChoice {
  playerId: string
  nearGoal: boolean
  aiming: boolean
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
  arrived: string | null
  aim: (Aim & { playerId: string }) | null
  flight: Flight | null
  lastShot: Outcome | null
  outcome: { result: Outcome; until: number } | null
}

const bodies = (w: World) => new Map<string, Body>([...w.roster.map((p) => [p.id, { pos: p.pos, heading: p.heading }] as const), ...w.pucks.map((k) => [k.id, { pos: k.pos, heading: 0 }] as const)])

function faceOff(m: LiveMatch) {
  m.world = createWorld({ ...m.scenario, settings: { ...m.scenario.settings, autonomous: true, seed: m.seed++ } })
  m.prev = bodies(m.world)
  Object.assign(m, { chosenAt: -SECONDS_BETWEEN, passedTo: null, arrived: null, aim: null, flight: null, outcome: null })
}

export function createMatch(scenario: Scenario, seed = 1): LiveMatch {
  const m = { scenario, seed, clock: MATCH_SECONDS, score: { home: 0, away: 0 }, goalPause: 0, carry: 0, over: false, auto: false, choice: null, choices: 0, lastShot: null } as LiveMatch
  faceOff(m)
  return m
}

export const attackedGoal = (m: LiveMatch) => nearestGoal(m.world.goals, { x: 0, y: 0 }, attackSide('home', m.world.scenario.settings))!

const depthOf = (g: Goal, p: Vec) => dot(sub(p, g.pos), goalNormal(g))

const isMine = (p: PlayerRt | undefined): p is PlayerRt => !!p && p.team === 'home' && p.role !== 'G'

const myCarrier = (w: World) => {
  const p = playerById(w, w.pucks[0].carrierId)
  return isMine(p) ? p : undefined
}

function findChoice(m: LiveMatch): PendingChoice | null {
  const w = m.world
  const p = myCarrier(w)
  if (m.auto || !p || p.idx < p.actions.length) return null
  const goal = attackedGoal(m)
  const nearGoal = dist(p.pos, goal.pos) < NEAR_GOAL && depthOf(goal, p.pos) > MIN_DEPTH
  if (m.arrived !== p.id) {
    if (w.t - p.holdSince < HOLD_BEFORE_CHOICE) return null
    const wait = !nearGoal ? SECONDS_BETWEEN : m.passedTo === p.id ? 0 : SECONDS_BETWEEN_NEAR
    if (w.t - m.chosenAt < wait) return null
  }
  return { playerId: p.id, nearGoal, aiming: false }
}

export function shotSpot(m: LiveMatch): Vec | null {
  const p = playerById(m.world, m.choice?.playerId ?? null)
  if (!p) return null
  const goal = attackedGoal(m)
  const lat = dot(sub(p.pos, goal.pos), goalAcross(goal)) * 0.4
  const side = Math.max(-SHOT_SPOT.lateral, Math.min(SHOT_SPOT.lateral, lat))
  return add(goalPoint(goal, side), mul(goalNormal(goal), SHOT_SPOT.depth))
}

export function choose(m: LiveMatch, c: Choice) {
  const w = m.world
  const p = playerById(w, m.choice?.playerId ?? null)
  if (!p) return
  const base = { id: `val-${++m.choices}`, playerId: p.id }
  let action: Action
  if (c.kind === 'shoot') {
    action = { ...base, kind: 'shoot', goal: attackSide('home', w.scenario.settings), aim: c.lat }
    m.aim = { playerId: p.id, lat: c.lat, z: c.z }
  } else if (c.kind === 'pass') action = { ...base, kind: 'pass', toPlayerId: c.to }
  else action = { ...base, kind: 'skate', path: [{ ...p.pos }, c.to], speed: 'fast', contested: true }
  p.actions = [action]
  p.idx = 0
  p.idxStart = w.t
  p.pathS = 0
  m.passedTo = c.kind === 'pass' ? c.to : null
  m.arrived = null
  m.chosenAt = w.t
  m.choice = null
}

function launch(m: LiveMatch, aim: Aim, shooter: PlayerRt) {
  const w = m.world
  const puck = w.pucks[0]
  const goal = attackedGoal(m)
  const from = add(shooter.pos, fromAngle(shooter.heading, STICK_REACH))
  Object.assign(puck, { pos: from, carrierId: null, inGoal: false, intended: null, lastTeam: shooter.team })
  const goalie = w.players.find((p) => p.role === 'G' && nearestGoal(w.goals, p.pos) === goal)
  const jitter = () => (w.rng() + w.rng() + w.rng() - 1.5) * AIM_JITTER
  const lat = aim.lat + jitter()
  const z = Math.max(PUCK_HEIGHT, aim.z + jitter())
  const mouth = goalPoint(goal, lat)
  const blocker = w.players
    .filter((p) => p.team !== shooter.team && p.role !== 'G' && depthOf(goal, p.pos) < depthOf(goal, from) && distToSegment(p.pos, from, mouth) < BLOCK_RADIUS)
    .sort((a, b) => dist(a.pos, from) - dist(b.pos, from))[0]
  const result: Outcome = blocker ? 'block' : shotResult(goal, from, goalie && { pos: goalie.pos, heading: goalie.heading, scale: 1 }, lat, z, w.rng)
  puck.vel = mul(norm(sub(mouth, from)), SHOT_SPEED)
  puck.noPickup = Object.fromEntries(w.players.map((p) => [p.id, w.t + 1.5]))
  const stopper = blocker ?? (result === 'save' ? goalie : undefined)
  const stopDepth = stopper ? Math.max(0.3, depthOf(goal, stopper.pos) + 0.3) : 0.1
  m.flight = { goal, stopperId: stopper?.id ?? null, lat, z, result, startDepth: Math.max(0.5, depthOf(goal, from)), stopDepth }
  m.lastShot = result
}

function endFlight(m: LiveMatch, f: Flight) {
  const w = m.world
  const puck = w.pucks[0]
  const stopper = playerById(w, f.stopperId)
  m.flight = null
  m.outcome = { result: f.result, until: w.t + OUTCOME_SECONDS }
  if (f.result === 'block' && stopper) w.events.push({ t: w.t, kind: 'rebound', playerId: stopper.id })
  if (f.result === 'save' && stopper) {
    w.events.push({ t: w.t, kind: 'save', playerId: stopper.id })
    if (w.rng() < 0.5) {
      Object.assign(puck, { carrierId: stopper.id, vel: { x: 0, y: 0 }, lastTeam: stopper.team, intended: null })
      stopper.holdSince = w.t
      return
    }
  }
  const out = goalNormal(f.goal)
  const side = { x: -out.y, y: out.x }
  puck.pos = add(f.goal.pos, add(mul(out, f.stopDepth + 0.3), mul(side, dot(sub(puck.pos, f.goal.pos), side))))
  puck.vel = mul(norm(add(out, mul(side, (w.rng() - 0.5) * 2.4))), 4 + w.rng() * 3)
  puck.noPickup = stopper ? { [stopper.id]: w.t + 0.8 } : {}
}

function willStop(m: LiveMatch, f: Flight) {
  if (f.result === 'goal' || f.result === 'miss') return false
  const puck = m.world.pucks[0]
  return depthOf(f.goal, add(puck.pos, mul(puck.vel, DT))) <= f.stopDepth
}

function clearDone(m: LiveMatch) {
  const w = m.world
  for (const p of w.roster) {
    const a = p.actions[0]
    if (!a) continue
    const carries = w.pucks[0].carrierId === p.id
    const lost = a.kind === 'skate' && !carries
    if (p.idx < p.actions.length && !lost) continue
    if (a.kind === 'skate' && carries) m.arrived = p.id
    p.actions = []
    p.idx = 0
  }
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
  if (m.flight && willStop(m, m.flight)) endFlight(m, m.flight)
  const mine = m.auto ? undefined : myCarrier(w)
  if (mine) mine.lastDecision = w.t
  step(w)
  m.clock = Math.max(0, m.clock - DT)
  const shooter = playerById(w, m.aim?.playerId ?? null)
  const shot = w.events.findIndex((e, i) => i >= seen && e.kind === 'shot' && e.playerId === shooter?.id)
  if (m.aim && shooter && shot >= 0) {
    w.events.length = shot + 1
    launch(m, m.aim, shooter)
  }
  if (shooter?.idx !== 0) m.aim = null
  const events = w.events.slice(seen)
  clearDone(m)
  if (m.flight && (w.pucks[0].carrierId || depthOf(m.flight.goal, w.pucks[0].pos) < 0)) m.flight = null
  if (events.some((e) => e.kind === 'goal')) {
    const right = w.pucks.some((k) => k.inGoal && k.pos.x > 0)
    m.score[right === (w.scenario.settings.homeAttacks === 'right') ? 'home' : 'away']++
    m.goalPause = GOAL_PAUSE
  }
  if (m.clock === 0) m.over = true
  else if (m.goalPause <= 0) m.choice = findChoice(m)
  return events
}

export function puckHeight(m: LiveMatch) {
  const f = m.flight
  if (!f) return 0
  const k = 1 - depthOf(f.goal, m.world.pucks[0].pos) / f.startDepth
  return f.z * Math.max(0, Math.min(1, k))
}

export const AIM_LIMIT = { lat: RINK.goalHalfWidth - 0.04, low: PUCK_HEIGHT, high: GOAL_HEIGHT - 0.04 }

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
