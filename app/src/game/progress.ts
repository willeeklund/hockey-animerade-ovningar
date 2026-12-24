import type { Skill, Stars } from './roles/role'
import type { Cup } from './tournament'
import { LEVELS, type LevelDef } from './levels'

export type Celebration = 'plain' | 'confetti' | 'gold' | 'rainbow'

export interface Look {
  stick: string | null
  mask: string | null
  celebration: Celebration
}

export interface Profile {
  id: string
  name: string
  number: number
  xp: number
  stars: Record<string, number>
  skills: Partial<Record<Skill, { choices: number; form: number }>>
  look: Look
  cup: Cup | null
  trophies: string[]
}

export interface Unlock {
  kind: keyof Look
  value: string | null
  name: string
  level: number
}

export const SKILL_NAMES: Record<Skill, string> = { shoot: 'Skott', pass: 'Passning', sense: 'Åkning', defend: 'Försvar', goalie: 'Målvakt' }

export const UNLOCKS: Unlock[] = [
  { kind: 'celebration', value: 'plain', name: 'Vanligt målfirande', level: 1 },
  { kind: 'celebration', value: 'confetti', name: 'Konfetti', level: 2 },
  { kind: 'celebration', value: 'gold', name: 'Guldregn', level: 8 },
  { kind: 'celebration', value: 'rainbow', name: 'Regnbåge', level: 16 },
  { kind: 'stick', value: null, name: 'Svart klubba', level: 1 },
  { kind: 'stick', value: '#f8fafc', name: 'Vit klubba', level: 3 },
  { kind: 'stick', value: '#dc2626', name: 'Röd klubba', level: 5 },
  { kind: 'stick', value: '#16a34a', name: 'Grön klubba', level: 9 },
  { kind: 'stick', value: '#eab308', name: 'Guldklubba', level: 20 },
  { kind: 'mask', value: null, name: 'Vit mask', level: 1 },
  { kind: 'mask', value: '#1d4ed8', name: 'Blå mask', level: 4 },
  { kind: 'mask', value: '#111827', name: 'Svart mask', level: 7 },
  { kind: 'mask', value: '#eab308', name: 'Guldmask', level: 14 },
]

export const MAX_LEVEL = 50
const TITLES: [number, string][] = [[40, 'Legend'], [30, 'Stjärna'], [20, 'A-lagsspelare'], [10, 'Junior'], [1, 'Knatte']]
const XP: Record<Stars, number> = { 1: 1, 2: 4, 3: 10 }
const STAR_XP = 20
const FORM = 0.1

export const xpFor = (level: number) => (25 * (level - 1) * level) / 2

export function levelOf(xp: number) {
  let level = 1
  while (level < MAX_LEVEL && xp >= xpFor(level + 1)) level++
  return level
}

export const titleOf = (level: number) => TITLES.find(([from]) => level >= from)![1]

export function newProfile(name: string, number: number): Profile {
  return { id: `p-${Date.now().toString(36)}`, name, number, xp: 0, stars: {}, skills: {}, look: { stick: null, mask: null, celebration: 'plain' }, cup: null, trophies: [] }
}

export function withChoice(p: Profile, skill: Skill, stars: Stars): Profile {
  const old = p.skills[skill] ?? { choices: 0, form: 0.5 }
  const weight = Math.max(FORM, 1 / (old.choices + 2))
  const form = old.form + ((stars - 1) / 2 - old.form) * weight
  return { ...p, xp: p.xp + XP[stars], skills: { ...p.skills, [skill]: { choices: old.choices + 1, form } } }
}

export function withStars(p: Profile, id: string, stars: number): Profile {
  const old = p.stars[id] ?? 0
  return stars <= old ? p : { ...p, stars: { ...p.stars, [id]: stars }, xp: p.xp + (stars - old) * STAR_XP }
}

export const average = (stars: number[]) => (stars.length ? stars.reduce((a, b) => a + b, 0) / stars.length : 0)

export const drillStars = (avg: number): Stars => (avg >= 2.6 ? 3 : avg >= 2 ? 2 : 1)

export const matchStars = (won: boolean, avg: number) => (!won ? 0 : avg >= 2.5 ? 3 : avg >= 2.1 ? 2 : 1)

export function starCount(p: Profile) {
  const now = new Set(LEVELS.map((l) => l.id))
  const retired = Object.keys(p.stars).filter((id) => !now.has(id)).length
  return { have: Object.values(p.stars).reduce((a, b) => a + b, 0), of: (now.size + retired) * 3 }
}

export const nextLevel = (p: Profile): LevelDef => LEVELS.find((l) => !p.stars[l.id]) ?? LEVELS.find((l) => p.stars[l.id] < 3) ?? LEVELS[0]

export const unlockedBetween = (from: number, to: number) => UNLOCKS.filter((u) => u.level > from && u.level <= to)
