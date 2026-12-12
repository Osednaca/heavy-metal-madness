import * as T from 'three'
import { amber, cyan, random, steel } from '../assets/forge'
import { ground } from './map'
import { wreckage } from './fracture'
import { WEAPONS, type GameEvent, type Simulation } from './simulation'

// Each batch owns a circular pool. The world releases all five meshes and the shared halo.
function batch(parent: T.Group, name: string, capacity: number, geometry: T.BufferGeometry, material: T.Material) {
  const mesh = new T.InstancedMesh(geometry, material, capacity)
  mesh.name = name
  // Sort all bursts consistently even when their first bounding spheres differ.
  mesh.renderOrder = name === 'sparks' ? 2 : name === 'light' ? 1 : 0
  mesh.visible = mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  parent.add(mesh)
  const slots = Array.from({ length: capacity }, () => ({
    position: new T.Vector3(), velocity: new T.Vector3(), color: new T.Color(),
    life: 0, duration: 0, radius: 0, length: 0,
  }))
  let cursor = 0
  function emit(at: T.Vector3, tint: number, duration: number, radius: number, length = 0) {
    const p = slots[cursor]
    cursor = (cursor + 1) % capacity
    p.position.copy(at)
    p.velocity.setScalar(0)
    p.color.setHex(tint)
    p.duration = p.life = duration
    p.radius = radius
    p.length = length
    return p
  }
  function draw(transform: (p: typeof slots[number], fade: number) => void) {
    mesh.count = 0
    for (const p of slots) {
      if (p.life <= 0) continue
      transform(p, p.life / p.duration)
      pose.updateMatrix()
      mesh.setMatrixAt(mesh.count, pose.matrix)
      mesh.setColorAt(mesh.count++, tint)
    }
    mesh.visible = mesh.count > 0
    if (mesh.visible) mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = true
  }
  function advance(dt: number) {
    for (const p of slots) if (p.life > 0) p.life -= dt
  }
  return { emit, draw, advance }
}

const pose = new T.Object3D(), tint = new T.Color(), zAxis = new T.Vector3(0, 0, 1)
const hot = 0xffedb3, arc = 0x9dffff, denim = 0x456391

// A torn corona of upward peeling tongues at the enemy's feet.
function corona() {
  const rand = random(344)
  const points: number[] = [], colors: number[] = []
  for (let i = 0; i < 23; i++) {
    const a = i * 2 * Math.PI / 23
    const r = .57 + rand() * .48
    for (const [angle, radius, y, value] of [
      [a, .29, .03, 1], [a + .21, .32, 0, .95], [a + .16, r, rand() * .3 + .04, .54],
    ]) {
      points.push(Math.sin(angle) * radius, y, Math.cos(angle) * radius)
      colors.push(value, value, value)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return geo
}

// A bent, torn sliver with differently lit faces.
function scrap() {
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute([
    -.89, .6, .58, -.39, -.92, .38, -.16, .81, -.51,
    .04, -.78, -.38, .68, 1, .56, .97, .28, .92, .56, -.62, .72,
  ], 3))
  geo.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5, 5, 3, 6])
  geo.computeVertexNormals()
  return geo
}

