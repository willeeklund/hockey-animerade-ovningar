import { useCallback, useEffect, useRef, useState } from 'react'
import { DIFFICULTIES, type Difficulty } from '../game/difficulty'
import type { Skill, Stars as StarCount } from '../game/roles/role'
import { levelOf, MAX_LEVEL, newProfile, nextLevel, SKILL_NAMES, starCount, titleOf, unlockedBetween, UNLOCKS, withChoice, withStars, xpFor, type Celebration, type Profile } from '../game/progress'
import { CLUBS, clubOf, CUP_TEAMS, type CupKind, type Matchup } from '../game/teams'
import { champion, isPlayoff, myMatch, newCup, othersToPlay, ROUND_NAMES, setScore, table, type Cup, type Score } from '../game/tournament'
import { LEVELS, WORLDS, type LevelDef } from '../game/levels'
import { Crest } from './Crest'
import { GameScreen } from './GameScreen'
import { readMatchup, writeMatchup } from './matchupStorage'
import type { MatchResult, Session } from './session'
import { Stars } from './Stars'
import { readSaved, writeSaved, type Saved } from './storage'
import { TeamPicker } from './TeamPicker'

type Page = 'home' | 'levels' | 'match' | 'cup' | 'player' | 'profiles'

const SIZES = [
  { value: 3 as const, name: 'Zonspel', hint: '3 mot 3 i en zon' },
  { value: 5 as const, name: 'Helplan', hint: '5 mot 5' },
]
const MATCH_LENGTHS = [120, 300]
const SKILLS = Object.keys(SKILL_NAMES) as Skill[]
const CUP_NAMES: Record<CupKind, string> = { club: 'Klubbcupen', vm: 'VM' }

function sessionFor(l: LevelDef, home: string): Session {
  const away = l.kind === 'match' ? (CLUBS.find((c) => c.strength === l.difficulty && c.id !== home) ?? CLUBS.find((c) => c.id !== home)!) : CLUBS.find((c) => c.id !== home)!
  const matchup = { home, away: away.id }
  return l.kind === 'drill' ? { kind: 'drill', matchup, drill: l } : { kind: 'match', title: l.title, matchup, difficulty: l.difficulty, skaters: l.skaters, seconds: l.seconds, control: l.control, start: l.start, goal: l.goal, levelId: l.id }
}

