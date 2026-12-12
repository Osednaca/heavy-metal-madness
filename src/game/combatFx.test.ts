import * as T from 'three'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { release } from '../assets/forge'
import { combatFx } from './combatFx'
import { DT, Simulation } from './simulation'

let sim: Simulation
let scene: T.Group
let update: ReturnType<typeof combatFx>

beforeEach(async () => {
  sim = await Simulation.create()
  scene = new T.Group()
  update = combatFx(scene, new T.Texture(), new T.Group())
})
afterEach(() => {
  release(scene)
  sim.dispose()
})

const mesh = (name: string) => scene.getObjectByName(name) as T.InstancedMesh
function instance(name: string, i = 0) {
  const matrix = new T.Matrix4()
  mesh(name).getMatrixAt(i, matrix)
  return matrix
}

it('clips a missed shot at the first wall with no false kill', () => {
  sim.step({ fire: true, yaw: Math.PI, pitch: 0 })
  expect(sim.events.map(e => e.type)).toEqual(['shotgun'])
  update(sim, DT, sim.events, false)
  const ends = Array.from({ length: mesh('sparks').count }, (_, i) =>
    new T.Vector3(0, 0, 1).applyMatrix4(instance('sparks', i)))
  const trail = ends.find(p => p.y === Math.fround(sim.player.y + 1.3) && p.z > 60)
  expect(trail?.z).toBeCloseTo(65)
  expect(mesh('shock').visible).toBe(false)
})

it('distinguishes a glancing hit from a kill and leaves the match untouched', () => {
  sim.step({ weapon: 2, fire: true })
  const before = structuredClone([sim.player, sim.events, sim.enemies])
  update(sim, DT, sim.events, false)
  expect(mesh('light').count).toBe(2)
  expect(mesh('shock').visible).toBe(false)
  expect(mesh('scrap').visible).toBe(false)
  expect([sim.player, sim.events, sim.enemies]).toEqual(before)
})

it('emits one expanding ring per kill, then retires every instance', () => {
  sim.step({ fire: true })
  update(sim, DT, sim.events, false)
  expect(mesh('shock').count).toBe(1)
  expect(mesh('scrap').count).toBeGreaterThan(5)
  const radius = instance('shock').elements[0]
  update(sim, .17, [], false)
  expect(instance('shock').elements[0]).toBeGreaterThan(radius)
  expect(mesh('light').visible).toBe(false)
  update(sim, 1, [], false)
  expect(scene.children.every(child => !child.visible)).toBe(true)
})

it('removes flashes and reduces debris with reduced motion', () => {
  sim.step({ fire: true })
  update(sim, DT, sim.events, false)
  const normal = mesh('scrap').count
  update(sim, DT, sim.events, true)
  expect(mesh('light').visible).toBe(false)
  expect(mesh('shock').count).toBe(1)
  expect(mesh('scrap').count).toBeLessThan(normal)
})

it('bounds repeated bursts and clears lingering effects at restart', () => {
  sim.step({ fire: true })
  for (let i = 0; i < 200; i++) update(sim, .001, sim.events, false)
  let triangles = 0
  expect(scene.children).toHaveLength(5)
  for (const child of scene.children as T.InstancedMesh[]) {
    expect(child.count).toBeLessThanOrEqual(child.instanceMatrix.count)
    expect(Array.from(child.instanceMatrix.array).every(Number.isFinite)).toBe(true)
    triangles += child.count * (child.geometry.index?.count ?? child.geometry.attributes.position.count) / 3
  }
  expect(triangles).toBeLessThan(2500)
  sim.restart(false)
  update(sim, DT, [], false)
  expect(scene.children.every(child => !child.visible)).toBe(true)
})
