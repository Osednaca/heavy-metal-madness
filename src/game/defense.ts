import * as T from 'three'
import { GATE, TOWERS, ground, type Point } from './map'
import { distance, guidanceRoute } from './navigation'
import { AUTO_START_RADIUS, DEFENSE_RADIUS, type Simulation } from './simulation'

const routes = new WeakMap<Simulation, { at: number; origin: Point; target: Point; path: Point[] }>()
const entrance = { x: GATE.x, z: GATE.z, y: 0 }

// The compass and paint share a path, sampled at most three times per second.
export function guide(sim: Simulation) {
  const i = sim.nextTower
  const target = TOWERS[i] ?? entrance
  const p = sim.player
  if (sim.stage !== 'yard' || sim.defense || (distance(p,target) < 7 && Math.abs(p.y-target.y) < 1.6)) {
    return
  }
  const cached = routes.get(sim)
  if (cached && cached.target === target && cached.at <= sim.time &&
      (sim.time - cached.at < .35 || distance(p, cached.origin) < 1.5)) return cached.path
  const origin = { x:p.x, y:p.y, z:p.z }
  const path = guidanceRoute(origin, target)
  routes.set(sim, { at: sim.time, origin, target, path })
  return path
}

function trail(parent: T.Group) {
  const arrows = 6
  const geometry = new T.BufferGeometry()
  const points = new T.Float32BufferAttribute(new Float32Array(arrows * 12 * 3), 3)
  geometry.setAttribute('position', points)
  const material = new T.MeshBasicMaterial({
    color: 0x71efff, transparent: true, opacity: .7,
    depthWrite: false, toneMapped: false, side: T.DoubleSide,
  })
  material.forceSinglePass = true
  const mesh = new T.Mesh(geometry, material)
  mesh.frustumCulled = false
  parent.add(mesh)
  let previous: Point[] | undefined
  return (sim: Simulation) => {
    const path = guide(sim)
    mesh.visible = !!path && path.length > 1
    if (!path || previous === path) return
    previous = path
    material.color.setHex(sim.nextTower < 0 ? 0xffc662 : 0x71efff)
    let count = 0
    for (let n = path.length % 2; n < path.length - 1 && count < arrows * 12; n += 2) {
      const a = path[n], b = path[n+1]
      const length = distance(a, b)
      const dx = (b.x-a.x)/length, dz = (b.z-a.z)/length
      const vertex = (side: number, along: number) => {
        const x = a.x + dx*along + dz*side
        const z = a.z + dz*along - dx*side
        points.setXYZ(count++, x, ground(x,z)+.059, z)
      }
      for (const side of [-.58, .58]) {
        vertex(0,.52); vertex(side,0); vertex(side,-.32)
        vertex(side,-.32); vertex(0,.2); vertex(0,.52)
      }
    }
    geometry.setDrawRange(0, count)
    points.needsUpdate = true
  }
}

// Sample both edges so the marked limit also follows the foundry ramps.
function circle(index: number, radius: number) {
  const tower = TOWERS[index]
  const geometry = new T.RingGeometry(radius - .27, radius, 160)
  const points = geometry.getAttribute('position')
  for (let n = 0; n < points.count; n++) {
    const x = tower.x + points.getX(n)
    const z = tower.z - points.getY(n)
    points.setXYZ(n, x, ground(x, z) + .052, z)
  }
  return new T.Mesh(geometry, new T.MeshBasicMaterial({
    color: tower.color, transparent: true, opacity: .83,
    depthWrite: false, toneMapped: false, side: T.DoubleSide,
  }))
}

export function defenseZone(parent: T.Group) {
  const updateTrail = trail(parent)
  const zones = TOWERS.map((_, i) => {
    const start = circle(i, AUTO_START_RADIUS)
    const boundary = circle(i, DEFENSE_RADIUS)
    parent.add(start, boundary)
    return { start, boundary }
  })
  return (sim: Simulation) => {
    updateTrail(sim)
    zones.forEach(({ start, boundary }, i) => {
      start.visible = sim.campaign && !sim.defense && !sim.towers[i]
      boundary.visible = sim.defense?.index === i
      if (boundary.visible) {
        boundary.material.color.setHex(sim.defense?.paused ? 0xff6729 : 0x6ceae7)
      }
    })
  }
}
