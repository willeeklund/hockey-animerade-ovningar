import { template } from '../editor/templates'
import { DT } from '../engine/world'
import { mulberry32 } from '../engine/vec'
import { DIFFICULTIES } from './difficulty'
import { advanceMatch, createMatch, PLAIN_RULES } from './liveMatch'
import { CUP_TEAMS, clubOf, type CupKind } from './teams'

export type Score = [number, number]

export interface CupMatch {
  id: string
  round: number
  a: string
  b: string
  score: Score | null
}

export interface Cup {
  kind: CupKind
  mine: string
  seed: number
  groups: [string[], string[]]
  round: number
  matches: CupMatch[]
}

export interface Row {
  id: string
  played: number
  points: number
  scored: number
  conceded: number
}

export const ROUND_NAMES = ['Gruppmatch 1', 'Gruppmatch 2', 'Gruppmatch 3', 'Semifinal', 'Final']
const SEMI = 3
const FINAL = 4
const PAIRS: [number, number][][] = [
  [[0, 1], [2, 3]],
  [[0, 2], [1, 3]],
  [[0, 3], [1, 2]],
]

export function newCup(kind: CupKind, mine: string, seed: number): Cup {
  const rng = mulberry32(seed)
  const others = CUP_TEAMS[kind].map((c) => c.id).filter((id) => id !== mine)
  for (let i = others.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[others[i], others[j]] = [others[j], others[i]]
  }
  const groups: Cup['groups'] = [[mine, ...others.slice(0, 3)], others.slice(3)]
  const matches = PAIRS.flatMap((pairs, round) => groups.flatMap((g, k) => pairs.map(([a, b]): CupMatch => ({ id: `${round}-${k}-${a}${b}`, round, a: g[a], b: g[b], score: null }))))
  return { kind, mine, seed, groups, round: 0, matches }
}

export function table(cup: Cup, group: 0 | 1): Row[] {
  const rows = cup.groups[group].map((id): Row => ({ id, played: 0, points: 0, scored: 0, conceded: 0 }))
  for (const m of cup.matches) {
    if (m.round >= SEMI || !m.score) continue
    for (const [id, own, their] of [[m.a, m.score[0], m.score[1]], [m.b, m.score[1], m.score[0]]] as const) {
      const row = rows.find((r) => r.id === id)
      if (!row) continue
      row.played++
      row.points += own > their ? 3 : own === their ? 1 : 0
      row.scored += own
      row.conceded += their
    }
  }
  return rows.sort((x, y) => y.points - x.points || y.scored - y.conceded - (x.scored - x.conceded) || y.scored - x.scored)
}

const winner = (m: CupMatch) => (m.score![0] > m.score![1] ? m.a : m.b)

export const myMatch = (cup: Cup) => cup.matches.find((m) => m.round === cup.round && !m.score && (m.a === cup.mine || m.b === cup.mine)) ?? null

export const othersToPlay = (cup: Cup) => cup.matches.filter((m) => m.round === cup.round && !m.score && m.a !== cup.mine && m.b !== cup.mine)

export function setScore(cup: Cup, id: string, score: Score): Cup {
  const matches = cup.matches.map((m) => (m.id === id ? { ...m, score } : m))
  const next = { ...cup, matches }
  if (matches.some((m) => m.round === cup.round && !m.score) || cup.round === FINAL) return next
  const round = cup.round + 1
  if (round === SEMI) {
    const [a, b] = [table(next, 0), table(next, 1)]
    matches.push({ id: 'semi-1', round, a: a[0].id, b: b[1].id, score: null }, { id: 'semi-2', round, a: b[0].id, b: a[1].id, score: null })
  } else if (round === FINAL) {
    const [x, y] = matches.filter((m) => m.round === SEMI)
    matches.push({ id: 'final', round, a: winner(x), b: winner(y), score: null })
  }
  return { ...next, round }
}

export function champion(cup: Cup) {
  const final = cup.matches.find((m) => m.round === FINAL)
  return final?.score ? winner(final) : null
}

export const isPlayoff = (m: CupMatch) => m.round >= SEMI

export function playByBots(m: CupMatch, seed: number): Score {
  const boost = (id: string) => {
    const { speed, poke } = DIFFICULTIES[clubOf(id).strength]
    return { speed, poke }
  }
  const live = createMatch(template('5v5'), seed, { ...PLAIN_RULES, boost: { home: boost(m.a), away: boost(m.b) }, suddenDeath: isPlayoff(m) })
  live.auto = true
  while (!live.over) advanceMatch(live, DT)
  return [live.score.home, live.score.away]
}
