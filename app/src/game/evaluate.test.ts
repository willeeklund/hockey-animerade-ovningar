import { describe, expect, it } from 'vitest'
import { template } from '../editor/templates'
import { DT } from '../engine/world'
import { matchRules, rulesFor } from './difficulty'
import { lessonStep } from './lesson'
import { newProfile, starCount, withStars } from './progress'
import { judge, rate } from './evaluate'
import { roleOf } from './roles'
import { attack } from './roles/attack'
import { advanceMatch, attackedGoal, choose, createMatch, restore, snapshot, think, type LiveMatch } from './liveMatch'
import { attemptEnd, castOf, LEVELS, lineup, startAttempt, WORLDS, type Drill, type MatchLevel } from './levels'

const drills = LEVELS.filter((l): l is Drill => l.kind === 'drill')

function begin(id: string, seed = 1) {
  const d = drills.find((l) => l.id === id)!
  const m = createMatch(template('5v5'), 1, rulesFor(d.difficulty, 3600, { control: d.control, think: d.think, iceOnly: d.iceOnly }))
  startAttempt(m, d, seed)
  return { m, d }
}

function toChoice(m: LiveMatch) {
  for (let i = 0; i < 300 && !m.choice; i++) advanceMatch(m, DT)
  return snapshot(m)
}

describe('betyg på valen', () => {
  const RIGHT: Record<string, string> = { 'v1-1': 'shoot', 'v1-3': 'skate', 'v1-4': 'pass', 'v1-5': 'shoot', 'v1-7': 'shoot', 'v5-2': 'pass', 'mitten-tvars-over': 'pass', 'mitten-ratt-kompis': 'pass', 'mitten-fran-hornet': 'pass', 'mitten-kungens-kurva': 'skate' }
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
    expect(attack.stars(0.6, 0.62)).toBe(3)
    expect(attack.stars(0.3, 0.6)).toBe(2)
    expect(attack.stars(0.02, 0.6)).toBe(1)
  })
})

describe('banorna', () => {
  it.each(drills.map((d) => [d.id, d.title] as const))('%s %s går att spela klart', (id) => {
    for (const seed of drills.find((l) => l.id === id)!.setups.map((_, i) => i + 1)) {
      const { m, d } = begin(id, seed)
      let end = null
      let asked = 0
      for (let i = 0; i < 1500 && !end; i++) {
        end = attemptEnd(m, d, advanceMatch(m, DT))
        if (!m.choice || end) continue
        asked++
        const c = m.world.pucks[0].carrierId!
        choose(m, d.control === 'defend' && !d.iceOnly ? { kind: 'mark', to: c } : d.control !== 'attack' ? { kind: 'skate', to: { x: -24.8, y: 0 } } : m.choice.nearGoal ? { kind: 'shoot', lat: 0.7, z: 0.9 } : { kind: 'skate', to: { x: 18, y: 0 } })
      }
      expect(end).not.toBeNull()
      expect(asked).toBeGreaterThan(0)
      const cast = new Set(castOf(d, m.scenario.settings).players.map((p) => p.id))
      expect(m.world.roster.every((p) => cast.has(p.id))).toBe(true)
    }
  })

  it('behåller sparade stjärnor, även för banor som är borttagna', () => {
    const SAVED = 'v1-1 v1-2 v1-3 v1-4 v1-5 v1-6 v1-7 v1-8 v1-m v2-1 v2-2 v2-3 v2-4 v2-5 v2-6 v2-m v3-1 v3-2 v3-3 v3-4 v3-5 v3-6 v3-m v4-1 v4-2 v4-3 v4-4 v4-5 v4-6 v4-m v5-1 v5-2 v5-3 v5-4 v5-5 v5-6 v5-m v6-1 v6-2 v6-3 v6-4 v6-5 v6-6'.split(' ')
    const RETIRED = ['v3-3', 'v5-4', 'v6-2']
    const now = new Set(LEVELS.map((l) => l.id))
    expect(SAVED.filter((id) => !now.has(id))).toEqual(RETIRED)
    const p = SAVED.reduce((q, id) => withStars(q, id, 2), newProfile('A', 9))
    expect(starCount(p)).toEqual({ have: SAVED.length * 2, of: (LEVELS.length + RETIRED.length) * 3 })
  })

  it('har flera olika lägen på varje bana', () => {
    for (const d of drills) {
      expect(d.setups.length).toBeGreaterThan(1)
      expect(new Set(d.setups.map((s) => s.name)).size).toBe(d.setups.length)
    }
    const shapes = drills.filter((d) => d.id !== 'v1-8').flatMap((d) => d.setups.map((s) => JSON.stringify([d.control, s.home, s.away].map((x) => (Array.isArray(x) ? x.map(([a, b]) => [a, Math.abs(Number(b))]) : x)))))
    expect(shapes.length - new Set(shapes).size).toBeLessThanOrEqual(2)
  })

  it('har unika id och en match i varje anfallsvärld', () => {
    expect(new Set(LEVELS.map((l) => l.id)).size).toBe(LEVELS.length)
    for (const w of WORLDS) expect(w.levels.at(-1)!.kind).toBe('match')
  })
})

