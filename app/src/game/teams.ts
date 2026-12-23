import type { Scenario, Team, TeamColor } from '../model/types'

export interface Club {
  id: string
  name: string
  short: string
  jerseys: TeamColor[]
}

export const CLUBS: Club[] = [
  { id: 'gota', name: 'IK Göta', short: 'GÖTA', jerseys: ['red'] },
  { id: 'sde', name: 'SDE', short: 'SDE', jerseys: ['black'] },
  { id: 'brinken', name: 'Brinken', short: 'BRINKEN', jerseys: ['red', 'white'] },
  { id: 'jarfalla', name: 'Järfälla', short: 'JÄRFÄLLA', jerseys: ['red', 'white'] },
]

export type Matchup = Record<Team, string>

export const DEFAULT_MATCHUP: Matchup = { home: 'gota', away: 'sde' }

export const clubOf = (id: string) => CLUBS.find((c) => c.id === id) ?? CLUBS[0]

export function pickClub(m: Matchup, team: Team, id: string): Matchup {
  const other: Team = team === 'home' ? 'away' : 'home'
  return m[other] === id ? { ...m, [team]: id, [other]: m[team] } : { ...m, [team]: id }
}

export function validMatchup(value: unknown): Matchup {
  const m = value as Partial<Matchup> | null
  const known = (id: unknown) => CLUBS.some((c) => c.id === id)
  return m && known(m.home) && known(m.away) && m.home !== m.away ? { home: m.home!, away: m.away! } : DEFAULT_MATCHUP
}

export function jerseys(m: Matchup): Record<Team, TeamColor> {
  const away = clubOf(m.away).jerseys
  for (const home of clubOf(m.home).jerseys) {
    const other = away.find((c) => c !== home)
    if (other) return { home, away: other }
  }
  return { home: clubOf(m.home).jerseys[0], away: away[0] }
}

export function dressed(s: Scenario, m: Matchup): Scenario {
  return { ...s, settings: { ...s.settings, colors: jerseys(m) } }
}
