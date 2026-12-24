import * as THREE from 'three'
import { GOAL_HEIGHT } from '../engine/netView'
import { distToSegment } from '../engine/vec'
import { clampToField, fieldOf, goalAcross, goalNormal, RINK } from '../model/rink'
import type { Frame, Scenario, SimEvent, Vec } from '../model/types'
import { AIM_LIMIT, attackedGoal, matchFrame, puckHeight, roundSpot, slotOf, type Choice, type LiveMatch } from '../game/liveMatch'
import type { Show } from '../game/roles/role'
import type { Reaction } from '../view3d/figures'
import { buildLevel, disposeTree, fitShadow, iceAtmosphere, insideBoards, setupRenderer, sportOf, type Crests, type Gear, type Level } from '../view3d/level'

export type Quality = 'full' | 'light'
export type Pick = Choice | { kind: 'aim' } | { kind: 'back' }

export interface HiddenMate {
  id: string
  label: string
  side: 'left' | 'right'
}

export type View = 'above' | 'player'

const TOUCH = navigator.maxTouchPoints > 0
const PHONE = TOUCH && Math.min(screen.width, screen.height) < 500
export const START_QUALITY: Quality = TOUCH && !PHONE ? 'light' : 'full'
const PIXEL_RATIO: Record<Quality, number> = PHONE ? { full: 2, light: 1.5 } : TOUCH ? { full: 1.25, light: 1 } : { full: 2, light: 1 }
const SAFE_PIXEL_RATIO = 1
const BLOB_SIZE = 1.5

const CAM = { el: 0.7, fov: 50, min: 11, max: 27, maxSmall: 20, maxChoice: 31 }
const SMALL_SCREEN = 500
const PUCK_SCALE = 1.7
const PLAYER_CAM = { back: 4.6, up: 2.7, ahead: 7, fov: 62, turn: 2.6 }
const HEAD_CAM = { up: 1.62, forward: 0.25, fov: 62, pitchMax: 0.6 }
const AIM_CAM = { back: 6.5, up: 4.2, fov: 40, min: 5.2, max: 24, behind: 4 }
const FRAME = { side: 0.84, top: 0.6, bottom: 0.84 }
const SEEN = { goal: 18, play: 9, mate: 30, near: 22, rival: 8, back: 5 }
const PLAYER_HEIGHT = 1.8
const GOALIE_TOP = 1.9
const SHOOTER_CAM = { back: 1.1, up: 1.15, width: 3.4 }
const GOALIE_CAM = { back: 5.5, up: 5.2, ahead: 5, fov: 58 }
const GOALIE_ROOM = 4
const REPLAY_CAM = { back: 3.4, up: 2.5, fov: 55 }
const REPLAY_SPEED = 0.5
const REPLAY_SECONDS = 2.6
const REPLAY_TAIL = 0.5
const MATE_TAP = 45
const MATE_TAP_WIDE = 85
const GLANCE = { reach: 1, speed: 1.5 }
const GOAL_TAP = 26
const EDGE = 20

interface Moment {
  frame: Frame
  height: number
  at: number
}

export type Clip = Moment[]

function blobShadows(count: number) {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  const fade = g.createRadialGradient(32, 32, 4, 32, 32, 32)
  fade.addColorStop(0, 'rgba(11,18,32,0.5)')
  fade.addColorStop(1, 'rgba(11,18,32,0)')
  g.fillStyle = fade
  g.fillRect(0, 0, 64, 64)
  const geometry = new THREE.PlaneGeometry(BLOB_SIZE, BLOB_SIZE).rotateX(-Math.PI / 2)
  const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }), count)
  mesh.frustumCulled = false
  return mesh
}

const onIceMesh = (geometry: THREE.BufferGeometry, color: string, opacity: number) => {
  const mesh = new THREE.Mesh(geometry.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false }))
  mesh.position.y = 0.02
  mesh.visible = false
  return mesh
}

