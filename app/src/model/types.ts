export type Vec = { x: number; y: number }

export type Team = 'home' | 'away'
export type Role = 'F' | 'D' | 'G' | 'C'
export type Side = 'left' | 'right'
export type SpeedKey = 'slow' | 'normal' | 'fast'
export type Layout = 'full' | 'zone' | 'floorball' | 'corner' | 'neutral'
export type TeamColor = 'red' | 'blue' | 'green' | 'black' | 'yellow' | 'white'

export interface Player {
  id: string
  team: Team
  role: Role
  label: string
  pos: Vec
  heading: number
  idle?: boolean
  neutral?: boolean
  support?: boolean
}

export interface Puck {
  id: string
  pos: Vec
  spare?: boolean
}

export interface Cone {
  id: string
  pos: Vec
}

export interface Goal {
  id: string
  pos: Vec
  angle: number
}

export interface Label {
  id: string
  pos: Vec
  text: string
  size?: number
}

export interface Divider {
  id: string
  pos: Vec
  angle: number
}

export type Action =
  | { id: string; kind: 'skate'; playerId: string; path: Vec[]; speed: SpeedKey; backward?: boolean; contested?: boolean }
  | { id: string; kind: 'pass'; playerId: string; toPlayerId: string; lift?: boolean }
  | { id: string; kind: 'shoot'; playerId: string; goal: Side; goalId?: string; aim?: number }
  | { id: string; kind: 'wait'; playerId: string; seconds: number; untilPuck?: boolean }
  | { id: string; kind: 'play'; playerId: string; seconds: number; keepPuck?: boolean }
  | { id: string; kind: 'drop'; playerId: string }
  | { id: string; kind: 'mark'; playerId: string; targetId: string }
  | { id: string; kind: 'poke'; playerId: string; targetId: string; awayFrom?: Vec; speed?: SpeedKey }

export interface Round {
  id: string
  startT: number
  actions: Action[]
  homeAttacks?: Side
}

export interface ScenarioSettings {
  durationSec: number
  seed: number
  autonomous: boolean
  homeAttacks: Side
  layout?: Layout
  offside?: boolean
  area?: { x0: number; y0: number; x1: number; y1: number }
  mirror?: boolean
  colors?: Partial<Record<Team, TeamColor>>
}

export interface Scenario {
  id: string
  name: string
  updatedAt: string
  players: Player[]
  pucks: Puck[]
  cones?: Cone[]
  dividers?: Divider[]
  goals?: Goal[]
  labels?: Label[]
  actions: Action[]
  rounds?: Round[]
  focusId?: string
  notes?: string
  settings: ScenarioSettings
}

export interface TrainingPass {
  name: string
  notes?: string
  scenarios: Scenario[]
}

export type StationArea = 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight' | 'leftZone' | 'rightZone' | 'neutral' | 'full'

export interface StationPlacement {
  station: string
  exercise: string
  area: StationArea
  mirror?: boolean
  offset?: Vec
  label?: Vec
}

export interface ExerciseRef {
  ref: string
  id?: string
  mirror?: boolean
  name?: string
  notes?: string
}

export interface TrainingPassFile {
  name: string
  notes?: string
  stations?: StationPlacement[]
  scenarios: (Scenario | ExerciseRef)[]
}

export interface FramePlayer {
  x: number
  y: number
  h: number
  q?: 1
}

export interface FramePuck {
  x: number
  y: number
  c: string | null
  s?: 1
}

export interface Frame {
  t: number
  players: Record<string, FramePlayer>
  pucks: Record<string, FramePuck>
}

export type SimEventKind = 'pass' | 'shot' | 'goal' | 'save' | 'rebound' | 'steal' | 'pickup' | 'offside'

export interface SimEvent {
  t: number
  kind: SimEventKind
  playerId?: string
}
