import { template } from '../editor/templates'
import { goalieSpot } from '../engine/ai'
import { mulberry32 } from '../engine/vec'
import { playerById } from '../engine/world'
import { attackSide, clampToField, FIELDS, goalAcross, goalNormal, goalsOf, nearestGoal } from '../model/rink'
import type { Action, Player, Scenario, SimEvent, Vec } from '../model/types'
import type { Difficulty } from './difficulty'
import type { Control, LiveMatch } from './liveMatch'
import { startSituation } from './liveMatch'

type Spot = [number, number]

interface Setup {
  home: Spot[]
  away: Spot[]
  goalie?: Spot
  run?: { path: Spot[]; speed: 'slow' | 'normal' | 'fast' }
}

export type Size = 'zone' | 'full'

export interface Drill {
  id: string
  kind: 'drill'
  title: string
  goal: string
  control: Control
  setups: Setup[]
  difficulty: Difficulty
  think?: number | null
  exit?: boolean
  iceOnly?: boolean
  size?: Size
}

export interface MatchLevel {
  id: string
  kind: 'match'
  title: string
  goal: string
  difficulty: Difficulty
  skaters: 3 | 5
  seconds: number
}

export type LevelDef = Drill | MatchLevel

export interface WorldDef {
  id: string
  name: string
  about: string
  levels: LevelDef[]
}

const ATTEMPT_SECONDS = 14
const JITTER = 0.5

const drill = (control: Control, exit = false) => (id: string, title: string, goal: string, difficulty: Difficulty, setups: Setup[], think?: number | null): Drill => ({ id, kind: 'drill', title, goal, control, setups, difficulty, think, exit })
const attack = drill('attack')
const defend = drill('defend')
const goalie = drill('goalie')
const breakout = drill('attack', true)
const zone = (d: Drill): Drill => ({ ...d, size: 'zone' })
const ice = (d: Drill): Drill => ({ ...d, iceOnly: true })
const match = (id: string, title: string, difficulty: Difficulty, skaters: 3 | 5, seconds: number): MatchLevel => ({ id, kind: 'match', title, goal: 'Vinn matchen', difficulty, skaters, seconds })

const S = {
  hole: { home: [[18, 4]], away: [[9, 0]], goalie: [24.7, -0.5] },
  backdoor: { home: [[20, -6], [24.3, 1.5]], away: [[18, -1], [14, 3]] },
  closed: { home: [[20.3, -3], [22.8, 3.8]], away: [[22.1, 2.3], [15, -5]], goalie: [25.2, 0.45] },
  two: { home: [[16, -8], [22, 4], [14, 7]], away: [[19.5, -7.5], [15, 5]] },
} satisfies Record<string, Setup>

