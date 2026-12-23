import { describe, expect, it } from 'vitest'
import { template } from '../editor/templates'
import { DT } from '../engine/world'
import { advanceMatch, attackedGoal, choose, createMatch, matchFrame, shotSpot, type LiveMatch } from './liveMatch'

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
    choose(m, { kind: 'shoot', lat: 0.5, z: 0.6 })
    expect(advanceMatch(m, DT)).toContainEqual(expect.objectContaining({ kind: 'shot', playerId: player.id }))
    expect(Math.sign(m.world.pucks[0].vel.x)).toBe(Math.sign(attackedGoal(m).pos.x))
  })

  it('åker dit man pekar', () => {
    const { m, player } = freshChoice()
    const from = { ...player.pos }
    choose(m, { kind: 'skate', to: { x: from.x, y: from.y > 0 ? from.y - 6 : from.y + 6 } })
    for (let i = 0; i < 30; i++) advanceMatch(m, DT)
    expect(Math.abs(player.pos.y)).toBeLessThan(Math.abs(from.y) + 6)
    expect(Math.abs(player.pos.y - from.y)).toBeGreaterThan(1)
  })

  it('åker till skottläget och låter mig sedan välja själv', () => {
    let arrived = 0
    for (let seed = 1; seed <= 12; seed++) {
      const m = createMatch(template('5v5'), seed)
      const { playerId } = untilChoice(m)
      const spot = shotSpot(m)!
      choose(m, { kind: 'skate', to: spot })
      const events: string[] = []
      for (let i = 0; i < 300 && !m.choice && m.world.pucks[0].carrierId === playerId; i++) events.push(...advanceMatch(m, DT).filter((e) => e.playerId === playerId).map((e) => e.kind))
      if (m.choice?.playerId !== playerId) continue
      arrived++
      expect(events).not.toContain('shot')
      expect(m.choice.nearGoal).toBe(true)
      const p = m.world.players.find((q) => q.id === playerId)!
      expect(Math.hypot(p.pos.x - spot.x, p.pos.y - spot.y)).toBeLessThan(1.5)
    }
    expect(arrived).toBeGreaterThan(2)
  })

  it('skjuter och passar aldrig utan att jag har valt det', () => {
    const m = createMatch(template('5v5'), 5)
    let asked = 0
    const mine = new Set(m.scenario.players.filter((p) => p.team === 'home' && p.role !== 'G').map((p) => p.id))
    while (!m.over) {
      for (const e of advanceMatch(m, DT)) if (mine.has(e.playerId ?? '')) expect(['shot', 'pass']).not.toContain(e.kind)
      if (!m.choice) continue
      asked++
      choose(m, { kind: 'skate', to: { x: asked % 2 ? 0 : 10, y: asked % 3 ? 5 : -5 } })
    }
    expect(asked).toBeGreaterThan(5)
  })

  it('räknar varje skott till slut som mål, räddning eller stolpe', () => {
    const seen = { goal: 0, save: 0, post: 0, miss: 0, block: 0 }
    for (let seed = 1; seed <= 60; seed++) {
      const m = createMatch(template('5v5'), seed)
      untilChoice(m)
      choose(m, { kind: 'shoot', lat: seed % 2 ? 0.8 : -0.8, z: seed % 3 ? 1.1 : 0.1 })
      const kinds: string[] = []
      for (let i = 0; i < 60; i++) kinds.push(...advanceMatch(m, DT).map((e) => e.kind))
      expect(m.flight).toBeNull()
      const result = m.lastShot!
      seen[result]++
      expect(kinds.includes('goal')).toBe(result === 'goal')
      if (result === 'save') expect(kinds).toContain('save')
    }
    expect(seen.goal).toBeGreaterThan(0)
    expect(seen.save).toBeGreaterThan(0)
  })

  it('blockeras av en back som står i skottlinjen', () => {
    const { m, player } = freshChoice()
    const goal = attackedGoal(m).pos
    const back = m.world.players.find((q) => q.team === 'away' && q.role !== 'G')!
    Object.assign(back, { pos: { x: (player.pos.x + goal.x) / 2, y: (m.world.pucks[0].pos.y + goal.y) / 2 }, vel: { x: 0, y: 0 } })
    choose(m, { kind: 'shoot', lat: 0, z: 0.5 })
    advanceMatch(m, DT)
    expect(m.lastShot).toBe('block')
    const kinds: string[] = []
    for (let i = 0; i < 30; i++) kinds.push(...advanceMatch(m, DT).map((e) => e.kind))
    expect(kinds).not.toContain('goal')
  })

  it('följer siktet även på nära håll', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const m = createMatch(template('5v5'), seed)
      const { playerId } = untilChoice(m)
      const goal = attackedGoal(m).pos
      const p = m.world.players.find((q) => q.id === playerId)!
      Object.assign(p, { pos: { x: goal.x - Math.sign(goal.x) * 1.8, y: goal.y + (seed % 5) - 2 }, heading: goal.x > 0 ? 0 : Math.PI })
      choose(m, { kind: 'shoot', lat: 0.75, z: 0.9 })
      const kinds: string[] = []
      for (let i = 0; i < 20; i++) kinds.push(...advanceMatch(m, DT).map((e) => e.kind))
      expect(kinds.includes('goal')).toBe(m.lastShot === 'goal')
      expect(m.flight).toBeNull()
    }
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
