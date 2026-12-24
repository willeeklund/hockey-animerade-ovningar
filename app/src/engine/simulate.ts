import { clampToField, fieldOf, goalNormal, goalsOf, nearestGoal, RINK } from '../model/rink'
import type { Action, Frame, Round, Scenario, SimEvent, Vec } from '../model/types'
import { attackGoalRef, botDecision, markIntent, focusPuck, goalieIntent, guardGoal, keepAway, type BotAct, type GoalRef } from './brain'
import { detectOffside, keepOnside } from './offside'
import { avoidWalls, bounceOffWalls, buildWalls, goalWalls, mergeWalls } from './walls'
import { avoidCones, separate, stepPlayer } from './kinematics'
import { pathInfo, pointAt, project } from './path'
import { add, dist, distToSegment, dot, fromAngle, len, mul, mulberry32, norm, sub } from './vec'
import {
  benched,
  DT,
  GOALIE_CORE,
  GOALIE_REACH,
  hold,
  PASS_SPEED,
  playerById,
  puckCarriedBy,
  SHOT_SPEED,
  SPEEDS,
  STICK_REACH,
  type Intent,
  type PlayerRt,
  type PuckRt,
  type World,
} from './world'

export interface SimResult {
  frames: Frame[]
  events: SimEvent[]
  dt: number
  duration: number
  actionEnds: Record<string, number>
}

const GOAL_LINGER = 1
const PUCK_FRICTION = 0.9
const PUCK_RESTITUTION = 0.6
const PUCK_TIDY_SEC = 4
const PASS_MISS_MARGIN = 1.2
const BOARD_DRAG = 0.95
const BOARD_HIT_SPEED = 3
const BOARD_HIT_DRAG = 0.45
const PICKUP_RADIUS = 1.0
const INTERCEPT_RADIUS = 0.65
const RECEIVER_RADIUS = 1.4
const POKE_REACH = 2.6
const POKE_SURE = 1.2
const CORNER_ACCEL = 7
const POKE_INTERVAL = 0.4
const POKE_FORWARD = 0.3
const POKE_BACKWARD = 0.6
const POKE_HIT = 1.45
const POKE_GIVE_UP = 4
const POST_MARGIN = 0.1
const AIM_CLEARANCE = 0.55
const SHOT_SPREAD = 0.12
const SHOT_SPREAD_PER_M = 0.06
const MANUAL_SPREAD = 0.55
const MANUAL_MISS = 0.1
const ON_TARGET = RINK.goalHalfWidth - 0.04

function stickPos(p: PlayerRt) {
  return add(p.pos, fromAngle(p.heading, STICK_REACH))
}

function scriptedIds(s: Scenario) {
  return new Set([...s.actions, ...(s.rounds ?? []).flatMap((r) => r.actions)].map((a) => a.playerId))
}

function initialCarriers(s: Scenario): Map<string, string> {
  const out = new Map<string, string>()
  const taken = new Set<string>()
  const scripted = scriptedIds(s)
  for (const k of s.pucks) {
    if (k.spare) continue
    let best: string | null = null
    let bestD = 1.6
    for (const p of s.players.filter((q) => !q.idle || scripted.has(q.id))) {
      if (taken.has(p.id)) continue
      const d = dist(p.pos, k.pos)
      if (d < bestD) {
        bestD = d
        best = p.id
      }
    }
    if (best) {
      out.set(k.id, best)
      taken.add(best)
    }
  }
  return out
}

