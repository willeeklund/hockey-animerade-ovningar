import type { Stars } from '../game/roles/role'
import { matchRules, rulesFor, type Difficulty } from '../game/difficulty'
import type { Control, Rules } from '../game/liveMatch'
import type { Matchup } from '../game/teams'
import type { Drill } from '../game/levels'

export type Session =
  | { kind: 'match'; title: string; matchup: Matchup; difficulty: Difficulty; skaters: 3 | 5; seconds: number; suddenDeath?: boolean; control?: Control; start?: Rules['start']; goal?: string; levelId?: string; cupMatch?: string }
  | { kind: 'drill'; matchup: Matchup; drill: Drill }

export interface MatchResult {
  home: number
  away: number
  choices: Stars[]
}

export const DRILL_SECONDS = 3600

export const rulesOf = (s: Session): Rules =>
  s.kind === 'match' ? matchRules(s.difficulty, s.seconds, s.skaters, s) : rulesFor(s.drill.difficulty, DRILL_SECONDS, { control: s.drill.control, think: s.drill.think, iceOnly: s.drill.iceOnly })