export function App() {
  const [saved, setSaved] = useState<Saved>(readSaved)
  const [page, setPage] = useState<Page>('home')
  const [matchup, setMatchup] = useState<Matchup>(readMatchup)
  const [difficulty, setDifficulty] = useState<Difficulty>('medium')
  const [skaters, setSkaters] = useState<3 | 5>(5)
  const [length, setLength] = useState(300)
  const [game, setGame] = useState<{ session: Session; key: number } | null>(null)
  const [news, setNews] = useState<{ level: number; names: string[] } | null>(null)
  const before = useRef(1)

  const profile = saved.profiles.find((p) => p.id === saved.current) ?? null

  useEffect(() => writeSaved(saved), [saved])

  const update = useCallback((change: (p: Profile) => Profile) => {
    setSaved((s) => ({ ...s, profiles: s.profiles.map((p) => (p.id === s.current ? change(p) : p)) }))
  }, [])

  const cup = profile?.cup ?? null
  useEffect(() => {
    if (!cup) return
    const [match] = othersToPlay(cup)
    if (!match) return
    const worker = new Worker(new URL('../game/cup.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e: MessageEvent<{ id: string; score: Score }>) => update((p) => (p.cup ? { ...p, cup: setScore(p.cup, e.data.id, e.data.score) } : p))
    worker.postMessage({ match, seed: cup.seed + cup.matches.indexOf(match) * 31 })
    return () => worker.terminate()
  }, [cup, update])

  const onChoice = useCallback((skill: Skill, stars: StarCount) => update((p) => withChoice(p, skill, stars)), [update])
  const onLevel = useCallback((id: string, stars: number) => update((p) => withStars(p, id, stars)), [update])

  const cupMatch = game?.session.kind === 'match' ? game.session.cupMatch : undefined
  const onResult = useCallback(
    (r: MatchResult) => {
      if (!cupMatch) return
      update((p) => {
        const m = p.cup?.matches.find((q) => q.id === cupMatch)
        if (!p.cup || !m || m.score) return p
        const next = setScore(p.cup, m.id, m.a === p.cup.mine ? [r.home, r.away] : [r.away, r.home])
        const won = champion(next) === next.mine
        return { ...p, cup: next, trophies: won ? [...p.trophies, `${CUP_NAMES[next.kind]} med ${clubOf(next.mine).name}`] : p.trophies }
      })
    },
    [cupMatch, update],
  )

  if (!profile || page === 'profiles') {
    return (
      <Profiles
        profiles={saved.profiles}
        onPick={(id) => {
          setSaved((s) => ({ ...s, current: id }))
          setPage('home')
        }}
        onNew={(name, number) => {
          const p = newProfile(name, number)
          setSaved((s) => ({ ...s, profiles: [...s.profiles, p], current: p.id }))
          setPage('home')
        }}
      />
    )
  }

  const level = levelOf(profile.xp)

  const play = (session: Session) => {
    before.current = level
    setNews(null)
    setGame((g) => ({ session, key: (g?.key ?? 0) + 1 }))
  }

  const leave = () => {
    const names = unlockedBetween(before.current, level).map((u) => u.name)
    if (level > before.current) setNews({ level, names })
    setGame(null)
  }

  const playLevel = (l: LevelDef) => play(sessionFor(l, matchup.home))
  const next = nextLevel(profile)
  const total = starCount(profile)

  if (game) {
    const s = game.session
    const levelId = s.kind === 'drill' ? s.drill.id : s.levelId
    return (
      <GameScreen
        key={game.key}
        session={s}
        profile={profile}
        speakUp={saved.speak}
        onChoice={onChoice}
        onLevel={onLevel}
        onResult={onResult}
        onQuit={leave}
        onNext={() => {
          const following = levelId ? LEVELS[LEVELS.findIndex((l) => l.id === levelId) + 1] : undefined
          if (s.kind === 'drill' && following) playLevel(following)
          else leave()
        }}
      />
    )
  }

  const back = (
    <button className="back" onClick={() => setPage('home')}>
      ◀ Tillbaka
    </button>
  )

  return (
    <main className="page">
      <header className="top">
        {page === 'home' ? <h1>Hockeyspelet</h1> : back}
        <button className="me" onClick={() => setPage('player')}>
          <b>{profile.number}</b> {profile.name}
          <small>
            Level {level} · {titleOf(level)}
          </small>
        </button>
      </header>
      {news && (
        <div className="news" role="status">
          <b>Du nådde level {news.level}!</b> {news.names.length > 0 && `Nytt: ${news.names.join(', ')}.`}
          <button onClick={() => setNews(null)}>Okej</button>
        </div>
      )}
      {page === 'home' && (
        <div className="home">
          <button className="card main" onClick={() => playLevel(next)}>
            <small>Nästa steg på trappan</small>
            <strong>{next.title}</strong>
            <span>{next.goal}</span>
          </button>
          <button className="card" onClick={() => setPage('levels')}>
            <strong>Trappan</strong>
            <span>
              {total.have} av {total.of} stjärnor. Välj vilken situation du vill.
            </span>
          </button>
          <button className="card" onClick={() => setPage('match')}>
            <strong>Match</strong>
            <span>Välj lag och hur svårt det ska vara.</span>
          </button>
          <button className="card" onClick={() => setPage('cup')}>
            <strong>Turnering</strong>
            <span>{cup ? `${CUP_NAMES[cup.kind]}: ${champion(cup) ? 'klar' : ROUND_NAMES[cup.round]}` : 'Klubbcupen eller VM'}</span>
          </button>
        </div>
      )}
      {page === 'home' && <ToDrills />}
      {page === 'levels' && <Ladder profile={profile} next={next} onPlay={playLevel} />}
      {page === 'match' && (
        <div className="setup">
          <TeamPicker
            matchup={matchup}
            onChange={(m) => {
              writeMatchup(m)
              setMatchup(m)
            }}
          />
          <Choices label="Storlek" value={skaters} options={SIZES} onChange={setSkaters} />
          <Choices label="Motstånd" value={difficulty} options={(Object.keys(DIFFICULTIES) as Difficulty[]).map((d) => ({ value: d, name: DIFFICULTIES[d].name, hint: DIFFICULTIES[d].hint }))} onChange={setDifficulty} />
          <Choices label="Matchtid" value={length} options={MATCH_LENGTHS.map((s) => ({ value: s, name: `${s / 60} minuter` }))} onChange={setLength} />
          <button className="big" onClick={() => play({ kind: 'match', title: 'Match', matchup, difficulty, skaters, seconds: length })}>
            Starta matchen
          </button>
        </div>
      )}
      {page === 'cup' && (
        <CupPage
          cup={cup}
          home={matchup.home}
          onStart={(kind, mine) => update((p) => ({ ...p, cup: newCup(kind, mine, Math.floor(Math.random() * 1e6)) }))}
          onDrop={() => update((p) => ({ ...p, cup: null }))}
          onPlay={(c) => {
            const m = myMatch(c)
            if (!m) return
            const away = m.a === c.mine ? m.b : m.a
            play({ kind: 'match', title: ROUND_NAMES[m.round], matchup: { home: c.mine, away }, difficulty: clubOf(away).strength, skaters: 5, seconds: 300, suddenDeath: isPlayoff(m), cupMatch: m.id })
          }}
        />
      )}
      {page === 'player' && <PlayerCard profile={profile} level={level} speak={saved.speak} onSpeak={(speak) => setSaved((s) => ({ ...s, speak }))} onChange={update} onSwitch={() => setPage('profiles')} />}
    </main>
  )
}

function ToDrills() {
  if (import.meta.env.MODE === 'ipad') return null
  return (
    <a className="to-drills" href="../">
      ◀ Till övningarna
    </a>
  )
}

function Choices<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; name: string; hint?: string; crest?: string }[]; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label}>
      <h2>{label}</h2>
      <div className="clubs">
        {options.map((o) => (
          <button key={o.value} className={o.value === value ? 'club on' : 'club'} aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
            {o.crest && <Crest club={o.crest} ink={o.value === value ? '#111' : '#fff'} />}
            {o.name}
            {o.hint && <small>{o.hint}</small>}
          </button>
        ))}
      </div>
    </div>
  )
}

