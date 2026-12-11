import { DEFAULT_GOAL_IDS, FIELDS } from '../model/rink'
import type { Layout, Player, Role, Scenario, Team } from '../model/types'

const ZONE_GOAL_Y = FIELDS.zone.goalY
const GOALIE_SWAP_START = 3.5
const GOALIE_SWAP_BREAKAWAY = [
  { x: 0, y: -10 },
  { x: -8, y: -12 },
  { x: -12, y: -6 },
  { x: -9, y: 0 },
  { x: -13, y: 3 },
  { x: -17, y: 1 },
]

export const uid = () => Math.random().toString(36).slice(2, 10)

export type TemplateKey =
  | 'empty'
  | '2v1'
  | '3v2'
  | '1v1gap'
  | 'breakaway'
  | 'goalieSwap'
  | 'breakout'
  | '5v5'
  | 'pp54'
  | 'mark3v3'
  | 'slalom'
  | 'emptyZone'
  | 'zone1v1'
  | 'zone2v2'
  | 'zone3v2'
  | 'zone3v3'
  | 'emptyCorner'
  | 'corner1v1'
  | 'emptyNeutral'
  | 'emptyFloorball'
  | 'fbSneak'
  | 'fbGiveGo'
  | 'fb3v2'
  | 'fb5v5'
  | 'fbDiamond'
  | 'fbBox'
  | 'fbCoach'

export const TEMPLATE_NAMES: Record<TemplateKey, string> = {
  empty: 'Tom rink',
  '2v1': '2 mot 1',
  '3v2': '3 mot 2',
  '1v1gap': '1 mot 1, gap control',
  breakaway: 'Friläge',
  goalieSwap: 'Passa runt, friläge och målvaktsbyte',
  breakout: 'Uppspel mot forechecking',
  '5v5': '5 mot 5 (anfall)',
  pp54: 'Powerplay 5 mot 4',
  mark3v3: 'Markering 3 mot 3',
  slalom: 'Konslalom + skott',
  emptyZone: 'Tom zon',
  zone1v1: '1 mot 1',
  zone2v2: '2 mot 2',
  zone3v2: '3 mot 2 (överläge)',
  zone3v3: '3 mot 3',
  emptyCorner: 'Tomt hörn',
  corner1v1: '1 mot 1 mot mål',
  emptyNeutral: 'Tom mittzon',
  emptyFloorball: 'Tom innebandyplan',
  fbSneak: 'Smyg in framför mål',
  fbGiveGo: 'Väggspel 2 mot 1',
  fb3v2: 'Kontring 3 mot 2',
  fb5v5: '5 mot 5',
  fbDiamond: '4 mot 4, diamant',
  fbBox: '4 mot 4, 2-2',
  fbCoach: '4 mot 4 via tränaren, ett mål',
}

export const TEMPLATE_GROUPS: Record<Layout, TemplateKey[]> = {
  full: ['empty', '2v1', '3v2', '1v1gap', 'breakaway', 'goalieSwap', 'breakout', '5v5', 'pp54', 'mark3v3', 'slalom'],
  zone: ['emptyZone', 'zone1v1', 'zone2v2', 'zone3v2', 'zone3v3'],
  corner: ['emptyCorner', 'corner1v1'],
  neutral: ['emptyNeutral'],
  floorball: ['emptyFloorball', 'fbSneak', 'fbGiveGo', 'fb3v2', 'fb5v5', 'fbDiamond', 'fbBox', 'fbCoach'],
}

const FB_GOALIE_X = FIELDS.floorball.goalLineX - 1
const COACH_X = -0.2 * FIELDS.floorball.halfLength

function fbBoxDefence(): Player[] {
  return [
    pl('a1', 'away', 'F', 'VF', 6, 3),
    pl('a2', 'away', 'F', 'HF', 6, -3),
    pl('a3', 'away', 'D', 'VB', 11.5, 3),
    pl('a4', 'away', 'D', 'HB', 11.5, -3),
  ]
}

function pl(id: string, team: Team, role: Role, label: string, x: number, y: number): Player {
  return { id, team, role, label, pos: { x, y }, heading: team === 'home' ? 0 : Math.PI }
}

export function emptyScenario(): Scenario {
  return {
    id: uid(),
    name: 'Nytt scenario',
    updatedAt: new Date().toISOString(),
    players: [],
    pucks: [],
    actions: [],
    settings: { durationSec: 10, seed: 1, autonomous: true, homeAttacks: 'right' },
  }
}

