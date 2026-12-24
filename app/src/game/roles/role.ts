import { restore, type Choice, type LiveMatch } from '../liveMatch'

export type Stars = 1 | 2 | 3
export type Skill = 'shoot' | 'pass' | 'sense' | 'defend' | 'goalie'
export type Show = 'look' | 'slot' | 'middle' | null

export interface Option {
  choice: Choice
  value: number
  kept: number
}

export interface LessonText {
  text: string
  show: Show
}

export interface Role {
  candidates: (s: LiveMatch) => Choice[]
  value: (s: LiveMatch, c: Choice) => Option
  stars: (mine: number, best: number) => Stars
  skill: (c: Choice) => Skill
  why: (s: LiveMatch, mine: Option, stars: Stars) => string
  advice: (s: LiveMatch, mine: Choice, best: Choice) => string
  lesson: (s: LiveMatch, c: Choice) => LessonText
}

export const rollouts = <T>(s: LiveMatch, runs: number, play: (m: LiveMatch) => T): T[] => Array.from({ length: runs }, (_, i) => play(restore(s, 101 + i * 7919)))

export const byLoss =
  (three: number, two: number) =>
  (mine: number, best: number): Stars =>
    best - mine <= three ? 3 : best - mine <= two ? 2 : 1

export const carrierId = (s: LiveMatch) => s.world.pucks[0].carrierId
