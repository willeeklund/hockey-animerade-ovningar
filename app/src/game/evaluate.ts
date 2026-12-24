import type { Choice, LiveMatch } from './liveMatch'
import { roleOf } from './roles'
import type { Option, Skill, Stars } from './roles/role'

export interface Verdict {
  stars: Stars
  skill: Skill
  text: string
  better: string | null
  best: Choice
}

export function rate(s: LiveMatch): Option[] {
  const role = roleOf(s)
  return role
    .candidates(s)
    .map((c) => role.value(s, c))
    .sort((a, b) => b.value - a.value)
}

export function judge(s: LiveMatch, choice: Choice, options: Option[] = rate(s)): Verdict {
  const role = roleOf(s)
  const mine = role.value(s, choice)
  const best = options[0] && options[0].value > mine.value ? options[0] : mine
  const stars = role.stars(mine.value, best.value)
  return { stars, skill: role.skill(choice), text: role.why(s, mine, stars), better: stars === 3 ? null : role.advice(s, choice, best.choice), best: best.choice }
}