function Ladder({ profile, next, onPlay }: { profile: Profile; next: LevelDef; onPlay: (l: LevelDef) => void }) {
  return (
    <div className="ladder">
      {WORLDS.map((w, i) => (
        <section key={w.id}>
          <h2>
            {i + 1}. {w.name}
            <small>
              {w.levels.reduce((n, l) => n + (profile.stars[l.id] ?? 0), 0)} av {w.levels.length * 3} ★
            </small>
          </h2>
          <p>{w.about}</p>
          <div className="steps">
            {w.levels.map((l, n) => (
              <button key={l.id} className={`step${l.kind === 'match' ? ' final' : ''}${l.id === next.id ? ' next' : ''}`} onClick={() => onPlay(l)}>
                {l.id === next.id && <small>Nästa</small>}
                <span>
                  <b>
                    {i + 1}.{n + 1}
                  </b>{' '}
                  {l.title}
                </span>
                <Stars n={profile.stars[l.id] ?? 0} />
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

function CupPage({ cup, home, onStart, onDrop, onPlay }: { cup: Cup | null; home: string; onStart: (k: CupKind, mine: string) => void; onDrop: () => void; onPlay: (c: Cup) => void }) {
  const [kind, setKind] = useState<CupKind>('club')
  const [mine, setMine] = useState<Record<CupKind, string>>({ club: home, vm: 'swe' })
  if (!cup) {
    return (
      <div className="setup">
        <Choices label="Turnering" value={kind} options={(['club', 'vm'] as const).map((k) => ({ value: k, name: CUP_NAMES[k] }))} onChange={setKind} />
        <Choices label="Ditt lag" value={mine[kind]} options={CUP_TEAMS[kind].map((c) => ({ value: c.id, name: c.name, crest: c.id }))} onChange={(id) => setMine({ ...mine, [kind]: id })} />
        <button className="big" onClick={() => onStart(kind, mine[kind])}>
          Starta turneringen
        </button>
      </div>
    )
  }
  const match = myMatch(cup)
  const winner = champion(cup)
  const waiting = othersToPlay(cup).length > 0
  const name = (id: string) => <span className={id === cup.mine ? 'mine' : ''}>{clubOf(id).name}</span>
  return (
    <div className="cup">
      <div className="cup-next">
        <h2>
          {CUP_NAMES[cup.kind]}: {winner ? 'slut' : ROUND_NAMES[cup.round]}
        </h2>
        {winner && <p className="winner">{winner === cup.mine ? 'Du vann hela turneringen!' : `${clubOf(winner).name} vann turneringen.`}</p>}
        {match && (
          <button className="big" onClick={() => onPlay(cup)}>
            Spela mot {clubOf(match.a === cup.mine ? match.b : match.a).name}
          </button>
        )}
        {!match && !winner && <p>{waiting ? 'De andra lagen spelar …' : ''}</p>}
        <button onClick={onDrop}>{winner ? 'Ny turnering' : 'Avbryt turneringen'}</button>
      </div>
      {([0, 1] as const).map((g) => (
        <table key={g}>
          <thead>
            <tr>
              <th>Grupp {g ? 'B' : 'A'}</th>
              <th>Spelade</th>
              <th>Mål</th>
              <th>Poäng</th>
            </tr>
          </thead>
          <tbody>
            {table(cup, g).map((r) => (
              <tr key={r.id}>
                <td>{name(r.id)}</td>
                <td>{r.played}</td>
                <td>
                  {r.scored}–{r.conceded}
                </td>
                <td>{r.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ))}
      {cup.matches
        .filter(isPlayoff)
        .map((m) => (
          <p key={m.id}>
            {ROUND_NAMES[m.round]}: {name(m.a)} – {name(m.b)} {m.score && `${m.score[0]}–${m.score[1]}`}
          </p>
        ))}
    </div>
  )
}

function PlayerCard({ profile, level, speak, onSpeak, onChange, onSwitch }: { profile: Profile; level: number; speak: boolean; onSpeak: (on: boolean) => void; onChange: (c: (p: Profile) => Profile) => void; onSwitch: () => void }) {
  const from = xpFor(level)
  const to = xpFor(level + 1)
  return (
    <div className="player">
      <section className="about">
        <div className="shirt">{profile.number}</div>
        <div>
          <h2>{profile.name}</h2>
          <p>
            Level {level} · {titleOf(level)}
          </p>
          <div className="bar">
            <i style={{ width: level === MAX_LEVEL ? '100%' : `${((profile.xp - from) / (to - from)) * 100}%` }} />
          </div>
          {level < MAX_LEVEL && <small>{to - profile.xp} poäng till nästa level. Bra val ger mest.</small>}
        </div>
      </section>
      <section>
        <h2>Så bra är dina val</h2>
        {SKILLS.map((k) => {
          const s = profile.skills[k]
          return (
            <div key={k} className="skill">
              <span>{SKILL_NAMES[k]}</span>
              <div className="bar">
                <i style={{ width: `${(s?.form ?? 0) * 100}%` }} />
              </div>
              <b>{s ? Math.round(s.form * 100) : '–'}</b>
            </div>
          )
        })}
      </section>
      <section>
        <h2>Tröjnummer</h2>
        <div className="row">
          <button aria-label="Lägre nummer" onClick={() => onChange((p) => ({ ...p, number: p.number <= 1 ? 99 : p.number - 1 }))}>
            −
          </button>
          <b className="number">{profile.number}</b>
          <button aria-label="Högre nummer" onClick={() => onChange((p) => ({ ...p, number: p.number >= 99 ? 1 : p.number + 1 }))}>
            +
          </button>
        </div>
      </section>
      <section>
        <h2>Utrustning och målfirande</h2>
        <div className="unlocks">
          {UNLOCKS.map((u) => {
            const locked = u.level > level
            const on = profile.look[u.kind] === u.value
            return (
              <button key={u.name} className={on ? 'on' : ''} aria-pressed={on} disabled={locked} onClick={() => onChange((p) => ({ ...p, look: { ...p.look, [u.kind]: u.value as Celebration } }))}>
                {u.name}
                {locked && <small>Level {u.level}</small>}
              </button>
            )
          })}
        </div>
      </section>
      {profile.trophies.length > 0 && (
        <section>
          <h2>Pokaler</h2>
          {profile.trophies.map((t, i) => (
            <p key={i}>🏆 {t}</p>
          ))}
        </section>
      )}
      <div className="row">
        <button className={speak ? 'on' : ''} aria-pressed={speak} onClick={() => onSpeak(!speak)}>
          Läs upp tipsen: {speak ? 'på' : 'av'}
        </button>
        <button onClick={onSwitch}>Byt spelare</button>
      </div>
    </div>
  )
}

function Profiles({ profiles, onPick, onNew }: { profiles: Profile[]; onPick: (id: string) => void; onNew: (name: string, number: number) => void }) {
  const [name, setName] = useState('')
  const [number, setNumber] = useState('10')
  return (
    <main className="page center">
      <h1>Vem spelar?</h1>
      {profiles.length > 0 && (
        <div className="clubs">
          {profiles.map((p) => (
            <button key={p.id} className="club" onClick={() => onPick(p.id)}>
              {p.number} {p.name}
              <small>Level {levelOf(p.xp)}</small>
            </button>
          ))}
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim() && Number(number)) onNew(name.trim(), Number(number))
        }}
      >
        <h2>Ny spelare</h2>
        <label>
          Namn
          <input value={name} maxLength={14} autoComplete="off" onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          Tröjnummer
          <input inputMode="numeric" maxLength={2} autoComplete="off" value={number} onFocus={(e) => e.target.select()} onChange={(e) => setNumber(e.target.value.replace(/\D/g, ''))} />
        </label>
        <button className="big" type="submit" disabled={!name.trim() || !Number(number)}>
          Börja spela
        </button>
      </form>
      <ToDrills />
    </main>
  )
}