export function createWorld(s: Scenario): World {
  const scripted = scriptedIds(s)
  const players: PlayerRt[] = s.players.filter((p) => !p.idle || scripted.has(p.id)).map((p) => ({
    id: p.id,
    team: p.team,
    role: p.role,
    neutral: p.neutral,
    support: p.support,
    anchor: p.support ? { ...p.pos } : undefined,
    pos: { ...p.pos },
    vel: { x: 0, y: 0 },
    heading: p.heading,
    actions: s.actions.filter((a) => a.playerId === p.id),
    idx: 0,
    idxStart: 0,
    pathS: 0,
    holdSince: 0,
    lastDecision: -1,
    lastPoke: -1,
    backward: false,
    queue: !!p.idle,
  }))
  const carriers = initialCarriers(s)
  const pucks: PuckRt[] = s.pucks.map((k) => {
    const c = carriers.get(k.id) ?? null
    const carrier = players.find((p) => p.id === c)
    return {
      id: k.id,
      pos: carrier ? stickPos(carrier) : { ...k.pos },
      vel: { x: 0, y: 0 },
      carrierId: c,
      noPickup: {},
      intended: null,
      inGoal: false,
      lastTeam: carrier?.team ?? null,
      scripted: false,
      wasInZone: {},
      spare: !!k.spare,
      freeSince: null,
      lift: false,
    }
  })
  const walls = buildWalls(s.dividers ?? [])
  const goals = goalsOf(s)
  const cages = goalWalls(goals)
  return { t: 0, players, roster: players, pucks, pool: pucks, cones: (s.cones ?? []).map((c) => ({ ...c.pos })), walls, goalWalls: cages, bodyWalls: mergeWalls(walls, cages), goals, rng: mulberry32(s.settings.seed), events: [], scenario: s, field: fieldOf(s.settings), tidy: s.pucks.some((k) => k.spare), actionEnds: {} }
}

function doPass(w: World, p: PlayerRt, puck: PuckRt, to: PlayerRt, scripted = false, lift = false) {
  const from = stickPos(p)
  let aim = to.pos
  for (let i = 0; i < 3; i++) {
    const t = (dist(from, aim) / PASS_SPEED) * 1.08
    aim = add(to.pos, mul(to.vel, t))
  }
  aim = clampToField(w.field, aim, 1).pos
  puck.carrierId = null
  puck.pos = from
  puck.vel = mul(norm(sub(aim, from)), PASS_SPEED)
  puck.noPickup = { [p.id]: w.t + 0.5 }
  for (const o of w.players) if (o.team !== p.team) puck.noPickup[o.id] = w.t + 0.15
  puck.intended = to.id
  puck.scripted = scripted
  puck.lift = lift
  puck.lastTeam = p.team
  p.lastDecision = w.t
  w.events.push({ t: w.t, kind: 'pass', playerId: p.id })
}

function aimLat(w: World, from: Vec, g: GoalRef, goalie: PlayerRt | undefined) {
  const half = RINK.goalHalfWidth - POST_MARGIN
  const depth = dot(sub(from, g.pos), g.n)
  const lat = dot(sub(from, g.pos), g.perp)
  if (!goalie) return (w.rng() < 0.5 ? -1 : 1) * half * 0.7
  const gDepth = dot(sub(goalie.pos, g.pos), g.n)
  const k = depth / Math.max(0.3, depth - gDepth)
  const shadow = lat + (dot(sub(goalie.pos, g.pos), g.perp) - lat) * k
  const reach = AIM_CLEARANCE * k
  const low = Math.min(half, shadow + reach)
  const high = Math.max(-half, shadow - reach)
  return half - low >= high + half ? (low + half) / 2 : (high - half) / 2
}

function doShot(w: World, p: PlayerRt, puck: PuckRt, g: GoalRef, scripted = false, aim?: number) {
  const from = stickPos(p)
  const goalie = w.players.find((q) => q.role === 'G' && guardGoal(w, q) === g.goal)
  const spread = SHOT_SPREAD + SHOT_SPREAD_PER_M * dist(from, g.pos)
  const manual = aim !== undefined
  const err = (w.rng() + w.rng() - 1) * spread * (manual ? MANUAL_SPREAD : 1)
  let tLat = (aim ?? aimLat(w, from, g, goalie)) + err
  if (manual && w.rng() > MANUAL_MISS) tLat = Math.max(-ON_TARGET, Math.min(ON_TARGET, tLat))
  const target = add(g.pos, add(mul(g.n, -0.5), mul(g.perp, tLat)))
  puck.carrierId = null
  puck.pos = from
  puck.vel = mul(norm(sub(target, from)), SHOT_SPEED)
  puck.noPickup = { [p.id]: w.t + 0.6 }
  puck.intended = null
  puck.scripted = scripted
  puck.lastTeam = p.team
  p.lastDecision = w.t
  w.events.push({ t: w.t, kind: 'shot', playerId: p.id })
}

