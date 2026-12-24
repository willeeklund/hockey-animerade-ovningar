import { describe, expect, it } from 'vitest'
import { template } from '../editor/templates'
import { DT } from '../engine/world'
import { rulesFor } from './difficulty'
import { judge, rate, starsFor } from './evaluate'
import { advanceMatch, choose, createMatch, restore, snapshot, think, type LiveMatch } from './liveMatch'
import { attemptEnd, castOf, LEVELS, startAttempt, WORLDS, type Drill } from './worlds'

const drills = LEVELS.filter((l): l is Drill => l.kind === 'drill')

function begin(id: string, seed = 1) {
  const d = drills.find((l) => l.id === id)!
  const m = createMatch(template('5v5'), 1, rulesFor(d.difficulty, 3600, { control: d.control, think: d.think }))
  startAttempt(m, d, seed)
  return { m, d }
}

function toChoice(m: LiveMatch) {
  for (let i = 0; i < 300 && !m.choice; i++) advanceMatch(m, DT)
  return snapshot(m)
}

describe('betyg på valen', () => {
  const RIGHT: Record<string, string> = { 'v1-1': 'shoot', 'v1-3': 'skate', 'v1-4': 'pass', 'v1-5': 'shoot', 'v1-7': 'shoot', 'v5-2': 'pass' }
  for (const [id, kind] of Object.entries(RIGHT)) {
    it(`${id} har rätt bästa val`, () => {
      const best = [1, 2, 3, 4, 5].map((seed) => rate(toChoice(begin(id, seed).m))[0].choice.kind)
      expect(best.filter((k) => k === kind).length).toBeGreaterThanOrEqual(4)
    })
  }

  it('ger tre stjärnor för bästa valet och förklarar ett svagt', () => {
    const s = toChoice(begin('v1-4').m)
    const options = rate(s)
    expect(judge(s, options[0].choice, options)).toMatchObject({ stars: 3, better: null, skill: 'pass' })
    const weak = judge(s, { kind: 'shoot', lat: -0.8, z: 0.1 }, options)
    expect(weak.stars).toBe(1)
    expect(weak.better).toMatch(/passa/)
  })

  it('målvakten får högst betyg på linjen mellan pucken och målet', () => {
    const s = toChoice(begin('v6-1').m)
    const options = rate(s)
    expect(judge(s, options[0].choice, options).stars).toBe(3)
    expect(judge(s, { kind: 'skate', to: { x: -25, y: 2.5 } }, options).stars).toBe(1)
  })

  it('ändrar inte matchen och tål att skickas till en worker', () => {
    const { m } = begin('v3-4')
    toChoice(m)
    const before = structuredClone(m.world.roster.map((p) => p.pos))
    const s = structuredClone(snapshot(m))
    expect(rate(s).map((o) => o.value)).toEqual(rate(snapshot(m)).map((o) => o.value))
    expect(m.world.roster.map((p) => p.pos)).toEqual(before)
    expect(restore(s, 1).choice).toEqual(m.choice)
  })

  it('jämför med det bästa valet', () => {
    expect(starsFor('attack', 0.6, 0.62)).toBe(3)
    expect(starsFor('attack', 0.3, 0.6)).toBe(2)
    expect(starsFor('attack', 0.02, 0.6)).toBe(1)
  })
})

describe('banorna', () => {
  it.each(drills.map((d) => [d.id, d.title] as const))('%s %s går att spela klart', (id) => {
    for (const seed of [1, 2]) {
      const { m, d } = begin(id, seed)
      let end = null
      let asked = 0
      for (let i = 0; i < 1500 && !end; i++) {
        end = attemptEnd(m, d, advanceMatch(m, DT))
        if (!m.choice || end) continue
        asked++
        const c = m.world.pucks[0].carrierId!
        choose(m, d.control === 'defend' ? { kind: 'mark', to: c } : d.control === 'goalie' ? { kind: 'skate', to: { x: -24.8, y: 0 } } : m.choice.nearGoal ? { kind: 'shoot', lat: 0.7, z: 0.9 } : { kind: 'skate', to: { x: 18, y: 0 } })
      }
      expect(end).not.toBeNull()
      expect(asked).toBeGreaterThan(0)
      const cast = new Set(castOf(d, m.scenario.settings).players.map((p) => p.id))
      expect(m.world.roster.every((p) => cast.has(p.id))).toBe(true)
    }
  })

  it('har unika id och en match i varje anfallsvärld', () => {
    expect(new Set(LEVELS.map((l) => l.id)).size).toBe(LEVELS.length)
    for (const w of WORLDS.slice(0, 5)) expect(w.levels.at(-1)!.kind).toBe('match')
  })
})

describe('regler', () => {
  it('betänketiden tar slut och spelet rullar vidare', () => {
    const { m } = begin('v1-8')
    toChoice(m)
    expect(think(m, 1)).toBe(false)
    expect(think(m, 2.5)).toBe(true)
    expect(m.choice).toBeNull()
    expect(m.late).toBe(1)
  })

  it('en motståndare i vägen kan bryta passningen', () => {
    let lost = 0
    for (let seed = 1; seed <= 6; seed++) {
      const { m } = begin('v1-5', seed)
      toChoice(m)
      choose(m, { kind: 'pass', to: 'h2' })
      for (let i = 0; i < 40 && !m.choice; i++) advanceMatch(m, DT)
      if (m.world.roster.find((p) => p.id === m.world.pucks[0].carrierId)?.team === 'away') lost++
    }
    expect(lost).toBeGreaterThan(0)
  })
})
