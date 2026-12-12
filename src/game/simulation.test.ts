import { afterEach, beforeEach, expect, it } from 'vitest'
import { GATE, SPAWN, TOWERS } from './map'
import { nextWaypoint } from './navigation'
import { Simulation, WEAPONS, type Input } from './simulation'

let sim: Simulation
beforeEach(async () => { sim = await Simulation.create() })
afterEach(() => sim.dispose())

function ticks(n: number, input: Partial<Input> = {}) {
  for (let i = 0; i < n; i++) sim.step(input)
}

function run(x: number, z: number) {
  const p = sim.player
  for (let frame = 0; frame < 900; frame++) {
    if (Math.hypot(p.x - x, p.z - z) < .2) return
    const yaw = Math.atan2(x - p.x, p.z - z)
    const fire = sim.enemies.some(e => e.hp && Math.hypot(p.x - e.x, p.z - e.z) < 18 &&
      Math.cos(yaw - Math.atan2(e.x - p.x, p.z - e.z)) > .94)
    const jump = sim.waves.some(w => Math.abs(Math.hypot(w.x - p.x, w.z - p.z) - w.radius - 2.3) < .18)
    sim.step({ yaw, forward: 1, run: true, interact: true, fire, jump })
  }
  throw new Error(`Missed (${x}, ${z}): ${JSON.stringify([p.x, p.y, p.z, sim.stage])}`)
}

const paths: [number, number][][] = [
  [[-29, 6], [-29, 25], [-32, 25]],
  [[0, -6], [16, -6], [16, -9.5], [35, -9.5], [35, 7]],
  [[-12, 6], [-12, -15], [-22, -15]],
]

function visit(index: number) {
  const path = paths[index]
  for (const point of path) run(...point)
  expect(sim.towers[index]).toBe(true)
  expect(sim.player.y).toBeGreaterThanOrEqual(TOWERS[index].y - .05)
  expect(sim.player.y).toBeLessThan(TOWERS[index].y + 1.5)
  for (const point of path.slice(0, -1).reverse()) run(...point)
  run(0, 6)
}

it.each(['012', '021', '102', '120', '201', '210'])('opens the gate through the north ramp (%s)', order => {
  sim.enemies.length = 0
  run(0, 6)
  for (const index of order) {
    visit(Number(index))
    sim.enemies.length = 0
  }
  expect(sim.towers).toEqual([true, true, true])
  run(0, -31.2)
  expect(sim.stage).toBe('intro')
  expect(sim.checkpoint).toBe(true)
  sim.skipIntro()
  expect(sim.stage).toBe('boss')
  ticks(2400)
  expect(sim.stage).toBe('defeat')
  for (let n = 0; n < 3; n++) {
    sim.restart()
    expect(sim.stage).toBe('intro')
    expect(sim.player.hp).toBe(100)
    expect(sim.player.z).toBeLessThan(GATE.z)
    expect(sim.boss?.hp).toBe(sim.boss?.maxHp)
    expect(sim.enemies).toHaveLength(1)
    expect(sim.waves).toEqual([])
    ticks(181)
    expect(sim.stage).toBe('boss')
  }
})

it('blocks a running jump and dodge at the closed gate and clips the camera', () => {
  sim.enemies.length = 0
  run(0, -24)
  ticks(50, { forward: 1, dodge: true, jump: true })
  expect(sim.player.z).toBeGreaterThan(GATE.z + 1)
  expect(sim.stage).toBe('yard')
  sim.step({ yaw: Math.PI })
  expect(sim.camera().z).toBeGreaterThan(GATE.z + 1)
})

it('uses the south ramp and drops onto the central shortcut', () => {
  sim.enemies.length = 0
  run(0, 37)
  run(35, 37)
  run(35, 13)
  expect(sim.player.y).toBeCloseTo(3, 1)
  expect(sim.towers[1]).toBe(true)
  run(25, 13)
  ticks(30)
  expect(sim.player.y).toBeCloseTo(0, 1)
})

it('does not let a cloistered enemy take a hit through stacked cars', () => {
  const guard = sim.enemies[0]
  guard.x = 19
  guard.z = 55
  sim.step({ fire: true, weapon: 2, yaw: Math.atan2(19, 2) - .055 })
  expect(guard.hp).toBe(guard.maxHp)
  expect(sim.events.map(e => e.type)).not.toContain('hit')
})

it('routes around a platform ledge, with no vertical jump in the graph', () => {
  const goal = { x: 32, y: 3, z: 10 }
  let at = { x: 26, y: 0, z: 10 }
  for (let n = 0; n < 40; n++) {
    const next = nextWaypoint(at, goal)
    expect(Math.abs(next.y - at.y)).toBeLessThanOrEqual(.5)
    at = next
    if (at.x === goal.x && at.z === goal.z) break
  }
  expect(at).toMatchObject(goal)
})

it('survives switching and reloading, and offers melee after running out', () => {
  sim.step({ fire: true })
  expect(sim.kills).toBe(1)
  expect(sim.player.ammo[1]).toBe(5)
  ticks(60)
  sim.step({ reload: true })
  expect(sim.player.reload).toBeGreaterThan(0)
  ticks(100)
  expect(sim.player.ammo[1]).toBe(6)
  expect(sim.player.reserve[1]).toBe(WEAPONS[1].reserve - 1)
  ticks(21, { weapon: 2, fire: true })
  expect(sim.player.ammo[2]).toBeLessThan(35)
  sim.player.ammo[2] = sim.player.reserve[2] = 0
  ticks(30, { fire: true })
  expect(sim.player.weapon).toBe(0)
  expect(sim.player.fire).toBeGreaterThan(0)
})

