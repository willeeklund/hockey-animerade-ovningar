import { add, dist, distToSegment, lerp, mul, norm, sub } from '../../engine/vec'
import { playerById, type PlayerRt } from '../../engine/world'
import type { Vec } from '../../model/types'
import { mean } from '../chance'
import { attackedGoal, choose, loneBackMate, restore, snapshot, stepMatch, type Choice, type LiveMatch } from '../liveMatch'
import { byLoss, rollouts, type LessonText, type Option, type Role, type Stars } from './role'

const RUNS = 10
const SECONDS = 2.4
const SHOT_RUNS = 6
const SHOT_SECONDS = 0.9
const JOB = { lane: 1.3, line: 1.3, gap: 5, settle: 0.5, seconds: 1.3, weight: 0.65, met: 0.4 }

type Job = { kind: 'lane' | 'line'; man: string }

function jobOf(s: LiveMatch): Job | null {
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

function value(s: LiveMatch, choice: Choice): Option {
  const job = jobOf(s)
  const met = job?.kind === 'lane' && choice.kind === 'mark' && choice.to === s.world.pucks[0].carrierId
  const done = job && jobDone(s, choice, job) * (met ? JOB.met : 1)
  const values = rollouts(s, RUNS, (m) => {
    const w = m.world
    choose(m, choice)
    const until = w.t + SECONDS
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

function candidates(s: LiveMatch): Choice[] {
  const w = s.world
  const me = playerById(w, s.choice!.playerId)!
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

function why(s: LiveMatch, mine: Option, stars: Stars): string {
  const c = mine.choice
  const me = playerById(s.world, s.choice!.playerId)!
  const puck = s.world.pucks[0]
  if (loneBackMate(s, me.id)) {
    if (stars === 3) return 'Bra! Du täckte passningen, så målvakten kan ta skytten.'
    return c.kind === 'mark' && c.to === puck.carrierId ? 'Du mötte puckföraren. Då blev passningen fri.' : 'Passningen var fri. Du är ensam back.'
  }
  if (jobOf(s)?.kind === 'line') return stars === 3 ? 'Bra! Du stängde vägen till målet, så de måste ut på kanten.' : 'Vägen in mot målet blev öppen.'
  if (stars === 3) return c.kind === 'mark' ? (c.to === puck.carrierId ? 'Bra! Du stoppade puckföraren.' : 'Bra! Du tog bort den farliga passningen.') : 'Bra! Du stod på rätt sida, mot ditt eget mål.'
  if (c.kind === 'mark') return c.to === puck.carrierId ? 'Någon annan blev fri när du tog puckföraren.' : 'Puckföraren fick för mycket tid.'
  return 'Från den platsen kunde du inte stoppa dem.'
}

function advice(s: LiveMatch, _mine: Choice, best: Choice): string {
  if (loneBackMate(s, s.choice!.playerId)) return 'Bättre: ställ dig i passningsvägen. Målvakten tar skytten.'
  if (best.kind !== 'mark') return 'Bättre: ställ dig mellan pucken och ditt mål.'
  if (best.to === s.world.pucks[0].carrierId) return 'Bättre: möt puckföraren.'
  return `Bättre: täck motståndarnas ${s.scenario.players.find((p) => p.id === best.to)?.label}.`
}

function lesson(s: LiveMatch, c: Choice): LessonText {
  const w = s.world
  const job = jobOf(s)
  if (job?.kind === 'lane') return { text: 'Du är ensam back mot flera. Ställ dig i passningsvägen. Målvakten tar skytten.', show: null }
  if (job?.kind === 'line' || (c.kind === 'mark' && c.to === w.pucks[0].carrierId)) return { text: 'Åk mellan puckföraren och målet. Då måste de ut mot kanten, och därifrån är det svårare att göra mål.', show: 'slot' }
  if (c.kind === 'mark') return { text: 'Någon annan kan ta puckföraren. Du täcker den som är farligast utan puck, och står närmare ditt mål än den.', show: null }
  return { text: 'Håll dig mellan pucken och ditt mål. Mitt framför målet är det farligast att släppa någon fri.', show: 'slot' }
}

export const defend: Role = { candidates, value, stars: byLoss(0.07, 0.2), skill: () => 'defend', why, advice, lesson }
