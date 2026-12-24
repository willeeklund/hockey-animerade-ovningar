import { createWorld, step } from '../engine/simulate'
import { shotResult, type ShotResult } from '../engine/duelPlay'
import { GOAL_HEIGHT } from '../engine/netView'
import { add, dist, distToSegment, dot, fromAngle, mul, mulberry32, norm, sub, wrapAngle } from '../engine/vec'
import { DT, playerById, SHOT_SPEED, STICK_REACH, type Boost, type DefenceStyle, type PlayerRt, type World } from '../engine/world'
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
const SHOT_SPOT = { depth: 5.5, lateral: 2.5 }
export const AIM_JITTER = 0.09
const BLOCK_RADIUS = 0.35
const OUTCOME_SECONDS = 1.3
const PUCK_HEIGHT = 0.04
const DEFEND_EVERY = 1.6
const GOALIE_EVERY = 1.1
const GOALIE_HOLD = 1.2
const GOALIE_NEAR = 13
const START_SPEED = 3.5
const COAST_ROOM = 9
const SEAL = { from: 48, full: 63, most: 0.85, side: 0.25 }
const SLOT = { depth: 7, width: 9 }
const ROUND = { from: 4.5, wide: 2.8, to: 3.5, behind: 1.9, spot: { depth: 1.3, lateral: 3 } }

export type Control = 'attack' | 'defend' | 'goalie'

export interface Rules {
  seconds: number
  control: Control
  boost: Partial<Record<Team, Boost>>
  save: number
  think: number | null
  suddenDeath: boolean
  iceOnly?: boolean
  start?: Record<Team, number>
  rivals: DefenceStyle
}

export const PLAIN_RULES: Rules = { seconds: MATCH_SECONDS, control: 'attack', boost: {}, save: 0, think: null, suddenDeath: false, rivals: 'cover' }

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

export type Choice = ({ kind: 'shoot' } & Aim) | { kind: 'pass'; to: string } | { kind: 'skate'; to: Vec } | { kind: 'mark'; to: string }

export interface PendingChoice {
  playerId: string
  nearGoal: boolean
  aiming: boolean
  left: number | null
}

interface Body {
  pos: Vec
  heading: number
}

export interface LiveMatch {
  scenario: Scenario
  rules: Rules
  late: number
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
  m.world.boost = m.rules.boost
  m.world.defence = { home: 'cover', away: m.rules.rivals }
  m.prev = bodies(m.world)
  Object.assign(m, { chosenAt: -SECONDS_BETWEEN, passedTo: null, arrived: null, aim: null, flight: null, outcome: null })
}

export function createMatch(scenario: Scenario, seed = 1, rules: Rules = PLAIN_RULES): LiveMatch {
  const m = { scenario, rules, late: 0, seed, clock: rules.seconds, score: rules.start ? { ...rules.start } : { home: 0, away: 0 }, goalPause: 0, carry: 0, over: false, auto: false, choice: null, choices: 0, lastShot: null } as LiveMatch
  faceOff(m)
  return m
}

export function startSituation(m: LiveMatch, scenario: Scenario, seed: number) {
  Object.assign(m, { scenario, seed, clock: m.rules.seconds, goalPause: 0, carry: 0, choice: null, over: false, score: { home: 0, away: 0 }, lastShot: null })
  faceOff(m)
  for (const p of m.world.roster) {
    p.holdSince = m.rules.control === 'attack' ? -1 : 0
    if (p.role !== 'G' && Math.abs(p.pos.x) < m.world.field.goalLineX - COAST_ROOM) p.vel = fromAngle(p.heading, START_SPEED)
  }
}

export const attackedGoal = (m: LiveMatch, team: Team = 'home') => nearestGoal(m.world.goals, { x: 0, y: 0 }, attackSide(team, m.world.scenario.settings))!

export function snapshot(m: LiveMatch): LiveMatch {
  return { ...m, prev: new Map(), flight: null, outcome: null, world: { ...copyWorld(m.world), rng: undefined as unknown as World['rng'] } }
}

