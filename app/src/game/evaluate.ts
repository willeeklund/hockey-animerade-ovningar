import { goalieSpot } from '../engine/ai'
import { bestHole, openChance } from '../engine/duelPlay'
import { cellTarget, netView } from '../engine/netView'
import { add, dist, distToSegment, dot, lerp, mul, norm, sub } from '../engine/vec'
import { playerById, type PlayerRt, type World } from '../engine/world'
import { goalAcross, goalNormal } from '../model/rink'
import type { Goal, Vec } from '../model/types'
import { AIM_JITTER, attackedGoal, blockerOf, choose, depthOf, goalieOf, loneBackMate, postSeal, restore, roundSpot, roundsGoal, shotSpot, snapshot, stepMatch, stickOf, type Aim, type Choice, type LiveMatch } from './liveMatch'

const RUNS = 12
const DEFEND_RUNS = 10
const SHOT_RUNS = 6
const SHOT_SECONDS = 0.9
const LOST_AT_HOME = -0.25
const SETTLE_SECONDS = 3.5
const ROUND_SECONDS = 6
const DEFEND_SECONDS = 2.4
const LOOSE = 0.03
const POSITION = 0.3
const REBOUND = 0.2
const REACH = 60 / 26
const CROSS = { near: 9, wide: 1, keep: 0.95 }
const SPREAD = [-AIM_JITTER / 2, 0, AIM_JITTER / 2]

export type Stars = 1 | 2 | 3
export type Skill = 'shoot' | 'pass' | 'sense' | 'defend' | 'goalie'

export interface Option {
  choice: Choice
  value: number
  kept: number
}

export interface Verdict {
  stars: Stars
  skill: Skill
  text: string
  better: string | null
  best: Choice
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length)

function goalieView(w: World, goal: Goal, from: Vec) {
  const g = goalieOf(w, goal)
  return netView(goal, from, g && { pos: g.pos, heading: g.heading, scale: 1 })
}

