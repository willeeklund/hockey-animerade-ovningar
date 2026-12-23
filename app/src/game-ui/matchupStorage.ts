import { validMatchup, type Matchup } from '../game/teams'

const KEY = 'hockeyspelet.matchup'

export function readMatchup(): Matchup {
  try {
    return validMatchup(JSON.parse(localStorage.getItem(KEY) ?? 'null'))
  } catch {
    return validMatchup(null)
  }
}

export function writeMatchup(m: Matchup) {
  try {
    localStorage.setItem(KEY, JSON.stringify(m))
  } catch {
    /* storage unavailable */
  }
}