function teamHasPuck(w: World, team: PlayerRt['team']) {
  return w.pucks.some((k) => k.carrierId !== null && playerById(w, k.carrierId)?.team === team)
}

function nextKind(p: PlayerRt) {
  return p.actions[p.idx + 1]?.kind
}

function advance(w: World, p: PlayerRt) {
  const a = p.actions[p.idx]
  if (a) w.actionEnds[a.id] ??= w.t
  p.idx++
  p.idxStart = w.t
  p.pathS = 0
}

function cornerSpeed(info: ReturnType<typeof pathInfo>, s: number) {
  const dirAt = (at: number) => norm(sub(pointAt(info, Math.min(info.total, at + 0.5)), pointAt(info, at)))
  const d0 = dirAt(s)
  let limit = Infinity
  for (const ahead of [1, 2, 3]) {
    if (s + ahead + 0.5 > info.total) break
    const turn = Math.acos(Math.max(-1, Math.min(1, dot(d0, dirAt(s + ahead)))))
    if (turn > 0.05) limit = Math.min(limit, Math.sqrt(CORNER_ACCEL * (ahead / turn)) + 0.3)
  }
  return limit
}

function awaitingPass(w: World, p: PlayerRt) {
  if (w.pucks.some((k) => k.intended === p.id && k.carrierId === null && !k.inGoal)) return true
  return w.roster.some((q) => q.team === p.team && q.actions.slice(q.idx).some((a) => a.kind === 'pass' && a.toPlayerId === p.id))
}

function receive(w: World, p: PlayerRt): Intent | null {
  const incoming = w.pucks.find((k) => k.intended === p.id && k.carrierId === null && !k.inGoal && len(k.vel) > 2)
  if (!incoming) return null
  const dir = norm(incoming.vel)
  const ahead = Math.max(0, dot(sub(p.pos, incoming.pos), dir))
  const meet = add(incoming.pos, mul(dir, ahead))
  return dist(meet, p.pos) > 0.5 ? { target: meet, speed: SPEEDS.normal, face: incoming.pos, scripted: true } : null
}

const playing = (p: PlayerRt) => p.actions[p.idx]?.kind === 'play'

function dropPuck(w: World, p: PlayerRt) {
  const k = w.pool.find((q) => q.carrierId === p.id)
  if (!k) return
  k.carrierId = null
  k.vel = { x: 0, y: 0 }
  k.intended = null
  k.spare = true
}

