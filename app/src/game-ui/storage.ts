import type { Profile } from '../game/progress'

const KEY = 'hockeyspelet.spelare'

export interface Saved {
  profiles: Profile[]
  current: string | null
  speak: boolean
}

const EMPTY: Saved = { profiles: [], current: null, speak: false }

export function readSaved(): Saved {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null
    return s && Array.isArray(s.profiles) ? { ...EMPTY, ...s } : EMPTY
  } catch {
    return EMPTY
  }
}

export function writeSaved(s: Saved) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    /* storage unavailable */
  }
}
