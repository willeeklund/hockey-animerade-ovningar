import { DT, playerById } from '../engine/world'
import { bestAim } from './chance'
import { rate } from './evaluate'
import { advanceMatch, choose, restore, type Choice, type LiveMatch } from './liveMatch'
import { roleOf } from './roles'
import { crosses } from './roles/attack'
import type { LessonText } from './roles/role'

export interface LessonStep {
  choice: Choice
  seed: number
  texts: LessonText[]
}

const TRIES = 16
const SECONDS = { attack: 3.5, stop: 5 }
const FINISH = { after: 3, least: 0.06 }
const NEARLY = 0.75
const CLEAR = 0.2
const ACROSS = 0.5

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
  return { choice, seed, texts: [...(first ? [{ text: LOOK, show: 'look' as const }] : []), roleOf(s).lesson(s, choice)] }
}
