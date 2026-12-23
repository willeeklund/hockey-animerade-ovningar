import * as THREE from 'three'
import { GOAL_HEIGHT } from '../engine/netView'
import { clampToField, fieldOf, RINK } from '../model/rink'
import type { SimEvent, Vec } from '../model/types'
import { attackedGoal, matchFrame, type Choice, type LiveMatch } from '../game/liveMatch'
import { buildLevel, disposeTree, fitShadow, iceAtmosphere, insideBoards, setupRenderer, sportOf, type Level } from '../view3d/level'

export type Quality = 'full' | 'light'
export interface HiddenMate {
  id: string
  label: string
  side: 'left' | 'right'
}

export type View = 'above' | 'player'

const CAM = { az: 0, el: 0.7, dist: 23, fov: 50 }
const PUCK_SCALE = 1.7
const PLAYER_CAM = { back: 4.6, up: 2.7, ahead: 7, fov: 62, turn: 2.6 }
const AIM_CAM = { back: 6.5, up: 4.2, fov: 40 }
const AIM_MAX = RINK.goalHalfWidth - 0.12
const MATE_TAP = 40
const MATE_TAP_WIDE = 75
const GOAL_TAP = 26
const EDGE = 20

export class GameStage {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private cam = new THREE.PerspectiveCamera(CAM.fov, 1, 0.05, 400)
  private level: Level
  private look = new THREE.Vector3()
  private wantEye = new THREE.Vector3()
  private wantLook = new THREE.Vector3()
  private target: THREE.Mesh
  private match: LiveMatch
  private size = { w: 1, h: 1 }
  private quality: Quality = 'full'
  private view: View = 'above'
  private followed: string | null = null
  private facing = new THREE.Vector2(1, 0)

  constructor(canvas: HTMLCanvasElement, match: LiveMatch) {
    this.match = match
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
    setupRenderer(this.renderer)
    iceAtmosphere(this.scene, this.renderer)
    this.level = buildLevel(match.scenario, this.renderer.capabilities.getMaxAnisotropy())
    fitShadow(this.level, fieldOf(match.scenario.settings))
    this.scene.add(this.level.group)
    const goal = attackedGoal(match)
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
    this.resize(this.size.w, this.size.h)
  }

  resize(w: number, h: number) {
    this.size = { w: Math.max(1, w), h: Math.max(1, h) }
    this.renderer.setPixelRatio(this.quality === 'full' ? Math.min(window.devicePixelRatio, 2) : 1)
    this.renderer.setSize(this.size.w, this.size.h, false)
    this.cam.aspect = this.size.w / this.size.h
    this.cam.updateProjectionMatrix()
  }

  private toScreen(x: number, y: number, h: number) {
    const v = new THREE.Vector3(x, h, y).project(this.cam)
    return { x: ((v.x + 1) / 2) * this.size.w, y: ((1 - v.y) / 2) * this.size.h, front: v.z < 1 }
  }

