import { add, dist, dot, mul, norm, sub } from '../../engine/vec'
import { playerById, type PlayerRt } from '../../engine/world'
import { goalAcross } from '../../model/rink'
import type { Goal, Vec } from '../../model/types'
import { bestAim, chanceAt, clamp01, mean } from '../chance'
import { attackedGoal, blockerOf, choose, depthOf, restore, roundSpot, roundsGoal, shotSpot, snapshot, stepMatch, stickOf, type Choice, type LiveMatch } from '../liveMatch'
import { rollouts, type LessonText, type Option, type Role, type Stars } from './role'

const RUNS = 12
const LOST_AT_HOME = -0.25
const SETTLE_SECONDS = 3.5
const ROUND_SECONDS = 6
const LOOSE = 0.03
const POSITION = 0.3
const REBOUND = 0.2
const REACH = 60 / 26
const CROSS = { near: 9, wide: 1, keep: 0.95 }
const CLOSE = 9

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

function value(s: LiveMatch, choice: Choice): Option {
  const me = playerById(s.world, s.choice!.playerId)!
  if (choice.kind === 'shoot') {
    const goal = attackedGoal(s)
    const chance = chanceAt(s, me, goal, choice)
    return { choice, value: chance + (1 - chance) * rebound(s, goal, me), kept: chance }
  }
  const runs = rollouts(s, RUNS, (m) => {
    choose(m, choice)
    return settle(m, choice, me.id)
  })
  return { choice, value: mean(runs.map((r) => r.value)), kept: mean(runs.map((r) => (r.kept ? 1 : 0))) }
}

function candidates(s: LiveMatch): Choice[] {
  const w = s.world
  const me = playerById(w, s.choice!.playerId)!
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

function stars(mine: number, best: number): Stars {
  const share = (mine + 0.1) / (best + 0.1)
  return best - mine <= 0.02 || share >= 0.8 ? 3 : share >= 0.5 ? 2 : 1
}

function why(s: LiveMatch, mine: Option, stars: Stars): string {
  const w = s.world
  const c = mine.choice
  const me = playerById(w, s.choice!.playerId)!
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
  if (best.kind === 'shoot') return mine.kind === 'shoot' ? 'Bättre: sikta i den största luckan.' : 'Bättre: skjut!'
  if (best.kind === 'pass') return `Bättre: passa ${s.scenario.players.find((p) => p.id === best.to)?.label}.`
  const from = playerById(s.world, s.choice!.playerId)!.pos
  return best.kind === 'skate' && roundsGoal(s, from, best.to) ? 'Bättre: åk runt målet.' : 'Bättre: åk närmare mål.'
}

function lesson(s: LiveMatch, c: Choice): LessonText {
  const w = s.world
  const me = playerById(w, s.choice!.playerId)!
  const goal = attackedGoal(s)
  if (c.kind === 'pass') {
    const to = playerById(w, c.to)!
    if (crosses(s, me.pos, to.pos)) return { text: 'Passa över mittlinjen! Pucken är mycket snabbare än någon kan åka. Målvakten måste flytta sig i sidled och hinner sällan med.', show: 'middle' }
    if (dist(to.pos, goal.pos) < CLOSE) return { text: 'Kompisen står fri nära målet. Pucken är mycket snabbare än någon kan åka, så passa i stället för att åka dit själv.', show: 'slot' }
    return { text: 'Kompisen har mer plats än du. Pucken är mycket snabbare än någon kan åka, så passa innan motståndaren kommer fram.', show: null }
  }
  if (c.kind === 'shoot') {
    const near = dist(me.pos, goal.pos) < CLOSE && depthOf(goal, me.pos) > 2.5
    return { text: near ? 'Skjut nu! Nära och mitt framför ser du mer av målet, och målvakten får kortare tid att reagera.' : 'Här är luckan öppen. Skjut innan målvakten hinner täcka den.', show: near ? 'slot' : null }
  }
  if (c.kind === 'skate' && roundsGoal(s, me.pos, c.to)) return { text: 'Åk bakom målet, det kallas Kungens kurva. Målvakten måste släppa ena stolpen och byta sida.', show: 'middle' }
  if (c.kind === 'skate' && dist(c.to, goal.pos) < CLOSE) {
    return { text: 'Åk in mellan tekningscirklarna, innanför hashmarks, innan du skjuter. Därifrån ser du mer av målet, och målvakten får kortare tid att reagera.', show: 'slot' }
  }
  return { text: 'Här finns det plats. Åk dit och titta upp igen.', show: null }
}

export const attack: Role = { candidates, value, stars, skill: (c) => (c.kind === 'shoot' ? 'shoot' : c.kind === 'pass' ? 'pass' : 'sense'), why, advice, lesson }
