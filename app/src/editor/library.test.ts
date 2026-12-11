import { describe, expect, it } from 'vitest'
import { simulate } from '../engine/simulate'
import type { TrainingPassFile } from '../model/types'
import { EXERCISES, missingRefs, resolvePass } from './library'

const files = import.meta.glob<TrainingPassFile>('../../../traningspass/*.json', { eager: true, import: 'default' })

describe('exercise library', () => {
  it('has unique ids', () => {
    expect(new Set(EXERCISES.map((s) => s.id)).size).toBe(EXERCISES.length)
  })

  for (const [path, file] of Object.entries(files)) {
    it(`${path} refers only to exercises in the library`, () => {
      expect(missingRefs(file)).toEqual([])
      for (const st of file.stations ?? []) expect(resolvePass(file).scenarios.some((s) => s.id === st.exercise)).toBe(true)
    })
  }

  for (const s of EXERCISES) {
    it(`${s.id} runs`, () => {
      const r = simulate(s)
      const first = r.frames[0].players
      const last = r.frames.at(-1)!.players
      const moved = Math.max(...Object.keys(first).map((id) => Math.hypot(last[id].x - first[id].x, last[id].y - first[id].y)))
      expect(r.events.length + moved).toBeGreaterThan(1)
    })
  }
})

describe('overview', () => {
  const pass = resolvePass(files['../../../traningspass/2026-12-01.json'])
  const o = pass.scenarios[0]

  it('comes first and shows every station number', () => {
    expect(o.id).toBe('oversikt')
    expect(o.settings.layout).toBe('full')
    expect(o.labels!.map((l) => l.text).sort()).toEqual(['1', '2', '3', '4', '5'])
  })

  it('shows station 5 as its own exercise, the mirror of station 1', () => {
    const one = pass.scenarios.find((s) => s.id === '1-mot-1-styr-kamp-station-1')!
    const five = pass.scenarios.at(-1)!
    expect(pass.scenarios.map((s) => s.id).filter((id) => id.startsWith('1-mot-1'))).toHaveLength(2)
    expect(one.settings.mirror).toBe(true)
    expect(five.settings.mirror).toBeFalsy()
    expect(five.actions).toEqual(one.actions)
  })

  it('places each station in its own part of the rink', () => {
    const goal = (id: string) => o.goals!.find((g) => g.id === id)!.pos
    expect(goal('s1-mal').x).toBeLessThan(-20)
    expect(goal('s1-mal').y).toBeLessThan(0)
    expect(goal('s5-mal').x).toBeLessThan(-20)
    expect(goal('s5-mal').y).toBeGreaterThan(0)
    expect(goal('s3-mal-sarg').x).toBeGreaterThan(20)
    expect(Math.abs(goal('s2-mal').x)).toBeLessThan(1)
    for (const p of [...o.players.map((p) => p.pos), ...o.cones!.map((c) => c.pos)]) {
      expect(Math.abs(p.x)).toBeLessThanOrEqual(30)
      expect(Math.abs(p.y)).toBeLessThanOrEqual(15)
    }
  })
})
