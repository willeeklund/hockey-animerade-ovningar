import { dist } from '../engine/vec'
import { DT, playerById } from '../engine/world'
import { bestAim, crosses, jobOf, rate } from './evaluate'
import { advanceMatch, attackedGoal, choose, depthOf, restore, roundsGoal, type Choice, type LiveMatch } from './liveMatch'

export type Show = 'look' | 'slot' | 'middle' | null

export interface LessonStep {
  choice: Choice
  seed: number
  texts: { text: string; show: Show }[]
}

const TRIES = 16
const SECONDS = { attack: 3.5, stop: 5 }
const FINISH = { after: 3, least: 0.06 }
const NEARLY = 0.75
const CLEAR = 0.2
const ACROSS = 0.5
const CLOSE = 9

function outcome(s: LiveMatch, choice: Choice, seed: number): number {
  const m = restore(s, seed)
  choose(m, choice)
  const attacking = s.rules.control === 'attack'
  const until = m.world.t + (attacking ? SECONDS.attack : SECONDS.stop)
  while (m.world.t < until) {
    const events = advanceMatch(m, DT)
    if (events.some((e) => e.kind === 'goal')) return attacking ? 1 : 0
    const team = playerById(m.world, m.world.pucks[0].carrierId)?.team
    if (attacking ? team === 'away' : team === 'home') return attacking ? 0 : 1
    if (m.choice && !attacking) m.choice = null
    if (m.choice) return choice.kind === 'shoot' || (choice.kind === 'pass' && m.choice.playerId !== choice.to) ? 0 : 0.1 + 0.8 * bestAim(m, playerById(m.world, m.choice.playerId)!).chance
  }
  return attacking ? 0 : 1
}

function explain(s: LiveMatch, c: Choice): LessonStep['texts'] {
  const w = s.world
  const me = playerById(w, s.choice!.playerId)!
  if (s.rules.control === 'goalie') return [{ text: 'Målvakten ställer sig på linjen mellan pucken och målet, och kliver ut lite. Då syns mindre av målet för skytten.', show: null }]
  if (s.rules.control === 'defend') {
    const job = jobOf(s)
    if (job?.kind === 'lane') return [{ text: 'Du är ensam back mot flera. Ställ dig i passningsvägen. Målvakten tar skytten.', show: null }]
    if (job?.kind === 'line' || (c.kind === 'mark' && c.to === w.pucks[0].carrierId)) return [{ text: 'Åk mellan puckföraren och målet. Då måste de ut mot kanten, och därifrån är det svårare att göra mål.', show: 'slot' }]
    if (c.kind === 'mark') return [{ text: 'Någon annan kan ta puckföraren. Du täcker den som är farligast utan puck, och står närmare ditt mål än den.', show: null }]
    return [{ text: 'Håll dig mellan pucken och ditt mål. Mitt framför målet är det farligast att släppa någon fri.', show: 'slot' }]
  }
  const goal = attackedGoal(s)
  if (c.kind === 'pass') {
    const to = playerById(w, c.to)!
    if (crosses(s, me.pos, to.pos)) return [{ text: 'Passa över mittlinjen! Pucken är mycket snabbare än någon kan åka. Målvakten måste flytta sig i sidled och hinner sällan med.', show: 'middle' }]
    if (dist(to.pos, goal.pos) < CLOSE) return [{ text: 'Kompisen står fri nära målet. Pucken är mycket snabbare än någon kan åka, så passa i stället för att åka dit själv.', show: 'slot' }]
    return [{ text: 'Kompisen har mer plats än du. Pucken är mycket snabbare än någon kan åka, så passa innan motståndaren kommer fram.', show: null }]
  }
  if (c.kind === 'shoot') {
    const near = dist(me.pos, goal.pos) < CLOSE && depthOf(goal, me.pos) > 2.5
    return [{ text: near ? 'Skjut nu! Nära och mitt framför ser du mer av målet, och målvakten får kortare tid att reagera.' : 'Här är luckan öppen. Skjut innan målvakten hinner täcka den.', show: near ? 'slot' : null }]
  }
  if (c.kind === 'skate' && roundsGoal(s, me.pos, c.to)) return [{ text: 'Åk bakom målet, det kallas Kungens kurva. Målvakten måste släppa ena stolpen och byta sida.', show: 'middle' }]
  if (c.kind === 'skate' && dist(c.to, goal.pos) < CLOSE) {
    return [{ text: 'Åk in mellan tekningscirklarna, innanför hashmarks, innan du skjuter. Därifrån ser du mer av målet, och målvakten får kortare tid att reagera.', show: 'slot' }]
  }
  return [{ text: 'Här finns det plats. Åk dit och titta upp igen.', show: null }]
}

const LOOK = 'Vrid på huvudet innan du bestämmer dig. Var är kompisarna? Var är motståndarna?'

export function lessonStep(s: LiveMatch, step: number): LessonStep {
  const options = rate(s)
  const good = options.filter((o) => o.value >= options[0].value * NEARLY).slice(0, 3)
  const from = playerById(s.world, s.choice!.playerId)!.pos
  const across = options.find((o) => o.choice.kind === 'pass' && o.value > options[0].value * ACROSS && crosses(s, from, playerById(s.world, o.choice.to)!.pos))
  if (across) good.unshift(across)
  const shot = options.find((o) => o.choice.kind === 'shoot' && o.value > FINISH.least)
  if (step >= FINISH.after && shot) good.unshift(shot)
  const bestSeed = (choice: Choice) => {
    let best = { choice, seed: 1, score: 0 }
    for (let seed = 1; seed <= TRIES && best.score < 1; seed++) {
      const score = outcome(s, choice, seed)
      if (score > best.score) best = { choice, seed, score }
    }
    return best
  }
  const plays = good.map((o) => bestSeed(o.choice))
  const best = plays.find((p) => p.score > CLEAR) ?? plays.sort((a, b) => b.score - a.score)[0]
  const { choice, seed } = best
  const first = step === 0 && s.rules.control === 'attack'
  return { choice, seed, texts: [...(first ? [{ text: LOOK, show: 'look' as const }] : []), ...explain(s, choice)] }
}
