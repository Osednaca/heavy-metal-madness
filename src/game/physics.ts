import RAPIER from '@dimforge/rapier3d-compat'
import { BLOCKS, GATE, TOWERS, type Block, type Point } from './map'
import type { Player } from './simulation'

let initialized: Promise<void> | undefined

export class Physics {
  static ready() {
    return initialized ??= RAPIER.init()
  }

  private world = new RAPIER.World({ x: 0, y: -22, z: 0 })
  private controller = this.world.createCharacterController(.015)
  private capsule: RAPIER.Collider
  private gate?: RAPIER.Collider
  private cameraShape = new RAPIER.Ball(.16)

  constructor(start: Point) {
    this.world.timestep = 1 / 60
    this.controller.setMaxSlopeClimbAngle(.67)
    this.controller.enableSnapToGround(.28)
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(50, .5, 67).setTranslation(0, -.5, 0))
    for (const block of BLOCKS) this.box(block)
    for (const t of TOWERS) {
      this.world.createCollider(RAPIER.ColliderDesc.cylinder(4, .95).setTranslation(t.x, t.y + 4, t.z))
    }
    this.capsule = this.world.createCollider(
      RAPIER.ColliderDesc.capsule(.51, .37).setTranslation(start.x, start.y + .88, start.z))
  }

  private box({ w, h, d, rx, x, y, z }: Block) {
    return this.world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2)
      .setRotation({ x: Math.sin(rx / 2), y: 0, z: 0, w: Math.cos(rx / 2) })
      .setTranslation(x, y, z))
  }

  reset(start: Point, open: boolean) {
    if (open) this.openGate()
    else this.gate ??= this.box(GATE)
    this.capsule.setTranslation({ ...start, y: start.y + .895 })
    this.world.updateSceneQueries()
  }

  openGate() {
    if (this.gate) this.world.removeCollider(this.gate, false)
    this.gate = undefined
    this.world.updateSceneQueries()
  }

  move(player: Player, delta: Point) {
    this.controller.computeColliderMovement(this.capsule, delta)
    const offset = this.controller.computedMovement()
    const at = this.capsule.translation()
    player.x = at.x + offset.x
    // Rapier can return a sub-centimetre overlap after landing at speed.
    player.y = Math.max(.005, at.y + offset.y - .88)
    player.z = at.z + offset.z
    player.grounded = this.controller.computedGrounded()
    this.capsule.setTranslation({ x: player.x, y: player.y + .88, z: player.z })
    // The only moving collider is the kinematic character. No dynamic solver is required.
    this.world.updateSceneQueries()
  }

  visible(from: Point, to: Point) {
    const ray = new RAPIER.Ray(from, { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z })
    return this.world.castRay(ray, 1, true, undefined, undefined, this.capsule) === null
  }

  // Fraction of the visual trail in front of the first solid surface.
  traceFraction(from: Point, to: Point) {
    const ray = new RAPIER.Ray(from, { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z })
    return this.world.castRay(ray, 1, true, undefined, undefined, this.capsule)?.toi ?? 1
  }

  camera(p: Player, portrait: number) {
    const pivot = { x: p.x, y: p.y + 1.88 - p.aim * .26, z: p.z }
    // Adjust before the shape cast so view and targeting share a clipped eye.
    const shoulder = (1.06 - .5 * p.aim) * (1 - portrait) + (.5 - .08 * p.aim) * portrait
    const back = 2.65 - p.aim + .95 * portrait
    const horizontal = back * Math.cos(p.pitch)
    const s = Math.sin(p.yaw), c = Math.cos(p.yaw)
    const offset = {
      x: shoulder * c - horizontal * s,
      y: -back * Math.sin(p.pitch),
      z: shoulder * s + horizontal * c,
    }
    const hit = this.world.castShape(pivot, { x: 0, y: 0, z: 0, w: 1 }, offset,
      this.cameraShape, 1, true, undefined, undefined, this.capsule)
    const fraction = hit ? Math.max(0, hit.toi - .015) : 1
    return { x: pivot.x + offset.x * fraction, y: pivot.y + offset.y * fraction, z: pivot.z + offset.z * fraction }
  }

  dispose() {
    this.world.free()
  }
}
