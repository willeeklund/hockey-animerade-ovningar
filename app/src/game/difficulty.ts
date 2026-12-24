import type { Control, Rules } from './liveMatch'

export type Difficulty = 'easy' | 'medium' | 'hard'

export const DIFFICULTIES: Record<Difficulty, { name: string; hint: string; speed: number; poke: number; save: number; think: number | null }> = {
  easy: { name: 'Lätt', hint: 'Ta den tid du vill', speed: 0.95, poke: 1, save: 0.15, think: null },
  medium: { name: 'Lagom', hint: '10 sekunder per val', speed: 1.05, poke: 1.5, save: 0.35, think: 10 },
  hard: { name: 'Tufft', hint: '5 sekunder per val', speed: 1.14, poke: 2.1, save: 0.5, think: 5 },
}

export function rulesFor(d: Difficulty, seconds: number, extra: { control?: Control; suddenDeath?: boolean; think?: number | null; iceOnly?: boolean } = {}): Rules {
  const { speed, poke, save, think } = DIFFICULTIES[d]
  return { seconds, control: extra.control ?? 'attack', boost: { away: { speed, poke } }, save, think: extra.think === undefined ? think : extra.think, suddenDeath: !!extra.suddenDeath, iceOnly: extra.iceOnly, rivals: d === 'easy' ? 'man' : 'cover' }
}

const ZONE_GOALS = 0.6

export function matchRules(d: Difficulty, seconds: number, skaters: 3 | 5, extra: { suddenDeath?: boolean; control?: Control; start?: Rules['start'] } = {}): Rules {
  const rules = { ...rulesFor(d, seconds, extra), start: extra.start }
  return skaters === 5 ? rules : { ...rules, save: 1 - (1 - rules.save) * ZONE_GOALS }
}
