import * as THREE from 'three'
import { GOAL_HEIGHT } from '../engine/netView'
import { clampToField, fieldOf, goalAcross, goalNormal, RINK } from '../model/rink'
import type { SimEvent, Vec } from '../model/types'
import { AIM_LIMIT, attackedGoal, matchFrame, puckHeight, type Choice, type LiveMatch } from '../game/liveMatch'
import type { Reaction } from '../view3d/figures'
import { buildLevel, disposeTree, fitShadow, iceAtmosphere, insideBoards, setupRenderer, sportOf, type Level } from '../view3d/level'

export type Quality = 'full' | 'light'
export type Pick = Choice | { kind: 'aim' } | { kind: 'back' }

export interface HiddenMate {
  id: string
  label: string
  side: 'left' | 'right'
}

export type View = 'above' | 'player'

const TOUCH = navigator.maxTouchPoints > 0
export const START_QUALITY: Quality = TOUCH ? 'light' : 'full'
const PIXEL_RATIO: Record<Quality, number> = TOUCH ? { full: 1.25, light: 1 } : { full: 2, light: 1 }
const SAFE_PIXEL_RATIO = 1
const BLOB_SIZE = 1.5

const CAM = { az: 0, el: 0.7, dist: 23, fov: 50 }
const PUCK_SCALE = 1.7
const PLAYER_CAM = { back: 4.6, up: 2.7, ahead: 7, fov: 62, turn: 2.6 }
const HEAD_CAM = { up: 1.62, forward: 0.25, fov: 62, pitchMax: 0.6 }
const AIM_CAM = { back: 6.5, up: 4.2, fov: 40 }
const SHOOTER_CAM = { back: 1.1, up: 1.15, width: 3.4 }
const MATE_TAP = 40
const MATE_TAP_WIDE = 75
const GOAL_TAP = 26
const EDGE = 20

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
  private size = { w: 1, h: 1 }
  private quality: Quality = START_QUALITY
  private blobs: THREE.InstancedMesh
  private blobAt = new THREE.Matrix4()
  private safe = false
  private view: View = 'above'
  private followed: string | null = null
  private facing = new THREE.Vector2(1, 0)

  constructor(canvas: HTMLCanvasElement, match: LiveMatch, onLost: () => void) {
    this.match = match
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
    setupRenderer(this.renderer)
    canvas.addEventListener('webglcontextlost', () => {
      this.safe = true
      onLost()
    })
    canvas.addEventListener('webglcontextrestored', () => this.setQuality(this.quality))
    iceAtmosphere(this.scene, this.renderer)
    this.level = buildLevel(match.scenario, this.renderer.capabilities.getMaxAnisotropy())
    fitShadow(this.level, fieldOf(match.scenario.settings))
    this.scene.add(this.level.group)
    this.blobs = blobShadows(match.world.roster.length)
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

  lookAhead() {
    this.head = { yaw: 0, pitch: 0, used: false, held: false }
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
      if (p.team !== 'home' || p.role === 'G' || p.id === choice.playerId) continue
      const s = this.toScreen(p.pos.x, p.pos.y, 0.9)
      const d = Math.hypot(s.x - x, s.y - y)
      if (s.front && (!mate || d < mate.d)) mate = { id: p.id, d }
    }
    if (mate && mate.d < MATE_TAP) return { kind: 'pass', to: mate.id }
    if (choice.nearGoal && this.onGoal(x, y)) return { kind: 'aim' }
    if (mate && mate.d < MATE_TAP_WIDE) return { kind: 'pass', to: mate.id }
    const ice = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3())
    return ice ? { kind: 'skate', to: clampToField(this.match.world.field, { x: ice.x, y: ice.z }, 1).pos } : null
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
    if (!choice || choice.aiming) return []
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

  private aimCamera(puck: Vec) {
    const goal = attackedGoal(this.match).pos
    const dx = goal.x - puck.x
    const dy = goal.y - puck.y
    const d = Math.hypot(dx, dy) || 1
    this.wantEye.set(puck.x - (dx / d) * AIM_CAM.back, AIM_CAM.up, puck.y - (dy / d) * AIM_CAM.back)
    this.wantLook.set((puck.x + goal.x * 2) / 3, 0.4, (puck.y + goal.y * 2) / 3)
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
    const frame = matchFrame(this.match)
    const field = fieldOf(this.match.scenario.settings)
    const reach = sportOf(this.level).reach
    const puck: Vec = Object.values(frame.pucks)[0]
    const carrier = Object.values(frame.pucks)[0].c
    const focus = new THREE.Vector3(puck.x, 0.04, puck.y)
    const moving = this.match.goalPause <= 0 && !this.match.over && !this.match.choice
    const choice = this.match.choice
    for (const [i, p] of this.match.world.roster.entries()) {
      const fig = this.level.figs.get(p.id)!
      const f = frame.players[p.id]
      const at = insideBoards(field, f.x, f.y, f.h, p.role === 'G' ? 0 : reach)
      fig.root.position.set(at.x, 0, at.y)
      fig.root.rotation.y = -f.h
      this.blobs.setMatrixAt(i, this.blobAt.makeTranslation(fig.root.position.x, 0.015, fig.root.position.z))
      const vel = moving ? p.vel : { x: 0, y: 0 }
      fig.update(Math.hypot(vel.x, vel.y), dt, { puck: carrier === p.id, vel, focus, live: dt })
      fig.setFirstPerson?.(!!choice && (choice.aiming || this.head.used) && choice.playerId === p.id)
      fig.setHighlight(!choice?.aiming && (carrier === p.id || (!!choice && p.team === 'home' && p.role !== 'G')))
    }
    this.blobs.instanceMatrix.needsUpdate = true
    for (const [id, k] of Object.entries(frame.pucks)) {
      const m = this.level.pucks.get(id)!
      m.position.set(k.x, puckHeight(this.match), k.y)
      m.scale.setScalar(this.view === 'player' ? 1.2 : PUCK_SCALE)
    }
    this.target.visible = !!choice?.nearGoal && !choice.aiming
    ;(this.target.material as THREE.MeshBasicMaterial).opacity = 0.32 + 0.12 * Math.sin(performance.now() / 180)
    const playerView = this.view === 'player'
    let fov = playerView ? PLAYER_CAM.fov : CAM.fov
    if (choice?.aiming) fov = this.shooterCamera(puck)
    else if (choice && this.head.used) {
      fov = HEAD_CAM.fov
      this.headCamera(choice.playerId)
    } else if (choice?.nearGoal) {
      fov = AIM_CAM.fov
      this.aimCamera(puck)
    }
    else if (playerView) this.playerCamera(puck, dt)
    else {
      const { az, el, dist } = CAM
      this.wantLook.set(puck.x * 0.9, 0, puck.y * 0.6)
      this.wantEye.set(this.wantLook.x + Math.sin(az) * Math.cos(el) * dist, Math.sin(el) * dist, this.wantLook.z + Math.cos(az) * Math.cos(el) * dist)
    }
    const k = 1 - Math.exp(-(choice || playerView ? 6 : 3) * dt)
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