export class GameStage {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private cam = new THREE.PerspectiveCamera(CAM.fov, 1, 0.05, 400)
  private level: Level
  private look = new THREE.Vector3()
  private wantEye = new THREE.Vector3()
  private wantLook = new THREE.Vector3()
  private target: THREE.Mesh
  private head = { yaw: 0, pitch: 0, used: false, held: false }
  private match: LiveMatch
  private finger: { x: number; y: number } | null = null
  private mark = onIceMesh(new THREE.RingGeometry(0.7, 1.25, 40), '#4ade80', 0.95)
  private slot: THREE.Mesh
  private middle: THREE.Mesh
  private showing: { what: Show; since: number } = { what: null, since: 0 }
  private past: Clip = []
  private clock = 0
  private replay: { clip: Clip; t: number } | null = null
  private size = { w: 1, h: 1 }
  private quality: Quality = START_QUALITY
  private blobs: THREE.InstancedMesh
  private blobAt = new THREE.Matrix4()
  private safe = false
  private view: View = 'above'
  private followed: string | null = null
  private facing = new THREE.Vector2(1, 0)

  constructor(canvas: HTMLCanvasElement, match: LiveMatch, cast: Scenario, onLost: () => void, gear: Gear = {}, crests: Crests = {}) {
    this.match = match
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
    setupRenderer(this.renderer)
    canvas.addEventListener('webglcontextlost', () => {
      this.safe = true
      onLost()
    })
    canvas.addEventListener('webglcontextrestored', () => this.setQuality(this.quality))
    iceAtmosphere(this.scene, this.renderer)
    this.level = buildLevel(cast, this.renderer.capabilities.getMaxAnisotropy(), gear, crests)
    fitShadow(this.level, fieldOf(match.scenario.settings))
    this.scene.add(this.level.group)
    this.blobs = blobShadows(cast.players.length)
    this.scene.add(this.blobs)
    const goal = attackedGoal(match).pos
    this.target = new THREE.Mesh(
      new THREE.PlaneGeometry(RINK.goalHalfWidth * 2, GOAL_HEIGHT),
      new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.4, depthWrite: false, depthTest: false, toneMapped: false, fog: false, side: THREE.DoubleSide }),
    )
    this.target.renderOrder = 3
    this.target.position.set(goal.x - Math.sign(goal.x) * 0.05, GOAL_HEIGHT / 2, goal.y)
    this.target.rotation.y = Math.PI / 2
    this.target.visible = false
    this.scene.add(this.target)
    const slot = slotOf(match, match.rules.control === 'attack' ? 'home' : 'away')
    this.slot = onIceMesh(new THREE.PlaneGeometry(slot.depth, slot.width), '#fde047', 0.35)
    this.middle = onIceMesh(new THREE.PlaneGeometry(slot.depth * 1.6, 0.22), '#f97316', 0.9)
    for (const mesh of [this.slot, this.middle]) Object.assign(mesh.position, { x: slot.center.x, z: slot.center.y })
    this.scene.add(this.slot, this.middle, this.mark)
    this.cam.position.set(0, 20, 24)
  }

  setView(v: View) {
    this.view = v
  }

  setQuality(q: Quality) {
    this.quality = q
    this.level.sun.castShadow = q === 'full'
    this.blobs.visible = q === 'light'
    this.resize(this.size.w, this.size.h)
  }

  resize(w: number, h: number) {
    this.size = { w: Math.max(1, w), h: Math.max(1, h) }
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.safe ? SAFE_PIXEL_RATIO : PIXEL_RATIO[this.quality]))
    this.renderer.setSize(this.size.w, this.size.h, false)
    this.cam.aspect = this.size.w / this.size.h
    this.cam.updateProjectionMatrix()
  }

  lookAround(dx: number, dy: number) {
    const perPixel = ((this.cam.fov * Math.PI) / 180 / this.size.h) * 1.2
    this.head.yaw += dx * perPixel
    this.head.pitch = THREE.MathUtils.clamp(this.head.pitch - dy * perPixel, -HEAD_CAM.pitchMax, HEAD_CAM.pitchMax)
    this.head.used = true
    this.head.held = true
  }

  releaseHead() {
    this.head.held = false
  }

  hover(at: { x: number; y: number } | null) {
    this.finger = at
  }

  show(what: Show) {
    if (this.showing.what === 'look' && what !== 'look') this.lookAhead()
    this.showing = { what, since: performance.now() }
  }

  lookAhead() {
    this.head = { yaw: 0, pitch: 0, used: false, held: false }
  }

  clip(): Clip {
    const from = this.clock - REPLAY_SECONDS - REPLAY_TAIL
    return this.past.filter((q) => q.at >= from)
  }

  play(clip: Clip) {
    if (clip.length > 2) this.replay = { clip, t: clip[0].at }
  }

  stopReplay() {
    this.replay = null
  }

  get replaying() {
    return !!this.replay
  }

  forget() {
    this.past = []
  }

  private record(dt: number) {
    this.clock += dt
    this.past.push({ frame: matchFrame(this.match), height: puckHeight(this.match), at: this.clock })
    while (this.past.length && this.past[0].at < this.clock - 5) this.past.shift()
  }

  private replayCamera(puck: Vec) {
    const goal = attackedGoal(this.match)
    const n = goalNormal(goal)
    const a = goalAcross(goal)
    this.wantEye.set(goal.pos.x - n.x * REPLAY_CAM.back + a.x * 1.2, REPLAY_CAM.up, goal.pos.y - n.y * REPLAY_CAM.back + a.y * 1.2)
    this.wantLook.set((puck.x + goal.pos.x) / 2 + n.x, 0.6, (puck.y + goal.pos.y) / 2)
  }

  private goalieCamera(puck: Vec) {
    const goal = attackedGoal(this.match, 'away')
    const n = goalNormal(goal)
    this.wantEye.set(goal.pos.x - n.x * GOALIE_CAM.back, GOALIE_CAM.up, goal.pos.y * 0.5 + puck.y * -0.1)
    this.wantLook.set(goal.pos.x + n.x * GOALIE_CAM.ahead, 0, puck.y * 0.35)
  }

  private headCamera(playerId: string) {
    const at = this.level.figs.get(playerId)!.root.position
    const goal = attackedGoal(this.match).pos
    const to = new THREE.Vector2(goal.x - at.x, goal.y - at.z).normalize()
    this.wantEye.set(at.x + to.x * HEAD_CAM.forward, HEAD_CAM.up, at.z + to.y * HEAD_CAM.forward)
    this.wantLook.set(at.x + to.x * 10, 1, at.z + to.y * 10)
  }

  private toScreen(x: number, y: number, h: number) {
    const v = new THREE.Vector3(x, h, y).project(this.cam)
    return { x: ((v.x + 1) / 2) * this.size.w, y: ((1 - v.y) / 2) * this.size.h, front: v.z < 1 }
  }

  private goalBox() {
    const goal = attackedGoal(this.match)
    const a = goalAcross(goal)
    const posts = [-1, 1].flatMap((side) => [0, GOAL_HEIGHT].map((h) => this.toScreen(goal.pos.x + a.x * side * RINK.goalHalfWidth, goal.pos.y + a.y * side * RINK.goalHalfWidth, h)))
    const xs = posts.map((p) => p.x)
    const ys = posts.map((p) => p.y)
    return { front: posts.every((p) => p.front), x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }
  }

  private onGoal(x: number, y: number) {
    const b = this.goalBox()
    return b.front && x > b.x0 - GOAL_TAP && x < b.x1 + GOAL_TAP && y > b.y0 - GOAL_TAP && y < b.y1 + GOAL_TAP
  }

  pick(x: number, y: number): Pick | null {
    const choice = this.match.choice
    if (!choice) return null
    const ray = new THREE.Raycaster()
    ray.setFromCamera(new THREE.Vector2((x / this.size.w) * 2 - 1, 1 - (y / this.size.h) * 2), this.cam)
    const onIce = () => {
      const at = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3())
      return at && clampToField(this.match.world.field, { x: at.x, y: at.z }, 1).pos
    }
    if (this.match.rules.control === 'goalie') {
      const at = onIce()
      if (!at) return null
      const goal = attackedGoal(this.match, 'away')
      const n = goalNormal(goal)
      const a = goalAcross(goal)
      const dx = at.x - goal.pos.x
      const dy = at.y - goal.pos.y
      const depth = THREE.MathUtils.clamp(dx * n.x + dy * n.y, 0.4, GOALIE_ROOM)
      const lat = THREE.MathUtils.clamp(dx * a.x + dy * a.y, -GOALIE_ROOM, GOALIE_ROOM)
      return { kind: 'skate', to: { x: goal.pos.x + n.x * depth + a.x * lat, y: goal.pos.y + n.y * depth + a.y * lat } }
    }
    const defending = this.match.rules.control === 'defend'
    if (choice.aiming) {
      if (!this.onGoal(x, y)) return { kind: 'back' }
      const goal = attackedGoal(this.match)
      const n = goalNormal(goal)
      const a = goalAcross(goal)
      const mouth = new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(n.x, 0, n.y), new THREE.Vector3(goal.pos.x, 0, goal.pos.y))
      const at = ray.ray.intersectPlane(mouth, new THREE.Vector3())
      if (!at) return null
      const lat = (at.x - goal.pos.x) * a.x + (at.z - goal.pos.y) * a.y
      return { kind: 'shoot', lat: THREE.MathUtils.clamp(lat, -AIM_LIMIT.lat, AIM_LIMIT.lat), z: THREE.MathUtils.clamp(at.y, AIM_LIMIT.low, AIM_LIMIT.high) }
    }
    let mate: { id: string; d: number } | null = null
    for (const p of this.match.world.players) {
      if (this.match.rules.iceOnly || p.team !== (defending ? 'away' : 'home') || p.role === 'G' || p.id === choice.playerId) continue
      const s = this.toScreen(p.pos.x, p.pos.y, 0)
      const top = this.toScreen(p.pos.x, p.pos.y, PLAYER_HEIGHT)
      const d = distToSegment({ x, y }, s, top)
      if (s.front && (!mate || d < mate.d)) mate = { id: p.id, d }
    }
    if (mate && mate.d < MATE_TAP) return { kind: defending ? 'mark' : 'pass', to: mate.id }
    if (choice.nearGoal && this.onGoal(x, y)) return { kind: 'aim' }
    if (mate && mate.d < MATE_TAP_WIDE) return { kind: defending ? 'mark' : 'pass', to: mate.id }
    const to = onIce()
    return to ? { kind: 'skate', to } : null
  }

  private shooterCamera(puck: Vec) {
    const goal = attackedGoal(this.match).pos
    const dx = goal.x - puck.x
    const dy = goal.y - puck.y
    const d = Math.hypot(dx, dy) || 1
    this.wantEye.set(puck.x - (dx / d) * SHOOTER_CAM.back, SHOOTER_CAM.up, puck.y - (dy / d) * SHOOTER_CAM.back)
    this.wantLook.set(goal.x, 0.55, goal.y)
    return THREE.MathUtils.clamp((2 * Math.atan(SHOOTER_CAM.width / 2 / (d + SHOOTER_CAM.back)) * 180) / Math.PI, 12, 50)
  }

  hiddenMates(): HiddenMate[] {
    const choice = this.match.choice
    if (!choice || choice.aiming || this.match.rules.control !== 'attack') return []
    return this.match.scenario.players.flatMap((p) => {
      const at = this.match.world.players.find((q) => q.id === p.id)?.pos
      if (!at || p.team !== 'home' || p.role === 'G' || p.id === choice.playerId) return []
      const v = new THREE.Vector3(at.x, 0.9, at.y).applyMatrix4(this.cam.matrixWorldInverse)
      const side = v.x < 0 ? ('left' as const) : ('right' as const)
      const s = this.toScreen(at.x, at.y, 0.9)
      const seen = v.z < 0 && s.x > EDGE && s.x < this.size.w - EDGE && s.y > 0 && s.y < this.size.h - EDGE
      return seen ? [] : [{ id: p.id, label: p.label, side }]
    })
  }

  private fit(dir: THREE.Vector3, fov: number, must: THREE.Vector3[], extra: THREE.Vector3[][], min: number, max: number) {
    const f = dir.clone().normalize()
    const r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize()
    const u = new THREE.Vector3().crossVectors(r, f)
    const tan = Math.tan((fov * Math.PI) / 360)
    const side = tan * this.cam.aspect * FRAME.side
    const top = tan * FRAME.top
    const bottom = tan * FRAME.bottom
    const anchor = must[0].dot(f)
    const frame = (points: THREE.Vector3[]) => {
      const edge = (axis: THREE.Vector3, slope: number) => Math.max(...points.map((p) => p.dot(axis) - slope * p.dot(f)))
      const right = edge(r, side)
      const left = -edge(r.clone().negate(), side)
      const high = edge(u, top)
      const low = -edge(u.clone().negate(), bottom)
      const depth = Math.max(min, anchor - Math.min((left - right) / (2 * side), (low - high) / (top + bottom)))
      return { depth, across: (left + right) / 2, up: (high + low + (top - bottom) * (anchor - depth)) / 2 }
    }
    let points = must
    for (const e of extra) if (frame([...points, ...e]).depth <= max) points = [...points, ...e]
    const { depth, across, up } = frame(points)
    this.wantEye
      .copy(f)
      .multiplyScalar(anchor - depth)
      .addScaledVector(r, across)
      .addScaledVector(u, up)
    this.wantLook.copy(this.wantEye).addScaledVector(f, depth)
  }

  private tall(p: Vec) {
    return [new THREE.Vector3(p.x, 0, p.y), new THREE.Vector3(p.x, PLAYER_HEIGHT, p.y)]
  }

  private mouth(goal: Vec) {
    return [-1, 1].flatMap((s) => [0, GOALIE_TOP].map((h) => new THREE.Vector3(goal.x, h, goal.y + s * RINK.goalHalfWidth)))
  }

  private nearestFirst(from: Vec, spots: { pos: Vec; within: number; points: THREE.Vector3[] }[]) {
    const far = (p: Vec) => Math.hypot(p.x - from.x, p.y - from.y)
    return spots
      .filter((s) => far(s.pos) < s.within)
      .sort((a, b) => far(a.pos) - far(b.pos))
      .map((s) => s.points)
  }

  private overviewCamera(puck: Vec, defending: boolean) {
    const choice = this.match.choice
    const own = attackedGoal(this.match, 'away').pos
    const forward = attackedGoal(this.match).pos
    const skaters = this.match.world.players
    const spot = (p: Vec, within: number) => ({ pos: p, within, points: this.tall(p) })
    const goals = this.match.world.goals.filter((g) => !defending || g.pos.x === own.x).map((g) => ({ pos: g.pos, within: SEEN.goal, points: this.mouth(g.pos) }))
    let extra: THREE.Vector3[][]
    if (choice) {
      const targets = skaters.filter((p) => p.role !== 'G' && p.id !== choice.playerId && p.team === (defending ? 'away' : 'home'))
      const ahead = (p: Vec) => defending || (p.x - puck.x) * Math.sign(forward.x) > -SEEN.back
      const rest = skaters.filter((p) => !targets.includes(p) && !(defending && p.role === 'G' && p.team === 'away'))
      extra = [
        ...this.nearestFirst(puck, targets.filter((p) => ahead(p.pos)).map((p) => spot(p.pos, SEEN.mate))),
        ...this.nearestFirst(puck, [...goals, ...rest.map((p) => spot(p.pos, SEEN.rival))]),
        ...this.nearestFirst(puck, targets.filter((p) => !ahead(p.pos)).map((p) => spot(p.pos, SEEN.mate))),
      ]
    } else extra = this.nearestFirst(puck, [...goals, ...skaters.map((p) => spot(p.pos, SEEN.play))])
    const must = defending ? [...this.tall(puck), ...this.mouth(own)] : this.tall(puck)
    const max = choice ? CAM.maxChoice : this.size.h < SMALL_SCREEN ? CAM.maxSmall : CAM.max
    this.fit(new THREE.Vector3(0, -Math.sin(CAM.el), -Math.cos(CAM.el)), CAM.fov, must, extra, CAM.min, max)
  }

  private aimCamera(puck: Vec) {
    const goal = attackedGoal(this.match).pos
    const dx = goal.x - puck.x
    const dy = goal.y - puck.y
    const d = Math.hypot(dx, dy) || 1
    this.wantEye.set(puck.x - (dx / d) * AIM_CAM.back, AIM_CAM.up, puck.y - (dy / d) * AIM_CAM.back)
    this.wantLook.set((puck.x + goal.x * 2) / 3, 0.4, (puck.y + goal.y * 2) / 3)
    const mates = this.match.world.players
      .filter((p) => p.team === 'home' && p.role !== 'G' && (p.pos.x - puck.x) * dx + (p.pos.y - puck.y) * dy > -d * AIM_CAM.behind)
      .map((p) => ({ pos: p.pos, within: SEEN.near, points: this.tall(p.pos) }))
    this.fit(this.wantLook.clone().sub(this.wantEye), AIM_CAM.fov, [...this.tall(puck), ...this.mouth(goal)], this.nearestFirst(puck, mates), AIM_CAM.min, AIM_CAM.max)
  }

  private playerCamera(puck: Vec, dt: number) {
    const mine = this.match.world.players.filter((p) => p.team === 'home' && p.role !== 'G')
    const carrier = mine.find((p) => p.id === this.match.world.pucks[0].carrierId)
    if (carrier) this.followed = carrier.id
    const p = mine.find((q) => q.id === this.followed) ?? mine[0]
    const at = this.level.figs.get(p.id)!.root.position
    const to = carrier ? attackedGoal(this.match).pos : puck
    const want = new THREE.Vector2(to.x - at.x, to.y - at.z)
    if (want.length() > 1.5) this.facing.lerp(want.normalize(), 1 - Math.exp(-PLAYER_CAM.turn * dt)).normalize()
    this.wantEye.set(at.x - this.facing.x * PLAYER_CAM.back, PLAYER_CAM.up, at.z - this.facing.y * PLAYER_CAM.back)
    this.wantLook.set(at.x + this.facing.x * PLAYER_CAM.ahead, 0.6, at.z + this.facing.y * PLAYER_CAM.ahead)
  }

  react(events: SimEvent[]) {
    if (!events.some((e) => e.kind === 'shot')) return
    const vel = this.match.world.pucks[0].vel
    const f = this.match.flight
    for (const p of this.match.world.roster) {
      if (p.role !== 'G' || Math.sign(p.pos.x) !== Math.sign(vel.x)) continue
      let kind: Reaction = 'butterfly'
      if (f && f.z > 0.45) {
        const a = goalAcross(f.goal)
        const to = { x: f.goal.pos.x + a.x * f.lat, y: f.goal.pos.y + a.y * f.lat }
        kind = (to.x - p.pos.x) * Math.sin(p.heading) - (to.y - p.pos.y) * Math.cos(p.heading) > 0 ? 'glove' : 'blocker'
      }
      this.level.figs.get(p.id)?.react?.(kind)
    }
  }

  render(dt: number) {
    const run = this.replay
    let next: Moment | null = null
    let frame = matchFrame(this.match)
    let height = puckHeight(this.match)
    if (run) {
      run.t += dt * REPLAY_SPEED
      const i = run.clip.findIndex((q) => q.at >= run.t)
      if (i < 0) this.replay = null
      else {
        frame = run.clip[Math.max(0, i - 1)].frame
        height = run.clip[Math.max(0, i - 1)].height
        next = run.clip[i]
      }
    } else if (!this.match.choice) this.record(dt)
    const field = fieldOf(this.match.scenario.settings)
    const reach = sportOf(this.level).reach
    const puck: Vec = Object.values(frame.pucks)[0]
    const carrier = Object.values(frame.pucks)[0].c
    const focus = new THREE.Vector3(puck.x, 0.04, puck.y)
    const moving = !run && this.match.goalPause <= 0 && !this.match.over && !this.match.choice
    const choice = run ? null : this.match.choice
    const defending = this.match.rules.control !== 'attack'
    for (const [id, fig] of this.level.figs) fig.root.visible = id in frame.players
    this.blobs.count = this.match.world.roster.length
    for (const [i, p] of this.match.world.roster.entries()) {
      const fig = this.level.figs.get(p.id)!
      const f = frame.players[p.id]
      const at = insideBoards(field, f.x, f.y, f.h, p.role === 'G' ? 0 : reach)
      fig.root.position.set(at.x, 0, at.y)
      fig.root.rotation.y = -f.h
      this.blobs.setMatrixAt(i, this.blobAt.makeTranslation(fig.root.position.x, 0.015, fig.root.position.z))
      const then = next?.frame.players[p.id]
      const gap = next ? next.frame.t - frame.t : 0
      const vel = then && gap > 0 ? { x: (then.x - f.x) / gap, y: (then.y - f.y) / gap } : moving ? p.vel : { x: 0, y: 0 }
      fig.update(Math.hypot(vel.x, vel.y), dt, { puck: carrier === p.id, vel, focus, live: dt })
      fig.setFirstPerson?.(!!choice && (choice.aiming || this.head.used) && choice.playerId === p.id)
      fig.setHighlight(!run && !choice?.aiming && (defending ? p.id === choice?.playerId || carrier === p.id : carrier === p.id || (!!choice && p.team === 'home' && p.role !== 'G')))
    }
    this.blobs.instanceMatrix.needsUpdate = true
    for (const [id, k] of Object.entries(frame.pucks)) {
      const m = this.level.pucks.get(id)!
      m.position.set(k.x, height, k.y)
      m.scale.setScalar(this.view === 'player' ? 1.2 : PUCK_SCALE)
    }
    const aimed = choice && !choice.aiming && this.finger ? this.pick(this.finger.x, this.finger.y) : null
    this.target.visible = !!choice?.nearGoal && !choice.aiming
    ;(this.target.material as THREE.MeshBasicMaterial).opacity = (aimed?.kind === 'aim' ? 0.55 : 0.32) + 0.12 * Math.sin(performance.now() / 180)
    const marked = aimed && (aimed.kind === 'pass' || aimed.kind === 'mark') ? this.level.figs.get(aimed.to) : undefined
    this.mark.visible = !!marked
    if (marked) {
      this.mark.position.set(marked.root.position.x, 0.025, marked.root.position.z)
      this.mark.scale.setScalar(1 + 0.08 * Math.sin(performance.now() / 140))
    }
    const { what, since } = this.showing
    this.slot.visible = what === 'slot'
    this.middle.visible = what === 'middle'
    if (what === 'look' && choice) {
      this.head.yaw = GLANCE.reach * Math.sin(((performance.now() - since) / 1000) * GLANCE.speed)
      this.head.used = true
    }
    const playerView = this.view === 'player'
    let fov = playerView ? PLAYER_CAM.fov : CAM.fov
    if (run) {
      fov = REPLAY_CAM.fov
      this.replayCamera(puck)
    } else if (this.match.rules.control === 'goalie') {
      fov = GOALIE_CAM.fov
      this.goalieCamera(puck)
    } else if (choice?.aiming) fov = this.shooterCamera(puck)
    else if (choice && this.head.used) {
      fov = HEAD_CAM.fov
      this.headCamera(choice.playerId)
    } else if (choice?.nearGoal && !roundSpot(this.match)) {
      fov = AIM_CAM.fov
      this.aimCamera(puck)
    } else if (playerView && !defending && !choice?.nearGoal) this.playerCamera(puck, dt)
    else this.overviewCamera(puck, defending)
    const k = 1 - Math.exp(-(run ? 8 : choice || playerView ? 6 : 3) * dt)
    this.look.lerp(this.wantLook, k)
    this.cam.position.lerp(this.wantEye, k)
    this.cam.fov += (fov - this.cam.fov) * k
    this.cam.updateProjectionMatrix()
    this.cam.lookAt(this.look)
    if (!choice && !this.head.held) {
      const rest = Math.exp(-4 * dt)
      this.head.yaw *= rest
      this.head.pitch *= rest
      this.head.used = false
    }
    this.cam.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), -this.head.yaw)
    this.cam.rotateX(this.head.pitch)
    this.renderer.render(this.scene, this.cam)
  }

  dispose() {
    disposeTree(this.scene)
    this.renderer.dispose()
  }
}