export function restore(s: LiveMatch, seed: number): LiveMatch {
  const world = { ...copyWorld(s.world), rng: mulberry32(seed) }
  return { ...s, score: { ...s.score }, choice: s.choice && { ...s.choice }, carry: 0, prev: bodies(world), world }
}

function copyWorld(w: World): World {
  const roster = w.roster.map((p) => ({ ...p, pos: { ...p.pos }, vel: { ...p.vel }, actions: [...p.actions] }))
  const pucks = w.pucks.map((k) => ({ ...k, pos: { ...k.pos }, vel: { ...k.vel }, noPickup: { ...k.noPickup }, wasInZone: { ...k.wasInZone } }))
  return { ...w, roster, players: roster, pucks, pool: pucks, events: [], actionEnds: {} }
}

export const depthOf = (g: Goal, p: Vec) => dot(sub(p, g.pos), goalNormal(g))

const isMine = (p: PlayerRt | undefined): p is PlayerRt => !!p && p.team === 'home' && p.role !== 'G'

const myCarrier = (w: World) => {
  const p = playerById(w, w.pucks[0].carrierId)
  return isMine(p) ? p : undefined
}

function inShotRange(m: LiveMatch, p: PlayerRt) {
  const goal = attackedGoal(m)
  return dist(p.pos, goal.pos) < Math.min(NEAR_GOAL, m.world.field.halfLength) && depthOf(goal, p.pos) > MIN_DEPTH
}

function faceGoalOnPass(m: LiveMatch, events: SimEvent[]) {
  const p = myCarrier(m.world)
  if (!p || p.id !== m.passedTo || !inShotRange(m, p) || !events.some((e) => e.kind === 'pickup' && e.playerId === p.id)) return
  const goal = attackedGoal(m).pos
  p.heading = Math.atan2(goal.y - p.pos.y, goal.x - p.pos.x)
  m.world.pucks[0].pos = stickOf(p)
}

function findChoice(m: LiveMatch): PendingChoice | null {
  const w = m.world
  if (m.rules.control !== 'attack') return m.auto ? null : findStop(m)
  const p = myCarrier(w)
  if (m.auto || !p || p.idx < p.actions.length) return null
  const nearGoal = inShotRange(m, p)
  if (m.arrived !== p.id && !(nearGoal && m.passedTo === p.id)) {
    if (w.t - p.holdSince < HOLD_BEFORE_CHOICE) return null
    const wait = nearGoal ? SECONDS_BETWEEN_NEAR : SECONDS_BETWEEN
    if (w.t - m.chosenAt < wait) return null
  }
  return { playerId: p.id, nearGoal, aiming: false, left: m.rules.think }
}

export const MY_DEFENDER = 'h1'
const RUSH = 6

export function loneBackMate(m: LiveMatch, meId: string) {
  const w = m.world
  const goal = attackedGoal(m, 'away')
  const carrier = playerById(w, w.pucks[0].carrierId)
  if (m.rules.control !== 'defend' || carrier?.team !== 'away') return null
  const from = (p: PlayerRt) => dist(p.pos, goal.pos)
  if (w.players.some((p) => p.team === 'home' && p.role !== 'G' && p.id !== meId && from(p) < from(carrier))) return null
  return w.players.filter((p) => p.team === 'away' && p.role !== 'G' && p.id !== carrier.id && from(p) < from(carrier) + RUSH && depthOf(goal, p.pos) > 0).sort((a, b) => from(a) - from(b))[0] ?? null
}

function findStop(m: LiveMatch): PendingChoice | null {
  const w = m.world
  const goalie = m.rules.control === 'goalie'
  const carrier = playerById(w, w.pucks[0].carrierId)
  if (!carrier || carrier.team === 'home' || carrier.role === 'G') return null
  if (goalie && dist(carrier.pos, attackedGoal(m, 'away').pos) > GOALIE_NEAR && m.rules.seconds <= MATCH_SECONDS) return null
  if (m.chosenAt >= 0 && w.t - m.chosenAt < (goalie ? GOALIE_EVERY : DEFEND_EVERY)) return null
  const me = w.players.find((p) => (goalie ? p.team === 'home' && p.role === 'G' : p.id === MY_DEFENDER))
  return me ? { playerId: me.id, nearGoal: false, aiming: false, left: m.rules.think } : null
}

