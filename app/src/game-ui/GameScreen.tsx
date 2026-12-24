import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { LessonStep } from '../game/lesson'
import { SKILL_NAMES, average, drillStars, matchStars, type Profile } from '../game/progress'
import type { Skill, Stars as StarCount } from '../game/roles/role'
import { DIFFICULTIES } from '../game/difficulty'
import { advanceMatch, choose, createMatch, restore, roundSpot, shotSpot, think, type Choice, type LiveMatch, type Outcome } from '../game/liveMatch'
import { clubOf, dressed, jerseys, numbered, type Matchup } from '../game/teams'
import { attemptEnd, castOf, END_TEXT, GOOD_ENDS, lineup, setupOf, startAttempt, type AttemptEnd } from '../game/levels'
import { TEAM_COLORS } from '../model/rink'
import type { SimEvent, Team } from '../model/types'
import { playGoal, playPost, playSave, playShot } from '../view3d/sound'
import { Celebration } from './Celebration'
import { Crest } from './Crest'
import { GameStage, START_QUALITY, type Clip, type HiddenMate, type Quality, type View } from './GameStage'
import { Judge, type Judged } from './judge'
import { startProbe, type Probe, type ProbeResult } from './probe'
import { rulesOf, type MatchResult, type Session } from './session'
import { speak } from './speak'
import { Stars } from './Stars'

const HUD_MS = 200
const DRAG_PX = 12
const SLOW_MOTION = 0.5
const TIP_BASE = 3.5
const TIP_PER_LETTER = 0.09
const TIP_LEAST = 3.5
const REPLAY_AFTER = 1.1
const GOAL_PAUSE = 2.5
const CELEBRATE = 1.4
const QUALITY_NAMES: Record<Quality, string> = { full: 'Full', light: 'Lätt' }

type Ask = 'near' | 'far' | 'nearAlone' | 'farAlone' | 'aim' | 'defend' | 'ice' | 'goalie'

const PROMPTS: Record<Ask, string> = {
  near: 'Skjut, passa eller åk? Peka!',
  far: 'Passa eller åk? Peka på en kompis eller på isen.',
  nearAlone: 'Skjut eller åk? Peka!',
  farAlone: 'Vart åker du? Peka på isen.',
  aim: 'Var vill du sikta? Peka i målet.',
  defend: 'Vem tar du? Peka på en motståndare eller på isen.',
  ice: 'Vart åker du? Peka på isen.',
  goalie: 'Var ska målvakten stå? Peka på isen.',
}

const OUTCOMES: Record<Outcome, string> = { goal: 'MÅL!', save: 'RÄDDNING!', post: 'STOLPEN!', miss: 'UTANFÖR!', block: 'BLOCKERAT!' }