export const WORLDS: WorldDef[] = [
  {
    id: 'v1',
    name: 'Skjut eller passa',
    about: 'Se luckan i målet och kompisen som är fri.',
    levels: [
      zone(attack('v1-1', 'Öppet mål', 'Peka på målet och sikta i den tomma delen.', 'easy', [{ home: [[20, 3]], away: [], goalie: [25.3, -0.5] }])),
      zone(attack('v1-2', 'Hitta luckan', 'Var är den största luckan?', 'easy', [S.hole])),
      zone(attack('v1-3', 'Närmare är bättre', 'Skjuta härifrån eller åka närmare först?', 'easy', [{ home: [[11.5, 2]], away: [[2, 0]] }])),
      zone(attack('v1-4', 'Bortre stolpen', 'Målvakten täcker dig. Vem är fri?', 'easy', [S.backdoor])),
      zone(attack('v1-5', 'Passningen är stängd', 'Backen täcker kompisen. Vad gör du då?', 'medium', [S.closed])),
      zone(attack('v1-6', 'Två kompisar', 'Vem har bäst läge?', 'medium', [S.two])),
      zone(attack('v1-7', 'Returen', 'Skjut så att kompisen kan ta returen.', 'medium', [{ home: [[20, -1], [23.6, 2.6]], away: [[13, 5], [22.4, 1.9]] }])),
      zone(attack('v1-8', 'Snabbt val', 'Blandade lägen. Tre sekunder på dig!', 'medium', [S.hole, S.backdoor, S.closed, S.two], 3)),
      match('v1-m', 'Match 3 mot 3', 'easy', 3, 180),
    ],
  },
  {
    id: 'v2',
    name: 'Hitta ytan',
    about: 'Använd hela banan och åk dit det är tomt.',
    levels: [
      zone(attack('v2-1', 'Runt backen', 'Peka på isen där det är fritt.', 'easy', [{ home: [[9, 0]], away: [[14, 0.8]] }])),
      attack('v2-2', 'Ta kanten', 'Mitten är full. Var finns det plats?', 'medium', [{ home: [[8, 4]], away: [[13, 0], [16, -4]] }]),
      attack('v2-3', 'Byt sida', 'Alla är på din sida. Vem är fri på den andra?', 'medium', [{ home: [[12, -8], [13, 8]], away: [[15, -9], [18, -5]] }]),
      attack('v2-4', 'Passa på djupet', 'Hitta kompisen närmast mål.', 'medium', [{ home: [[8.5, -2], [18, 6], [6, -8]], away: [[12, -3], [15, 0]] }]),
      attack('v2-5', 'Ut ur hörnet', 'Du är trängd i hörnet. Vem kan skjuta?', 'medium', [{ home: [[24, -9], [19, 1], [11, -7]], away: [[23, -6], [22, 2.5]] }]),
      attack('v2-6', 'Fullt framför mål', 'Fem mot fem i zonen. Leta efter ytan.', 'hard', [{ home: [[14, -9], [22, 1], [16, 7], [9, -5], [9, 5]], away: [[16, -7], [22, 2.5], [18, 5], [13, -2], [21, -4]] }]),
      match('v2-m', 'Match', 'easy', 5, 180),
    ],
  },
  {
    id: 'v3',
    name: 'Överläge',
    about: 'Ni är fler. Lura backen och gör mål.',
    levels: [
      zone(attack('v3-1', 'Två mot en', 'Backen kan bara ta en av er.', 'easy', [{ home: [[10, -4], [11, 4]], away: [[17, 0]] }])),
      attack('v3-2', 'Backen tar passningen', 'Titta vart backen går innan du väljer.', 'medium', [{ home: [[13, -5], [14, 4]], away: [[18, 2]] }]),
      attack('v3-3', 'Backen tar dig', 'Nu kommer backen mot dig.', 'medium', [{ home: [[13, -5], [14, 4]], away: [[17, -4]] }]),
      attack('v3-4', 'Tre mot två', 'En av er är alltid fri.', 'medium', [{ home: [[9, 0], [11, -8], [11, 8]], away: [[16, -2.5], [16, 2.5]] }]),
      attack('v3-5', 'Jagad bakifrån', 'De hinner ikapp. Bestäm dig snabbt!', 'hard', [{ home: [[9, 0], [10, -7], [10, 7]], away: [[15, -2], [15, 3], [4, 1]] }]),
      attack('v3-6', 'Powerplay', 'Fem mot fyra. Flytta pucken tills någon är fri.', 'medium', [{ home: [[12, -8], [22, 1], [15, 8], [9, 0], [19, -9]], away: [[17, -4], [17, 4], [22, -2], [22, 3]] }]),
      match('v3-m', 'Match', 'medium', 5, 240),
    ],
  },
  {
    id: 'v4',
    name: 'Försvara',
    about: 'Peka var du ska stå, eller på den du vill täcka.',
    levels: [
      zone(defend('v4-1', 'En mot en', 'Håll dig mellan puckföraren och ditt mål.', 'easy', [{ home: [[-13, 1]], away: [[-4, 2]] }])),
      zone(defend('v4-2', 'Ensam mot två', 'Ta bort passningen eller möt puckföraren?', 'easy', [{ home: [[-16, 0]], away: [[-8, -4], [-9, 4]] }])),
      defend('v4-3', 'Två mot två', 'Din kompis tar en. Vem tar du?', 'medium', [{ home: [[-15, 3], [-15, -3]], away: [[-7, -4], [-8, 5]] }]),
      defend('v4-4', 'Framför mål', 'Släpp inte någon fri vid stolpen.', 'medium', [{ home: [[-20.5, 1.5], [-20, -5]], away: [[-12, -8], [-19, 5]] }]),
      defend('v4-5', 'Jaga hem', 'Du är bakom. Vem hinner du till?', 'medium', [{ home: [[-8, 4], [-14, -2]], away: [[-2, -5], [-4, 5], [-1, 10]] }]),
      defend('v4-6', 'Boxplay', 'Fyra mot fem. Var är det farligast?', 'hard', [{ home: [[-18, 3], [-18, -3], [-22, 2], [-22, -2]], away: [[-9, -9], [-21, 0.5], [-14, 8], [-9, 1], [-18, -9]] }]),
      ice(zone(defend('forsvar-tack-passningen', 'Ensam back', 'Täck passningen och låt målvakten ta skytten. Peka vart du åker.', 'easy', [{ home: [[-19, 0]], away: [[-14, -5.5], [-15, 5]] }]))),
      ice(zone(defend('forsvar-tvinga-ut', 'Tvinga ut på kanten', 'Åk så att vägen till målet är stängd. Då måste de ut på kanten.', 'medium', [{ home: [[-15, -2]], away: [[-9, 3]] }]))),
      match('v4-m', 'Match', 'medium', 5, 300),
    ],
  },
  {
    id: 'v5',
    name: 'Vänd spelet',
    about: 'Ta er ut ur egen zon med snabba val.',
    levels: [
      breakout('v5-1', 'Första passningen', 'Få ut pucken över blå linjen.', 'easy', [{ home: [[-22, -6], [-14, -9], [-14, 3]], away: [[-15, -4]] }]),
      breakout('v5-2', 'Press!', 'En motståndare jagar dig. Passa i tid.', 'medium', [{ home: [[-23, 5], [-15, 10], [-21, -5]], away: [[-19, 4], [-12, 3]] }]),
      breakout('v5-3', 'Byt sida bakom målet', 'De stänger din kant. Vart är det öppet?', 'medium', [{ home: [[-23, -7], [-22, 6], [-12, 9], [-13, -10]], away: [[-20, -7], [-14, -8], [-15, 0]] }]),
      breakout('v5-4', 'Två som pressar', 'Hitta den fria i mitten eller på kanten.', 'medium', [{ home: [[-22, 4], [-22, -5], [-14, 0], [-13, 10], [-13, -10]], away: [[-18, 4], [-17, -2], [-10, 0]] }]),
      breakout('v5-5', 'Bryt och kontra', 'Du har tagit pucken. Kör!', 'hard', [{ home: [[-8, 2], [-7, -7], [-9, 9]], away: [[-10, 0], [1, 3], [2, -4]] }]),
      breakout('v5-6', 'Full press', 'Fem mot fem och ont om tid.', 'hard', [{ home: [[-23, -5], [-22, 5], [-14, 0], [-13, 10], [-13, -10]], away: [[-19, -4], [-18, 3], [-12, -9], [-10, 8], [-8, 0]] }]),
      match('v5-m', 'Match', 'hard', 5, 300),
    ],
  },
  {
    id: 'v6',
    name: 'Målvakt',
    about: 'Peka på isen där målvakten ska stå.',
    levels: [
      zone(goalie('v6-1', 'Skott från mitten', 'Kliv ut så att målet blir mindre.', 'easy', [{ home: [[-16, 7]], away: [[-13, 0]] }])),
      zone(goalie('v6-2', 'Skott från sidan', 'Följ pucken, inte målet.', 'easy', [{ home: [[-14, 0]], away: [[-17, -8]] }])),
      goalie('v6-3', 'Friläge', 'Lagom långt ut. Annars åker de runt dig.', 'medium', [{ home: [[2, 0]], away: [[-9, 1]] }]),
      goalie('v6-4', 'Två mot en', 'Tänk på passningen tvärs över.', 'medium', [{ home: [[-17, 1], [-13, -3]], away: [[-10, -5], [-11, 5]] }]),
      goalie('v6-5', 'Ur hörnet', 'Stå nära stolpen, men var redo.', 'medium', [{ home: [[-20, 2], [-17, -5]], away: [[-23, -9], [-18, 4]] }]),
      goalie('v6-6', 'Snabba skott', 'Blandade lägen. Tre sekunder på dig!', 'hard', [{ home: [[-16, 7]], away: [[-13, 1]] }, { home: [[-14, 0]], away: [[-17, 8]] }, { home: [[-17, 0]], away: [[-10, 5], [-11, -5]] }], 3),
    ],
  },
  {
    id: 'mitten',
    name: 'Passa över mittlinjen',
    about: 'Tänk dig ett streck mellan målen. Går pucken över det måste målvakten byta sida.',
    levels: [
      zone(attack('mitten-tvars-over', 'Tvärs över', 'Målvakten står på din sida. Vem är fri på den andra?', 'medium', [{ home: [[20, -5.5], [21, 5]], away: [[13, 1]] }])),
      zone(attack('mitten-ratt-kompis', 'Rätt kompis', 'En är nära dig, en är på andra sidan. Vem får bäst läge?', 'medium', [{ home: [[19, -6], [16, -2], [22, 4.5]], away: [[17, 3], [14, -5]] }])),
      zone(attack('mitten-fran-hornet', 'Från hörnet', 'Passa ut framför mål till bortre sidan.', 'medium', [{ home: [[24, -7], [21, 3.5]], away: [[19, -3]] }])),
      zone(attack('mitten-kungens-kurva', 'Kungens kurva', 'Åk runt målet, så att målvakten byter sida. Passa sedan tillbaka till kompisen.', 'medium', [{ home: [[23.5, -4.5], [16.5, -6.5]], away: [[20, -3]], run: { path: [[19.5, -5.5], [22, -4], [23.2, -2.8]], speed: 'slow' } }])),
      zone(attack('mitten-kungens-kurva-press', 'Kungens kurva med press', 'Samma sak, men nu jagar en back dig.', 'hard', [{ home: [[23.5, -4.5], [16.5, -6.5]], away: [[21, -4]], run: { path: [[19.5, -5.5], [22, -4], [23.2, -2.8]], speed: 'slow' } }])),
      attack('mitten-tre-mot-tva', 'Tre mot två över mitten', 'Dra backarna till din sida och byt sida på pucken.', 'hard', [{ home: [[18, -6], [20.5, 5.5], [11, 0]], away: [[20.5, -4], [16, -1]] }]),
      match('mitten-match', 'Match 3 mot 3', 'hard', 3, 240),
    ],
  },
]

