import { describe, expect, it } from 'vitest'
import type { Scenario } from '../model/types'
import { createWorld, simulate, step } from './simulate'
import { stepPlayer } from './kinematics'
import { dist, wrapAngle } from './vec'
import { template, TEMPLATE_NAMES } from '../editor/templates'
import { clampToField, FIELDS, goalsOf, RINK } from '../model/rink'
import { applyMarks } from '../editor/marks'
import { closestOnSegment, dividerEnds } from './walls'

function base(): Scenario {
  return {
    id: 't',
    name: 't',
    updatedAt: '',
    players: [
      { id: 'a', team: 'home', role: 'F', label: '1', pos: { x: 0, y: 0 }, heading: 0 },
      { id: 'b', team: 'home', role: 'F', label: '2', pos: { x: 5, y: 8 }, heading: 0 },
    ],
    pucks: [{ id: 'k', pos: { x: 0.6, y: 0 } }],
    actions: [],
    settings: { durationSec: 8, seed: 1, autonomous: false, homeAttacks: 'right' },
  }
}

describe('simulate', () => {
  it('skater follows a drawn path to its end', () => {
    const s = base()
    s.actions.push({ id: 's1', kind: 'skate', playerId: 'a', speed: 'normal', path: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 15, y: -5 }] })
    const r = simulate(s)
    const last = r.frames[r.frames.length - 1].players.a
    expect(dist(last, { x: 15, y: -5 })).toBeLessThan(1.5)
  })

  it('passes the puck to a teammate', () => {
    const s = base()
    s.actions.push({ id: 'p1', kind: 'pass', playerId: 'a', toPlayerId: 'b' })
    const r = simulate(s)
    expect(r.events.some((e) => e.kind === 'pass' && e.playerId === 'a')).toBe(true)
    expect(r.frames[r.frames.length - 1].pucks.k.c).toBe('b')
  })

  it('receiver with its own shot keeps playing until the pass arrives', () => {
    const s = base()
    s.settings.autonomous = true
    s.players[0].pos = { x: -10, y: 0 }
    s.players[1].pos = { x: -8, y: 8 }
    s.pucks[0].pos = { x: -9.4, y: 0 }
    s.goals = [{ id: 'g', pos: { x: 26, y: 0 }, angle: Math.PI }]
    s.actions.push(
      { id: 's1', kind: 'skate', playerId: 'a', speed: 'normal', path: [{ x: -10, y: 0 }, { x: 5, y: 0 }] },
      { id: 'p1', kind: 'pass', playerId: 'a', toPlayerId: 'b' },
      { id: 'sh', kind: 'shoot', playerId: 'b', goal: 'right' },
    )
    const r = simulate(s)
    const pass = r.events.find((e) => e.kind === 'pass')!
    expect(dist(r.frames[Math.floor(pass.t / r.dt)].players.b, { x: -8, y: 8 })).toBeGreaterThan(3)
    expect(r.events.some((e) => e.kind === 'shot' && e.playerId === 'b')).toBe(true)
  })

  it('a close marker pokes the puck away, a distant one cannot reach it', () => {
    const s = base()
    s.settings.autonomous = true
    s.players = [
      { id: 'a', team: 'away', role: 'F', label: '9', pos: { x: 8, y: -2 }, heading: Math.PI },
      { id: 'h', team: 'home', role: 'D', label: '4', pos: { x: -4, y: 0 }, heading: 0 },
    ]
    s.pucks = [{ id: 'k', pos: { x: 7.3, y: -2 } }]
    s.actions = [{ id: 'm', kind: 'mark', playerId: 'h', targetId: 'a' }]
    expect(simulate(s).events.some((e) => e.kind === 'steal' && e.playerId === 'h')).toBe(true)
    s.settings.autonomous = false
    s.actions = []
    expect(simulate(s).events.some((e) => e.kind === 'steal')).toBe(false)
  })

  it('a small drawn loop is skated once, even with a bot carrier nearby', () => {
    const s = base()
    s.settings.autonomous = true
    s.players = [
      { id: 'h', team: 'home', role: 'D', label: '4', pos: { x: -4, y: 0 }, heading: 0 },
      { id: 'a', team: 'away', role: 'F', label: '9', pos: { x: 10, y: -2 }, heading: Math.PI },
    ]
    s.pucks = [{ id: 'k', pos: { x: 9.3, y: -2 } }]
    const loop = Array.from({ length: 25 }, (_, i) => ({ x: -4 + 0.8 * Math.cos(Math.PI / 2 - (0.9 * Math.PI * i) / 24), y: -0.8 + 0.8 * Math.sin(Math.PI / 2 - (0.9 * Math.PI * i) / 24) }))
    s.actions = [{ id: 's', kind: 'skate', playerId: 'h', speed: 'normal', path: [...loop, { x: -14, y: -3 }] }]
    const w = createWorld(s)
    const h = w.players.find((p) => p.id === 'h')!
    let turned = 0
    let lo = 0
    let hi = 0
    let prev = h.heading
    let done = -1
    while (w.t < 6) {
      step(w)
      turned += wrapAngle(h.heading - prev)
      prev = h.heading
      lo = Math.min(lo, turned)
      hi = Math.max(hi, turned)
      if (done < 0 && h.idx >= h.actions.length) done = w.t
    }
    expect(done).toBeGreaterThan(0)
    expect(hi - lo).toBeLessThan(2.5 * Math.PI)
  })

  it('skates backwards facing the play, a bit slower than forwards', () => {
    const s = base()
    s.players = [{ id: 'h', team: 'home', role: 'D', label: '4', pos: { x: 10, y: 0 }, heading: 0 }]
    s.pucks = []
    const field = FIELDS.full
    const run = (back: boolean) => {
      const h = createWorld(s).players[0]
      for (let i = 0; i < 120; i++) stepPlayer(h, { target: { x: -30, y: 0 }, speed: 7.6, face: { x: 30, y: 0 }, back }, 1 / 30, field)
      return h
    }
    const back = run(true)
    expect(back.backward).toBe(true)
    expect(Math.cos(back.heading)).toBeGreaterThan(0.9)
    expect(back.vel.x).toBeLessThan(-4)
    const fwd = run(false)
    expect(Math.cos(fwd.heading)).toBeLessThan(-0.9)
    expect(-fwd.vel.x).toBeGreaterThan(-back.vel.x + 1)
  })

  it('a defender keeps skating goal-side after its drawn turn instead of stopping', () => {
    const s = base()
    s.settings.autonomous = true
    s.settings.durationSec = 7
    s.players = [
      { id: 'a', team: 'away', role: 'F', label: '9', pos: { x: 10, y: -3 }, heading: Math.PI },
      { id: 'h', team: 'home', role: 'D', label: '4', pos: { x: -6, y: 0 }, heading: 0 },
    ]
    s.pucks = [{ id: 'k', pos: { x: 9.3, y: -3 } }]
    s.actions = [
      { id: 'l', kind: 'skate', playerId: 'h', speed: 'normal', path: [{ x: -6, y: 0 }, { x: -4, y: 1 }, { x: -2.5, y: 0 }, { x: -3, y: -1.5 }, { x: -5, y: -1.8 }, { x: -7, y: -1.5 }] },
    ]
    const w = createWorld(s)
    const h = w.players.find((p) => p.id === 'h')!
    const a = w.players.find((p) => p.id === 'a')!
    while (h.idx === 0 && w.t < 6) step(w)
    const done = w.t
    while (w.t < done + 1.2) {
      step(w)
      expect(Math.hypot(h.vel.x, h.vel.y)).toBeGreaterThan(3)
      expect(h.pos.x).toBeLessThan(a.pos.x)
    }
  })

  it('a marker coming from the front angles the carrier wide instead of letting him through', () => {
    const s = base()
    s.settings.autonomous = true
    s.players = [
      { id: 'a', team: 'away', role: 'F', label: '9', pos: { x: 10, y: -3 }, heading: Math.PI },
      { id: 'h', team: 'home', role: 'D', label: '4', pos: { x: -6, y: 0 }, heading: 0 },
    ]
    s.pucks = [{ id: 'k', pos: { x: 9.3, y: -3 } }]
    s.actions = [
      { id: 'w', kind: 'wait', playerId: 'h', seconds: 0.05 },
      { id: 'm', kind: 'mark', playerId: 'h', targetId: 'a' },
    ]
    const r = simulate(s)
    expect(r.events.some((e) => e.kind === 'shot' && e.playerId === 'a')).toBe(false)
    const close = r.frames.filter((f) => f.t > 3 && f.t < 5 && f.pucks.k.c === 'a')
    for (const f of close) {
      expect(f.players.h.x).toBeLessThan(f.players.a.x + 1)
      expect(Math.abs(f.players.h.y)).toBeLessThan(Math.abs(f.players.a.y) + 0.5)
    }
  })

  it('is deterministic', () => {
    const s = template('3v2')
    s.settings.autonomous = true
    expect(JSON.stringify(simulate(s).frames.at(-1))).toBe(JSON.stringify(simulate(s).frames.at(-1)))
  })

  it('autonomous 2 vs 1 produces a shot', () => {
    const s = template('2v1')
    s.settings.autonomous = true
    const r = simulate(s)
    expect(r.events.some((e) => e.kind === 'shot')).toBe(true)
  })

  it('a free skater on a breakaway drives in close before shooting', () => {
    const s = template('breakaway')
    const r = simulate(s)
    const shot = r.events.find((e) => e.kind === 'shot')!
    const at = r.frames[Math.round(shot.t / r.dt)].players.h1
    expect(26 - at.x).toBeLessThan(6.8)
    expect(26 - at.x).toBeGreaterThan(5)
    expect(Math.abs(at.y)).toBeLessThan(7)
  })

  it('a breakaway skater with a defender on his back shoots early', () => {
    const s = template('breakaway')
    s.players[1].pos.x = -3.5
    const r = simulate(s)
    const shot = r.events.find((e) => e.kind === 'shot')!
    expect(dist(r.frames[Math.round(shot.t / r.dt)].players.h1, { x: 26, y: 0 })).toBeGreaterThan(8)
  })

  it('teammates go for a pass that slid past its receiver right away', () => {
    const s = base()
    s.settings.autonomous = true
    s.players.push({ id: 'c', team: 'home', role: 'F', label: '3', pos: { x: 14, y: -9 }, heading: 0 })
    const w = createWorld(s)
    const puck = w.pucks[0]
    puck.carrierId = null
    puck.pos = { x: 2, y: -6 }
    puck.vel = { x: 15, y: 0 }
    puck.intended = 'b'
    puck.lastTeam = 'home'
    for (let i = 0; i < 45; i++) step(w)
    expect(puck.intended).toBeNull()
    expect(dist(w.players.find((p) => p.id === 'c')!.pos, { x: 14, y: -9 })).toBeGreaterThan(2)
  })

  it('an aimed shot goes towards the chosen side of the goal', () => {
    const lateral = (aim: number) => {
      let sum = 0
      for (let seed = 1; seed <= 20; seed++) {
        const s = base()
        s.settings.seed = seed
        s.players = [s.players[0]]
        s.players[0].pos = { x: 18, y: 0 }
        s.pucks[0].pos = { x: 18.6, y: 0 }
        s.actions = [{ id: 'sh', kind: 'shoot', playerId: 'a', goal: 'right', aim }]
        const r = simulate(s)
        sum += r.frames.find((f) => f.pucks.k.x > 25.5)!.pucks.k.y
      }
      return sum / 20
    }
    expect(lateral(0.7)).toBeLessThan(-0.4)
    expect(lateral(-0.7)).toBeGreaterThan(0.4)
  })

  it('keeps everyone inside the rink', () => {
    const s = template('5v5')
    s.settings.autonomous = true
    const r = simulate(s)
    for (const f of r.frames) for (const p of Object.values(f.players)) {
      expect(Math.abs(p.x)).toBeLessThanOrEqual(30)
      expect(Math.abs(p.y)).toBeLessThanOrEqual(15)
    }
  })

  it('zone play keeps everyone inside the zone and produces shots', () => {
    for (const key of ['zone2v2', 'zone3v3'] as const) {
      const s = template(key)
      s.settings.durationSec = 15
      const r = simulate(s)
      for (const f of r.frames) for (const p of Object.values(f.players)) {
        expect(clampToField(FIELDS.zone, p, 0.4).normal).toBeNull()
      }
      expect(r.events.some((e) => e.kind === 'shot')).toBe(true)
    }
  })

  it('floorball templates stay on the floorball rink and produce shots', () => {
    for (const key of ['fbSneak', 'fbGiveGo', 'fb3v2', 'fb5v5', 'fbDiamond', 'fbBox'] as const) {
      const s = applyMarks(template(key))
      expect(s.settings.layout).toBe('floorball')
      const r = simulate(s)
      for (const f of r.frames) for (const p of Object.values(f.players)) {
        expect(clampToField(FIELDS.floorball, p, 0.4).normal).toBeNull()
      }
      expect(r.events.some((e) => e.kind === 'shot')).toBe(true)
    }
  })

  it('the sneaking floorball forward gets the pass in front of goal with the defenders out wide', () => {
    const r = simulate(applyMarks(template('fbSneak')))
    const pickup = r.events.find((e) => e.kind === 'pickup' && e.playerId === 'h3')!
    const f = r.frames[Math.round(pickup.t / r.dt)]
    expect(dist(f.players.h3, { x: FIELDS.floorball.goalLineX, y: 0 })).toBeLessThan(5)
    for (const id of ['a1', 'a2']) expect(Math.abs(f.players[id].y)).toBeGreaterThan(3)
    expect(r.events.find((e) => e.kind === 'shot')?.playerId).toBe('h3')
  })

  it('the 4 vs 4 floorball formations play through to a shot without losing the ball', () => {
    for (const [key, shooter] of [['fbDiamond', 'h3'], ['fbBox', 'h3']] as const) {
      const r = simulate(applyMarks(template(key)))
      const shot = r.events.find((e) => e.kind === 'shot')!
      expect(shot.playerId).toBe(shooter)
      expect(r.events.some((e) => e.kind === 'steal' && e.t < shot.t)).toBe(false)
      expect(r.events.filter((e) => e.kind === 'pass' && e.t < shot.t).length).toBeGreaterThanOrEqual(2)
    }
  })

  it('the coach drill alternates three attacks through the coach and ends with a sneaking goal', () => {
    const r = simulate(applyMarks(template('fbCoach')))
    const got = r.events.filter((e) => e.kind === 'pickup').map((e) => e.playerId)
    expect(got).toEqual(['h1', 'c', 'h2', 'a4', 'c', 'a2', 'h1', 'c', 'h1', 'h4'])
    const shot = r.events.find((e) => e.kind === 'shot')!
    expect(shot.playerId).toBe('h4')
    expect(r.events.some((e) => e.kind === 'goal' && e.t > shot.t)).toBe(true)
    const f = r.frames[Math.round(shot.t / r.dt)]
    for (const id of ['a3', 'a4']) expect(dist(f.players[id], f.players.h4)).toBeGreaterThan(3)
    const wide = (ids: string[]) => Math.max(...r.frames.flatMap((q) => ids.map((id) => Math.abs(q.players[id].y))))
    expect(wide(['h1', 'h2'])).toBeGreaterThan(7.5)
    expect(wide(['a1', 'a2'])).toBeGreaterThan(7.5)
    const moving = (from: number, to: number, ids: string[]) => {
      const span = r.frames.slice(Math.round(from / r.dt), Math.round(to / r.dt))
      const counts = span.slice(1).map((q, i) => ids.filter((id) => dist(q.players[id], span[i].players[id]) / r.dt > 1).length)
      return counts.reduce((a, b) => a + b, 0) / counts.length
    }
    expect(moving(0.5, 4.5, ['h1', 'h2', 'h3', 'h4'])).toBeGreaterThan(2.5)
    expect(moving(5.5, 12, ['a1', 'a2', 'a3', 'a4'])).toBeGreaterThan(2.5)
    expect(moving(13, 19.5, ['h1', 'h2', 'h3', 'h4'])).toBeGreaterThan(2.5)
  })

  it('a new round keeps everything before it and then follows the new instructions', () => {
    const s = template('3v2')
    s.settings.durationSec = 6
    const before = simulate(s)
    const startT = 2
    const idx = Math.round(startT / before.dt)
    const at = before.frames[idx].players.h2
    const target = { x: at.x + 6, y: at.y + 6 }
    s.rounds = [{ id: 'r2', startT, actions: [{ id: 'k', kind: 'skate', playerId: 'h2', speed: 'fast', path: [{ x: at.x + 3, y: at.y + 3 }, target] }] }]
    const after = simulate(s)
    expect(after.duration).toBeCloseTo(startT + 6, 5)
    expect(JSON.stringify(after.frames.slice(0, idx + 1))).toBe(JSON.stringify(before.frames.slice(0, idx + 1)))
    const reached = after.frames.slice(idx).some((f) => dist(f.players.h2, target) < 1)
    expect(reached).toBe(true)
  })

  it('skates at full speed along a straight one-point path', () => {
    const s = base()
    s.actions.push({ id: 's1', kind: 'skate', playerId: 'a', speed: 'normal', path: [{ x: 20, y: 0 }] })
    const r = simulate(s)
    expect(r.frames[Math.round(3 / r.dt)].players.a.x).toBeGreaterThan(10)
  })

  it('skates around a cone placed on the drawn path and still reaches the end', () => {
    const s = base()
    s.cones = [{ id: 'c1', pos: { x: 8, y: 0 } }]
    s.actions.push({ id: 's1', kind: 'skate', playerId: 'a', speed: 'normal', path: [{ x: 16, y: 0 }] })
    const r = simulate(s)
    let closest = Infinity
    for (const f of r.frames) closest = Math.min(closest, dist(f.players.a, { x: 8, y: 0 }))
    expect(closest).toBeGreaterThan(0.7)
    expect(dist(r.frames[r.frames.length - 1].players.a, { x: 16, y: 0 })).toBeLessThan(1.5)
  })

  it('bots steer around cones on their way to goal', () => {
    const s = template('2v1')
    s.cones = [6, 9, 12, 15].map((x, i) => ({ id: `c${i}`, pos: { x, y: -4 + (i % 2) * 2 } }))
    const r = simulate(s)
    for (const f of r.frames)
      for (const p of Object.values(f.players)) for (const c of s.cones) expect(dist(p, c.pos)).toBeGreaterThan(0.7)
    expect(r.events.some((e) => e.kind === 'shot')).toBe(true)
  })

  it('cone slalom template weaves around every cone and ends with a shot', () => {
    const s = template('slalom')
    const r = simulate(s)
    for (const c of s.cones!) expect(Math.min(...r.frames.map((f) => dist(f.players.h1, c.pos)))).toBeGreaterThan(1)
    expect(r.events.some((e) => e.kind === 'shot' && e.playerId === 'h1')).toBe(true)
  })

  it('markers stay goal-side of their man at a sensible gap while the opponents have the puck', () => {
    const s = applyMarks(template('mark3v3'))
    const r = simulate(s)
    const goal = { x: 26, y: 0 }
    const pairs = [['a1', 'h1'], ['a2', 'h2'], ['a3', 'h3']]
    let checked = 0
    let goalSide = 0
    let gapSum = 0
    for (const f of r.frames.slice(15)) {
      const carrier = f.pucks.k1.c
      if (!carrier?.startsWith('h')) continue
      for (const [m, t] of pairs) {
        const gap = dist(f.players[m], f.players[t])
        expect(gap).toBeGreaterThan(0.1)
        expect(gap).toBeLessThan(5.5)
        gapSum += gap
        checked++
        const man = f.players[t]
        const toGoal = { x: goal.x - man.x, y: goal.y - man.y }
        if ((f.players[m].x - man.x) * toGoal.x + (f.players[m].y - man.y) * toGoal.y > 0) goalSide++
      }
    }
    expect(checked).toBeGreaterThan(60)
    expect(goalSide / checked).toBeGreaterThan(0.9)
    expect(gapSum / checked).toBeGreaterThan(1.8)
    expect(gapSum / checked).toBeLessThan(4)
  })

  it('a marking player follows when the coach moves the opponent in edit mode', () => {
    const s = applyMarks(template('mark3v3'))
    const before = s.players.find((p) => p.id === 'a2')!.pos
    const moved = applyMarks({ ...s, players: s.players.map((p) => (p.id === 'h2' ? { ...p, pos: { x: 8, y: -11 } } : p)) })
    const after = moved.players.find((p) => p.id === 'a2')!.pos
    expect(dist(before, after)).toBeGreaterThan(3)
    expect(dist(after, { x: 8, y: -11 })).toBeLessThan(3.6)
    expect(dist(after, { x: 26, y: 0 })).toBeLessThan(dist({ x: 8, y: -11 }, { x: 26, y: 0 }))
  })

  it('attackers without the puck stay onside until the puck crosses the offensive blue line', () => {
    for (const key of ['2v1', '3v2', '5v5'] as const) {
      const s = template(key)
      const r = simulate(s)
      expect(r.events.filter((e) => e.kind === 'offside')).toEqual([])
      const turnover = r.events.find((e) => e.kind === 'steal')?.t ?? Infinity
      for (const f of r.frames.filter((x) => x.t < turnover)) {
        const puck = f.pucks.k1
        if (!puck.c?.startsWith('h') || puck.x > 7.5) continue
        for (const [id, p] of Object.entries(f.players)) {
          if (id.startsWith('h') && id !== puck.c && id !== 'hg') expect(p.x).toBeLessThan(7.8)
        }
      }
    }
  })

  it('a drawn winger racing ahead waits at the blue line and continues once the puck is in', () => {
    const s = base()
    s.players[1].pos = { x: 0, y: 8 }
    s.actions.push(
      { id: 'c', kind: 'skate', playerId: 'a', speed: 'slow', path: [{ x: 15, y: 0 }] },
      { id: 'w', kind: 'skate', playerId: 'b', speed: 'fast', path: [{ x: 18, y: 8 }] },
    )
    const r = simulate(s)
    const entered = r.frames.findIndex((f) => f.pucks.k.x > 7.5)
    expect(entered).toBeGreaterThan(0)
    for (const f of r.frames.slice(0, entered)) expect(f.players.b.x).toBeLessThan(7.5)
    expect(r.frames.some((f) => f.players.b.x > 15)).toBe(true)
    expect(r.events.filter((e) => e.kind === 'offside')).toEqual([])
  })

  it('a puck dropped on a player sticks to the stick and follows when the player is dragged', async () => {
    const { useEditor } = await import('../editor/store')
    const st = useEditor.getState()
    st.loadTemplate('2v1')
    const puckId = useEditor.getState().scenario.pucks[0].id
    useEditor.getState().moveObject(puckId, { x: 2.9, y: -3.4 })
    useEditor.getState().snapPuck(puckId)
    const snapped = useEditor.getState().scenario.pucks[0].pos
    expect(dist(snapped, { x: 2.7, y: -4 })).toBeLessThan(0.05)
    useEditor.getState().moveObject('h1', { x: -6, y: 5 }, [puckId])
    const moved = useEditor.getState().scenario.pucks[0].pos
    expect(dist(moved, { x: -5.3, y: 5 })).toBeLessThan(0.05)
    useEditor.getState().moveObject('h2', { x: -5, y: 5.5 }, [])
    expect(dist(useEditor.getState().scenario.pucks[0].pos, moved)).toBeLessThan(0.05)
  })

  it('skates around the end of a row of rink dividers instead of through it', () => {
    const s = base()
    s.dividers = [-2, 0, 2].map((y, i) => ({ id: `d${i}`, pos: { x: 8, y }, angle: Math.PI / 2 }))
    s.actions.push({ id: 's1', kind: 'skate', playerId: 'a', speed: 'normal', path: [{ x: 16, y: 0 }] })
    s.settings.durationSec = 10
    const r = simulate(s)
    for (const f of r.frames)
      for (const d of s.dividers) {
        const [a, b] = dividerEnds(d)
        expect(dist(f.players.a, closestOnSegment(f.players.a, a, b))).toBeGreaterThan(0.5)
      }
    expect(r.frames.some((f) => dist(f.players.a, { x: 16, y: 0 }) < 1.5)).toBe(true)
  })

  it('a pass into a rink divider bounces back instead of going through', () => {
    const s = base()
    s.players[1].pos = { x: 10, y: 0 }
    s.dividers = [{ id: 'd1', pos: { x: 5, y: 0 }, angle: Math.PI / 2 }]
    s.actions.push({ id: 'p1', kind: 'pass', playerId: 'a', toPlayerId: 'b' })
    s.settings.autonomous = false
    const r = simulate(s)
    expect(r.frames.every((f) => f.pucks.k.x < 5)).toBe(true)
    expect(r.frames.at(-1)!.pucks.k.c).not.toBe('b')
  })

  it('a lifted pass goes over a rink divider to the receiver', () => {
    const s = base()
    s.players[1].pos = { x: 10, y: 0 }
    s.dividers = [{ id: 'd1', pos: { x: 5, y: 0 }, angle: Math.PI / 2 }]
    s.actions.push({ id: 'p1', kind: 'pass', playerId: 'a', toPlayerId: 'b', lift: true })
    s.settings.autonomous = false
    const r = simulate(s)
    expect(r.frames.at(-1)!.pucks.k.c).toBe('b')
  })

  it('presents a training session playlist and restores the edited scenario afterwards', async () => {
    const { useEditor } = await import('../editor/store')
    const get = useEditor.getState
    get().loadTemplate('2v1')
    get().addToPlaylist()
    const first = get().scenario.id
    get().loadTemplate('3v2')
    get().addToPlaylist()
    const second = get().scenario.id
    get().loadTemplate('slalom')
    get().addCone({ x: 0, y: 5 })
    const editing = get().scenario
    const historyLength = get().past.length

    get().enterPresentation(get().playlist.ids[0])
    expect(get().presenting).toBe(true)
    expect(get().scenario.id).toBe(first)
    get().present(second)
    expect(get().scenario.name).toBe('3 mot 2')

    get().exitPresentation()
    expect(get().presenting).toBe(false)
    expect(get().scenario).toBe(editing)
    expect(get().past.length).toBe(historyLength)
    expect(get().playlist.ids.slice(-2)).toEqual([first, second])
  })

  it('leaves players in the queue out of the play', () => {
    const s = base()
    s.players[1].idle = true
    s.actions.push({ id: 'p1', kind: 'pass', playerId: 'a', toPlayerId: 'b' })
    const r = simulate(s)
    expect(r.frames.at(-1)!.players.b).toBeUndefined()
    expect(r.frames.at(-1)!.pucks.k.c).toBe('a')
  })

  it('a queue player waits out of the play and then joins', () => {
    const s = base()
    s.settings.autonomous = true
    s.players[1].idle = true
    s.actions.push(
      { id: 'w1', kind: 'wait', playerId: 'b', seconds: 2 },
      { id: 'p1', kind: 'pass', playerId: 'a', toPlayerId: 'b' },
    )
    const r = simulate(s)
    expect(r.frames[30].players.b.q).toBe(1)
    expect(r.frames[90].players.b.q).toBeUndefined()
    expect(r.events.find((e) => e.kind === 'pass')!.t).toBeGreaterThan(1.9)
    expect(r.events.some((e) => e.kind === 'pickup' && e.playerId === 'b')).toBe(true)
  })

  it('bots leave spare pucks alone until a scripted skater collects one', () => {
    const s = base()
    s.settings.autonomous = true
    s.pucks.push({ id: 'sp', pos: { x: -2, y: 10 }, spare: true })
    s.actions.push({ id: 's1', kind: 'skate', playerId: 'b', speed: 'normal', path: [s.players[1].pos, { x: -2, y: 10 }] })
    const r = simulate(s)
    expect(r.events.some((e) => e.kind === 'pickup' && e.playerId === 'b')).toBe(true)
    const t = template('3v2')
    t.settings.autonomous = true
    t.pucks.push({ id: 'sp', pos: { x: -20, y: 12 }, spare: true })
    const r2 = simulate(t)
    expect(r2.frames.at(-1)!.pucks.sp).toEqual(r2.frames[0].pucks.sp)
  })

  it('can turn off offside for warm-up drills', () => {
    const s = base()
    s.settings.offside = false
    s.players[1].pos = { x: 0, y: 8 }
    s.actions.push({ id: 's1', kind: 'skate', playerId: 'b', speed: 'fast', path: [{ x: 0, y: 8 }, { x: 15, y: 8 }] })
    const r = simulate(s)
    expect(r.frames.at(-1)!.players.b.x).toBeGreaterThan(12)
  })

  it('coach only takes pucks passed to him', () => {
    const s = base()
    s.settings.autonomous = true
    s.players.push({ id: 'c', team: 'away', role: 'C', label: 'T', pos: { x: 6, y: 0 }, heading: Math.PI })
    s.pucks = [{ id: 'k', pos: { x: 6, y: 0.8 } }]
    s.players[0].pos = { x: -10, y: 0 }
    const r = simulate(s)
    expect(r.events.some((e) => e.kind === 'pickup' && e.playerId === 'c')).toBe(false)
    expect(r.frames.at(-1)!.players.c).toEqual(r.frames[0].players.c)
  })

  it('a round can switch which goal the teams attack', () => {
    const s = base()
    s.settings.autonomous = true
    s.rounds = [{ id: 'r1', startT: 0.5, actions: [], homeAttacks: 'left' }]
    const r = simulate(s)
    expect(r.frames.at(-1)!.players.a.x).toBeLessThan(-5)
  })

  it('scores in an extra goal turned 90 degrees', () => {
    const s = base()
    s.goals = [{ id: 'g', pos: { x: 0, y: -10 }, angle: Math.PI / 2 }]
    s.actions.push({ id: 'sh', kind: 'shoot', playerId: 'a', goal: 'right', goalId: 'g' })
    const r = simulate(s)
    expect(r.events.some((e) => e.kind === 'goal')).toBe(true)
  })

  it('plays keep-away when there is no goal to attack', () => {
    const s = template('zone3v3')
    s.goals = []
    s.settings.durationSec = 15
    const r = simulate(s)
    expect(r.events.some((e) => e.kind === 'shot')).toBe(false)
    expect(r.events.filter((e) => e.kind === 'pass').length).toBeGreaterThan(1)
  })
})