export function combatFx(parent: T.Group, halo: T.Texture, hero: T.Group) {
  const solid = { transparent: true, depthWrite: false, toneMapped: false }
  const additive = { ...solid, blending: T.AdditiveBlending }
  const streaks = batch(parent, 'sparks', 128, new T.OctahedronGeometry(), new T.MeshBasicMaterial(solid))
  const chips = batch(parent, 'scrap', 48, scrap(),
    new T.MeshStandardMaterial({ side: T.DoubleSide, flatShading: true, metalness: .28, roughness: .49 }))
  const flare = new T.MeshBasicMaterial({ ...additive, side: T.DoubleSide, vertexColors: true })
  flare.forceSinglePass = true
  const flares = batch(parent, 'shock', 6, corona(), flare)
  const card = new T.PlaneGeometry()
  const dust = batch(parent, 'dust', 40, card, new T.MeshBasicMaterial({
    map: halo, transparent: true, depthWrite: false, opacity: .44, toneMapped: false,
  }))
  const glow = batch(parent, 'light', 24, card, new T.MeshBasicMaterial({ ...additive, map: halo, opacity: .55 }))
  const batches = [streaks, chips, flares, dust, glow]
  const fracture = wreckage(parent, halo)
  const reactor = new T.Vector3()
  let overload = 0
  const hand = hero.getObjectByName('elbow1')
  const rand = random(1987)
  const at = new T.Vector3(), tip = new T.Vector3(), target = new T.Vector3()
  const dir = new T.Vector3(), side = new T.Vector3(), fan = new T.Vector3()
  const facing = new T.Euler(0, 0, 0, 'YXZ')
  let lastPlayer: Simulation['player'] | undefined, quiet = false

  function ray(origin: T.Vector3, axis: T.Vector3, length: number, width: number, color: number, life: number) {
    const p = streaks.emit(origin, color, life, width, length / 2)
    p.position.addScaledVector(axis, p.length)
    p.velocity.copy(axis)
  }

  function puff(center: T.Vector3, size: number, count: number) {
    for (let i = 0; i < count; i++) {
      const p = dust.emit(center, i % 2 ? 0x65525a : 0xffcb96, .33 + rand() * .27, size * (.92 + rand() * .46))
      p.velocity.set(rand() - .5, .48 + rand() * .86, rand() - .5)
    }
  }

  function impact(center: T.Vector3, scale: number, kill: boolean) {
    const count = quiet ? 3 : kill ? 22 : 11
    for (let i = 0; i < count; i++) {
      const angle = (i + rand()) * Math.PI * 2 / count
      const color = kill && i % 3 ? cyan : i % 2 ? hot : amber
      const p = streaks.emit(center, color, .19 + rand() * .24, (.013 + rand() * .018) * scale)
      p.velocity.set(Math.sin(angle), rand() * 1.65 - .48, Math.cos(angle))
        .multiplyScalar((quiet ? 2 : 3 + rand() * 5) * scale)
      p.position.addScaledVector(p.velocity, .055)
    }
    if (!quiet) glow.emit(center, kill ? cyan : amber, .15, 1.36 * scale)
    puff(center, scale * .85, quiet ? 1 : 3)
  }

  function detonate(center: T.Vector3, scale: number, boss: boolean) {
    const count = boss ? 34 : 22
    glow.emit(center, 0xff6415, .4, 2.05 * scale)
    glow.emit(center, hot, .28, .95 * scale)
    for (let i = 0; i < count; i++) {
      const angle = (i + rand()) * 2 * Math.PI / count
      const p = streaks.emit(center, i % 3 ? 0xff8a1a : hot, .39 + rand() * .42, .012 + rand() * .01)
      p.velocity.copy(side).multiplyScalar(Math.cos(angle))
      p.velocity.y += Math.sin(angle) + .31
      p.velocity.addScaledVector(dir.set(0, 0, 1).applyEuler(facing), rand() - .5)
        .normalize().multiplyScalar((3.6 + rand() * 5.4) * scale)
      p.position.addScaledVector(p.velocity, .038)
      if (i % 2 === 0) {
        const flame = glow.emit(p.position, i % 4 ? 0xff6818 : hot, .29 + rand() * .12, .21 + rand() * .34)
        flame.velocity.copy(p.velocity).multiplyScalar(.62)
      }
    }
  }

  function defeat(event: GameEvent, scale: number) {
    const floor = at.set(event.x, event.y + .09, event.z)
    const boss = event.enemyKind === 'boss'
    if (!quiet) {
      flares.emit(floor, boss ? amber : cyan, .31, scale * 1.72)
      detonate(target, scale, boss)
      for (let i = 0; i < 6; i++) {
        const angle = i * 2 * Math.PI / 6
        const p = dust.emit(target, i % 2 ? 0x181523 : 0x685347, .54 + rand() * .26, 1.5 * scale)
        p.velocity.set(Math.cos(angle), rand() + .34, Math.sin(angle)).multiplyScalar(scale * 1.8)
      }
      if (boss) {
        reactor.copy(target)
        overload = .25
      }
    }
    for (let i = 0; i < (quiet ? 3 : 13); i++) {
      const angle = rand() * 2 * Math.PI
      const p = chips.emit(target, i % 2 ? denim : steel, .61 + rand() * .35, (.061 + rand() * .075) * scale)
      p.velocity.set(Math.sin(angle), rand() * 1.47 + .31, Math.cos(angle))
        .multiplyScalar((quiet ? 1 : 2 + rand() * 2.3) * scale)
      p.position.addScaledVector(p.velocity, .08)
    }
    if (!quiet) {
      for (const sign of [-1, 1]) ray(target, fan.copy(side).multiplyScalar(sign), scale * 1.14, .026, arc, .19)
    }
  }

  function fire(sim: Simulation, event: GameEvent, hit?: GameEvent) {
    const heavy = event.type === 'shotgun'
    const origin = at.set(event.x, event.y + 1.3, event.z)
    const forward = dir.set(0, 0, -1).applyEuler(facing)
    // Local end of each animated tool on the hero rig.
    if (hand) hand.localToWorld(tip.set(-.029, heavy ? -.91 : -.744, -.09))
    else tip.copy(origin).addScaledVector(forward, 1.1)
    if (sim.traceFraction(origin, tip) < 1) return
    if (hit?.type === 'hit') target.set(hit.x, hit.y + (sim.boss ? 2.7 : 1.05), hit.z)
    else target.copy(tip).addScaledVector(forward, WEAPONS[heavy ? 1 : 2].range)
    const fraction = sim.traceFraction(tip, target)
    const distance = tip.distanceTo(target) * fraction
    if (distance < .08) return
    const axis = dir.subVectors(target, tip).normalize()
    if (fraction < 1) impact(target.copy(tip).addScaledVector(axis, distance - .045), .72, false)
    puff(tip, heavy ? .53 : .32, quiet ? 1 : 2)
    if (quiet) return
    const size = Math.min(heavy ? 1 : .6, distance)
    glow.emit(tip, 0xff791d, .094, .82 * size)
    ray(tip, axis, .61 * size, .068 * size, hot, .073)
    for (let i = 0; i < 6; i++) {
      const angle = i * Math.PI / 3 + rand() * .32
      fan.copy(axis).addScaledVector(side, Math.cos(angle) * .88)
      fan.y += Math.sin(angle) * .88
      ray(tip, fan.normalize(), (.19 + rand() * .21) * size, .031 * size, amber, .065)
    }
    ray(tip, axis, distance, .013 * size, amber, .066)
  }

  return (sim: Simulation, dt: number, events: GameEvent[], reduced: boolean) => {
    const player = sim.player
    const reset = player !== lastPlayer || reduced !== quiet
    for (const pool of batches) pool.advance(reset ? Infinity : dt)
    fracture(dt, events, reduced, reset, sim.towers.every(Boolean))
    lastPlayer = player
    quiet = reduced
    facing.set(player.pitch, -player.yaw, 0)
    side.set(1, 0, 0).applyEuler(facing)
    if (reset) overload = 0
    if (overload > 0 && (overload -= dt) <= 0) {
      impact(reactor, 2.65, true)
      detonate(reactor, 1.7, true)
      puff(reactor, 3.65, 9)
    }
    for (const [index, event] of events.entries()) {
      if (event.type === 'shotgun' || event.type === 'smg') fire(sim, event, events[index + 1])
      if (event.type !== 'hit' && event.type !== 'kill') continue
      const kill = event.type === 'kill'
      if (!kill && events[index + 1]?.type === 'kill') continue
      const scale = sim.boss ? 1.88 : 1
      target.set(event.x, event.y + (sim.boss ? 2.7 : 1.05), event.z)
      target.addScaledVector(dir.set(0, 0, 1).applyEuler(facing), .34 * scale)
      impact(target, scale, kill)
      if (kill) defeat(event, scale)
    }

    streaks.draw((p, fade) => {
      const age = p.duration - p.life
      pose.position.copy(p.position)
      dir.copy(p.velocity)
      if (!p.length) {
        pose.position.addScaledVector(p.velocity, age)
        pose.position.y -= 9 * age * age
        dir.y -= 18 * age
      }
      const width = p.radius * Math.sqrt(fade)
      pose.scale.set(width, width, p.length || dir.length() * .032 * fade)
      pose.quaternion.setFromUnitVectors(zAxis, dir.normalize())
      tint.copy(p.color).multiplyScalar((.2 + .8 * fade) * (quiet ? .45 : 1))
    })
    chips.draw((p, fade) => {
      const age = p.duration - p.life
      pose.position.copy(p.position).addScaledVector(p.velocity, age)
      pose.position.y = Math.max(ground(pose.position.x, pose.position.z) + .035, pose.position.y - 10 * age * age)
      pose.rotation.set(age * 16, p.duration * 41, age * 19)
      pose.scale.set(1, .54, .17).multiplyScalar(p.radius * Math.min(1, fade * 3))
      tint.copy(p.color)
    })
    flares.draw((p, fade) => {
      pose.position.copy(p.position)
      pose.rotation.set(0, .32 * fade, 0)
      pose.scale.setScalar(p.radius * (1 - .81 * fade ** 3))
      tint.copy(p.color).multiplyScalar(.72 * fade ** 2)
    })
    dust.draw((p, fade) => {
      pose.position.copy(p.position).addScaledVector(p.velocity, p.duration - p.life)
      pose.rotation.copy(facing)
      pose.scale.setScalar(p.radius * Math.sqrt(fade) * (2.1 - 1.6 * fade))
      tint.copy(p.color)
    })
    glow.draw((p, fade) => {
      pose.position.copy(p.position).addScaledVector(p.velocity, p.duration - p.life)
      pose.rotation.copy(facing)
      pose.scale.setScalar(p.radius * (1.47 - .47 * fade))
      tint.copy(p.color).multiplyScalar(fade ** 2)
    })
  }
}
