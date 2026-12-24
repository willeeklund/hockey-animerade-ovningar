import { describe, expect, it } from 'vitest'
import { DT } from '../engine/world'
import { template } from '../editor/templates'
import { advanceMatch, createMatch, PLAIN_RULES } from './liveMatch'
import { levelOf, MAX_LEVEL, newProfile, nextLevel, withChoice, withStars, xpFor } from './progress'
import { champion, isPlayoff, myMatch, newCup, playByBots, setScore, table, type Cup } from './tournament'
import { LEVELS } from './levels'

function playAll(cup: Cup, mine: [number, number]) {
  for (let i = 0; i < 40 && !champion(cup); i++) {
    const m = cup.matches.find((q) => q.round === cup.round && !q.score)!
    cup = setScore(cup, m.id, m.a === cup.mine ? mine : m.b === cup.mine ? [mine[1], mine[0]] : [2, 1])
  }
  return cup
}

describe('turneringen', () => {
  it.each(['club', 'vm'] as const)('%s har två grupper med fyra lag', (kind) => {
    const cup = newCup(kind, kind === 'vm' ? 'swe' : 'gota', 3)
    expect(new Set(cup.groups.flat()).size).toBe(8)
    expect(cup.matches).toHaveLength(12)
    expect(myMatch(cup)).not.toBeNull()
  })

  it('den som vinner allt blir mästare', () => {
    const cup = playAll(newCup('club', 'gota', 5), [4, 0])
    expect(champion(cup)).toBe('gota')
    expect(table(cup, 0)[0]).toMatchObject({ id: 'gota', points: 9, played: 3 })
    expect(cup.matches.filter(isPlayoff)).toHaveLength(3)
  })

  it('den som förlorar allt går inte vidare men turneringen spelas klart', () => {
    const cup = playAll(newCup('vm', 'swe', 5), [0, 4])
    expect(champion(cup)).not.toBe('swe')
    expect(cup.matches.filter(isPlayoff).some((m) => m.a === 'swe' || m.b === 'swe')).toBe(false)
  })

  it('slutspel avgörs alltid', () => {
    const [a, b] = playByBots({ id: 'final', round: 4, a: 'gota', b: 'sde', score: null }, 9)
    expect(a).not.toBe(b)
  })

  it('sudden death fortsätter tills någon gör mål', () => {
    const m = createMatch(template('5v5'), 3, { ...PLAIN_RULES, seconds: 1, suddenDeath: true })
    m.auto = true
    for (let i = 0; i < 40000 && !m.over; i++) advanceMatch(m, DT)
    expect(m.over).toBe(true)
    expect(m.score.home).not.toBe(m.score.away)
  })
})

describe('spelarkortet', () => {
  it('räknar level från poäng', () => {
    expect(levelOf(0)).toBe(1)
    expect(levelOf(xpFor(7))).toBe(7)
    expect(levelOf(xpFor(7) - 1)).toBe(6)
    expect(levelOf(1e9)).toBe(MAX_LEVEL)
  })

  it('bra val ger mer än dåliga', () => {
    const p = newProfile('Test', 10)
    const good = withChoice(p, 'pass', 3)
    const bad = withChoice(p, 'pass', 1)
    expect(good.xp).toBeGreaterThan(bad.xp)
    expect(good.skills.pass!.form).toBeGreaterThan(bad.skills.pass!.form)
  })

  it('behåller bästa resultatet och pekar ut nästa steg', () => {
    const p = withStars(newProfile('Test', 10), LEVELS[0].id, 2)
    expect(withStars(p, LEVELS[0].id, 1)).toBe(p)
    expect(nextLevel(p)).toBe(LEVELS[1])
  })
})
