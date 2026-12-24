import type { Stars } from '../game/evaluate'
import { matchRules, rulesFor, type Difficulty } from '../game/difficulty'
import type { Rules } from '../game/liveMatch'
import type { Matchup } from '../game/teams'
import type { Drill } from '../game/worlds'

export type Session =
  | { kind: 'match'; title: string; matchup: Matchup; difficulty: Difficulty; skaters: 3 | 5; seconds: number; suddenDeath?: boolean; levelId?: string; cupMatch?: string }
  | { kind: 'drill'; matchup: Matchup; drill: Drill }

export interface MatchResult {
  home: number
  away: number
  choices: Stars[]
}

export const DRILL_SECONDS = 3600

export const rulesOf = (s: Session): Rules =>
  s.kind === 'match' ? matchRules(s.difficulty, s.seconds, s.skaters, s.suddenDeath) : rulesFor(s.drill.difficulty, DRILL_SECONDS, { control: s.drill.control, think: s.drill.think, iceOnly: s.drill.iceOnly })
