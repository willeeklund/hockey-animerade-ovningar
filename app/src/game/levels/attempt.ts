import { playerById } from '../../engine/world'
import type { SimEvent } from '../../model/types'
import { startSituation, type LiveMatch } from '../liveMatch'
import { situation } from './situation'
import type { Drill } from './types'

const ATTEMPT_SECONDS = 14

export type AttemptEnd = 'goal' | 'saved' | 'lost' | 'out' | 'stopped' | 'against' | 'time'

export const END_TEXT: Record<AttemptEnd, string> = {
  goal: 'MÅL!',
  saved: 'Målvakten tog den',
  lost: 'De tog pucken',
  out: 'Ni kom ut!',
  stopped: 'Stoppat!',
  against: 'De gjorde mål',
  time: 'Tiden är slut',
}

export const GOOD_ENDS: AttemptEnd[] = ['goal', 'out', 'stopped']

export function attemptEnd(m: LiveMatch, d: Drill, events: SimEvent[]): AttemptEnd | null {
  const w = m.world
  const attacking = d.control === 'attack'
  if (events.some((e) => e.kind === 'goal')) return attacking ? 'goal' : 'against'
  const c = playerById(w, w.pucks[0].carrierId)
  if (attacking) {
    if (c && c.team !== 'home') return c.role === 'G' ? 'saved' : 'lost'
    if (d.exit && c && c.pos.x > -w.field.blueLineX!) return 'out'
  } else if (c?.team === 'home') return 'stopped'
  if (w.t > ATTEMPT_SECONDS) return attacking ? 'time' : 'stopped'
  return null
}

export function startAttempt(m: LiveMatch, d: Drill, seed: number) {
  startSituation(m, situation(d, seed, m.scenario.settings), seed)
}