  pick(x: number, y: number): Choice | null {
    const choice = this.match.choice
    if (!choice) return null
    let mate: { id: string; d: number } | null = null
    for (const p of this.match.world.players) {
      if (p.team !== 'home' || p.role === 'G' || p.id === choice.playerId) continue
      const s = this.toScreen(p.pos.x, p.pos.y, 0.9)
      const d = Math.hypot(s.x - x, s.y - y)
      if (s.front && (!mate || d < mate.d)) mate = { id: p.id, d }
    }
    if (mate && mate.d < MATE_TAP) return { kind: 'pass', to: mate.id }
    const ray = new THREE.Raycaster()
    ray.setFromCamera(new THREE.Vector2((x / this.size.w) * 2 - 1, 1 - (y / this.size.h) * 2), this.cam)
    const goal = attackedGoal(this.match)
    const posts = [-1, 1].flatMap((side) => [0, GOAL_HEIGHT].map((h) => this.toScreen(goal.x, goal.y + side * RINK.goalHalfWidth, h)))
    const xs = posts.map((p) => p.x)
    const ys = posts.map((p) => p.y)
    const onGoal = posts.every((p) => p.front) && x > Math.min(...xs) - GOAL_TAP && x < Math.max(...xs) + GOAL_TAP && y > Math.min(...ys) - GOAL_TAP && y < Math.max(...ys) + GOAL_TAP
    if (onGoal) {
      const at = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(1, 0, 0), -goal.x), new THREE.Vector3())
      const across = (at?.z ?? goal.y) - goal.y
      return { kind: 'shoot', aim: THREE.MathUtils.clamp(across * -Math.sign(goal.x), -AIM_MAX, AIM_MAX) }
    }
    if (mate && mate.d < MATE_TAP_WIDE) return { kind: 'pass', to: mate.id }
    const ice = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3())
    return ice ? { kind: 'skate', to: clampToField(this.match.world.field, { x: ice.x, y: ice.z }, 1).pos } : null
  }

  hiddenMates(): HiddenMate[] {
    const choice = this.match.choice
    if (!choice) return []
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
    const goal = attackedGoal(this.match)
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
    const to = carrier ? attackedGoal(this.match) : puck
    const want = new THREE.Vector2(to.x - at.x, to.y - at.z)
    if (want.length() > 1.5) this.facing.lerp(want.normalize(), 1 - Math.exp(-PLAYER_CAM.turn * dt)).normalize()
    this.wantEye.set(at.x - this.facing.x * PLAYER_CAM.back, PLAYER_CAM.up, at.z - this.facing.y * PLAYER_CAM.back)
    this.wantLook.set(at.x + this.facing.x * PLAYER_CAM.ahead, 0.6, at.z + this.facing.y * PLAYER_CAM.ahead)
  }

  react(events: SimEvent[]) {
    if (!events.some((e) => e.kind === 'shot')) return
    const puck = this.match.world.pucks[0].vel
    for (const p of this.match.world.roster) if (p.role === 'G' && Math.sign(p.pos.x) === Math.sign(puck.x)) this.level.figs.get(p.id)?.react?.('butterfly')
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
    for (const p of this.match.world.roster) {
      const fig = this.level.figs.get(p.id)!
      const f = frame.players[p.id]
      const at = insideBoards(field, f.x, f.y, f.h, p.role === 'G' ? 0 : reach)
      fig.root.position.set(at.x, 0, at.y)
      fig.root.rotation.y = -f.h
      const vel = moving ? p.vel : { x: 0, y: 0 }
      fig.update(Math.hypot(vel.x, vel.y), dt, { puck: carrier === p.id, vel, focus, live: dt })
      fig.setHighlight(carrier === p.id || (!!choice && p.team === 'home' && p.role !== 'G'))
    }
    for (const [id, k] of Object.entries(frame.pucks)) {
      const m = this.level.pucks.get(id)!
      m.position.set(k.x, 0, k.y)
      m.scale.setScalar(this.view === 'player' ? 1.2 : PUCK_SCALE)
    }
    this.target.visible = !!choice?.nearGoal
    ;(this.target.material as THREE.MeshBasicMaterial).opacity = 0.32 + 0.12 * Math.sin(performance.now() / 180)
    const playerView = this.view === 'player'
    if (choice?.nearGoal) this.aimCamera(puck)
    else if (playerView) this.playerCamera(puck, dt)
    else {
      const { az, el, dist } = CAM
      this.wantLook.set(puck.x * 0.9, 0, puck.y * 0.6)
      this.wantEye.set(this.wantLook.x + Math.sin(az) * Math.cos(el) * dist, Math.sin(el) * dist, this.wantLook.z + Math.cos(az) * Math.cos(el) * dist)
    }
    const k = 1 - Math.exp(-(choice || playerView ? 6 : 3) * dt)
    this.look.lerp(this.wantLook, k)
    this.cam.position.lerp(this.wantEye, k)
    this.cam.fov += ((choice?.nearGoal ? AIM_CAM.fov : playerView ? PLAYER_CAM.fov : CAM.fov) - this.cam.fov) * k
    this.cam.updateProjectionMatrix()
    this.cam.lookAt(this.look)
    this.renderer.render(this.scene, this.cam)
  }

  dispose() {
    disposeTree(this.scene)
    this.renderer.dispose()
  }
}
