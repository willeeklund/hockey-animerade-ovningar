import type { Control, LiveMatch } from '../liveMatch'
import { attack } from './attack'
import { defend } from './defend'
import { goalie } from './goalie'
import type { Role } from './role'

const ROLES: Record<Control, Role> = { attack, defend, goalie }

export const roleOf = (s: LiveMatch) => ROLES[s.rules.control]