describe('goal cages and goals', () => {
  const insideCage = (p: { x: number; y: number }, g: { pos: { x: number; y: number }; angle: number }) => {
    const n = { x: Math.cos(g.angle), y: Math.sin(g.angle) }
    const along = -((p.x - g.pos.x) * n.x + (p.y - g.pos.y) * n.y)
    const across = Math.abs(-(p.x - g.pos.x) * n.y + (p.y - g.pos.y) * n.x)
    return along > -0.1 && along < RINK.goalDepth && across < RINK.goalHalfWidth
  }

  it('keeps skaters out of the goal cage', () => {
    for (const key of ['fbSneak', 'fbGiveGo', 'fb3v2', 'breakaway', '2v1'] as const) {
      const s = template(key)
      const r = simulate(s)
      const goals = goalsOf(s)
      for (const f of r.frames)
        for (const p of s.players.filter((q) => q.role !== 'G')) {
          const fp = f.players[p.id]
          if (fp) expect(goals.some((g) => insideCage(fp, g)), `${key} ${p.id} at ${f.t}`).toBe(false)
        }
    }
  })

  it('ends the scene one second after a goal', () => {
    for (const key of Object.keys(TEMPLATE_NAMES) as (keyof typeof TEMPLATE_NAMES)[]) {
      const s = template(key)
      const r = simulate(s)
      const goal = r.events.find((e) => e.kind === 'goal')
      if (!goal || s.pucks.some((k) => k.spare) || (s.rounds ?? []).some((rd) => rd.startT > goal.t)) continue
      expect(r.duration, key).toBeLessThanOrEqual(goal.t + 1.05)
      expect(r.duration, key).toBeGreaterThanOrEqual(Math.min(goal.t + 0.95, s.settings.durationSec - 0.05))
    }
  })
})
