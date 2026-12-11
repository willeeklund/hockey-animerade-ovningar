import { FIELDS, RINK } from '../model/rink'
import type { Layout, Scenario, StationArea, StationPlacement, Vec } from '../model/types'

type Mat = [number, number, number, number]

interface Placement {
  m: Mat
  t: Vec
}

export const OVERVIEW_ID = 'oversikt'

export const isOverview = (s: { id: string }) => s.id === OVERVIEW_ID
export const exercisesOf = <T extends { id: string }>(deck: T[]) => deck.filter((s) => !isOverview(s))

export function deckLabels(deck: { id: string; name: string }[]): string[] {
  let n = 0
  return deck.map((s) => (isOverview(s) ? '▦ Översikt' : `${++n}. ${s.name}`))
}

const ID: Mat = [1, 0, 0, 1]
const MIRROR: Mat = [-1, 0, 0, 1]
const TO_RIGHT_END: Mat = [0, 1, -1, 0]
const TO_LEFT_END: Mat = [0, -1, 1, 0]
const ZONE_CENTER_X = RINK.halfLength - RINK.zoneDepth / 2

const LEFT: StationArea[] = ['topLeft', 'bottomLeft', 'leftZone']
const ENDS: StationArea[] = ['topLeft', 'topRight', 'bottomLeft', 'bottomRight', 'leftZone', 'rightZone']

export const AREA_NAMES: Record<StationArea, string> = {
  topLeft: 'övre vänstra hörnet',
  topRight: 'övre högra hörnet',
  bottomLeft: 'nedre vänstra hörnet',
  bottomRight: 'nedre högra hörnet',
  leftZone: 'vänstra zonen',
  rightZone: 'högra zonen',
  neutral: 'mittzonen',
  full: 'helplan',
}

const LABEL_AT: Record<StationArea, Vec> = {
  topLeft: { x: -24.5, y: -12.4 },
  bottomLeft: { x: -24.5, y: 12.4 },
  topRight: { x: 24.5, y: -12.4 },
  bottomRight: { x: 24.5, y: 12.4 },
  leftZone: { x: -11.5, y: 12.6 },
  rightZone: { x: 11.5, y: 12.6 },
  neutral: { x: -4, y: -12.6 },
  full: { x: 0, y: -12.6 },
}

const mul = (a: Mat, b: Mat): Mat => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3]]
const app = (m: Mat, p: Vec): Vec => ({ x: m[0] * p.x + m[1] * p.y, y: m[2] * p.x + m[3] * p.y })

function placement(layout: Layout, s: StationPlacement): Placement {
  const autoMirror = layout === 'corner' && (s.area === 'topLeft' || s.area === 'bottomRight')
  const flip = autoMirror !== !!s.mirror ? MIRROR : ID
  const off = s.offset ?? { x: 0, y: 0 }
  const shifted = (m: Mat, pre: Vec, t: Vec): Placement => {
    const mm = mul(m, flip)
    const pp = app(mm, pre)
    return { m: mm, t: { x: pp.x + t.x + off.x, y: pp.y + t.y + off.y } }
  }
  if ((layout === 'zone' || layout === 'corner') && ENDS.includes(s.area)) {
    const pre = layout === 'corner' ? { x: FIELDS.corner.halfLength, y: 0 } : { x: 0, y: 0 }
    return LEFT.includes(s.area) ? shifted(TO_LEFT_END, pre, { x: -ZONE_CENTER_X, y: 0 }) : shifted(TO_RIGHT_END, pre, { x: ZONE_CENTER_X, y: 0 })
  }
  if (layout === 'zone' && s.area === 'neutral') return shifted(TO_LEFT_END, { x: 0, y: 0 }, { x: 0, y: 0 })
  if (layout === 'corner' && s.area === 'neutral') return shifted(ID, { x: 0, y: RINK.halfWidth - FIELDS.corner.halfWidth }, { x: 0, y: 0 })
  return shifted(ID, { x: 0, y: 0 }, { x: 0, y: 0 })
}

export function buildOverview(stations: StationPlacement[], scenarios: Scenario[]): Scenario {
  const out: Scenario = {
    id: OVERVIEW_ID,
    name: 'Översikt: alla stationer',
    updatedAt: scenarios[0]?.updatedAt ?? new Date(0).toISOString(),
    players: [],
    pucks: [],
    cones: [],
    goals: [],
    dividers: [],
    labels: [],
    actions: [],
    settings: { durationSec: 4, seed: 1, autonomous: false, homeAttacks: 'right', layout: 'full', offside: false, colors: { home: 'black', away: 'red' } },
  }
  const lines: string[] = []
  for (const st of stations) {
    const s = scenarios.find((x) => x.id === st.exercise)
    if (!s) continue
    const { m, t } = placement(s.settings.layout ?? 'full', st)
    const at = (p: Vec): Vec => {
      const q = app(m, p)
      return { x: Math.round((q.x + t.x) * 100) / 100, y: Math.round((q.y + t.y) * 100) / 100 }
    }
    const turn = (a: number) => {
      const v = app(m, { x: Math.cos(a), y: Math.sin(a) })
      return Math.round(Math.atan2(v.y, v.x) * 1000) / 1000
    }
    const pre = `s${st.station}-`
    out.players.push(...s.players.map(({ idle: _idle, ...p }) => ({ ...p, id: pre + p.id, pos: at(p.pos), heading: turn(p.heading) })))
    out.pucks.push(...s.pucks.map((k) => ({ ...k, id: pre + k.id, pos: at(k.pos) })))
    out.cones!.push(...(s.cones ?? []).map((c) => ({ ...c, id: pre + c.id, pos: at(c.pos) })))
    out.goals!.push(...(s.goals ?? []).map((g) => ({ ...g, id: pre + g.id, pos: at(g.pos), angle: turn(g.angle) })))
    out.dividers!.push(...(s.dividers ?? []).map((d) => ({ ...d, id: pre + d.id, pos: at(d.pos), angle: turn(d.angle) })))
    out.labels!.push({ id: `${pre}nr`, pos: st.label ?? LABEL_AT[st.area], text: st.station })
    lines.push(`${st.station}. ${s.name} (${AREA_NAMES[st.area]})`)
  }
  out.notes = `Uppställningen för alla stationer på helplan. Siffrorna är stationernas nummer, som på ritningen.\n\n${lines.join('\n')}`
  return out
}