it('the opening runner telegraphs, hits, recovers, then defeats a stationary player', () => {
  const states = new Set<string>()
  for (let i = 0; i < 2400; i++) {
    states.add(sim.enemies[0].state)
    sim.step({})
  }
  expect(states).toEqual(new Set(['chase', 'windup', 'attack', 'recover']))
  expect(sim.stage).toBe('defeat')
  sim.restart()
  expect(sim.player).toMatchObject({ x: SPAWN.x, z: SPAWN.z, hp: 100 })
  expect(sim.towers.some(Boolean)).toBe(false)
  expect(sim.time).toBe(0)
})

function defeatBoss() {
  run(0, -31.2)
  ticks(181)
  const phases = new Set<number>()
  for (let i = 0; i < 60 * 60 && sim.stage === 'boss'; i++) {
    const b = sim.boss!
    phases.add(b.phase)
    const p = sim.player
    sim.step({ yaw: Math.atan2(b.x - p.x, p.z - b.z), pitch: .02, aim: true, fire: true,
      weapon: 2, right: p.dodge > 0 ? 1 : 0,
      jump: sim.waves.some(w => Math.abs(Math.hypot(w.x - p.x, w.z - p.z) - w.radius - 2.3) < .12),
      dodge: b.state === 'windup' && b.timer < .14 && (b.attack === 'charge' || b.attack === 'slam') })
  }
  expect(phases).toEqual(new Set([1, 2]))
  expect(sim.stage).toBe('victory')
  sim.restart(false)
  expect(sim.checkpoint).toBe(false)
  expect(sim.boss).toBeUndefined()
  expect(sim.towers.every(Boolean)).toBe(false)
}

it('plays from the spawn to victory by input alone', { timeout: 30_000 }, () => {
  run(0, 6)
  for (const tower of [0, 2, 1]) visit(tower)
  defeatBoss()
})

it('pauses a defense outside the area and loses no time on re-entry', () => {
  sim.campaign = true
  sim.enemies.length = 0
  run(0, 37)
  run(35, 37)
  run(35, 13)
  expect(sim.defense?.index).toBe(1)
  expect(sim.towers[1]).toBe(false)
  run(35, 30)
  expect(sim.defense?.paused).toBe(true)
  const left = sim.defense?.remaining
  ticks(90)
  expect(sim.defense?.remaining).toBe(left)
  run(35, 23)
  expect(sim.defense?.paused).toBe(false)
  expect(sim.defense!.remaining).toBeLessThan(left!)
  sim.restart(false)
  expect(sim.defense).toBeUndefined()
})

function holdTower(index: number) {
  const waves = new Set<number>()
  const p = sim.player
  for (let frame = 0; frame < 11_000 && sim.defense && sim.stage === 'yard'; frame++) {
    waves.add(sim.defense.wave)
    const dist = (e: typeof sim.enemies[number]) => Math.hypot(e.x - p.x, p.z - e.z)
    const foes = sim.enemies.filter(e => e.hp && e.awake).sort((a, b) => dist(a) - dist(b))
    const target = foes[(frame % 240 > 154 && foes.length > 1) ? 1 : 0]
    const jump = sim.waves.some(w => Math.abs(Math.hypot(w.x - p.x, w.z - p.z) - w.radius - 2.3) < .16)
    if (!target) sim.step({ jump, reload: true })
    else sim.step({ yaw: Math.atan2(target.x - p.x, p.z - target.z),
      pitch: Math.atan2(target.y - p.y - .57, dist(target) + 1.65),
      aim: true, weapon: 1, fire: true, jump })
  }
  expect(sim.stage, `tower ${index} at ${sim.time}s, ${sim.kills} kills`).toBe('yard')
  expect(waves).toEqual(new Set([1, 2, 3, 4, 5, 6, 7, 8]))
  expect(sim.towers[index]).toBe(true)
}

it('wins the campaign with movement and combat input only, reversing the tower order', { timeout: 90_000 }, () => {
  sim.campaign = true
  run(0, 6)
  for (const index of [2, 0, 1]) {
    const path = paths[index]
    for (const point of path) run(...point)
    if (index === 1) run(32, 7)
    holdTower(index)
    for (const point of path.slice(0, -1).reverse()) run(...point)
    run(0, 6)
  }
  expect(sim.time).toBeGreaterThan(504)
  defeatBoss()
})

it('restores the last defended tower on defeat and clears progress for a new run', { timeout: 30_000 }, () => {
  sim.campaign = true
  run(0, 6)
  for (const point of paths[2]) run(...point)
  holdTower(2)
  const { time, kills } = sim
  run(-12, -15)
  run(-12, 6)
  for (const point of paths[0]) run(...point)
  ticks(60 * 60)
  expect(sim.stage).toBe('defeat')
  sim.restart()
  expect(sim.time).toBe(time)
  expect(sim.kills).toBe(kills)
  expect(sim.player.hp).toBe(100)
  expect(sim.towers).toEqual([false, false, true])
  expect(sim.checkpoint).toBe(false)
  expect(sim.defense).toBeUndefined()
  sim.restart(false)
  expect(sim.towers.some(Boolean)).toBe(false)
  expect(sim.player.x).toBe(SPAWN.x)
})
