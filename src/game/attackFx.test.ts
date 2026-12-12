import * as T from 'three'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { createActor } from '../assets/actors'
import { release } from '../assets/forge'
import { anticipation, attackFx } from './attackFx'
import { ground } from './map'
import { Simulation } from './simulation'

let sim: Simulation
let group: T.Group
let render: ReturnType<typeof attackFx>

beforeEach(async () => {
  sim = await Simulation.create()
  sim.checkpoint = true
  sim.restart()
  sim.skipIntro()
  group = new T.Group()
  render = attackFx(group, new T.Texture())
})
afterEach(() => {
  release(group)
  sim.dispose()
})

function visibleVertices() {
  const mesh = group.getObjectByName('attack-front') as T.Mesh
  const count = mesh.geometry.drawRange.count * 4 / 6
  return Array.from({ length: count }, (_, i) =>
    new T.Vector3().fromBufferAttribute(mesh.geometry.attributes.position, i))
}

it('reveals each pulse only on arrival, with a constant leading edge and a raised crest', () => {
  sim.boss!.phase = 2
  for (let n=0;n<90;n++) sim.step({})
  expect(sim.waves.filter(w => w.radius > 0)).toHaveLength(1)
  const before = structuredClone(sim.waves)
  render(sim, false)
  const w = sim.waves[0]
  const points = visibleVertices()
  const radius = (p: T.Vector3) => Math.hypot(p.x-w.x,p.z-w.z)
  expect(Math.max(...points.map(radius))).toBeCloseTo(w.radius+.48)
  expect(Math.max(...points.map(p => p.y))).toBeGreaterThan(.36)
  expect(sim.waves).toEqual(before)
  for (let n=0;n<70;n++) sim.step({})
  render(sim, false)
  expect(visibleVertices()).toHaveLength(points.length*3)
  render(sim, true)
  expect(group.getObjectByName('attack-haze')!.visible).toBe(false)
  expect(Math.max(...visibleVertices().map(radius))).toBeCloseTo(w.radius+.48)
})

it('uses the actual charge direction and width, stopping at the arena entrance', () => {
  const e = sim.boss!
  Object.assign(e,{ z:-40, phase:2, attacks:1 })
  sim.step({})
  expect(e.attack).toBe('charge')
  expect(anticipation(e)).toBeCloseTo(0)
  render(sim, false)
  const points = visibleVertices()
  expect(Math.max(...points.map(p=>p.x))).toBeCloseTo(2.6)
  expect(Math.min(...points.map(p=>p.x))).toBeCloseTo(-2.6)
  expect(Math.max(...points.map(p=>p.z))).toBeLessThanOrEqual(-31+2.6)
  expect(Math.min(...points.map(p=>p.z))).toBeCloseTo(e.z)
  e.yaw = Math.PI/2
  render(sim, false)
  expect(Math.max(...visibleVertices().map(p=>p.x))).toBeGreaterThan(16)
})

it('covers the stomp radius and follows the ground on the approach to the foundry', () => {
  const e=sim.boss!
  Object.assign(e,{state:'windup',x:35,z:16,y:3,attack:'slam',timer:.23})
  render(sim,false)
  const points=visibleVertices()
  expect(Math.max(...points.map(p=>Math.hypot(p.x-e.x,p.z-e.z)))).toBeCloseTo(7)
  expect(points.every(p=>Math.abs(p.y-ground(p.x,p.z))<.11)).toBe(true)
})

it('reuses the same two surfaces and clears the wake on restart', () => {
  Object.assign(sim.boss!,{z:-50, phase:2, attacks:1})
  for (let n=0;n<102;n++) sim.step({})
  expect(sim.boss!.state).toBe('attack')
  render(sim,false)
  expect(group.children.every(o=>o.visible)).toBe(true)
  const full = visibleVertices().length
  render(sim,true)
  expect(visibleVertices().length).toBeLessThan(full)
  sim.restart(false)
  render(sim,false)
  expect(group.children).toHaveLength(2)
  expect(group.children.every(o=>!o.visible)).toBe(true)
  expect(visibleVertices()).toHaveLength(0)
})

it('loads the shoulder for the charge and fires the exhaust only in phase two', () => {
  const actor = createActor('boss')
  try {
    const jets = actor.root.getObjectByName('exhaust') as T.Mesh
    expect(jets.visible).toBe(false)
    actor.update(.2,{phase:2,state:'windup',attack:'charge',anticipation:1})
    expect(jets.visible).toBe(true)
    expect(actor.root.getObjectByName('spine')!.rotation.x).toBeLessThan(-.3)
    const points = jets.geometry.attributes.position
    expect(Array.from(points.array).every(Number.isFinite)).toBe(true)
    actor.update(.2,{phase:2,reduced:true})
    const snapshot = points.array.slice()
    actor.update(.2,{phase:2,reduced:true})
    expect(points.array).toEqual(snapshot)
  } finally {
    actor.dispose()
  }
})