function scriptIntent(w: World, p: PlayerRt): Intent | null {
  for (let guard = 0; guard < 20 && p.idx < p.actions.length; guard++) {
    const a: Action = p.actions[p.idx]
    if (a.kind === 'wait') {
      if (w.t - p.idxStart >= a.seconds || (a.untilPuck && puckCarriedBy(w, p.id))) {
        advance(w, p)
        continue
      }
      if (a.untilPuck) return receive(w, p) ?? hold(p, focusPuck(w, p)?.pos)
      return hold(p, focusPuck(w, p)?.pos)
    }
    if (a.kind === 'play') {
      if (w.t - p.idxStart >= a.seconds) {
        if (!a.keepPuck && !p.actions.slice(p.idx).some((b) => b.kind === 'pass' || b.kind === 'shoot')) dropPuck(w, p)
        advance(w, p)
        continue
      }
      return null
    }
    if (a.kind === 'drop') {
      dropPuck(w, p)
      advance(w, p)
      continue
    }
    if (a.kind === 'skate') {
      const info = pathInfo(a.path)
      p.pathS = project(info, p.pos, p.pathS, p.pathS + 1)
      if (dist(p.pos, pointAt(info, Math.min(info.total, p.pathS + 1.6))) < 0.8) p.pathS = Math.min(info.total, p.pathS + 0.8)
      const end = a.path[a.path.length - 1]
      const dEnd = dist(p.pos, end)
      const remaining = Math.max(info.total - p.pathS, dEnd)
      if (remaining < 0.6 && dEnd < 0.9) {
        advance(w, p)
        continue
      }
      const target = pointAt(info, Math.min(info.total, p.pathS + 1.6))
      let speed = Math.min(SPEEDS[a.speed] * (puckCarriedBy(w, p.id) ? 0.93 : 1), cornerSpeed(info, p.pathS))
      const nk = nextKind(p)
      const flowsOn = nk === 'skate' || nk === 'pass' || nk === 'shoot' || nk === 'mark' || (!nk && w.scenario.settings.autonomous)
      if (!flowsOn) speed = Math.min(speed, Math.sqrt(2 * 4.5 * remaining) + 0.4)
      if (a.backward) return { target, speed, scripted: true, back: true, face: sub(p.pos, sub(target, p.pos)) }
      return { target, speed, scripted: true }
    }
    if (a.kind === 'poke') {
      const man = playerById(w, a.targetId)
      const puck = man && puckCarriedBy(w, man.id)
      if (!man || !puck || w.t - p.idxStart > POKE_GIVE_UP) {
        advance(w, p)
        continue
      }
      if (dist(p.pos, puck.pos) < POKE_HIT) {
        knockAway(w, p, man, puck, a.awayFrom)
        advance(w, p)
        continue
      }
      const lead = add(puck.pos, mul(man.vel, 0.25))
      return { target: lead, speed: SPEEDS[a.speed ?? 'normal'], face: puck.pos, scripted: true }
    }
    if (a.kind === 'mark') {
      const man = playerById(w, a.targetId)
      if (!man) {
        advance(w, p)
        continue
      }
      if (teamHasPuck(w, p.team)) return null
      return { ...markIntent(w, p, man), scripted: true }
    }
    const puck = puckCarriedBy(w, p.id)
    if (puck) {
      if (a.kind === 'pass') {
        const to = w.roster.find((q) => q.id === a.toPlayerId)
        if (to && benched(to)) return hold(p, to.pos)
        if (to) doPass(w, p, puck, to, true, !!a.lift)
      } else {
        const goal = (a.goalId && w.goals.find((g) => g.id === a.goalId)) || nearestGoal(w.goals, p.pos, a.goal)
        if (goal) doShot(w, p, puck, { pos: goal.pos, n: goalNormal(goal), perp: { x: -goalNormal(goal).y, y: goalNormal(goal).x }, goal }, true, a.aim)
      }
      advance(w, p)
      continue
    }
    const meet = receive(w, p)
    if (meet) return meet
    if (!awaitingPass(w, p) && w.t - p.idxStart > 4) {
      advance(w, p)
      continue
    }
    if (w.scenario.settings.autonomous && !p.queue && p.role !== 'C') return botDecision(w, p).intent
    const loose = focusPuck(w, p)
    return hold(p, loose?.pos)
  }
  return null
}

function applyAct(w: World, p: PlayerRt, act: BotAct | undefined) {
  if (!act) return
  const puck = puckCarriedBy(w, p.id)
  if (!puck) return
  if (act.kind === 'pass') doPass(w, p, puck, act.to)
  else if (!keepAway(w, p.team)) doShot(w, p, puck, attackGoalRef(w, p.team, p.pos))
}

function playerIntent(w: World, p: PlayerRt): Intent {
  const scripted = scriptIntent(w, p)
  if (scripted) return scripted
  if (p.role === 'C') return hold(p, focusPuck(w, p)?.pos)
  if (w.scenario.settings.autonomous || playing(p)) {
    const d = botDecision(w, p)
    applyAct(w, p, d.act)
    return d.intent
  }
  if (p.role === 'G' && p.actions.length === 0) return goalieIntent(w, p, focusPuck(w, p))
  return hold(p)
}

function takePuck(w: World, puck: PuckRt, p: PlayerRt, kind: 'pickup' | 'steal' | 'save') {
  puck.carrierId = p.id
  puck.vel = { x: 0, y: 0 }
  puck.lift = false
  puck.freeSince = null
  puck.intended = null
  puck.scripted = false
  puck.lastTeam = p.team
  p.holdSince = w.t
  w.events.push({ t: w.t, kind, playerId: p.id })
}