export const LEVELS = WORLDS.flatMap((w) => w.levels)

const HOME_IDS = ['h1', 'h2', 'h3', 'h4', 'h5']
const AWAY_IDS = ['a1', 'a2', 'a3', 'a4', 'a5']

const ZONE_LABELS = ['C', 'LW', 'LD']

export function lineup(skaters: 3 | 5): Scenario {
  if (skaters === 5) return template('5v5')
  const s = template('zone3v3')
  return { ...s, players: s.players.map((p) => (p.role === 'G' ? p : { ...p, label: ZONE_LABELS[Number(p.id[1]) - 1] })) }
}

function toZone(p: Vec, end: number): Vec {
  const { goalLineX, goalY } = FIELDS.zone
  return clampToField(FIELDS.zone, { x: p.x - end * (FIELDS.full.goalLineX - goalLineX), y: p.y + goalY }, 1).pos
}

export function situation(d: Drill, seed: number, look: Scenario['settings']): Scenario {
  const rng = mulberry32(seed * 7 + 3)
  const small = d.size === 'zone'
  const settings = { ...look, layout: small ? ('zone' as const) : undefined, seed, offside: false }
  const full = template('5v5')
  const base = small ? { ...full, settings, players: full.players.map((p) => (p.role === 'G' ? { ...p, pos: toZone(p.pos, Math.sign(p.pos.x)) } : p)) } : full
  const end = d.control === 'attack' ? 1 : -1
  const setup = d.setups[(seed - 1) % d.setups.length]
  const flip = d.setups.length === 1 && seed % 2 === 0 ? -1 : 1
  const at = ([x, y]: Spot, j = JITTER) => {
    const p = { x: x + (rng() * 2 - 1) * j, y: flip * (y + (rng() * 2 - 1) * j) }
    return small ? toZone(p, end) : p
  }
  const roleOf = (p: Player, i: number, n: number): Player => ({ ...p, role: n > 3 ? p.role : i < 3 ? 'F' : 'D' })
  const place = (ids: string[], spots: Spot[], heading: number) =>
    spots.map((s, i) => ({ ...roleOf(base.players.find((p) => p.id === ids[i])!, i, spots.length), pos: at(s), heading }))
  const defending = d.control !== 'attack'
  const home = place(HOME_IDS, setup.home, 0)
  const away = place(AWAY_IDS, setup.away, Math.PI)
  const carrier = defending ? away[0] : home[0]
  const goal = nearestGoal(goalsOf(base), carrier.pos, attackSide(carrier.team, base.settings))!
  const ready = goalieSpot({ pos: goal.pos, n: goalNormal(goal), perp: goalAcross(goal) }, carrier.pos)
  const keepers = base.players
    .filter((p) => p.role === 'G')
    .map((p) => (p.team === carrier.team ? p : { ...p, pos: setup.goalie ? at(setup.goalie, 0.1) : ready, heading: Math.atan2(carrier.pos.y - ready.y, carrier.pos.x - ready.x) }))
  const run = setup.run
  const mate = home[1]
  const actions: Action[] = run
    ? [
        { id: 'run-1', kind: 'wait', playerId: mate.id, seconds: 0.1 },
        { id: 'run-2', kind: 'skate', playerId: mate.id, speed: run.speed, path: [mate.pos, ...run.path.map((p) => at(p, 0.2))] },
        { id: 'run-3', kind: 'wait', playerId: mate.id, seconds: 2.5, untilPuck: true },
      ]
    : []
  return {
    ...base,
    actions,
    players: [...home, ...away, ...keepers],
    pucks: [{ id: 'k1', pos: { x: carrier.pos.x + (defending ? -0.7 : 0.7), y: carrier.pos.y } }],
    settings,
  }
}

