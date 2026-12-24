import type { Scenario, Team, TeamColor } from '../model/types'
import type { Difficulty } from './difficulty'

export interface Club {
  id: string
  name: string
  short: string
  jerseys: TeamColor[]
  strength: Difficulty
}

export const CLUBS: Club[] = [
  { id: 'gota', name: 'IK Göta', short: 'GÖTA', jerseys: ['red', 'white'], strength: 'medium' },
  { id: 'sde', name: 'SDE', short: 'SDE', jerseys: ['black', 'white'], strength: 'medium' },
  { id: 'brinken', name: 'Brinken', short: 'BRINKEN', jerseys: ['red', 'white'], strength: 'easy' },
  { id: 'jarfalla', name: 'Järfälla', short: 'JÄRFÄLLA', jerseys: ['red', 'white'], strength: 'easy' },
]

const CUP_CLUBS: Club[] = [
  { id: 'aik', name: 'AIK', short: 'AIK', jerseys: ['black', 'yellow'], strength: 'medium' },
  { id: 'djurgarden', name: 'Djurgården', short: 'DJURGÅRDEN', jerseys: ['blue'], strength: 'hard' },
  { id: 'hammarby', name: 'Hammarby', short: 'HAMMARBY', jerseys: ['green', 'white'], strength: 'easy' },
  { id: 'huddinge', name: 'Huddinge', short: 'HUDDINGE', jerseys: ['white', 'blue'], strength: 'easy' },
]

export const NATIONS: Club[] = [
  { id: 'swe', name: 'Sverige', short: 'SVERIGE', jerseys: ['yellow', 'blue'], strength: 'hard' },
  { id: 'can', name: 'Kanada', short: 'KANADA', jerseys: ['red', 'white'], strength: 'hard' },
  { id: 'fin', name: 'Finland', short: 'FINLAND', jerseys: ['white', 'blue'], strength: 'medium' },
  { id: 'usa', name: 'USA', short: 'USA', jerseys: ['blue', 'white'], strength: 'hard' },
  { id: 'cze', name: 'Tjeckien', short: 'TJECKIEN', jerseys: ['white', 'red'], strength: 'medium' },
  { id: 'svk', name: 'Slovakien', short: 'SLOVAKIEN', jerseys: ['blue', 'white'], strength: 'easy' },
  { id: 'sui', name: 'Schweiz', short: 'SCHWEIZ', jerseys: ['red', 'white'], strength: 'medium' },
  { id: 'ger', name: 'Tyskland', short: 'TYSKLAND', jerseys: ['white', 'black'], strength: 'easy' },
]

export type CupKind = 'club' | 'vm'

export const CUP_TEAMS: Record<CupKind, Club[]> = { club: [...CLUBS, ...CUP_CLUBS], vm: NATIONS }

export type Matchup = Record<Team, string>

export const DEFAULT_MATCHUP: Matchup = { home: 'gota', away: 'sde' }

export const clubOf = (id: string) => [...CUP_TEAMS.club, ...NATIONS].find((c) => c.id === id) ?? CLUBS[0]

export function validMatchup(value: unknown): Matchup {
  const m = value as Partial<Matchup> | null
  const known = (id: unknown) => CLUBS.some((c) => c.id === id)
  return m && known(m.home) && known(m.away) ? { home: m.home!, away: m.away! } : DEFAULT_MATCHUP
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

export const numbered = (s: Scenario, number: number): Scenario => ({ ...s, players: s.players.map((p) => (p.id === 'h1' ? { ...p, label: String(number) } : p)) })