function stepPuck(w: World, puck: PuckRt) {
  if (puck.inGoal) return
  const carrier = w.roster.find((p) => p.id === puck.carrierId)
  if (carrier) {
    puck.pos = stickPos(carrier)
    puck.vel = { ...carrier.vel }
    return
  }

  const prev = puck.pos
  const speed = len(puck.vel)
  const receiver = puck.intended ? w.players.find((q) => q.id === puck.intended) : undefined
  const missed = receiver && speed > 0 && dot(sub(receiver.pos, prev), puck.vel) / speed < -PASS_MISS_MARGIN
  if (puck.intended && (speed < 1.5 || missed || !receiver)) {
    puck.intended = null
    puck.scripted = false
    puck.lift = false
  }
  if (speed > 0) {
    const ns = Math.max(0, speed - PUCK_FRICTION * DT)
    puck.vel = mul(puck.vel, ns / speed)
  }
  let next = add(prev, mul(puck.vel, DT))

  for (const g of w.goals) {
    const n = goalNormal(g)
    const perp = { x: -n.y, y: n.x }
    const dPrev = dot(sub(prev, g.pos), n)
    const dNext = dot(sub(next, g.pos), n)
    if (dPrev > 0 && dNext <= 0) {
      const cross = add(prev, mul(sub(next, prev), dPrev / (dPrev - dNext)))
      if (Math.abs(dot(sub(cross, g.pos), perp)) < RINK.goalHalfWidth) {
        puck.pos = add(cross, mul(n, -0.6))
        puck.vel = { x: 0, y: 0 }
        puck.inGoal = true
        w.events.push({ t: w.t, kind: 'goal' })
        return
      }
    }
    if (dPrev < -RINK.goalDepth && dNext >= -RINK.goalDepth && Math.abs(dot(sub(next, g.pos), perp)) < RINK.goalHalfWidth + 0.1) {
      puck.vel = sub(puck.vel, mul(n, 1.5 * dot(puck.vel, n)))
      next = prev
    }
  }

  const bounced = !puck.lift && bounceOffWalls(prev, next, puck.vel, w.walls, PUCK_RESTITUTION)
  if (bounced) {
    puck.vel = bounced
    next = prev
  }

  const c = clampToField(w.field, next, 0.1)
  if (c.normal) {
    const into = dot(puck.vel, c.normal)
    if (into > 0) puck.vel = sub(puck.vel, mul(c.normal, (1 + PUCK_RESTITUTION) * into))
    puck.vel = mul(puck.vel, into > BOARD_HIT_SPEED ? BOARD_HIT_DRAG : BOARD_DRAG)
    next = c.pos
  }
  puck.pos = next
  if (puck.lastTeam) puck.freeSince ??= w.t
  if (w.tidy && puck.freeSince !== null && w.t - puck.freeSince > PUCK_TIDY_SEC) {
    puck.spare = true
    puck.intended = null
    puck.vel = { x: 0, y: 0 }
    return
  }

  const fast = len(puck.vel) > 20
  let best: PlayerRt | null = null
  let bestD = Infinity
  for (const p of w.players) {
    if ((puck.noPickup[p.id] ?? -1) > w.t) continue
    if (puckCarriedBy(w, p.id)) continue
    const d = distToSegment(p.pos, prev, puck.pos)
    if (p.role === 'G') {
      if (d < GOALIE_REACH && d < bestD) {
        if (fast && d > GOALIE_CORE && w.rng() > (GOALIE_REACH - d) / (GOALIE_REACH - GOALIE_CORE)) {
          puck.noPickup = { ...puck.noPickup, [p.id]: w.t + 0.5 }
          continue
        }
        best = p
        bestD = d
      }
      continue
    }
    if (fast) continue
    if (p.role === 'C' && puck.intended !== p.id) continue
    if (puck.scripted && puck.intended && puck.intended !== p.id) continue
    const route = p.actions[p.idx]
    if (route?.kind === 'skate' && puck.intended !== p.id && dist(route.path[route.path.length - 1], puck.pos) > 2.5) continue
    const r = puck.intended === p.id ? RECEIVER_RADIUS : puck.intended ? INTERCEPT_RADIUS : PICKUP_RADIUS
    if (d < r && d < bestD) {
      best = p
      bestD = d
    }
  }
  if (!best) return
  if (best.role === 'G' && len(puck.vel) > 8) {
    if (w.rng() < 0.5) {
      takePuck(w, puck, best, 'save')
    } else {
      const inward = -Math.sign(best.pos.x)
      const ang = (w.rng() - 0.5) * 2.2
      const dir = norm({ x: inward * Math.cos(ang), y: Math.sin(ang) })
      puck.vel = mul(dir, 5 + w.rng() * 3)
      puck.noPickup = { [best.id]: w.t + 0.8 }
      puck.intended = null
      w.events.push({ t: w.t, kind: 'rebound', playerId: best.id })
    }
    return
  }
  takePuck(w, puck, best, 'pickup')
}