export function template(key: TemplateKey): Scenario {
  const s = emptyScenario()
  s.name = TEMPLATE_GROUPS.zone.includes(key) && key !== 'emptyZone' ? `Zonspel ${TEMPLATE_NAMES[key]}` : TEMPLATE_GROUPS.corner.includes(key) && key !== 'emptyCorner' ? `Hörn ${TEMPLATE_NAMES[key]}` : TEMPLATE_GROUPS.floorball.includes(key) && key !== 'emptyFloorball' ? `Innebandy ${TEMPLATE_NAMES[key]}` : TEMPLATE_NAMES[key]
  if (TEMPLATE_GROUPS.floorball.includes(key)) s.settings.layout = 'floorball'
  const fbAwayG = pl('ag', 'away', 'G', 'G', FB_GOALIE_X, 0)
  const awayG = pl('ag', 'away', 'G', 'G', 25, 0)
  if (key === '2v1') {
    s.players = [pl('h1', 'home', 'F', '9', 2, -4), pl('h2', 'home', 'F', '17', 2, 6), pl('a1', 'away', 'D', '4', 12, 0), awayG]
    s.pucks = [{ id: 'k1', pos: { x: 2.7, y: -4 } }]
  } else if (key === '3v2') {
    s.players = [
      pl('h1', 'home', 'F', 'C', 0, 0),
      pl('h2', 'home', 'F', 'LW', -1, -8),
      pl('h3', 'home', 'F', 'RW', -1, 8),
      pl('a1', 'away', 'D', 'LD', 12, 4),
      pl('a2', 'away', 'D', 'RD', 12, -4),
      awayG,
    ]
    s.pucks = [{ id: 'k1', pos: { x: 0.7, y: 0 } }]
  } else if (key === '5v5') {
    s.players = [
      pl('h1', 'home', 'F', 'C', 10, 0),
      pl('h2', 'home', 'F', 'LW', 12, -9),
      pl('h3', 'home', 'F', 'RW', 12, 9),
      pl('h4', 'home', 'D', 'LD', 2, -6),
      pl('h5', 'home', 'D', 'RD', 2, 6),
      pl('hg', 'home', 'G', 'G', -25, 0),
      pl('a1', 'away', 'F', 'C', 14, 0),
      pl('a2', 'away', 'F', 'LW', 13, 7),
      pl('a3', 'away', 'F', 'RW', 13, -7),
      pl('a4', 'away', 'D', 'LD', 19, 4),
      pl('a5', 'away', 'D', 'RD', 19, -4),
      awayG,
    ]
    s.pucks = [{ id: 'k1', pos: { x: 10.7, y: 0 } }]
  } else if (key === '1v1gap') {
    s.players = [pl('h1', 'home', 'F', '9', -8, -6), pl('a1', 'away', 'D', '4', 6, -3), awayG]
    s.pucks = [{ id: 'k1', pos: { x: -7.3, y: -6 } }]
    s.actions = [
      { id: 'm1', kind: 'mark', playerId: 'a1', targetId: 'h1' },
      { id: 's1', kind: 'skate', playerId: 'h1', speed: 'fast', path: [{ x: 4, y: -9 }, { x: 14, y: -9 }, { x: 20, y: -4 }] },
      { id: 'p1', kind: 'shoot', playerId: 'h1', goal: 'right' },
    ]
  } else if (key === 'breakout') {
    s.players = [
      pl('hg', 'home', 'G', 'G', -25, 0),
      pl('h4', 'home', 'D', 'LD', -28.3, -2),
      pl('h5', 'home', 'D', 'RD', -23, 6),
      pl('h2', 'home', 'F', 'LW', -19, -12.5),
      pl('h1', 'home', 'F', 'C', -21, -3),
      pl('h3', 'home', 'F', 'RW', -19, 12.5),
      pl('a1', 'away', 'F', 'F1', -17, -4),
      pl('a2', 'away', 'F', 'F2', -12, 4),
      awayG,
    ]
    s.pucks = [{ id: 'k1', pos: { x: -27.7, y: -2 } }]
    s.actions = [
      { id: 's1', kind: 'skate', playerId: 'h4', speed: 'normal', path: [{ x: -27.5, y: -5 }, { x: -25, y: -8 }] },
      { id: 'w1', kind: 'wait', playerId: 'h2', seconds: 1.4 },
      { id: 'w2', kind: 'wait', playerId: 'h1', seconds: 1 },
      { id: 'p1', kind: 'pass', playerId: 'h4', toPlayerId: 'h2' },
      { id: 's2', kind: 'skate', playerId: 'h2', speed: 'fast', path: [{ x: -12, y: -12.5 }, { x: -2, y: -11 }] },
      { id: 's3', kind: 'skate', playerId: 'h1', speed: 'fast', path: [{ x: -15, y: -6 }, { x: -5, y: -4 }] },
    ]
  } else if (key === 'pp54') {
    s.players = [
      pl('h4', 'home', 'D', 'D', 9, 0),
      pl('h2', 'home', 'F', 'LW', 16, -9),
      pl('h3', 'home', 'F', 'RW', 16, 9),
      pl('h1', 'home', 'F', 'C', 16.5, 0),
      pl('h5', 'home', 'F', 'NF', 23, 1),
      pl('a1', 'away', 'F', '1', 13, -4),
      pl('a2', 'away', 'F', '2', 13, 4),
      pl('a3', 'away', 'D', '3', 19.5, -3.5),
      pl('a4', 'away', 'D', '4', 19.5, 3.5),
      awayG,
    ]
    s.pucks = [{ id: 'k1', pos: { x: 9.7, y: 0 } }]
  } else if (key === 'emptyNeutral') {
    s.settings.layout = 'neutral'
  } else if (key === 'emptyCorner') {
    s.settings.layout = 'corner'
  } else if (key === 'corner1v1') {
    const c = FIELDS.corner
    s.settings.layout = 'corner'
    s.settings.homeAttacks = 'left'
    s.players = [pl('h1', 'home', 'F', '1', 3, -7), pl('a1', 'away', 'D', '1', -2, -1), { ...pl('ag', 'away', 'G', 'G', -c.goalLineX, c.goalY - 0.6), heading: -Math.PI / 2 }]
    s.players[0].heading = Math.PI / 2
    s.players[1].heading = -Math.PI / 2
    s.pucks = [{ id: 'k1', pos: { x: 3, y: -6.3 } }]
  } else if (key === 'emptyZone') {
    s.settings.layout = 'zone'
  } else if (key === 'zone1v1') {
    s.settings.layout = 'zone'
    s.players = [pl('h1', 'home', 'F', '1', -4, -2), pl('a1', 'away', 'F', '1', 4, 2), pl('hg', 'home', 'G', 'G', -11, ZONE_GOAL_Y), pl('ag', 'away', 'G', 'G', 11, ZONE_GOAL_Y)]
    s.pucks = [{ id: 'k1', pos: { x: -3.3, y: -2 } }]
  } else if (key === 'zone3v2') {
    s.settings.layout = 'zone'
    s.players = [
      pl('h1', 'home', 'F', '1', -5, -4),
      pl('h2', 'home', 'F', '2', -4, 5),
      pl('h3', 'home', 'D', '3', -8, 0),
      pl('a1', 'away', 'F', '1', 5, -3),
      pl('a2', 'away', 'F', '2', 4, 4),
      pl('hg', 'home', 'G', 'G', -11, ZONE_GOAL_Y),
      pl('ag', 'away', 'G', 'G', 11, ZONE_GOAL_Y),
    ]
    s.pucks = [{ id: 'k1', pos: { x: -4.3, y: -4 } }]
  } else if (key === 'zone2v2' || key === 'zone3v3') {
    s.settings.layout = 'zone'
    s.players = [
      pl('h1', 'home', 'F', '1', -5, -3),
      pl('h2', 'home', 'F', '2', -4, 5),
      pl('a1', 'away', 'F', '1', 5, -3),
      pl('a2', 'away', 'F', '2', 4, 5),
      pl('hg', 'home', 'G', 'G', -11, ZONE_GOAL_Y),
      pl('ag', 'away', 'G', 'G', 11, ZONE_GOAL_Y),
    ]
    if (key === 'zone3v3') {
      s.players.push(pl('h3', 'home', 'D', '3', -8, -7), pl('a3', 'away', 'D', '3', 8, -7))
    }
    s.pucks = [{ id: 'k1', pos: { x: -4.3, y: -3 } }]
  } else if (key === 'mark3v3') {
    s.players = [
      pl('h1', 'home', 'F', 'C', 12, 7),
      pl('h2', 'home', 'F', 'LW', 17, -8),
      pl('h3', 'home', 'D', 'D', 10, -2),
      pl('a1', 'away', 'F', 'C', 16, 5),
      pl('a2', 'away', 'D', 'LD', 20, -6),
      pl('a3', 'away', 'D', 'RD', 14, -1),
      awayG,
    ]
    s.pucks = [{ id: 'k1', pos: { x: 12.7, y: 7 } }]
    s.actions = [
      { id: 'm1', kind: 'mark', playerId: 'a1', targetId: 'h1' },
      { id: 'm2', kind: 'mark', playerId: 'a2', targetId: 'h2' },
      { id: 'm3', kind: 'mark', playerId: 'a3', targetId: 'h3' },
      { id: 's1', kind: 'skate', playerId: 'h1', speed: 'normal', path: [{ x: 17, y: 9 }, { x: 21, y: 6 }, { x: 20, y: 2 }] },
      { id: 'p1', kind: 'pass', playerId: 'h1', toPlayerId: 'h3' },
    ]
  } else if (key === 'breakaway') {
    s.players = [pl('h1', 'home', 'F', '9', -2, -4), pl('a1', 'away', 'D', '4', -9, -1), awayG]
    s.pucks = [{ id: 'k1', pos: { x: -1.3, y: -4 } }]
  } else if (key === 'goalieSwap') {
    s.settings.homeAttacks = 'left'
    s.settings.durationSec = 14.5
    s.players = [
      pl('h1', 'home', 'F', '9', 4, -6),
      pl('h2', 'home', 'F', '17', 4, 6),
      pl('h3', 'home', 'F', '22', 11, 0),
      { ...pl('hg', 'home', 'G', 'G', 25, 0), heading: Math.PI },
      { ...pl('ag', 'away', 'G', 'G', -25, 0), heading: 0 },
    ]
    s.pucks = [{ id: 'k1', pos: { x: 4.7, y: -6 } }]
    s.actions = [
      { id: 'p1', kind: 'pass', playerId: 'h1', toPlayerId: 'h2' },
      { id: 'w2', kind: 'wait', playerId: 'h2', seconds: 10, untilPuck: true },
      { id: 'p2', kind: 'pass', playerId: 'h2', toPlayerId: 'h3' },
      { id: 'w3', kind: 'wait', playerId: 'h3', seconds: 10, untilPuck: true },
      { id: 'p3', kind: 'pass', playerId: 'h3', toPlayerId: 'h1' },
      { id: 'w1', kind: 'wait', playerId: 'h1', seconds: 10, untilPuck: true },
      { id: 'p4', kind: 'pass', playerId: 'h1', toPlayerId: 'h2' },
      { id: 'w4', kind: 'wait', playerId: 'h2', seconds: 10, untilPuck: true },
      { id: 'p5', kind: 'pass', playerId: 'h2', toPlayerId: 'h3' },
      { id: 'h2s', kind: 'wait', playerId: 'h2', seconds: 30 },
      { id: 'w5', kind: 'wait', playerId: 'h3', seconds: 10, untilPuck: true },
      { id: 'p6', kind: 'pass', playerId: 'h3', toPlayerId: 'h1' },
      { id: 'h3s', kind: 'wait', playerId: 'h3', seconds: 30 },
      { id: 'w6', kind: 'wait', playerId: 'h1', seconds: 10, untilPuck: true },
      { id: 's1', kind: 'skate', playerId: 'h1', speed: 'normal', path: GOALIE_SWAP_BREAKAWAY },
      { id: 'x1', kind: 'shoot', playerId: 'h1', goal: 'left' },
      { id: 'wa', kind: 'wait', playerId: 'ag', seconds: GOALIE_SWAP_START },
      { id: 'sa', kind: 'skate', playerId: 'ag', speed: 'fast', path: [{ x: -20, y: 8 }, { x: 0, y: 11 }, { x: 18, y: 8 }, { x: 24, y: 2 }, { x: 25, y: 0 }] },
      { id: 'wh', kind: 'wait', playerId: 'hg', seconds: GOALIE_SWAP_START },
      { id: 'sh', kind: 'skate', playerId: 'hg', speed: 'fast', path: [{ x: 20, y: -8 }, { x: 0, y: -12.5 }, { x: -18, y: -8 }, { x: -24, y: -2 }, { x: -25, y: 0 }] },
    ]
    s.notes =
      'Röda passar runt i triangeln 9 → 17 → 22 två varv. När 9 får tillbaka pucken blir det friläge mot vänster mål. Samtidigt byter målvakterna mål: blå målvakt åker från vänster till höger mål och röd målvakt från höger till vänster. 9 åker en båge och väntar in röd målvakt innan skottet. Hinner målvakten komma på plats?'
  } else if (key === 'fbSneak') {
    s.players = [
      pl('h1', 'home', 'F', '1', 7, -6),
      pl('h2', 'home', 'F', '2', 9, 6),
      pl('h3', 'home', 'F', '3', 4, 1),
      pl('a1', 'away', 'D', '1', 10, -4.5),
      pl('a2', 'away', 'D', '2', 12, 4),
      fbAwayG,
    ]
    s.pucks = [{ id: 'k1', pos: { x: 7.7, y: -6 } }]
    s.actions = [
      { id: 'm1', kind: 'mark', playerId: 'a1', targetId: 'h1' },
      { id: 'm2', kind: 'mark', playerId: 'a2', targetId: 'h2' },
      { id: 's1', kind: 'skate', playerId: 'h1', speed: 'normal', path: [{ x: 10, y: -7.5 }, { x: 12, y: -7.5 }] },
      { id: 's2', kind: 'skate', playerId: 'h2', speed: 'normal', path: [{ x: 12, y: 7.5 }, { x: 13.5, y: 7.5 }] },
      { id: 'w2', kind: 'wait', playerId: 'h2', seconds: 3 },
      { id: 's3', kind: 'skate', playerId: 'h3', speed: 'fast', path: [{ x: 8, y: 1.5 }, { x: 11.5, y: 1 }, { x: 13.5, y: 0.5 }] },
      { id: 'w1', kind: 'wait', playerId: 'h1', seconds: 0.3 },
      { id: 'p1', kind: 'pass', playerId: 'h1', toPlayerId: 'h3' },
      { id: 'sh', kind: 'shoot', playerId: 'h3', goal: 'right' },
    ]
    s.notes =
      'Anfallarna med boll (1) och på andra kanten (2) drar med sig sina försvarare ut mot sargen. 3 startar högt, väntar ut läget och smyger in framför mål där ingen täcker. 1 passar in, 3 avslutar direkt.'
  } else if (key === 'fbGiveGo') {
    s.players = [pl('h1', 'home', 'F', '1', -2, -4), pl('h2', 'home', 'F', '2', 4, 5), pl('a1', 'away', 'D', '1', 7, -2), fbAwayG]
    s.pucks = [{ id: 'k1', pos: { x: -1.3, y: -4 } }]
    s.actions = [
      { id: 's1', kind: 'skate', playerId: 'h1', speed: 'normal', path: [{ x: 3, y: -4 }] },
      { id: 'p1', kind: 'pass', playerId: 'h1', toPlayerId: 'h2' },
      { id: 's2', kind: 'skate', playerId: 'h1', speed: 'fast', path: [{ x: 8, y: -5 }, { x: 11, y: -3 }, { x: 12.5, y: -1.5 }] },
      { id: 's3', kind: 'skate', playerId: 'h2', speed: 'normal', path: [{ x: 7, y: 5 }] },
      { id: 'p2', kind: 'pass', playerId: 'h2', toPlayerId: 'h1' },
      { id: 'sh', kind: 'shoot', playerId: 'h1', goal: 'right' },
    ]
    s.notes = '1 spelar till 2 och rusar förbi försvararen. 2 lägger tillbaka bollen i farten och 1 avslutar.'
  } else if (key === 'fb3v2') {
    s.players = [
      pl('h1', 'home', 'F', 'C', -6, 0),
      pl('h2', 'home', 'F', 'V', -7, -6),
      pl('h3', 'home', 'F', 'H', -7, 6),
      pl('a1', 'away', 'D', 'VB', 9, 3),
      pl('a2', 'away', 'D', 'HB', 9, -3),
      fbAwayG,
    ]
    s.pucks = [{ id: 'k1', pos: { x: -5.3, y: 0 } }]
    s.actions = [
      { id: 's1', kind: 'skate', playerId: 'h1', speed: 'fast', path: [{ x: 1, y: 0 }] },
      { id: 'p1', kind: 'pass', playerId: 'h1', toPlayerId: 'h3' },
      { id: 's2', kind: 'skate', playerId: 'h3', speed: 'fast', path: [{ x: 2, y: 7 }, { x: 9, y: 6 }] },
      { id: 's3', kind: 'skate', playerId: 'h2', speed: 'fast', path: [{ x: 3, y: -6 }, { x: 10, y: -3 }, { x: 13, y: -1.5 }] },
    ]
  } else if (key === 'fb5v5') {
    s.players = [
      pl('h1', 'home', 'F', 'C', 2, 0),
      pl('h2', 'home', 'F', 'V', 4, -6),
      pl('h3', 'home', 'F', 'H', 4, 6),
      pl('h4', 'home', 'D', 'VB', -4, -4),
      pl('h5', 'home', 'D', 'HB', -4, 4),
      pl('hg', 'home', 'G', 'G', -FB_GOALIE_X, 0),
      pl('a1', 'away', 'F', 'C', 6, 0),
      pl('a2', 'away', 'F', 'V', 7, 5),
      pl('a3', 'away', 'F', 'H', 7, -5),
      pl('a4', 'away', 'D', 'VB', 11, 3),
      pl('a5', 'away', 'D', 'HB', 11, -3),
      fbAwayG,
    ]
    s.pucks = [{ id: 'k1', pos: { x: 2.7, y: 0 } }]
  } else if (key === 'fbDiamond') {
    s.players = [
      pl('h1', 'home', 'D', 'B', -5, 0),
      pl('h2', 'home', 'F', 'VM', 1, -6),
      pl('h3', 'home', 'F', 'HM', 1, 6),
      pl('h4', 'home', 'F', 'A', 8, 0),
      pl('hg', 'home', 'G', 'G', -FB_GOALIE_X, 0),
      ...fbBoxDefence(),
      fbAwayG,
    ]
    s.pucks = [{ id: 'k1', pos: { x: -4.3, y: 0 } }]
    s.actions = [
      { id: 's1', kind: 'skate', playerId: 'h1', speed: 'normal', path: [{ x: -2, y: 0 }] },
      { id: 'p1', kind: 'pass', playerId: 'h1', toPlayerId: 'h2' },
      { id: 's2', kind: 'skate', playerId: 'h2', speed: 'fast', path: [{ x: 4, y: -7 }, { x: 9, y: -7 }] },
      { id: 'p2', kind: 'pass', playerId: 'h2', toPlayerId: 'h3' },
      { id: 's3', kind: 'skate', playerId: 'h3', speed: 'normal', path: [{ x: 5, y: 6 }, { x: 10, y: 4 }, { x: 13, y: 2 }] },
      { id: 'sh', kind: 'shoot', playerId: 'h3', goal: 'right' },
      { id: 's4', kind: 'skate', playerId: 'h4', speed: 'normal', path: [{ x: 11, y: -1 }, { x: 13.5, y: -2 }] },
    ]
    s.notes =
      'Diamant: en back (B), två mittfältare (VM, HM) och en anfallare (A). Mittfältarna står brett och blir fria mot motståndarnas 2-2 eftersom deras två forwards bara kan täcka mitten. B spelar ut till VM som får fart längs kanten. A drar med sig en back mot främre stolpen och HM kommer in från bortre kanten och avslutar.'
  } else if (key === 'fbBox') {
    s.players = [
      pl('h1', 'home', 'D', 'VB', -5, -4),
      pl('h2', 'home', 'D', 'HB', -5, 4),
      pl('h3', 'home', 'F', 'VF', 3, -6),
      pl('h4', 'home', 'F', 'HF', 3, 6),
      pl('hg', 'home', 'G', 'G', -FB_GOALIE_X, 0),
      ...fbBoxDefence(),
      fbAwayG,
    ]
    s.pucks = [{ id: 'k1', pos: { x: -4.3, y: -4 } }]
    s.actions = [
      { id: 'p1', kind: 'pass', playerId: 'h1', toPlayerId: 'h2' },
      { id: 's1', kind: 'skate', playerId: 'h2', speed: 'normal', path: [{ x: -2, y: 5 }] },
      { id: 'p2', kind: 'pass', playerId: 'h2', toPlayerId: 'h4' },
      { id: 's2', kind: 'skate', playerId: 'h4', speed: 'fast', path: [{ x: 6, y: 7.5 }, { x: 11, y: 7 }] },
      { id: 'p3', kind: 'pass', playerId: 'h4', toPlayerId: 'h3' },
      { id: 's3', kind: 'skate', playerId: 'h3', speed: 'normal', path: [{ x: 7, y: -5 }, { x: 11, y: -2 }, { x: 13, y: -0.5 }] },
      { id: 'sh', kind: 'shoot', playerId: 'h3', goal: 'right' },
    ]
    s.notes =
      'Klassisk 2-2: två backar (VB, HB) och två forwards (VF, HF). Backarna flyttar bollen över planen för att byta sida, HB spelar upp HF längs kanten. HF tar sig in i zonen och VF går mot mål för att ta emot och avsluta.'
  } else if (key === 'fbCoach') {
    s.settings.autonomous = false
    s.settings.durationSec = 9
    s.goals = [{ id: DEFAULT_GOAL_IDS.right, pos: { x: FIELDS.floorball.goalLineX, y: 0 }, angle: Math.PI }]
    s.players = [
      { ...pl('c', 'home', 'C', 'T', COACH_X, -8), heading: Math.PI / 2 },
      { ...pl('g', 'away', 'G', 'G', FB_GOALIE_X, 0), neutral: true },
      pl('h1', 'home', 'F', '1', 0, -5),
      pl('h2', 'home', 'F', '2', 1, 5),
      pl('h3', 'home', 'F', '3', 7, -7),
      pl('h4', 'home', 'F', '4', 8, 7),
      pl('a1', 'away', 'F', '1', 3, -3),
      pl('a2', 'away', 'F', '2', 4, 3),
      pl('a3', 'away', 'D', '3', 11, -3),
      pl('a4', 'away', 'D', '4', 11.5, 2.5),
    ]
    s.pucks = [{ id: 'k1', pos: { x: COACH_X, y: -7.3 } }]
    s.actions = [
      { id: 'c1', kind: 'pass', playerId: 'c', toPlayerId: 'h1' },
      { id: 'c2', kind: 'skate', playerId: 'c', speed: 'normal', path: [{ x: COACH_X, y: -2 }] },
      { id: 'c3', kind: 'pass', playerId: 'c', toPlayerId: 'h2' },
      { id: 'h1a', kind: 'pass', playerId: 'h1', toPlayerId: 'c' },
      { id: 'h1b', kind: 'skate', playerId: 'h1', speed: 'normal', path: [{ x: 5, y: -8 }, { x: 10, y: -8.5 }] },
      { id: 'h1b2', kind: 'skate', playerId: 'h1', speed: 'slow', path: [{ x: 13, y: -6 }, { x: 12, y: -3 }] },
      { id: 'h1b3', kind: 'skate', playerId: 'h1', speed: 'slow', path: [{ x: 9, y: -4 }] },
      { id: 'h2a', kind: 'skate', playerId: 'h2', speed: 'normal', path: [{ x: 0, y: 7 }] },
      { id: 'h2b', kind: 'wait', playerId: 'h2', seconds: 1 },
      { id: 'h2c', kind: 'skate', playerId: 'h2', speed: 'normal', path: [{ x: 5, y: 8 }, { x: 9, y: 7 }] },
      { id: 'h2d', kind: 'pass', playerId: 'h2', toPlayerId: 'a4' },
      { id: 'h3a', kind: 'skate', playerId: 'h3', speed: 'slow', path: [{ x: 11, y: -5 }, { x: 14, y: -2 }] },
      { id: 'h3a2', kind: 'skate', playerId: 'h3', speed: 'slow', path: [{ x: 12, y: -4.5 }] },
      { id: 'h4a', kind: 'skate', playerId: 'h4', speed: 'slow', path: [{ x: 13, y: 8 }, { x: 15, y: 5.5 }] },
      { id: 'h4a2', kind: 'skate', playerId: 'h4', speed: 'slow', path: [{ x: 13, y: 7 }] },
      { id: 'a1a', kind: 'mark', playerId: 'a1', targetId: 'h1' },
      { id: 'a2a', kind: 'mark', playerId: 'a2', targetId: 'h2' },
      { id: 'a3a', kind: 'mark', playerId: 'a3', targetId: 'h3' },
      { id: 'a4a', kind: 'skate', playerId: 'a4', speed: 'slow', path: [{ x: 11, y: 3.5 }] },
    ]
    s.rounds = [
      {
        id: 'r2',
        startT: 5,
        homeAttacks: 'left',
        actions: [
          { id: 'a4b', kind: 'pass', playerId: 'a4', toPlayerId: 'c' },
          { id: 'a4c', kind: 'skate', playerId: 'a4', speed: 'normal', path: [{ x: 12, y: 6 }, { x: 14, y: 7.5 }] },
          { id: 'a4c2', kind: 'skate', playerId: 'a4', speed: 'slow', path: [{ x: 11, y: 7 }, { x: 13, y: 4 }] },
          { id: 'a4c3', kind: 'skate', playerId: 'a4', speed: 'slow', path: [{ x: 15, y: 6 }] },
          { id: 'c3b', kind: 'wait', playerId: 'c', seconds: 3, untilPuck: true },
          { id: 'c4', kind: 'skate', playerId: 'c', speed: 'normal', path: [{ x: COACH_X, y: 4 }] },
          { id: 'c5', kind: 'pass', playerId: 'c', toPlayerId: 'a2' },
          { id: 'a2b', kind: 'skate', playerId: 'a2', speed: 'fast', path: [{ x: 1, y: 7 }] },
          { id: 'a2c', kind: 'wait', playerId: 'a2', seconds: 1 },
          { id: 'a2d', kind: 'skate', playerId: 'a2', speed: 'normal', path: [{ x: 5, y: 6.5 }, { x: 9, y: 6 }] },
          { id: 'a2e', kind: 'pass', playerId: 'a2', toPlayerId: 'h1' },
          { id: 'a1b', kind: 'skate', playerId: 'a1', speed: 'slow', path: [{ x: 7, y: -9 }, { x: 5, y: -7.5 }] },
          { id: 'a1b2', kind: 'skate', playerId: 'a1', speed: 'normal', path: [{ x: 10, y: -9.3 }, { x: 13, y: -7 }] },
          { id: 'a1b3', kind: 'skate', playerId: 'a1', speed: 'slow', path: [{ x: 11, y: -4 }, { x: 13, y: -2 }] },
          { id: 'a3b', kind: 'skate', playerId: 'a3', speed: 'slow', path: [{ x: 9, y: -2 }, { x: 13, y: -1 }] },
          { id: 'a3b2', kind: 'skate', playerId: 'a3', speed: 'slow', path: [{ x: 14, y: -4 }, { x: 11, y: -3 }] },
          { id: 'a3b3', kind: 'skate', playerId: 'a3', speed: 'slow', path: [{ x: 13, y: -1 }, { x: 15, y: -3 }] },
          { id: 'a3b4', kind: 'skate', playerId: 'a3', speed: 'slow', path: [{ x: 12, y: -4.5 }] },
          { id: 'h2e', kind: 'mark', playerId: 'h2', targetId: 'a2' },
          { id: 'h3b', kind: 'mark', playerId: 'h3', targetId: 'a3' },
          { id: 'h4b', kind: 'mark', playerId: 'h4', targetId: 'a4' },
          { id: 'h1c', kind: 'skate', playerId: 'h1', speed: 'normal', path: [{ x: 10, y: -3 }, { x: 11, y: 1 }] },
        ],
      },
      {
        id: 'r3',
        startT: 12.6,
        homeAttacks: 'right',
        actions: [
          { id: 'h1d', kind: 'pass', playerId: 'h1', toPlayerId: 'c' },
          { id: 'h1e', kind: 'skate', playerId: 'h1', speed: 'fast', path: [{ x: 0, y: -6 }] },
          { id: 'h1f', kind: 'wait', playerId: 'h1', seconds: 0.5 },
          { id: 'h1g', kind: 'skate', playerId: 'h1', speed: 'normal', path: [{ x: 6, y: -8.5 }, { x: 11, y: -8.5 }] },
          { id: 'h1h', kind: 'pass', playerId: 'h1', toPlayerId: 'h4' },
          { id: 'c5b', kind: 'wait', playerId: 'c', seconds: 3, untilPuck: true },
          { id: 'c6', kind: 'skate', playerId: 'c', speed: 'normal', path: [{ x: COACH_X, y: -3 }] },
          { id: 'c7', kind: 'pass', playerId: 'c', toPlayerId: 'h1' },
          { id: 'h2f', kind: 'skate', playerId: 'h2', speed: 'normal', path: [{ x: 8, y: 8 }, { x: 12, y: 8 }] },
          { id: 'h2g', kind: 'skate', playerId: 'h2', speed: 'slow', path: [{ x: 9, y: 6 }, { x: 7, y: 7.5 }] },
          { id: 'h2h', kind: 'skate', playerId: 'h2', speed: 'slow', path: [{ x: 11, y: 8.5 }, { x: 14, y: 7 }] },
          { id: 'h2i', kind: 'skate', playerId: 'h2', speed: 'slow', path: [{ x: 12, y: 8 }] },
          { id: 'h3c', kind: 'skate', playerId: 'h3', speed: 'normal', path: [{ x: 7, y: -3 }] },
          { id: 'h3d', kind: 'skate', playerId: 'h3', speed: 'slow', path: [{ x: 9, y: -1 }, { x: 6, y: -4 }] },
          { id: 'h3e', kind: 'skate', playerId: 'h3', speed: 'slow', path: [{ x: 8, y: -2 }, { x: 10, y: -4 }] },
          { id: 'h4c', kind: 'skate', playerId: 'h4', speed: 'normal', path: [{ x: 5, y: 2 }] },
          { id: 'h4d', kind: 'skate', playerId: 'h4', speed: 'slow', path: [{ x: 3, y: 4 }, { x: 5, y: 1 }] },
          { id: 'h4d2', kind: 'wait', playerId: 'h4', seconds: 2.1 },
          { id: 'h4e', kind: 'skate', playerId: 'h4', speed: 'fast', path: [{ x: 10, y: 2 }, { x: 13.5, y: 0.5 }] },
          { id: 'h4f', kind: 'shoot', playerId: 'h4', goal: 'right' },
          { id: 'a1c', kind: 'mark', playerId: 'a1', targetId: 'h1' },
          { id: 'a2f', kind: 'mark', playerId: 'a2', targetId: 'h3' },
          { id: 'a3c', kind: 'mark', playerId: 'a3', targetId: 'h1' },
          { id: 'a4d', kind: 'mark', playerId: 'a4', targetId: 'h2' },
        ],
      },
    ]
    s.notes =
      'Fyra mot fyra mot ett mål. Målvakten (grå) räddar för båda lagen. Tränaren (T) står en bit bakom mittlinjen och spelar in bollen. Laget som vinner bollen passar först till tränaren och får sedan tillbaka den och anfaller. Bryter försvararna måste de också gå via tränaren innan de får anfalla. Anfall 1: Lag A tappar bollen när 4:an bryter. Anfall 2: Lag B anfaller och Lag A:s 1:a bryter. Anfall 3: Lag A:s 4:a smyger in framför mål medan backarna tittar på bollen och glömmer att vrida på huvudet, och gör mål.'
  } else if (key === 'slalom') {
    s.players = [pl('h1', 'home', 'F', '9', -6, 0), awayG]
    s.pucks = [{ id: 'k1', pos: { x: -5.3, y: 0 } }]
    s.cones = [-1, 5, 11].map((x, i) => ({ id: `c${i + 1}`, pos: { x, y: 0 } }))
    s.actions = [
      { id: 'a1', kind: 'skate', playerId: 'h1', speed: 'normal', path: [{ x: -1, y: 1.8 }, { x: 5, y: -1.8 }, { x: 11, y: 1.8 }, { x: 17, y: 0 }] },
      { id: 'a2', kind: 'shoot', playerId: 'h1', goal: 'right' },
    ]
  }
  return s
}
