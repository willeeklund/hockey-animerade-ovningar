import { describe, expect, it } from 'vitest'
import { template } from '../editor/templates'
import { DT } from '../engine/world'
import { advanceMatch, attackedGoal, choose, createMatch, matchFrame, type LiveMatch } from './liveMatch'

function playToEnd(seed: number) {
  const m = createMatch(template('5v5'), seed)
  m.auto = true
  let goals = 0
  let ticks = 0
  while (!m.over && ticks++ < 20000) goals += advanceMatch(m, DT).filter((e) => e.kind === 'goal').length
  return { m, goals }
}

function untilChoice(m: LiveMatch) {
  for (let i = 0; i < 9000 && !m.choice && !m.over; i++) advanceMatch(m, DT)
  return m.choice!
}

function freshChoice() {
  const m = createMatch(template('5v5'))
  const { playerId } = untilChoice(m)
  return { m, player: m.world.players.find((p) => p.id === playerId)! }
}

describe('valen', () => {
  it('fryser matchen när en utespelare i ditt lag har pucken', () => {
    const { m, player } = freshChoice()
    expect(player.team).toBe('home')
    expect(m.world.pucks[0].carrierId).toBe(player.id)
    const t = m.world.t
    advanceMatch(m, 1)
    expect(m.world.t).toBe(t)
  })

  it('passar till den man pekar på', () => {
    const { m, player } = freshChoice()
    const mate = m.world.players.find((p) => p.team === 'home' && p.role !== 'G' && p.id !== player.id)!
    choose(m, { kind: 'pass', to: mate.id })
    const events = advanceMatch(m, DT)
    expect(events).toContainEqual(expect.objectContaining({ kind: 'pass', playerId: player.id }))
    expect(m.world.pucks[0].intended).toBe(mate.id)
  })

  it('skjuter mot motståndarnas mål', () => {
    const { m, player } = freshChoice()
    choose(m, { kind: 'shoot', aim: 0.5 })
    expect(advanceMatch(m, DT)).toContainEqual(expect.objectContaining({ kind: 'shot', playerId: player.id }))
    expect(Math.sign(m.world.pucks[0].vel.x)).toBe(Math.sign(attackedGoal(m).x))
  })

  it('åker dit man pekar', () => {
    const { m, player } = freshChoice()
    const from = { ...player.pos }
    choose(m, { kind: 'skate', to: { x: from.x, y: from.y > 0 ? from.y - 6 : from.y + 6 } })
    for (let i = 0; i < 30; i++) advanceMatch(m, DT)
    expect(Math.abs(player.pos.y)).toBeLessThan(Math.abs(from.y) + 6)
    expect(Math.abs(player.pos.y - from.y)).toBeGreaterThan(1)
  })

  it('går att spela en hel match med lagom många val', () => {
    const m = createMatch(template('5v5'), 3)
    let n = 0
    while (!m.over) {
      if (untilChoice(m)) {
        n++
        const mates = m.world.players.filter((p) => p.team === 'home' && p.role !== 'G' && p.id !== m.choice!.playerId)
        choose(m, m.choice!.nearGoal ? { kind: 'shoot', aim: n % 2 ? 0.6 : -0.6 } : { kind: 'pass', to: mates[n % mates.length].id })
      }
    }
    expect(n).toBeGreaterThan(10)
    expect(n).toBeLessThan(80)
  })
})

describe('liveMatch', () => {
  it('spelar klart fem minuter och räknar alla mål', () => {
    for (const seed of [1, 101, 201]) {
      const { m, goals } = playToEnd(seed)
      expect(m.over).toBe(true)
      expect(m.clock).toBe(0)
      expect(goals).toBeGreaterThan(0)
      expect(m.score.home + m.score.away).toBe(goals)
    }
  })

  it('ger samma match med samma frö', () => {
    expect(playToEnd(7).m.score).toEqual(playToEnd(7).m.score)
  })

  it('tar inte igen mer än några steg efter ett hack', () => {
    const m = createMatch(template('5v5'))
    advanceMatch(m, 10)
    expect(m.world.t).toBeLessThan(0.2)
  })

  it('har giltiga positioner mellan stegen', () => {
    const m = createMatch(template('5v5'))
    m.auto = true
    for (let i = 0; i < 600; i++) {
      advanceMatch(m, 1 / 60)
      for (const p of Object.values(matchFrame(m).players)) expect(Number.isFinite(p.x + p.y + p.h)).toBe(true)
    }
  })
})
