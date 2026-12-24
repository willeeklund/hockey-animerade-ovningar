import * as THREE from 'three'
import { FLOORBALL_GOALIE_BOXES } from '../engine/netView'
import { clampToField, fieldOf, goalsOf, TEAM_COLORS, teamColorOf, type Field } from '../model/rink'
import type { Goal, Player, Scenario, Team } from '../model/types'
import { buildArena, buildDivider, buildGoal, buildLights, to3 } from './arena'
import { buildCone, buildGoalie, buildPuck, buildSkater, type Figure, type Kit } from './figures'
import { buildFloorballGoal, buildHall, type Hall } from './hall'
import { buildBall, buildKidGoalie, buildKidPlayer } from './kids'

const NEUTRAL = '#9ca3af'
const COACH = '#334155'

export interface Level {
  group: THREE.Group
  figs: Map<string, Figure>
  pucks: Map<string, THREE.Object3D>
  virtualGoalie: Map<Team, Figure>
  goals: Goal[]
  sun: THREE.DirectionalLight
  fb: boolean
  hall: Hall | null
  shotPuck: THREE.Object3D
}

export const SPORT = {
  hockey: { shooterEye: 0.75, goalieEye: 1.3, stickOffset: 0.72, reach: 0.9, boxes: undefined, puck: 'pucken', poke: 'Målvakten går rakt på skytten och petar efter pucken!', pokeBanner: 'PETADE BORT DEN! 🏒', deke: 'Målvakten står långt ute – skytten åker runt honom!' },
  floorball: { shooterEye: 1.0, goalieEye: 0.9, stickOffset: 0.6, reach: 0.78, boxes: FLOORBALL_GOALIE_BOXES, puck: 'bollen', poke: 'Målvakten kastar sig mot skytten och tar bollen!', pokeBanner: 'MÅLVAKTEN TOG DEN! 🧤', deke: 'Målvakten står långt ute – skytten springer runt!' },
}
export const sportOf = (L: Level | null | undefined) => (L?.fb ? SPORT.floorball : SPORT.hockey)

const BODY_CLEARANCE = 0.3
const BLADE_CLEARANCE = 0.06

export function insideBoards(field: Field, x: number, y: number, h: number, reach: number) {
  let pos = clampToField(field, { x, y }, BODY_CLEARANCE).pos
  for (let i = 0; i < 3 && reach > 0; i++) {
    for (const a of [-0.35, 0, 0.35]) {
      const tip = { x: pos.x + Math.cos(h + a) * reach, y: pos.y + Math.sin(h + a) * reach }
      const c = clampToField(field, tip, BLADE_CLEARANCE).pos
      pos = { x: pos.x + c.x - tip.x, y: pos.y + c.y - tip.y }
    }
  }
  return clampToField(field, pos, BODY_CLEARANCE).pos
}

const kitOf = (s: Scenario, p: Pick<Player, 'team' | 'neutral' | 'role'>): Kit => {
  if (p.role === 'C') return { jersey: COACH, ink: '#fff' }
  if (p.neutral) return { jersey: NEUTRAL, ink: '#111' }
  const c = TEAM_COLORS[teamColorOf(s.settings, p.team)]
  return { jersey: c.fill, ink: c.ink }
}

export type Crests = Partial<Record<Team, string>>

export interface Gear {
  stick?: string
  mask?: string
}

export function buildLevel(s: Scenario, maxAniso: number, gear: Gear = {}, crests: Crests = {}): Level {
  const field = fieldOf(s.settings)
  const fb = field.layout === 'floorball'
  const group = new THREE.Group()
  const colors = (['home', 'away'] as Team[]).map((t) => TEAM_COLORS[teamColorOf(s.settings, t)].fill)
  let hall: Hall | null = null
  let sun: THREE.DirectionalLight
  if (fb) {
    hall = buildHall(field, colors, maxAniso)
    group.add(hall.group)
    sun = hall.sun
  } else {
    group.add(buildArena(field, colors, maxAniso))
    sun = buildLights(group, field)
  }
  const goals = goalsOf(s)
  for (const g of goals) group.add(fb ? buildFloorballGoal(g) : buildGoal(g, true))
  for (const d of s.dividers ?? []) group.add(buildDivider(d))
  for (const c of s.cones ?? []) {
    const m = buildCone()
    m.position.copy(to3(c.pos.x, c.pos.y))
    group.add(m)
  }
  const figs = new Map<string, Figure>()
  for (const p of s.players) {
    const kit = { ...kitOf(s, p), crest: p.role === 'C' || p.neutral ? undefined : crests[p.team], ...(p.team === 'home' ? gear : {}) }
    const seed = `${s.name}|${p.id}|${p.label}`
    const f = fb
      ? p.role === 'G'
        ? buildKidGoalie(seed, p.label, kit)
        : buildKidPlayer(seed, p.label, kit, { coach: p.role === 'C' })
      : p.role === 'G'
        ? buildGoalie(p.label, kit)
        : buildSkater(p.label, kit, { coach: p.role === 'C' })
    f.root.traverse((o) => (o.castShadow = o instanceof THREE.Mesh && o.castShadow))
    figs.set(p.id, f)
    group.add(f.root)
  }
  const virtualGoalie = new Map<Team, Figure>()
  for (const t of ['home', 'away'] as Team[]) {
    const f = fb ? buildKidGoalie(`${s.name}|virtual|${t}`, '1', kitOf(s, { team: t, role: 'G' })) : buildGoalie('', kitOf(s, { team: t, role: 'G' }))
    f.root.visible = false
    virtualGoalie.set(t, f)
    group.add(f.root)
  }
  const pucks = new Map<string, THREE.Object3D>()
  for (const k of s.pucks) {
    const m = fb ? buildBall() : buildPuck()
    pucks.set(k.id, m)
    group.add(m)
  }
  const shotPuck = fb ? buildBall() : buildPuck()
  shotPuck.visible = false
  group.add(shotPuck)
  return { group, figs, pucks, virtualGoalie, goals, sun, fb, hall, shotPuck }
}

export function disposeTree(o: THREE.Object3D) {
  o.traverse((x) => {
    if (x instanceof THREE.Mesh) {
      x.geometry.dispose()
      const ms = Array.isArray(x.material) ? x.material : [x.material]
      ms.forEach((m) => {
        if ((m as THREE.MeshStandardMaterial).map && !(m as THREE.MeshStandardMaterial).map!.userData.shared) (m as THREE.MeshStandardMaterial).map!.dispose()
      })
    }
  })
}

export function setupRenderer(renderer: THREE.WebGLRenderer) {
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
}

export function iceAtmosphere(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
  scene.environment = null
  scene.background = new THREE.Color('#0b1220')
  scene.fog = new THREE.Fog('#0b1220', 60, 140)
  renderer.toneMappingExposure = 1.05
}

export function fitShadow(level: Level, field: Field) {
  const s = Math.max(field.halfLength, field.halfWidth) + 2
  Object.assign(level.sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s })
  level.sun.shadow.camera.updateProjectionMatrix()
}
