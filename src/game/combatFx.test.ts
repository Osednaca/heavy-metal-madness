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
const figure = (kind: string) => scene.getObjectByName('fracture-' + kind) as T.SkinnedMesh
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

it('tears a runner into separately rotating parts and a short ground flare, then cleans up', () => {
  sim.step({ fire: true })
  update(sim, DT, sim.events, false)
  const runner = figure('runner')
  expect(runner.visible).toBe(true)
  const skull = runner.skeleton.getBoneByName('skull')!
  const speaker = runner.skeleton.getBoneByName('pauldron1')!
  const separation = skull.position.distanceTo(speaker.position)
  expect(mesh('shock').count).toBe(1)
  expect(mesh('scrap').count).toBeGreaterThan(5)
  const radius = instance('shock').elements[0]
  update(sim, .17, [], false)
  expect(instance('shock').elements[0]).toBeGreaterThan(radius)
  expect(skull.position.distanceTo(speaker.position)).toBeGreaterThan(separation)
  expect(skull.rotation.x).not.toEqual(speaker.rotation.x)
  update(sim, 1.1, [], false)
  expect(scene.children.every(child => !child.visible)).toBe(true)
})

it('removes flashes and reduces debris with reduced motion', () => {
  sim.step({ fire: true })
  update(sim, DT, sim.events, false)
  const normal = mesh('scrap').count
  update(sim, DT, sim.events, true)
  expect(mesh('light').visible).toBe(false)
  expect(mesh('shock').count).toBe(0)
  expect(mesh('scrap').count).toBeLessThan(normal)
  expect(figure('runner').visible).toBe(true)
  update(sim, .7, [], true)
  expect(figure('runner').visible).toBe(false)
})

it('bounds repeated bursts and clears lingering effects at restart', () => {
  sim.step({ fire: true })
  for (let i = 0; i < 200; i++) update(sim, .001, sim.events, false)
  let triangles = 0
  expect(scene.children).toHaveLength(6)
  expect(scene.getObjectByName('wreckage')!.children.filter(c =>
    c.visible && c instanceof T.SkinnedMesh)).toHaveLength(2)
  for (const child of scene.children) {
    if (!(child instanceof T.InstancedMesh)) continue
    expect(child.count).toBeLessThanOrEqual(child.instanceMatrix.count)
    expect(Array.from(child.instanceMatrix.array).every(Number.isFinite)).toBe(true)
    triangles += child.count * (child.geometry.index?.count ?? child.geometry.attributes.position.count) / 3
  }
  expect(triangles).toBeLessThan(2500)
  sim.restart(false)
  update(sim, DT, [], false)
  expect(scene.children.every(child => !child.visible)).toBe(true)
})

it('keeps every triangle rigid and materializes a kill even after tower cleanup', () => {
  sim.enemies = []
  for (const enemyKind of ['runner', 'amp', 'tank', 'boss'] as const) {
    update(sim, DT, [{ type: 'kill', enemyKind, x: 35, y: 3, z: 10, yaw: 1.45 }], false)
    const body = figure(enemyKind)
    const { skinIndex, skinWeight } = body.geometry.attributes
    const index = body.geometry.getIndex()!
    expect(body.visible).toBe(true)
    expect(body.skeleton.bones).toHaveLength(13)
    let rigid = true
    for (let i = 0; i < index.count; i++) {
      const j = index.getX(i)
      if (skinIndex.getX(j) !== skinIndex.getX(index.getX(i - i % 3)) || skinWeight.getX(j) !== 1) rigid = false
    }
    expect(rigid).toBe(true)
    expect(body.skeleton.bones.every(b => b.rotation.y === -1.45)).toBe(true)
    update(sim, 2, [], false)
  }
})

it('bounces the boots on the raised deck instead of falling through it', () => {
  update(sim, 0, [{ type: 'kill', enemyKind: 'tank', x: 35, y: 3, z: 10 }], false)
  const boot = figure('tank').skeleton.getBoneByName('boot1')!
  let falling = false, bounced = false
  for (let i = 0; i < 45; i++) {
    const y = boot.position.y
    update(sim, DT, [], false)
    expect(boot.position.y).toBeGreaterThanOrEqual(3)
    if (boot.position.y < y) falling = true
    if (falling && boot.position.y > y) bounced = true
  }
  expect(bounced).toBe(true)
})

it.each([
  ['wall', 48, 32], ['cars', 8.5, 48], ['crate', 7, -12],
] as const)('deflects a shoulder away from the %s without affecting play', (_, x, z) => {
  const player = { ...sim.player }
  update(sim, 0, [{ type: 'kill', enemyKind: 'runner', x: x - .92, y: 0, z }], false)
  const shoulder = figure('runner').skeleton.getBoneByName('pauldron1')!
  let peak = shoulder.position.x
  for (let i = 0; i < 14; i++) {
    update(sim, DT, [], false)
    peak = Math.max(peak, shoulder.position.x)
  }
  expect(peak).toBeLessThan(x)
  expect(shoulder.position.x).toBeLessThan(peak - .1)
  expect(sim.player).toEqual(player)
})

it('detonates the boss reactor again before the ending camera freezes', () => {
  update(sim, 0, [{ type: 'kill', enemyKind: 'boss', x: 0, y: 0, z: -44 }], false)
  const count = mesh('sparks').count
  update(sim, .26, [], false)
  expect(mesh('sparks').count).toBeGreaterThan(count)
  expect(figure('boss').visible).toBe(true)
  update(sim, 1.22, [], false)
  expect(scene.children.every(child => !child.visible)).toBe(true)
})