describe('matcher med uppdrag', () => {
  const level = (id: string) => LEVELS.find((l): l is MatchLevel => l.kind === 'match' && l.id === id)!
  const begun = (id: string) => {
    const l = level(id)
    return createMatch(lineup(l.skaters), 3, matchRules(l.difficulty, l.seconds, l.skaters, l))
  }

  it('sista minuten börjar i underläge', () => {
    expect(begun('sista-minuten').score).toEqual({ home: 1, away: 2 })
    expect(begun('hall-ledningen').score).toEqual({ home: 2, away: 1 })
  })

  it('i mål får man bara frågor när pucken är nära, och kompisarna spelar själva', () => {
    const m = begun('match-i-mal')
    const goal = attackedGoal(m, 'away').pos
    let asked = 0
    let mates = 0
    while (!m.over) {
      mates += advanceMatch(m, DT).filter((e) => (e.kind === 'pass' || e.kind === 'shot') && e.playerId?.startsWith('h')).length
      if (!m.choice) continue
      asked++
      const s = snapshot(m)
      const puck = s.world.pucks[0].pos
      expect(Math.hypot(puck.x - goal.x, puck.y - goal.y)).toBeLessThan(13.5)
      choose(m, roleOf(s).candidates(s)[1])
    }
    expect(asked).toBeGreaterThan(3)
    expect(asked).toBeLessThan(40)
    expect(mates).toBeGreaterThan(5)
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

describe('ensam back', () => {
  it('får bäst betyg för att täcka passningen, inte för att möta puckföraren', () => {
    for (const seed of [1, 2, 3]) {
      const s = toChoice(begin('v4-2', seed).m)
      const options = rate(s)
      expect(judge(s, options[0].choice, options).text).toMatch(/passningen/)
      expect(judge(s, { kind: 'mark', to: s.world.pucks[0].carrierId! }, options).stars).toBeLessThan(3)
    }
  })
})

describe('genomgången', () => {
  it.each(drills.flatMap((d) => d.setups.map((s, i) => [d.id, s.name, i + 1] as const)))('%s, %s, visar ett spel som slutar bra', (id, _name, seed) => {
    const { m, d } = begin(id, seed)
    let end = null
    let steps = 0
    for (let i = 0; i < 1500 && !end; i++) {
      end = attemptEnd(m, d, advanceMatch(m, DT))
      if (!m.choice || end) continue
      const step = lessonStep(snapshot(m), steps++)
      expect(step.texts.length).toBeGreaterThan(0)
      Object.assign(m, restore(m, step.seed))
      choose(m, step.choice)
    }
    expect(['goal', 'out', 'stopped']).toContain(end)
    expect(steps).toBeLessThan(7)
  })
})
