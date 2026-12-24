import type { Difficulty } from '../difficulty'
import type { Control } from '../liveMatch'

export type Spot = [number, number]

export interface Move {
  who: string
  path: Spot[]
  speed: 'slow' | 'normal' | 'fast'
}

export interface Setup {
  name: string
  home: Spot[]
  away: Spot[]
  goalie?: Spot
  moves?: Move[]
}

export const play = (name: string, home: Spot[], away: Spot[], extra: Partial<Setup> = {}): Setup => ({ name, home, away, ...extra })

export type Size = 'zone' | 'full'

export interface Drill {
  id: string
  kind: 'drill'
  title: string
  goal: string
  control: Control
  setups: Setup[]
  difficulty: Difficulty
  think?: number | null
  exit?: boolean
  iceOnly?: boolean
  size?: Size
}

export interface MatchLevel {
  id: string
  kind: 'match'
  title: string
  goal: string
  difficulty: Difficulty
  skaters: 3 | 5
  seconds: number
  control?: Control
  start?: { home: number; away: number }
}

export type LevelDef = Drill | MatchLevel

export interface WorldDef {
  id: string
  name: string
  about: string
  levels: LevelDef[]
}

const drill = (control: Control, exit = false) => (id: string, title: string, goal: string, difficulty: Difficulty, setups: Setup[], think?: number | null): Drill => ({ id, kind: 'drill', title, goal, control, setups, difficulty, think, exit })
export const attack = drill('attack')
export const defend = drill('defend')
export const goalie = drill('goalie')
export const breakout = drill('attack', true)
export const zone = (d: Drill): Drill => ({ ...d, size: 'zone' })
export const ice = (d: Drill): Drill => ({ ...d, iceOnly: true })
export const match = (id: string, title: string, difficulty: Difficulty, skaters: 3 | 5, seconds: number, extra: Partial<MatchLevel> = {}): MatchLevel => ({ id, kind: 'match', title, goal: 'Vinn matchen', difficulty, skaters, seconds, ...extra })