export function think(m: LiveMatch, dt: number) {
  const c = m.choice
  if (!c || c.left === null) return false
  c.left -= dt
  if (c.left > 0) return false
  m.choice = null
  m.late++
  m.chosenAt = m.world.t
  m.arrived = null
  m.passedTo = null
  return true
}


export function shotSpot(m: LiveMatch): Vec | null {
  const p = playerById(m.world, m.choice?.playerId ?? null)
  if (!p) return null
  const goal = attackedGoal(m)
  const lat = dot(sub(p.pos, goal.pos), goalAcross(goal)) * 0.4
  const side = Math.max(-SHOT_SPOT.lateral, Math.min(SHOT_SPOT.lateral, lat))
  return add(goalPoint(goal, side), mul(goalNormal(goal), SHOT_SPOT.depth))
}

const latOf = (g: Goal, p: Vec) => dot(sub(p, g.pos), goalAcross(g))
const fromGoal = (g: Goal, depth: number, lat: number) => add(goalPoint(g, lat), mul(goalNormal(g), depth))

export function roundsGoal(m: LiveMatch, from: Vec, to: Vec) {
  const goal = attackedGoal(m)
  const lat = latOf(goal, from)
  return depthOf(goal, from) < ROUND.from && depthOf(goal, to) < ROUND.to && Math.abs(lat) > ROUND.wide && latOf(goal, to) * lat < 0
}

export function roundSpot(m: LiveMatch): Vec | null {
  const p = playerById(m.world, m.choice?.playerId ?? null)
  if (!p || m.rules.control !== 'attack') return null
  const goal = attackedGoal(m)
  const to = fromGoal(goal, ROUND.spot.depth, -Math.sign(latOf(goal, p.pos)) * ROUND.spot.lateral)
  return roundsGoal(m, p.pos, to) ? to : null
}

export const slotOf = (m: LiveMatch, team: Team = 'home') => {
  const goal = attackedGoal(m, team)
  return { center: fromGoal(goal, SLOT.depth / 2, 0), depth: SLOT.depth, width: SLOT.width }
}

function skatePath(m: LiveMatch, from: Vec, to: Vec): Vec[] {
  if (m.rules.control !== 'attack' || !roundsGoal(m, from, to)) return [{ ...from }, to]
  const goal = attackedGoal(m)
  const side = Math.sign(latOf(goal, from))
  return [{ ...from }, fromGoal(goal, 0, side * 2.4), fromGoal(goal, -ROUND.behind, side), fromGoal(goal, -ROUND.behind, -side), fromGoal(goal, 0, -side * 2.4), to]
}

export function choose(m: LiveMatch, c: Choice) {
  const w = m.world
  const p = playerById(w, m.choice?.playerId ?? null)
  if (!p) return
  const base = { id: `val-${++m.choices}`, playerId: p.id }
  let action: Action
  const attacking = m.rules.control === 'attack'
  if (c.kind === 'shoot') {
    action = { ...base, kind: 'shoot', goal: attackSide('home', w.scenario.settings), aim: c.lat }
    m.aim = { playerId: p.id, lat: c.lat, z: c.z }
  } else if (c.kind === 'pass') action = { ...base, kind: 'pass', toPlayerId: c.to }
  else if (c.kind === 'mark') action = { ...base, kind: 'mark', targetId: c.to }
  else action = { ...base, kind: 'skate', path: skatePath(m, p.pos, c.to), speed: p.role === 'G' ? 'normal' : 'fast', contested: attacking }
  p.actions = p.role === 'G' ? [action, { ...base, id: `${base.id}-kvar`, kind: 'wait', seconds: GOALIE_HOLD }] : [action]
  p.idx = 0
  p.idxStart = w.t
  p.pathS = 0
  m.passedTo = c.kind === 'pass' ? c.to : null
  m.arrived = null
  m.chosenAt = w.t
  m.choice = null
}

