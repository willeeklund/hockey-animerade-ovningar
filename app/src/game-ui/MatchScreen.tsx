import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { template } from '../editor/templates'
import { advanceMatch, choose, createMatch, shotSpot, type LiveMatch, type Outcome } from '../game/liveMatch'
import { clubOf, dressed, jerseys, type Matchup } from '../game/teams'
import { TEAM_COLORS } from '../model/rink'
import type { Team } from '../model/types'
import { playGoal, playPost, playSave, playShot } from '../view3d/sound'
import { GameStage, START_QUALITY, type HiddenMate, type Quality, type View } from './GameStage'
import { readMatchup, writeMatchup } from './matchupStorage'
import { TeamPicker } from './TeamPicker'
import { startProbe, type Probe, type ProbeResult } from './probe'

const HUD_MS = 250
const DRAG_PX = 12
const QUALITY_NAMES: Record<Quality, string> = { full: 'Full', light: 'Lätt' }

const PROMPTS = {
  near: 'Skjut, passa eller åk? Peka!',
  far: 'Passa eller åk? Peka på en kompis eller på isen.',
  aim: 'Var vill du sikta? Peka i målet.',
}

const OUTCOMES: Record<Outcome, string> = { goal: 'MÅL!', save: 'RÄDDNING!', post: 'STOLPEN!', miss: 'UTANFÖR!', block: 'BLOCKERAT!' }