function collectSpare(w: World, puck: PuckRt, all: PuckRt[]) {
  for (const p of w.players) {
    const a = p.actions[p.idx]
    if (all.some((k) => k.carrierId === p.id) || dist(p.pos, puck.pos) > (p.role === 'C' ? 1.6 : 1.3)) continue
    if (p.role === 'C' && a?.kind === 'pass') {
      puck.spare = false
      takePuck(w, puck, p, 'pickup')
      return
    }
    if (!(a?.kind === 'skate' && [a, p.actions[p.idx - 1]].some((b) => b?.kind === 'skate' && dist(b.path[b.path.length - 1], puck.pos) < 1.5))) continue
    puck.spare = false
    takePuck(w, puck, p, 'pickup')
    return
  }
}

function knockAway(w: World, p: PlayerRt, victim: PlayerRt, puck: PuckRt, from?: Vec) {
  const push = norm(sub(puck.pos, p.pos))
  const base = from ? norm(add(norm(sub(puck.pos, from)), mul(push, 0.4))) : push
  const ang = (w.rng() - 0.5) * 0.9
  const c = Math.cos(ang)
  const s = Math.sin(ang)
  puck.carrierId = null
  puck.vel = mul({ x: base.x * c - base.y * s, y: base.x * s + base.y * c }, 2.0 + w.rng() * 0.8)
  puck.noPickup = { [victim.id]: w.t + 1.2, [p.id]: w.t + 1.2 }
  puck.intended = null
  puck.scripted = false
  puck.lastTeam = p.team
  p.lastPoke = w.t
  victim.lastDecision = w.t
  w.events.push({ t: w.t, kind: 'steal', playerId: p.id })
  if (victim.actions[victim.idx]?.kind === 'skate' && victim.idx < victim.actions.length - 1) advance(w, victim)
}

const contested = (p: PlayerRt) => {
  const a = p.actions[p.idx]
  return a?.kind === 'skate' && !!a.contested
}

function canPoke(w: World, p: PlayerRt) {
  const a = p.actions[p.idx]
  if (a?.kind === 'mark' || a?.kind === 'play') return true
  return !a && w.scenario.settings.autonomous
}

function pokeChecks(w: World) {
  for (const puck of w.pucks) {
    const carrier = playerById(w, puck.carrierId)
    if (!carrier || carrier.role === 'G' || carrier.role === 'C' || carrier.support || w.t - carrier.holdSince < 0.4) continue
    if (carrier.idx < carrier.actions.length && !playing(carrier) && !contested(carrier)) continue
    for (const o of w.players) {
      if (o.team === carrier.team || o.role === 'G' || o.role === 'C' || o.support || puckCarriedBy(w, o.id) || !canPoke(w, o)) continue
      if (w.t - o.lastPoke < POKE_INTERVAL) continue
      const d = dist(o.pos, puck.pos)
      if (d > POKE_REACH) continue
      const facing = dot(fromAngle(o.heading), norm(sub(puck.pos, o.pos)))
      if (facing < 0) continue
      o.lastPoke = w.t
      if (w.rng() >= (o.backward ? POKE_BACKWARD : POKE_FORWARD) * Math.min(1, (POKE_REACH - d) / (POKE_REACH - POKE_SURE)) * (0.5 + 0.5 * facing) * (w.boost?.[o.team]?.poke ?? 1)) continue
      const dir = norm(sub(puck.pos, o.pos))
      const ang = (w.rng() - 0.5) * 1.6
      const c = Math.cos(ang)
      const s = Math.sin(ang)
      puck.carrierId = null
      puck.vel = mul({ x: dir.x * c - dir.y * s, y: dir.x * s + dir.y * c }, 4 + w.rng() * 3)
      puck.noPickup = { [carrier.id]: w.t + 0.5, [o.id]: w.t + 0.15 }
      puck.intended = null
      puck.scripted = false
      puck.lastTeam = o.team
      carrier.lastDecision = w.t
      w.events.push({ t: w.t, kind: 'steal', playerId: o.id })
      break
    }
  }
}