export function castOf(d: Drill, look: Scenario['settings']): Scenario {
  const all = d.setups.map((_, i) => situation(d, i + 1, look))
  return { ...all[0], players: [...new Map(all.flatMap((s) => s.players.map((p) => [p.id, p] as const))).values()] }
}

export type AttemptEnd = 'goal' | 'saved' | 'lost' | 'out' | 'stopped' | 'against' | 'time'

export const END_TEXT: Record<AttemptEnd, string> = {
  goal: 'MÅL!',
  saved: 'Målvakten tog den',
  lost: 'De tog pucken',
  out: 'Ni kom ut!',
  stopped: 'Stoppat!',
  against: 'De gjorde mål',
  time: 'Tiden är slut',
}

export const GOOD_ENDS: AttemptEnd[] = ['goal', 'out', 'stopped']

export function attemptEnd(m: LiveMatch, d: Drill, events: SimEvent[]): AttemptEnd | null {
  const w = m.world
  const attacking = d.control === 'attack'
  if (events.some((e) => e.kind === 'goal')) return attacking ? 'goal' : 'against'
  const c = playerById(w, w.pucks[0].carrierId)
  if (attacking) {
    if (c && c.team !== 'home') return c.role === 'G' ? 'saved' : 'lost'
    if (d.exit && c && c.pos.x > -w.field.blueLineX!) return 'out'
  } else if (c?.team === 'home') return 'stopped'
  if (w.t > ATTEMPT_SECONDS) return attacking ? 'time' : 'stopped'
  return null
}

export function startAttempt(m: LiveMatch, d: Drill, seed: number) {
  startSituation(m, situation(d, seed, m.scenario.settings), seed)
}