function chanceAt(m: LiveMatch, shooter: PlayerRt, goal: Goal, aim: Aim, view = goalieView(m.world, goal, stickOf(shooter))) {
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

function threat(m: LiveMatch, p: PlayerRt) {
  const goal = attackedGoal(m, p.team)
  const near = Math.min(...m.world.players.filter((q) => q.team !== p.team && q.role !== 'G').map((q) => dist(q.pos, p.pos)), 9)
  const closer = clamp01(1 - dist(p.pos, goal.pos) / (m.world.field.goalLineX * REACH))
  return Math.max(bestAim(m, p).chance, POSITION * closer * (0.4 + 0.6 * Math.min(1, near / 3)))
}

function rebound(m: LiveMatch, goal: Goal, shooter: PlayerRt) {
  return m.world.players.some((p) => p.team === shooter.team && p.id !== shooter.id && p.role !== 'G' && depthOf(goal, p.pos) > 0 && dist(p.pos, goal.pos) < 4) ? REBOUND : 0
}

const ownHalf = (m: LiveMatch, p: Vec) => dist(p, attackedGoal(m, 'away').pos) < dist(p, attackedGoal(m).pos)

export function crosses(m: LiveMatch, a: Vec, b: Vec) {
  const goal = attackedGoal(m)
  const lat = (p: Vec) => dot(sub(p, goal.pos), goalAcross(goal))
  return lat(a) * lat(b) < 0 && Math.min(Math.abs(lat(a)), Math.abs(lat(b))) > CROSS.wide && Math.max(dist(a, goal.pos), dist(b, goal.pos)) < CROSS.near
}

function crossPass(m: LiveMatch, me: PlayerRt) {
  const mates = m.world.players.filter((p) => p.team === 'home' && p.role !== 'G' && p.id !== me.id && crosses(m, me.pos, p.pos))
  if (!mates.length) return 0
  const s = { ...snapshot(m), choice: { playerId: me.id, nearGoal: false, aiming: false, left: null } }
  return Math.max(
    ...mates.map((p) => {
      const next = restore(s, 31)
      const pass: Choice = { kind: 'pass', to: p.id }
      choose(next, pass)
      return CROSS.keep * settle(next, pass, me.id).value
    }),
  )
}

function settle(m: LiveMatch, choice: Choice, from: string): { value: number; kept: boolean } {
  const w = m.world
  const round = choice.kind === 'skate' && roundsGoal(m, playerById(w, from)!.pos, choice.to)
  const until = w.t + (round ? ROUND_SECONDS : SETTLE_SECONDS)
  while (w.t < until) {
    const events = stepMatch(m)
    const c = playerById(w, w.pucks[0].carrierId)
    if (c && c.team !== 'home') return { value: ownHalf(m, c.pos) ? LOST_AT_HOME : 0, kept: false }
    if (events.some((e) => e.kind === 'offside')) return { value: 0, kept: false }
    const there = c && c.role !== 'G' && (choice.kind === 'pass' ? c.id !== from : m.arrived === c.id || (c.id === from && !!m.choice))
    m.choice = null
    if (there) return { value: round ? Math.max(threat(m, c), crossPass(m, c)) : threat(m, c), kept: true }
  }
  const c = playerById(w, w.pucks[0].carrierId)
  return c ? { value: threat(m, c) * 0.9, kept: true } : { value: LOOSE, kept: false }
}

function attackValue(s: LiveMatch, choice: Choice): Option {
  const me = playerById(s.world, s.choice!.playerId)!
  if (choice.kind === 'shoot') {
    const goal = attackedGoal(s)
    const chance = chanceAt(s, me, goal, choice)
    return { choice, value: chance + (1 - chance) * rebound(s, goal, me), kept: chance }
  }
  const runs = Array.from({ length: RUNS }, (_, i) => {
    const m = restore(s, 101 + i * 7919)
    choose(m, choice)
    return settle(m, choice, me.id)
  })
  return { choice, value: mean(runs.map((r) => r.value)), kept: mean(runs.map((r) => (r.kept ? 1 : 0))) }
}

function danger(m: LiveMatch, p: PlayerRt) {
  const goal = attackedGoal(m, 'away')
  const near = Math.min(...m.world.players.filter((q) => q.team === 'home' && q.role !== 'G').map((q) => dist(q.pos, p.pos)), 9)
  return 0.6 * Math.exp(-Math.max(0, dist(p.pos, goal.pos) - 4) / 7) * (0.35 + 0.65 * Math.min(1, near / 3))
}

function shotGoes(m: LiveMatch) {
  const s = snapshot(m)
  const goals = Array.from({ length: SHOT_RUNS }, (_, i) => {
    const r = restore(s, 13 + i * 104729)
    const until = r.world.t + SHOT_SECONDS
    while (r.world.t < until) {
      if (stepMatch(r).some((e) => e.kind === 'goal')) return 1
      r.choice = null
    }
    return 0
  })
  return mean(goals)
}

const JOB = { lane: 1.3, line: 1.3, gap: 5, settle: 0.5, seconds: 1.3, weight: 0.65, met: 0.4 }

type Job = { kind: 'lane' | 'line'; man: string }

export function jobOf(s: LiveMatch): Job | null {
  const w = s.world
  if (s.rules.control !== 'defend') return null
  const meId = s.choice!.playerId
  const alone = loneBackMate(s, meId)
  if (alone) return { kind: 'lane', man: alone.id }
  const carrier = playerById(w, w.pucks[0].carrierId)
  if (!s.rules.iceOnly || !carrier) return null
  return { kind: 'line', man: carrier.id }
}

function jobDone(s: LiveMatch, choice: Choice, job: Job) {
  const m = restore(s, 101)
  const w = m.world
  const goal = attackedGoal(s, 'away').pos
  choose(m, choice)
  let good = 0
  let steps = 0
  const from = w.t + JOB.settle
  while (w.t < from + JOB.seconds) {
    if (stepMatch(m).some((e) => e.kind === 'goal')) break
    m.choice = null
    const me = playerById(w, s.choice!.playerId)!.pos
    const man = playerById(w, job.man)!.pos
    const puck = w.pucks[0].pos
    if (playerById(w, w.pucks[0].carrierId)?.team === 'home') return 1
    if (w.t < from) continue
    steps++
    if (job.kind === 'lane' ? distToSegment(me, puck, man) < JOB.lane : distToSegment(me, man, goal) < JOB.line && dist(me, man) < JOB.gap) good++
  }
  return good / Math.max(1, steps)
}

function defendValue(s: LiveMatch, choice: Choice): Option {
  const job = jobOf(s)
  const met = job?.kind === 'lane' && choice.kind === 'mark' && choice.to === s.world.pucks[0].carrierId
  const done = job && jobDone(s, choice, job) * (met ? JOB.met : 1)
  const values = Array.from({ length: DEFEND_RUNS }, (_, i) => {
    const m = restore(s, 101 + i * 7919)
    const w = m.world
    choose(m, choice)
    const until = w.t + DEFEND_SECONDS
    while (w.t < until) {
      const c = playerById(w, w.pucks[0].carrierId)
      if (c?.team === 'home') return 1
      const events = stepMatch(m)
      m.choice = null
      if (events.some((e) => e.kind === 'goal')) return 0
      if (events.some((e) => e.kind === 'shot')) return 0.95 - shotGoes(m)
    }
    const c = playerById(w, w.pucks[0].carrierId)
    return c?.team === 'home' ? 1 : c ? 1 - danger(m, c) : 0.8
  })
  const value = mean(values)
  return { choice, value: done === null ? value : (1 - JOB.weight) * value + JOB.weight * done, kept: done ?? 1 }
}

function goalieRead(s: LiveMatch, pos: Vec) {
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

const valueOf = (s: LiveMatch, c: Choice): Option => {
  if (s.rules.control === 'attack') return attackValue(s, c)
  if (s.rules.control === 'goalie' && c.kind === 'skate') return { choice: c, value: goalieRead(s, c.to).value, kept: 1 }
  return defendValue(s, c)
}

export function candidates(s: LiveMatch): Choice[] {
  const w = s.world
  const me = playerById(w, s.choice!.playerId)!
  if (s.rules.control === 'goalie') {
    const goal = attackedGoal(s, 'away')
    const dir = norm(sub(w.pucks[0].pos, goal.pos))
    return [0.5, 0.9, 1.3, 1.8, 2.4, 3].map((d) => ({ kind: 'skate', to: add(goal.pos, mul(dir, d)) }))
  }
  if (s.rules.control === 'defend') {
    const goal = attackedGoal(s, 'away')
    const foes = w.players.filter((p) => p.team === 'away' && p.role !== 'G')
    const carrier = playerById(w, w.pucks[0].carrierId)!
    const near = foes.filter((p) => p.id !== carrier.id).sort((a, b) => dist(a.pos, goal.pos) - dist(b.pos, goal.pos)).slice(0, 3)
    const spots: Vec[] = [add(goal.pos, mul(norm(sub(carrier.pos, goal.pos)), Math.min(5, dist(carrier.pos, goal.pos) * 0.6)))]
    if (near[0]) spots.push(lerp(carrier.pos, near[0].pos, 0.5))
    const mate = loneBackMate(s, me.id)
    if (mate) {
      const between = lerp(carrier.pos, mate.pos, 0.45)
      for (const share of [0.75, 0.55]) spots.push(lerp(goal.pos, between, share))
    }
    if (s.rules.iceOnly) {
      const toGoal = (p: Vec, d: number) => add(p, mul(norm(sub(goal.pos, p)), d))
      for (const p of [carrier, ...near.slice(0, 1)]) for (const d of [1.5, 3, 4.5]) spots.push(toGoal(p.pos, d))
      return spots.map((to): Choice => ({ kind: 'skate', to }))
    }
    return [{ kind: 'mark', to: carrier.id }, ...near.map((p): Choice => ({ kind: 'mark', to: p.id })), ...spots.map((to): Choice => ({ kind: 'skate', to }))]
  }
  const out: Choice[] = w.players.filter((p) => p.team === 'home' && p.role !== 'G' && p.id !== me.id).map((p) => ({ kind: 'pass', to: p.id }))
  if (s.choice!.nearGoal) {
    const { lat, z } = bestAim(s, me)
    out.push({ kind: 'shoot', lat, z })
  }
  const spot = shotSpot(s)
  if (spot && dist(spot, me.pos) > 2) out.push({ kind: 'skate', to: spot })
  const round = roundSpot(s)
  if (round) out.push({ kind: 'skate', to: round })
  if (!s.choice!.nearGoal) out.push({ kind: 'skate', to: add(me.pos, mul(norm(sub(attackedGoal(s).pos, me.pos)), 7)) })
  return out
}

export const rate = (s: LiveMatch): Option[] => candidates(s).map((c) => valueOf(s, c)).sort((a, b) => b.value - a.value)

export function starsFor(control: LiveMatch['rules']['control'], mine: number, best: number): Stars {
  const loss = best - mine
  if (control !== 'attack') return loss <= 0.07 ? 3 : loss <= 0.2 ? 2 : 1
  const share = (mine + 0.1) / (best + 0.1)
  return loss <= 0.02 || share >= 0.8 ? 3 : share >= 0.5 ? 2 : 1
}

function skillOf(s: LiveMatch, c: Choice): Skill {
  if (s.rules.control !== 'attack') return s.rules.control
  return c.kind === 'shoot' ? 'shoot' : c.kind === 'pass' ? 'pass' : 'sense'
}

function why(s: LiveMatch, mine: Option, stars: Stars): string {
  const w = s.world
  const c = mine.choice
  const me = playerById(w, s.choice!.playerId)!
  const puck = w.pucks[0]
  if (s.rules.control === 'goalie' && c.kind === 'skate') {
    const goal = attackedGoal(s, 'away')
    const r = goalieRead(s, c.to)
    if (stars === 3) return 'Bra! Du täckte nästan hela målet.'
    if (r.deke) return 'Du gick ut för långt. Då kan skytten åka runt dig.'
    if (r.across > 0.1) return 'Du hinner inte tillbaka om de passar tvärs över.'
    const line = norm(sub(puck.pos, goal.pos))
    const off = Math.abs(dot(sub(c.to, goal.pos), { x: -line.y, y: line.x }))
    if (off > 0.35) return 'Du stod snett. Ställ dig mitt emellan pucken och målet.'
    return 'Du stod för långt in. Kliv ut, så syns mindre av målet.'
  }
  if (s.rules.control === 'defend') {
    if (loneBackMate(s, me.id)) {
      if (stars === 3) return 'Bra! Du täckte passningen, så målvakten kan ta skytten.'
      return c.kind === 'mark' && c.to === puck.carrierId ? 'Du mötte puckföraren. Då blev passningen fri.' : 'Passningen var fri. Du är ensam back.'
    }
    if (jobOf(s)?.kind === 'line') return stars === 3 ? 'Bra! Du stängde vägen till målet, så de måste ut på kanten.' : 'Vägen in mot målet blev öppen.'
    if (stars === 3) return c.kind === 'mark' ? (c.to === puck.carrierId ? 'Bra! Du stoppade puckföraren.' : 'Bra! Du tog bort den farliga passningen.') : 'Bra! Du stod på rätt sida, mot ditt eget mål.'
    if (c.kind === 'mark') return c.to === puck.carrierId ? 'Någon annan blev fri när du tog puckföraren.' : 'Puckföraren fick för mycket tid.'
    return 'Från den platsen kunde du inte stoppa dem.'
  }
  if (c.kind === 'shoot') {
    const goal = attackedGoal(s)
    const from = stickOf(me)
    if (stars === 3) return mine.kept > 0.45 ? 'Stor lucka! Helt rätt att skjuta.' : 'Bra skott från det läget.'
    if (blockerOf(w, goal, me, from, c.lat)) return 'En back stod i vägen för skottet.'
    if (dist(from, goal.pos) > 11) return 'Långt håll. Då hinner målvakten med.'
    if (chanceAt(s, me, goal, c) < 0.1) return 'Målvakten täckte där du siktade.'
    return 'Luckan var ganska liten.'
  }
  if (c.kind === 'pass') {
    const to = playerById(w, c.to)
    if (stars === 3 && to && crosses(s, me.pos, to.pos)) return 'Pass över mittlinjen! Då hinner målvakten inte med.'
    if (stars === 3) return mine.value > 0.4 ? 'Smart pass! Kompisen fick ett jätteläge.' : 'Bra pass till en kompis med mer yta.'
    return mine.kept < 0.6 ? 'Passningen kunde brytas på vägen.' : 'Kompisen var inte friare än du.'
  }
  if (stars === 3 && c.kind === 'skate' && roundsGoal(s, me.pos, c.to)) return 'Snyggt runt målet! Målvakten måste byta sida.'
  if (stars === 3) return 'Bra åkt! Du tog dig till ett bättre läge.'
  return mine.kept < 0.6 ? 'Du åkte in där de kunde ta pucken.' : 'Du kom inte till något bättre läge.'
}

function advice(s: LiveMatch, mine: Choice, best: Choice): string {
  const w = s.world
  const label = 'to' in best && typeof best.to === 'string' ? s.scenario.players.find((p) => p.id === best.to)?.label : ''
  if (s.rules.control === 'goalie') return 'Bättre: ställ dig på linjen mellan pucken och målet.'
  if (s.rules.control === 'defend' && loneBackMate(s, s.choice!.playerId)) return 'Bättre: ställ dig i passningsvägen. Målvakten tar skytten.'
  if (best.kind === 'shoot') return mine.kind === 'shoot' ? 'Bättre: sikta i den största luckan.' : 'Bättre: skjut!'
  if (best.kind === 'pass') return `Bättre: passa ${label}.`
  if (best.kind === 'mark') return best.to === w.pucks[0].carrierId ? 'Bättre: möt puckföraren.' : `Bättre: täck motståndarnas ${label}.`
  return s.rules.control === 'defend' ? 'Bättre: ställ dig mellan pucken och ditt mål.' : best.kind === 'skate' && roundsGoal(s, playerById(w, s.choice!.playerId)!.pos, best.to) ? 'Bättre: åk runt målet.' : 'Bättre: åk närmare mål.'
}

export function judge(s: LiveMatch, choice: Choice, options: Option[] = rate(s)): Verdict {
  const mine = valueOf(s, choice)
  const best = options[0] && options[0].value > mine.value ? options[0] : mine
  const stars = starsFor(s.rules.control, mine.value, best.value)
  return { stars, skill: skillOf(s, choice), text: why(s, mine, stars), better: stars === 3 ? null : advice(s, choice, best.choice), best: best.choice }
}