const clockText = (s: number) => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, '0')}`

const NO_HUD = { home: 0, away: 0, clock: 0, fps: 0, goal: null as Team | null, over: false, ask: null as Ask | null, left: 1, hidden: [] as HiddenMate[], outcome: null as Outcome | null, replay: false, overtime: false, round: false }

interface Tip {
  stars: number
  text: string
  better: string | null
}

interface Tried {
  end: AttemptEnd
  seed: number
}

function TeamTag({ matchup, team }: { matchup: Matchup; team: Team }) {
  const color = TEAM_COLORS[jerseys(matchup)[team]]
  return (
    <span className="team" style={{ background: color.fill, color: color.ink }}>
      <Crest club={matchup[team]} ink={color.ink} />
      {clubOf(matchup[team]).short}
    </span>
  )
}

interface Props {
  session: Session
  profile: Profile
  speakUp: boolean
  onChoice: (skill: Skill, stars: StarCount) => void
  onLevel: (id: string, stars: number) => void
  onResult: (r: MatchResult) => void
  onQuit: () => void
  onNext: () => void
}

export function GameScreen({ session, profile, speakUp, onChoice, onLevel, onResult, onQuit, onNext }: Props) {
  const wrap = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const stage = useRef<GameStage | null>(null)
  const live = useRef<LiveMatch | null>(null)
  const judge = useRef<Judge | null>(null)
  const probe = useRef<Probe | null>(null)
  const running = useRef(false)
  const teaching = useRef<{ steps: number; asked: boolean } | null>(null)
  const awarded = useRef<Tried | null>(null)
  const press = useRef<{ id: number; x: number; y: number; dragging: boolean } | null>(null)
  const [firstSeed] = useState(() => (session.kind === 'drill' && profile.stars[session.drill.id] ? 1 + Math.floor(Math.random() * session.drill.setups.length) : 1))
  const seed = useRef(firstSeed)
  const [setup, setSetup] = useState(session.kind === 'drill' ? setupOf(session.drill, firstSeed).name : '')
  const judged = useRef<Judged[]>([])
  const all = useRef<{ skill: Skill; stars: StarCount }[]>([])
  const best = useRef<Clip | null>(null)
  const replayed = useRef(false)
  const reported = useRef(false)
  const tipShown = useRef<{ tip: Tip; age: number } | null>(null)
  const tipNext = useRef<Tip | null>(null)
  const props = useRef({ onChoice, speakUp })
  const [started, setStarted] = useState(session.kind === 'match' && !session.levelId && !session.cupMatch)
  const [menu, setMenu] = useState(false)
  const [quality, setQuality] = useState<Quality>(START_QUALITY)
  const [view, setView] = useState<View>('above')
  const [hud, setHud] = useState(NO_HUD)
  const [tip, setTip] = useState<Tip | null>(null)
  const [tried, setTried] = useState<Tried | null>(null)
  const [lesson, setLesson] = useState<{ step: LessonStep; at: number } | null>(null)
  const [taught, setTaught] = useState(false)
  const [, refresh] = useState(0)
  const [probing, setProbing] = useState<string | null>(null)
  const [result, setResult] = useState<ProbeResult | null>(null)

  const drill = session.kind === 'drill' ? session.drill : null
  const [firstRun] = useState(started)

  useEffect(() => {
    props.current = { onChoice, speakUp }
  })

  useEffect(() => {
    running.current = firstRun
    const scenario = numbered(dressed(lineup(session.kind === 'match' ? session.skaters : 5), session.matchup), profile.number)
    const match = createMatch(scenario, 1 + Math.floor(Math.random() * 1e6), rulesOf(session))
    if (session.kind === 'drill') {
      startAttempt(match, session.drill, firstSeed)
      match.scenario = numbered(match.scenario, profile.number)
    }
    const s = new GameStage(canvas.current!, match, session.kind === 'drill' ? numbered(castOf(session.drill, match.scenario.settings), profile.number) : match.scenario, () => setQuality('light'), { stick: profile.look.stick ?? undefined, mask: profile.look.mask ?? undefined }, session.matchup)
    const j = new Judge()
    stage.current = s
    live.current = match
    judge.current = j
    const ro = new ResizeObserver(() => s.resize(wrap.current!.clientWidth, wrap.current!.clientHeight))
    ro.observe(wrap.current!)
    let raf = 0
    let last = performance.now()
    let hudAt = last
    let frames = 0
    let goalBy: Team | null = null

    const heard = (events: SimEvent[]) => {
      for (const e of events) {
        if (e.kind === 'shot') playShot()
        if (e.kind === 'shot' && match.flight?.result === 'post') window.setTimeout(playPost, 700)
        else if (e.kind === 'save') playSave()
        else if (e.kind === 'goal') playGoal()
      }
    }

    let scored: AttemptEnd | null = null

    const endAttempt = (events: SimEvent[]) => {
      if (session.kind !== 'drill') return
      const now = scored ?? attemptEnd(match, session.drill, events)
      scored = now === 'goal' || now === 'against' ? now : null
      const end = scored && match.goalPause > GOAL_PAUSE - CELEBRATE ? null : now
      if (end) scored = null
      if (!end) return
      running.current = false
      match.choice = null
      if (teaching.current) {
        teaching.current = null
        setTaught(true)
      } else setTried({ end, seed: seed.current })
    }

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      const ms = now - last
      last = now
      const dt = Math.min(0.1, ms / 1000)
      if (running.current && !s.replaying) {
        ageTip(dt)
        const before = match.score.home
        const events = advanceMatch(match, match.flight ? dt * SLOW_MOTION : dt)
        s.react(events)
        heard(events)
        if (events.some((e) => e.kind === 'goal')) {
          goalBy = match.score.home > before ? 'home' : 'away'
          replayed.current = false
        }
        if (session.kind === 'match' && goalBy === 'home' && !match.auto && match.goalPause > 0 && match.goalPause < GOAL_PAUSE - REPLAY_AFTER && !replayed.current) {
          replayed.current = true
          const clip = s.clip()
          const last3 = judged.current.at(-1)?.verdict.stars === 3
          if (!best.current || last3) best.current = clip
          s.play(clip)
        }
        const t = teaching.current
        if (t && match.choice && !t.asked) {
          t.asked = true
          j.lesson(match, t.steps++, (step) => teaching.current === t && setLesson({ step, at: 0 }))
        } else if (!t && !match.auto) {
          j.watch(match)
          if (think(match, dt)) showTip(0, 'Tiden gick ut! Bestäm dig lite snabbare.', null)
        }
        endAttempt(events)
      }
      s.render(dt)
      frames++
      probe.current?.frame(ms)
      if (now - hudAt < HUD_MS) return
      const c = match.choice
      const control = match.rules.control
      const mates = match.world.players.some((p) => p.team === 'home' && p.role !== 'G' && p.id !== c?.playerId)
      setHud({
        ...match.score,
        clock: match.clock,
        fps: Math.round((frames * 1000) / (now - hudAt)),
        goal: match.goalPause > 0 ? goalBy : null,
        over: match.over,
        ask: !c ? null : match.rules.iceOnly ? 'ice' : control !== 'attack' ? control : c.aiming ? 'aim' : c.nearGoal ? (mates ? 'near' : 'nearAlone') : mates ? 'far' : 'farAlone',
        left: c && c.left !== null && match.rules.think ? c.left / match.rules.think : 1,
        hidden: s.hiddenMates(),
        outcome: match.outcome && match.world.t < match.outcome.until ? match.outcome.result : null,
        replay: s.replaying,
        overtime: match.clock === 0 && !match.over,
        round: !!c && !c.aiming && !!roundSpot(match),
      })
      hudAt = now
      frames = 0
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      probe.current?.cancel()
      probe.current = null
      j.dispose()
      s.dispose()
      stage.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => stage.current?.setQuality(quality), [quality])

  useEffect(() => stage.current?.setView(view), [view])

  const saying = lesson?.step.texts[lesson.at]
  useEffect(() => {
    stage.current?.show(saying?.show ?? null)
    if (saying && props.current.speakUp) speak(saying.text)
  }, [saying])

  const showTip = (stars: number, text: string, better: string | null) => {
    const next = { stars, text, better }
    if (tipShown.current && tipShown.current.age < TIP_LEAST) tipNext.current = next
    else putTip(next)
  }

  const putTip = (next: Tip | null) => {
    tipShown.current = next && { tip: next, age: 0 }
    tipNext.current = null
    setTip(next)
    if (next && props.current.speakUp) speak(next.better ? `${next.text} ${next.better}` : next.text)
  }

  const ageTip = (dt: number) => {
    const shown = tipShown.current
    if (!shown) return
    shown.age += dt
    const letters = shown.tip.text.length + (shown.tip.better?.length ?? 0)
    if (tipNext.current && shown.age >= TIP_LEAST) putTip(tipNext.current)
    else if (shown.age >= TIP_BASE + TIP_PER_LETTER * letters) putTip(null)
  }

  const act = (c: Choice) => {
    const m = live.current
    if (!m?.choice || !running.current || teaching.current) return
    judge.current?.decide(c, (j) => {
      judged.current.push(j)
      all.current.push({ skill: j.verdict.skill, stars: j.verdict.stars })
      props.current.onChoice(j.verdict.skill, j.verdict.stars)
      showTip(j.verdict.stars, j.verdict.text, j.verdict.better)
      refresh((n) => n + 1)
    })
    choose(m, c)
    stage.current?.lookAhead()
  }

  const start = () => {
    running.current = true
    setStarted(true)
  }

  const pause = (on: boolean) => {
    setMenu(on)
    if (started && (!tried || teaching.current)) running.current = !on
  }

  const runProbe = () => {
    setMenu(false)
    running.current = true
    setResult(null)
    probe.current?.cancel()
    if (live.current) Object.assign(live.current, { auto: true, choice: null })
    probe.current = startProbe(dressed(lineup(5), session.matchup), {
      quality: setQuality,
      status: setProbing,
      done: (r) => {
        probe.current = null
        running.current = false
        if (live.current) live.current.auto = false
        setProbing(null)
        setResult(r)
      },
    })
  }

  const point = (e: PointerEvent) => {
    if (stage.current?.replaying) return stage.current.stopReplay()
    const m = live.current
    const box = wrap.current!.getBoundingClientRect()
    const c = running.current && !m?.auto && !teaching.current ? stage.current?.pick(e.clientX - box.left, e.clientY - box.top) : null
    if (!m?.choice || !c) return
    if (c.kind === 'aim' || c.kind === 'back') {
      m.choice.aiming = c.kind === 'aim'
      stage.current?.lookAhead()
    } else act(c)
  }

  const hover = (e: PointerEvent | null) => {
    const box = wrap.current!.getBoundingClientRect()
    stage.current?.hover(e && running.current && !teaching.current ? { x: e.clientX - box.left, y: e.clientY - box.top } : null)
  }

  const pressDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (press.current) return
    hover(e)
    e.currentTarget.setPointerCapture(e.pointerId)
    press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, dragging: false }
  }

  const pressMove = (e: PointerEvent) => {
    const p = press.current
    if (!p && e.pointerType === 'mouse') hover(e)
    if (!p || p.id !== e.pointerId) return
    const dx = e.clientX - p.x
    const dy = e.clientY - p.y
    if (!p.dragging && Math.hypot(dx, dy) < DRAG_PX) return
    p.dragging = true
    hover(null)
    p.x = e.clientX
    p.y = e.clientY
    if (running.current && live.current?.rules.control === 'attack') stage.current?.lookAround(dx, dy)
  }

  const pressUp = (e: PointerEvent, tapped: boolean) => {
    const p = press.current
    if (!p || p.id !== e.pointerId) return
    press.current = null
    hover(null)
    stage.current?.releaseHead()
    if (tapped && !p.dragging) point(e)
  }

  const skateToShot = () => {
    const to = live.current ? shotSpot(live.current) : null
    if (to) act({ kind: 'skate', to })
  }

  const skateRound = () => {
    const to = live.current ? roundSpot(live.current) : null
    if (to) act({ kind: 'skate', to })
  }

  const attempt = (n: number, lesson = false) => {
    const m = live.current
    if (!m || !drill) return
    seed.current = n
    setSetup(setupOf(drill, n).name)
    teaching.current = lesson ? { steps: 0, asked: false } : null
    if (!lesson) {
      judged.current = []
      setTried(null)
    }
    judge.current?.forget()
    setLesson(null)
    setTaught(false)
    m.auto = false
    startAttempt(m, drill, n)
    m.scenario = numbered(m.scenario, profile.number)
    stage.current?.forget()
    stage.current?.lookAhead()
    putTip(null)
    running.current = true
  }

  const weakest = judged.current.reduce<Judged | null>((w, j) => (!w || j.verdict.stars < w.verdict.stars ? j : w), null)
  const attemptStars = average(judged.current.map((j) => j.verdict.stars))

  const levelStars = attemptStars ? drillStars(attemptStars) : 1
  const checking = !!tried && !!judge.current?.busy

  useEffect(() => {
    if (!drill || !tried || checking || awarded.current === tried) return
    awarded.current = tried
    onLevel(drill.id, levelStars)
  }, [drill, tried, checking, levelStars, onLevel])

  const goOn = () => {
    const m = live.current
    const t = teaching.current
    if (!m || !t || !lesson) return
    if (lesson.at + 1 < lesson.step.texts.length) return setLesson({ ...lesson, at: lesson.at + 1 })
    Object.assign(m, restore(m, lesson.step.seed))
    choose(m, lesson.step.choice)
    t.asked = false
    setLesson(null)
    stage.current?.lookAhead()
  }

  const stopLesson = () => {
    teaching.current = null
    running.current = false
    judge.current?.forget()
    if (live.current) live.current.choice = null
    setLesson(null)
    setTaught(true)
    refresh((n) => n + 1)
  }

  useEffect(() => {
    if (!hud.over || reported.current || session.kind !== 'match') return
    reported.current = true
    const choices = all.current.map((c) => c.stars)
    const m = live.current!
    if (session.levelId) onLevel(session.levelId, matchStars(m.score.home > m.score.away, average(choices)))
    onResult({ ...m.score, choices })
  }, [hud.over, session, onLevel, onResult])

  const matchup = session.matchup
  const winner: Team | null = hud.home === hud.away ? null : hud.home > hud.away ? 'home' : 'away'
  const playing = started && !probing && !result && !menu && !tried && !hud.replay
  const bySkill = (Object.keys(SKILL_NAMES) as Skill[]).flatMap((k) => {
    const mine = all.current.filter((c) => c.skill === k).map((c) => c.stars)
    return mine.length ? [{ k, n: mine.length, avg: average(mine) }] : []
  })
  const toTrain = [...bySkill].sort((a, b) => a.avg - b.avg)[0]
  const showing = !!tried && !!teaching.current
  const far = hud.ask === 'far' || hud.ask === 'farAlone'
  const learn = levelStars === 1 && !taught

  return (
    <div className="game" ref={wrap}>
      <canvas ref={canvas} onPointerDown={pressDown} onPointerMove={pressMove} onPointerUp={(e) => pressUp(e, true)} onPointerCancel={(e) => pressUp(e, false)} onPointerLeave={() => hover(null)} />
      {session.kind === 'match' ? (
        <div className="scoreboard">
          <TeamTag matchup={matchup} team="home" />
          <strong>{hud.home}</strong>
          <span className="clock">{hud.overtime ? 'Sudden' : clockText(hud.clock)}</span>
          <strong>{hud.away}</strong>
          <TeamTag matchup={matchup} team="away" />
        </div>
      ) : (
        <div className="scoreboard">
          <strong>{drill!.title}</strong>
          <small>{setup}</small>
          <Stars n={profile.stars[drill!.id] ?? 0} />
        </div>
      )}
      <button className="menu-button" disabled={!!probing} onClick={() => pause(true)}>
        Meny
      </button>
      {hud.goal && !hud.replay && !tried && <div className={hud.goal === 'home' ? 'goal' : 'goal against'}>MÅL!</div>}
      {hud.goal === 'home' && !hud.replay && <Celebration kind={profile.look.celebration} />}
      {hud.replay && <div className="prompt">Repris. Tryck för att hoppa över.</div>}
      {hud.outcome && !hud.goal && !hud.ask && playing && <div className="outcome">{OUTCOMES[hud.outcome]}</div>}
      {hud.ask && playing && (
        <div className="prompt">
          {PROMPTS[hud.ask]}
          {hud.left < 1 && <i className="timer" style={{ transform: `scaleX(${Math.max(0, hud.left)})` }} />}
        </div>
      )}
      {playing && (far || hud.round) && (
        <div className="skates">
          {hud.round && <button onClick={skateRound}>Åk runt målet</button>}
          {far && <button onClick={skateToShot}>Åk till skottläge</button>}
        </div>
      )}
      {hud.ask &&
        playing &&
        (['left', 'right'] as const).map((side) => (
          <div key={side} className={`offscreen ${side}`}>
            {hud.hidden
              .filter((h) => h.side === side)
              .map((h) => (
                <button key={h.id} onClick={() => act({ kind: 'pass', to: h.id })}>
                  {side === 'left' ? `◀ Passa ${h.label}` : `Passa ${h.label} ▶`}
                </button>
              ))}
          </div>
        ))}
      {tip && playing && !hud.over && (
        <div className="tip" role="status">
          {tip.stars > 0 && <Stars n={tip.stars} />}
          <span>
            {tip.text}
            {tip.better && <b> {tip.better}</b>}
          </span>
        </div>
      )}
      {probing && <div className="status">{probing}</div>}
      {showing && !menu && <div className="prompt">Så här kan man göra</div>}
      {showing && !menu && saying && (
        <div className="lesson" role="status">
          <p>{saying.text}</p>
          <div className="row">
            <button onClick={stopLesson}>Hoppa över</button>
            <button className="big" onClick={goOn}>
              Vidare
            </button>
          </div>
        </div>
      )}
      {!started && !menu && (
        <div className="panel">
          <h1>{drill ? drill.title : session.kind === 'match' ? session.title : ''}</h1>
          <p>
            {drill
              ? drill.goal
              : session.kind === 'match' && `${session.goal ? `${session.goal} ` : ''}${clubOf(matchup.home).name} mot ${clubOf(matchup.away).name}. ${DIFFICULTIES[session.difficulty].name}: ${DIFFICULTIES[session.difficulty].hint.toLowerCase()}.${session.suddenDeath ? ' Blir det lika avgör nästa mål.' : ''}`}
          </p>
          <button className="big" onClick={start}>
            Kör!
          </button>
          <button onClick={onQuit}>Tillbaka</button>
        </div>
      )}
      {tried && !showing && !menu && (
        <div className="panel low">
          <h1 className={!taught && GOOD_ENDS.includes(tried.end) ? 'good' : ''}>{taught ? 'Nu är det din tur!' : END_TEXT[tried.end]}</h1>
          {!checking && !taught && <Stars n={levelStars} />}
          {checking && <p>Tittar på ditt val …</p>}
          {weakest && !checking && !taught && (
            <p>
              {weakest.verdict.text} {weakest.verdict.better && <b>{weakest.verdict.better}</b>}
            </p>
          )}
          {!weakest && !checking && !taught && <p>Du hann inte välja. Prova igen!</p>}
          <div className="row">
            <button className={taught ? 'big' : ''} onClick={() => attempt(tried.seed)}>
              {taught ? 'Prova själv' : 'Samma läge igen'}
            </button>
            <button onClick={() => attempt(tried.seed + 1)}>
              Nytt läge
              <small>{setupOf(drill!, tried.seed + 1).name}</small>
            </button>
            <button className={learn ? 'big' : ''} onClick={() => attempt(tried.seed, true)}>
              {taught ? 'Se igen' : 'Se hur man kan göra'}
            </button>
            <button className={learn || taught ? '' : 'big'} disabled={checking} onClick={onNext}>
              Nästa bana
            </button>
          </div>
        </div>
      )}
      {hud.over && !hud.replay && !result && !probing && !menu && session.kind === 'match' && (
        <div className="panel">
          <h1>
            {!winner ? 'Oavgjort' : matchup.home !== matchup.away ? `${clubOf(matchup[winner]).name} vann` : winner === 'home' ? 'Ditt lag vann' : 'Motståndarna vann'} {Math.max(hud.home, hud.away)}–{Math.min(hud.home, hud.away)}
          </h1>
          {bySkill.length > 0 && (
            <table>
              <tbody>
                {bySkill.map(({ k, n, avg }) => (
                  <tr key={k}>
                    <th>{SKILL_NAMES[k]}</th>
                    <td>{n} val</td>
                    <td>
                      <Stars n={Math.round(avg)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {toTrain && toTrain.avg < 2.6 && <p>Träna på till nästa gång: {SKILL_NAMES[toTrain.k].toLowerCase()}.</p>}
          <button className="big" onClick={onNext}>
            Fortsätt
          </button>
          {best.current && <button onClick={() => stage.current?.play(best.current!)}>Se bästa målet</button>}
        </div>
      )}
      {menu && (
        <div className="panel">
          <h1>Paus</h1>
          <button className="big" onClick={() => pause(false)}>
            Spela vidare
          </button>
          <div className="row">
            <button onClick={() => setView(view === 'above' ? 'player' : 'above')}>{view === 'above' ? 'Byt till spelarens vy' : 'Byt till vy ovanifrån'}</button>
            {(['full', 'light'] as const).map((q) => (
              <button key={q} className={q === quality ? 'on' : ''} onClick={() => setQuality(q)}>
                {QUALITY_NAMES[q]} grafik
              </button>
            ))}
          </div>
          <div className="row">
            {session.kind === 'match' && <button onClick={runProbe}>Testa grafiken</button>}
            <button onClick={onQuit}>Avsluta</button>
          </div>
          <p className="fps">{hud.fps} bilder/s</p>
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
          <button className="big" onClick={onQuit}>
            Till menyn
          </button>
        </div>
      )}
    </div>
  )
}