const clockText = (s: number) => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, '0')}`

function TeamTag({ matchup, team }: { matchup: Matchup; team: Team }) {
  const color = TEAM_COLORS[jerseys(matchup)[team]]
  return (
    <span className="team" style={{ background: color.fill, color: color.ink }}>
      {clubOf(matchup[team]).short}
    </span>
  )
}

export function MatchScreen() {
  const wrap = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const stage = useRef<GameStage | null>(null)
  const live = useRef<LiveMatch | null>(null)
  const probe = useRef<Probe | null>(null)
  const running = useRef(false)
  const press = useRef<{ id: number; x: number; y: number; dragging: boolean } | null>(null)
  const [started, setStarted] = useState(false)
  const [game, setGame] = useState(0)
  const [matchup, setMatchup] = useState<Matchup>(readMatchup)
  const [quality, setQuality] = useState<Quality>(START_QUALITY)
  const [view, setView] = useState<View>('above')
  const [hud, setHud] = useState({ home: 0, away: 0, clock: 300, fps: 0, goal: false, over: false, choice: null as 'near' | 'far' | 'aim' | null, hidden: [] as HiddenMate[], outcome: null as Outcome | null })
  const [probing, setProbing] = useState<string | null>(null)
  const [result, setResult] = useState<ProbeResult | null>(null)

  useEffect(() => {
    const match = createMatch(dressed(template('5v5'), matchup), 1 + game * 1000)
    const s = new GameStage(canvas.current!, match, () => setQuality('light'))
    stage.current = s
    live.current = match
    const ro = new ResizeObserver(() => s.resize(wrap.current!.clientWidth, wrap.current!.clientHeight))
    ro.observe(wrap.current!)
    let raf = 0
    let last = performance.now()
    let hudAt = last
    let frames = 0
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      const ms = now - last
      last = now
      const dt = Math.min(0.1, ms / 1000)
      if (running.current) {
        const events = advanceMatch(match, dt)
        s.react(events)
        for (const e of events) {
          if (e.kind === 'shot') playShot()
          if (e.kind === 'shot' && match.flight?.result === 'post') window.setTimeout(playPost, 350)
          else if (e.kind === 'save') playSave()
          else if (e.kind === 'goal') playGoal()
        }
      }
      s.render(dt)
      frames++
      probe.current?.frame(ms)
      if (now - hudAt >= HUD_MS) {
        setHud({ ...match.score, clock: match.clock, fps: Math.round((frames * 1000) / (now - hudAt)), goal: match.goalPause > 0, over: match.over, choice: match.choice ? (match.choice.aiming ? 'aim' : match.choice.nearGoal ? 'near' : 'far') : null, hidden: s.hiddenMates(), outcome: match.outcome && match.world.t < match.outcome.until ? match.outcome.result : null })
        hudAt = now
        frames = 0
      }
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      probe.current?.cancel()
      probe.current = null
      s.dispose()
      stage.current = null
    }
  }, [game, matchup])

  useEffect(() => stage.current?.setQuality(quality), [quality, game, matchup])

  useEffect(() => stage.current?.setView(view), [view, game, matchup])

  const start = () => {
    running.current = true
    setStarted(true)
  }

  const runProbe = () => {
    start()
    setResult(null)
    probe.current?.cancel()
    if (live.current) Object.assign(live.current, { auto: true, choice: null })
    probe.current = startProbe(dressed(template('5v5'), matchup), {
      quality: setQuality,
      status: setProbing,
      done: (r) => {
        probe.current = null
        if (live.current) live.current.auto = false
        setProbing(null)
        setResult(r)
      },
    })
  }

  const passTo = (id: string) => {
    const m = live.current
    if (!m || !running.current) return
    choose(m, { kind: 'pass', to: id })
    stage.current?.lookAhead()
  }

  const point = (e: PointerEvent) => {
    const m = live.current
    const box = wrap.current!.getBoundingClientRect()
    const c = running.current && !result ? stage.current?.pick(e.clientX - box.left, e.clientY - box.top) : null
    if (!m?.choice || !c) return
    if (c.kind === 'aim' || c.kind === 'back') m.choice.aiming = c.kind === 'aim'
    else choose(m, c)
    stage.current?.lookAhead()
  }

  const pressDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (press.current) return
    e.currentTarget.setPointerCapture(e.pointerId)
    press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, dragging: false }
  }

  const pressMove = (e: PointerEvent) => {
    const p = press.current
    if (!p || p.id !== e.pointerId) return
    const dx = e.clientX - p.x
    const dy = e.clientY - p.y
    if (!p.dragging && Math.hypot(dx, dy) < DRAG_PX) return
    p.dragging = true
    p.x = e.clientX
    p.y = e.clientY
    if (running.current) stage.current?.lookAround(dx, dy)
  }

  const pressUp = (e: PointerEvent, tapped: boolean) => {
    const p = press.current
    if (!p || p.id !== e.pointerId) return
    press.current = null
    stage.current?.releaseHead()
    if (tapped && !p.dragging) point(e)
  }

  const skateToShot = () => {
    const m = live.current
    const to = m && running.current ? shotSpot(m) : null
    if (!m || !to) return
    choose(m, { kind: 'skate', to })
    stage.current?.lookAhead()
  }

  const chooseTeams = (m: Matchup) => {
    writeMatchup(m)
    setMatchup(m)
  }

  const again = () => setGame((g) => g + 1)

  const toMenu = () => {
    running.current = false
    setStarted(false)
    again()
  }

  const winner: Team | null = hud.home === hud.away ? null : hud.home > hud.away ? 'home' : 'away'

  return (
    <div className="game" ref={wrap}>
      <canvas ref={canvas} key={`${game}-${matchup.home}-${matchup.away}`} onPointerDown={pressDown} onPointerMove={pressMove} onPointerUp={(e) => pressUp(e, true)} onPointerCancel={(e) => pressUp(e, false)} />
      <div className="scoreboard">
        <TeamTag matchup={matchup} team="home" />
        <strong>{hud.home}</strong>
        <span className="clock">{clockText(hud.clock)}</span>
        <strong>{hud.away}</strong>
        <TeamTag matchup={matchup} team="away" />
      </div>
      <div className="tools">
        <span className="fps">{hud.fps} bilder/s</span>
        {(['full', 'light'] as const).map((q) => (
          <button key={q} className={q === quality ? 'on' : ''} disabled={!!probing} onClick={() => setQuality(q)}>
            {QUALITY_NAMES[q]}
          </button>
        ))}
        <button onClick={() => setView(view === 'above' ? 'player' : 'above')}>{view === 'above' ? 'Spelarens vy' : 'Vy ovanifrån'}</button>
        {started && (
          <button disabled={!!probing} onClick={runProbe}>
            Testa iPaden
          </button>
        )}
        {started && (
          <button disabled={!!probing} onClick={toMenu}>
            Byt lag
          </button>
        )}
      </div>
      {hud.goal && <div className="goal">MÅL!</div>}
      {hud.outcome && !hud.goal && !hud.choice && <div className="outcome">{OUTCOMES[hud.outcome]}</div>}
      {hud.choice && started && !probing && !result && <div className="prompt">{PROMPTS[hud.choice]}</div>}
      {hud.choice === 'far' && started && !probing && !result && (
        <button className="skate" onClick={skateToShot}>
          Åk till skottläge
        </button>
      )}
      {hud.choice &&
        started &&
        !probing &&
        !result &&
        (['left', 'right'] as const).map((side) => (
          <div key={side} className={`offscreen ${side}`}>
            {hud.hidden
              .filter((h) => h.side === side)
              .map((h) => (
                <button key={h.id} onClick={() => passTo(h.id)}>
                  {side === 'left' ? `◀ Passa ${h.label}` : `Passa ${h.label} ▶`}
                </button>
              ))}
          </div>
        ))}
      {probing && <div className="status">{probing}</div>}
      {!started && (
        <div className="panel">
          <h1>Hockeyspelet</h1>
          <TeamPicker matchup={matchup} onChange={chooseTeams} />
          <button className="big" onClick={start}>
            Starta matchen
          </button>
          <button onClick={runProbe}>Testa iPaden (en minut)</button>
        </div>
      )}
      {hud.over && !result && !probing && (
        <div className="panel">
          <h1>
            {winner ? `${clubOf(matchup[winner]).name} vann` : 'Oavgjort'} {hud.home}–{hud.away}
          </h1>
          <button className="big" onClick={again}>
            Ny match
          </button>
          <button onClick={toMenu}>Byt lag</button>
        </div>
      )}
      {result && (
        <div className="panel">
          <h1>Så gick testet</h1>
          <table>
            <tbody>
              <tr>
                <th>Full grafik</th>
                <td>{result.full.fps} bilder/s</td>
                <td>sämst {result.full.low}</td>
              </tr>
              <tr>
                <th>Lätt grafik</th>
                <td>{result.light.fps} bilder/s</td>
                <td>sämst {result.light.low}</td>
              </tr>
              <tr>
                <th>40 provspelningar</th>
                <td>{result.rolloutMs === null ? 'fungerade inte' : `${(result.rolloutMs / 1000).toFixed(1)} s`}</td>
                <td />
              </tr>
            </tbody>
          </table>
          <p>{result.device}</p>
          <p>Ta en skärmbild och skicka den.</p>
          <button className="big" onClick={() => setResult(null)}>
            Tillbaka till matchen
          </button>
        </div>
      )}
    </div>
  )
}