function snapshot(w: World): Frame {
  const players: Frame['players'] = {}
  for (const p of w.roster) players[p.id] = benched(p) ? { x: p.pos.x, y: p.pos.y, h: p.heading, q: 1 } : { x: p.pos.x, y: p.pos.y, h: p.heading }
  const pucks: Frame['pucks'] = {}
  for (const k of w.pucks) pucks[k.id] = k.spare || k.inGoal ? { x: k.pos.x, y: k.pos.y, c: null, s: 1 } : { x: k.pos.x, y: k.pos.y, c: k.carrierId }
  return { t: w.t, players, pucks }
}

export function step(w: World) {
  const all = w.roster
  const allPucks = w.pucks
  const parked = allPucks.filter((k) => k.carrierId && all.some((p) => p.id === k.carrierId && benched(p)))
  w.pucks = allPucks.filter((k) => !parked.includes(k) && !k.spare)
  w.players = all.filter((p) => !benched(p))
  const intents = all.map((p) => (benched(p) ? scriptIntent(w, p) ?? hold(p) : keepOnside(w, p, playerIntent(w, p))))
  all.forEach((p, i) => {
    const it = intents[i]
    const spaced = it.speed > 0 ? separate(p, w.players, it.target, it.scripted) : it.target
    const goalie = p.role === 'G'
    const avoided = it.speed > 0 ? avoidWalls(p.pos, avoidCones(p, spaced, w.cones), w.walls) : spaced
    const target = it.speed > 0 && !goalie ? avoidWalls(p.pos, avoided, w.goalWalls) : avoided
    const pace = goalie ? 1 : w.boost?.[p.team]?.speed ?? 1
    stepPlayer(p, { ...it, target, speed: it.speed * pace }, DT, w.field, w.cones, goalie ? w.walls : w.bodyWalls)
  })
  w.players = all.filter((p) => !benched(p))
  for (const k of w.pucks) stepPuck(w, k)
  for (const k of allPucks) if (k.spare) collectSpare(w, k, allPucks)
  pokeChecks(w)
  for (const k of w.pucks) detectOffside(w, k, k.wasInZone)
  for (const k of parked) {
    const c = all.find((p) => p.id === k.carrierId)
    if (!c) continue
    k.pos = stickPos(c)
    k.vel = { x: 0, y: 0 }
  }
  w.players = all
  w.pucks = allPucks
  w.t += DT
}

export const frameIndex = (t: number) => Math.round(t / DT)

function startRound(w: World, round: Round) {
  if (round.homeAttacks && round.homeAttacks !== w.scenario.settings.homeAttacks) {
    w.scenario = { ...w.scenario, settings: { ...w.scenario.settings, homeAttacks: round.homeAttacks } }
    for (const k of w.pucks) k.wasInZone = {}
  }
  const actions = round.actions
  for (const p of w.roster) {
    p.actions = actions.filter((a) => a.playerId === p.id)
    p.idx = 0
    p.idxStart = w.t
    p.pathS = 0
  }
}

export function simulate(s: Scenario): SimResult {
  const w = createWorld(s)
  const frames: Frame[] = [snapshot(w)]
  const rounds = s.rounds ?? []
  const lastStart = rounds.length ? rounds[rounds.length - 1].startT : 0
  let n = frameIndex(lastStart + s.settings.durationSec)
  for (let i = 0; i < n; i++) {
    for (const r of rounds) if (frameIndex(r.startT) === i) startRound(w, r)
    const seen = w.events.length
    step(w)
    frames.push(snapshot(w))
    if (!w.tidy && w.t >= lastStart && w.events.slice(seen).some((e) => e.kind === 'goal')) n = Math.min(n, i + 1 + frameIndex(GOAL_LINGER))
  }
  return { frames, events: w.events, dt: DT, duration: n * DT, actionEnds: w.actionEnds }
}
