import type { Goal, Layout, Scenario, Side, Team, TeamColor, Vec, ScenarioSettings } from './types'

export const RINK = {
  halfLength: 30,
  halfWidth: 15,
  cornerR: 8.5,
  goalLineX: 26,
  blueLineX: 7.5,
  faceoffR: 4.5,
  creaseR: 1.83,
  goalHalfWidth: 0.915,
  goalDepth: 1.12,
  endDotX: 20,
  endDotY: 7,
  neutralDotX: 6,
  neutralDotY: 7,
  zoneDepth: 20.5,
  endToGoalLine: 4,
  endToDot: 10,
  neutralDepth: 17.5,
}

export const FLOORBALL = { centerR: 3, cornerR: 1, goalLineX: 16.5 }

export const DIVIDER = { length: 2, thickness: 0.2 }

export interface Field {
  layout: Layout
  halfLength: number
  halfWidth: number
  cornerTop: number
  cornerBottom: number
  goalLineX: number
  blueLineX: number | null
  goalY: number
  squareLeft?: boolean
  open?: ('top' | 'left' | 'right')[]
}

export const FIELDS: Record<Layout, Field> = {
  full: { layout: 'full', halfLength: 30, halfWidth: 15, cornerTop: RINK.cornerR, cornerBottom: RINK.cornerR, goalLineX: RINK.goalLineX, blueLineX: RINK.blueLineX, goalY: 0 },
  floorball: { layout: 'floorball', halfLength: 20, halfWidth: 10, cornerTop: FLOORBALL.cornerR, cornerBottom: FLOORBALL.cornerR, goalLineX: FLOORBALL.goalLineX, blueLineX: null, goalY: 0 },
  zone: { layout: 'zone', halfLength: 15, halfWidth: RINK.zoneDepth / 2, cornerTop: 0, cornerBottom: RINK.cornerR, goalLineX: 12, blueLineX: null, goalY: RINK.zoneDepth / 2 - RINK.endToDot, open: ['top'] },
  corner: { layout: 'corner', halfLength: 7.5, halfWidth: RINK.zoneDepth / 2, cornerTop: 0, cornerBottom: RINK.cornerR, goalLineX: 4, blueLineX: null, goalY: RINK.zoneDepth / 2 - RINK.endToGoalLine, squareLeft: true, open: ['top', 'left'] },
  neutral: { layout: 'neutral', halfLength: RINK.neutralDepth / 2, halfWidth: 15, cornerTop: 0, cornerBottom: 0, goalLineX: 6, blueLineX: RINK.neutralDepth / 2, goalY: 0, open: ['left', 'right'] },
}

export const TEAM_COLORS: Record<TeamColor, { label: string; fill: string; ink: string }> = {
  red: { label: 'Röd', fill: '#d62828', ink: '#fff' },
  blue: { label: 'Blå', fill: '#1d4ed8', ink: '#fff' },
  green: { label: 'Grön', fill: '#15803d', ink: '#fff' },
  black: { label: 'Svart', fill: '#111827', ink: '#fff' },
  yellow: { label: 'Gul', fill: '#eab308', ink: '#111' },
  white: { label: 'Vit', fill: '#f8fafc', ink: '#111' },
}

export const DEFAULT_TEAM_COLOR: Record<Team, TeamColor> = { home: 'red', away: 'blue' }

export const teamColorOf = (settings: Pick<ScenarioSettings, 'colors'>, team: Team) => settings.colors?.[team] ?? DEFAULT_TEAM_COLOR[team]

export const fieldOf = (settings: Pick<ScenarioSettings, 'layout'>) => FIELDS[settings.layout ?? 'full']

export function goalCenter(f: Field, side: Side): Vec {
  return { x: side === 'left' ? -f.goalLineX : f.goalLineX, y: f.goalY }
}

export const DEFAULT_GOAL_IDS: Record<Side, string> = { left: 'goal-left', right: 'goal-right' }

export const cornerCornerR = (f: Field, p: Vec) => (p.y < 0 ? f.cornerTop : f.squareLeft && p.x < 0 ? 0 : f.cornerBottom)

export function defaultGoals(f: Field): Goal[] {
  if (f.layout === 'neutral') return []
  if (f.layout === 'corner') return [{ id: DEFAULT_GOAL_IDS.left, pos: { x: -f.goalLineX, y: f.goalY }, angle: -Math.PI / 2 }]
  return [
    { id: DEFAULT_GOAL_IDS.left, pos: goalCenter(f, 'left'), angle: 0 },
    { id: DEFAULT_GOAL_IDS.right, pos: goalCenter(f, 'right'), angle: Math.PI },
  ]
}

export const goalsOf = (s: Pick<Scenario, 'goals' | 'settings'>) => s.goals ?? defaultGoals(fieldOf(s.settings))

export const goalNormal = (g: Goal): Vec => ({ x: Math.cos(g.angle), y: Math.sin(g.angle) })

export const goalAcross = (g: Goal): Vec => ({ x: -Math.sin(g.angle), y: Math.cos(g.angle) })

export const goalPoint = (g: Goal, lat: number): Vec => ({ x: g.pos.x + goalAcross(g).x * lat, y: g.pos.y + goalAcross(g).y * lat })

export function goalSide(g: Goal): Side {
  const nx = Math.cos(g.angle)
  if (Math.abs(nx) > 0.5) return nx > 0 ? 'left' : 'right'
  return g.pos.x < 0 ? 'left' : 'right'
}

export function nearestGoal(goals: Goal[], p: Vec, side?: Side): Goal | undefined {
  let best: Goal | undefined
  let bestD = Infinity
  for (const g of goals) {
    if (side && goalSide(g) !== side) continue
    const d = Math.hypot(g.pos.x - p.x, g.pos.y - p.y)
    if (d < bestD) {
      bestD = d
      best = g
    }
  }
  return best
}

export function attackSide(team: Team, settings: ScenarioSettings): Side {
  const home = settings.homeAttacks
  if (team === 'home') return home
  return home === 'left' ? 'right' : 'left'
}

export function defendSide(team: Team, settings: ScenarioSettings): Side {
  return attackSide(team, settings) === 'left' ? 'right' : 'left'
}

export function clampToField(f: Field, p: Vec, margin: number): { pos: Vec; normal: Vec | null } {
  const hx = f.halfLength - margin
  const hy = f.halfWidth - margin
  const r = cornerCornerR(f, p) - margin
  const ax = Math.abs(p.x)
  const ay = Math.abs(p.y)
  if (r > 0 && ax > hx - r && ay > hy - r) {
    const c = { x: Math.sign(p.x) * (hx - r), y: Math.sign(p.y) * (hy - r) }
    const dx = p.x - c.x
    const dy = p.y - c.y
    const d = Math.hypot(dx, dy)
    if (d > r) {
      const n = { x: dx / d, y: dy / d }
      return { pos: { x: c.x + n.x * r, y: c.y + n.y * r }, normal: n }
    }
    return { pos: p, normal: null }
  }
  const nx = ax > hx ? Math.sign(p.x) : 0
  const ny = ay > hy ? Math.sign(p.y) : 0
  if (!nx && !ny) return { pos: p, normal: null }
  const l = Math.hypot(nx, ny)
  return { pos: { x: nx ? nx * hx : p.x, y: ny ? ny * hy : p.y }, normal: { x: nx / l, y: ny / l } }
}
