import { breakouts } from './breakouts'
import { defending } from './defending'
import { goalkeeping } from './goalkeeping'
import { midline } from './midline'
import { outnumber } from './outnumber'
import { shootOrPass } from './shootOrPass'
import { space } from './space'
import type { WorldDef } from './types'

export { attemptEnd, END_TEXT, GOOD_ENDS, startAttempt, type AttemptEnd } from './attempt'
export { castOf, lineup, setupOf, situation } from './situation'
export type { Drill, LevelDef, MatchLevel, WorldDef } from './types'

export const WORLDS: WorldDef[] = [shootOrPass, space, outnumber, defending, breakouts, goalkeeping, midline]

export const LEVELS = WORLDS.flatMap((w) => w.levels)