export const stickOf = (p: PlayerRt) => add(p.pos, fromAngle(p.heading, STICK_REACH))

export const goalieOf = (w: World, goal: Goal) => w.players.find((p) => p.role === 'G' && nearestGoal(w.goals, p.pos) === goal)

export function blockerOf(w: World, goal: Goal, shooter: PlayerRt, from: Vec, lat: number) {
  const mouth = goalPoint(goal, lat)
  return w.players
    .filter((p) => p.team !== shooter.team && p.role !== 'G' && depthOf(goal, p.pos) < depthOf(goal, from) && distToSegment(p.pos, from, mouth) < BLOCK_RADIUS)
    .sort((a, b) => dist(a.pos, from) - dist(b.pos, from))[0]
}

export function postSeal(goal: Goal, from: Vec, goalie: PlayerRt | undefined) {
  const lat = latOf(goal, from)
  if (!goalie || latOf(goal, goalie.pos) * Math.sign(lat) < SEAL.side) return 0
  const angle = (Math.atan2(Math.abs(lat), Math.max(0.01, depthOf(goal, from))) * 180) / Math.PI
  return SEAL.most * Math.max(0, Math.min(1, (angle - SEAL.from) / (SEAL.full - SEAL.from)))
}

function launch(m: LiveMatch, aim: Aim, shooter: PlayerRt) {
  const w = m.world
  const puck = w.pucks[0]
  const goal = attackedGoal(m)
  const from = stickOf(shooter)
  Object.assign(puck, { pos: from, carrierId: null, inGoal: false, intended: null, lastTeam: shooter.team })
  const goalie = goalieOf(w, goal)
  const jitter = () => (w.rng() + w.rng() + w.rng() - 1.5) * AIM_JITTER
  const lat = aim.lat + jitter()
  const z = Math.max(PUCK_HEIGHT, aim.z + jitter())
  const mouth = goalPoint(goal, lat)
  const blocker = blockerOf(w, goal, shooter, from, lat)
  let result: Outcome = blocker ? 'block' : shotResult(goal, from, goalie && { pos: goalie.pos, heading: goalie.heading, scale: 1 }, lat, z, w.rng)
  if (result === 'goal' && goalie && w.rng() < 1 - (1 - m.rules.save) * (1 - postSeal(goal, from, goalie))) result = 'save'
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
    if (carries && p.id === m.passedTo) {
      Object.assign(p, { actions: [], idx: 0 })
      continue
    }
    const lost = a.kind === 'skate' && !carries && m.rules.control === 'attack'
    if (p.idx < p.actions.length && !lost) continue
    if (a.kind === 'skate' && carries) m.arrived = p.id
    p.actions = []
    p.idx = 0
  }
}

export function stepMatch(m: LiveMatch): SimEvent[] {
  if (m.goalPause > 0) {
    m.goalPause -= DT
    if (m.goalPause <= 0) {
      if (m.clock === 0) m.over = true
      else faceOff(m)
    } else m.prev = bodies(m.world)
    return []
  }
  const w = m.world
  m.prev = bodies(w)
  const seen = w.events.length
  if (m.flight && willStop(m, m.flight)) endFlight(m, m.flight)
  const mine = m.auto || m.rules.control !== 'attack' ? undefined : myCarrier(w)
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
  if (events.some((e) => e.kind === 'pass')) w.pucks[0].scripted = false
  clearDone(m)
  if (!m.auto && m.rules.control === 'attack') faceGoalOnPass(m, events)
  if (m.flight && (w.pucks[0].carrierId || depthOf(m.flight.goal, w.pucks[0].pos) < 0)) m.flight = null
  if (events.some((e) => e.kind === 'goal')) {
    const right = w.pucks.some((k) => k.inGoal && k.pos.x > 0)
    m.score[right === (w.scenario.settings.homeAttacks === 'right') ? 'home' : 'away']++
    m.goalPause = GOAL_PAUSE
  }
  const overtime = m.rules.suddenDeath && m.score.home === m.score.away
  if (m.clock === 0 && m.goalPause <= 0 && !overtime) m.over = true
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
