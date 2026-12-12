import * as T from 'three'
import { createActor, fractureSource } from '../assets/actors'
import { random } from '../assets/forge'
import { BLOCKS, GATE, ground } from './map'
import type { EnemyKind, GameEvent } from './simulation'

const obstacles = [...BLOCKS.filter(b => b.kind !== 'platform' && b.kind !== 'ramp'), GATE]

// Resolve a small sphere against nearby scenery, keeping tangential velocity.
// The existing ground sample handles the sloped deck and the ramp transitions.
function bounce(p: T.Vector3, velocity: T.Vector3, r: number, open: boolean) {
  let floor = ground(p.x, p.z)
  for (const b of obstacles) {
    if (p.y - r >= b.h || (open && b === GATE)) continue
    const dx = b.w / 2 + r - Math.abs(p.x - b.x)
    const dz = b.d / 2 + r - Math.abs(p.z - b.z)
    if (dx <= 0 || dz <= 0) continue
    if (b.h + r - p.y <= Math.min(dx, dz)) {
      floor = Math.max(floor, b.h)
      continue
    }
    const axis = dx < dz ? 'x' : 'z'
    const normal = p[axis] < b[axis] ? -1 : 1
    p[axis] += normal * Math.min(dx, dz)
    if (velocity[axis] * normal < 0) velocity[axis] *= -.46
  }
  return floor + r
}

// Reuse the exact Blender surfaces, but give each piece a pivot of its own.
// Follow connected islands so a blended knee or elbow can't stretch between pieces.
function fracture(kind: EnemyKind) {
  const { body, scale } = fractureSource(kind)
  const fallback = body ? undefined : createActor(kind)
  const source = body ?? fallback!.root.children.find(o => o instanceof T.SkinnedMesh)!
  const geo = source.geometry.clone()
  const names = source.skeleton.bones.map(b => b.name)
  fallback?.dispose()
  const { position, skinWeight, skinIndex } = geo.attributes
  const index = geo.getIndex()!
  const parent = Uint32Array.from({ length: position.count }, (_, i) => i)
  function root(i: number) {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]]
      i = parent[i]
    }
    return i
  }
  for (let i = 0; i < index.count; i += 3) {
    const a = root(index.getX(i))
    parent[root(index.getX(i + 1))] = a
    parent[root(index.getX(i + 2))] = a
  }
  const islands = new Map<number, T.Box3>()
  const p = new T.Vector3()
  for (let i = 0; i < position.count; i++) {
    const key = root(i)
    if (!islands.has(key)) islands.set(key, new T.Box3())
    islands.get(key)!.expandByPoint(p.fromBufferAttribute(position, i))
  }

  const pieces = [...names, 'pauldron-1', 'pauldron1']
  const boxes = pieces.map(() => new T.Box3())
  const ids = new Map<number, number>()
  for (const [key, box] of islands) {
    const { x, y } = box.getCenter(p)
    let name = names[skinIndex.getX(key)]
    const side = x < 0 ? -1 : 1
    if (/^(arm|elbow)/.test(name)) name = (y > 1.162 ? 'arm' : 'elbow') + side
    if (/^(thigh|boot)/.test(name)) name = (y > .52 ? 'thigh' : 'boot') + side
    // Speaker casings have separate top and bottom caps at the hard edges.
    if (name === 'spine' && Math.abs(x) > .21) name = 'pauldron' + side
    const id = pieces.indexOf(name)
    ids.set(key, id)
    boxes[id].union(box)
  }
  const parts = boxes.map((box, i) => ({
    name: pieces[i], pivot: box.getCenter(new T.Vector3()).multiplyScalar(scale),
    radius: T.MathUtils.clamp(box.getSize(p).length() * .245, .06, .2) * scale,
  }))
  for (let i = 0; i < position.count; i++) {
    const id = ids.get(root(i))!
    p.fromBufferAttribute(position, i).multiplyScalar(scale).sub(parts[id].pivot)
    position.setXYZ(i, p.x, p.y, p.z)
    skinIndex.setXYZW(i, id, 0, 0, 0)
    skinWeight.setXYZW(i, 1, 0, 0, 0)
  }
  return { geo, parts }
}

export function wreckage(parent: T.Group, halo: T.Texture) {
  const group = new T.Group()
  group.name = 'wreckage'
  group.visible = false
  parent.add(group)
  const rand = random(3719)
  const pose = new T.Object3D()
  const up = new T.Vector3(0, 1, 0)
  const material = new T.MeshStandardMaterial({
    vertexColors: true, side: T.DoubleSide, roughness: .65, metalness: .15,
  })
  const kinds: EnemyKind[] = ['runner', 'amp', 'tank', 'boss']
  const slots = kinds.flatMap(kind => {
    const { geo, parts } = fracture(kind)
    return Array.from({ length: kind === 'boss' ? 1 : 2 }, () => {
      const mesh = new T.SkinnedMesh(geo, material)
      mesh.name = 'fracture-' + kind
      mesh.visible = mesh.frustumCulled = false
      const chunks = parts.map(({ name, pivot, radius }) => {
        const bone = new T.Bone()
        bone.name = name
        mesh.add(bone)
        return { bone, pivot, radius, velocity: new T.Vector3(), spin: new T.Vector3() }
      })
      mesh.bind(new T.Skeleton(chunks.map(c => c.bone)))
      group.add(mesh)
      return { mesh, chunks, kind, age: 0, duration: 0 }
    })
  })
  const shadows = new T.InstancedMesh(new T.PlaneGeometry().rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ map: halo, color: 0x110b12, transparent: true, opacity: .77, depthWrite: false }),
    slots.reduce((sum, slot) => sum + slot.chunks.length, 0))
  shadows.frustumCulled = false
  group.add(shadows)

  function explode(event: GameEvent, reduced: boolean) {
    const kind = event.enemyKind ?? 'runner'
    const matches = slots.filter(s => s.kind === kind)
    const slot = matches.find(s => !s.mesh.visible) ?? matches.reduce((a, b) => a.age > b.age ? a : b)
    const yaw = -(event.yaw ?? 0)
    slot.age = 0
    slot.duration = reduced ? .65 : kind === 'boss' ? 1.46 : 1.21
    slot.mesh.visible = true
    for (const { bone, pivot, velocity, spin } of slot.chunks) {
      const head = bone.name === 'skull', shoulder = bone.name.startsWith('pauldron')
      bone.position.copy(pivot).applyAxisAngle(up, yaw)
      const side = Math.sign(pivot.x) || (rand() < .5 ? -1 : 1)
      const force = reduced ? .29 : kind === 'boss' ? 1.46 : 1
      velocity.set(side * (shoulder ? 5.3 : head ? 1.65 : 1.2 + rand() * 3.1),
        head ? 5.15 : shoulder ? 3.7 : .35 + rand() * 4.15, (rand() - .5) * 5.3)
        .multiplyScalar(force).applyAxisAngle(up, yaw)
      bone.position.add(event).addScaledVector(velocity, .032)
      bone.rotation.set(0, yaw, 0)
      spin.set(rand() - .45, rand() - .38, -side * (.3 + rand() * .4))
        .multiplyScalar((head ? 5 : 17) * force)
    }
  }

  function update(dt: number, events: GameEvent[], reduced: boolean, reset: boolean, open: boolean) {
    for (const slot of slots) {
      if (!slot.mesh.visible) continue
      slot.age += dt
      if (reset || slot.age >= slot.duration) slot.mesh.visible = false
    }
    for (const e of events) if (e.type === 'kill') explode(e, reduced)
    group.visible = slots.some(s => s.mesh.visible)
    if (!group.visible) return
    shadows.count = 0
    for (const slot of slots) {
      if (!slot.mesh.visible) continue
      const shrink = T.MathUtils.smootherstep(slot.duration - slot.age, 0, .34)
      for (const { bone, velocity, spin, radius } of slot.chunks) {
        // The ending camera keeps ticking after victory, even with the simulation
        // frozen. Substep the bounce to keep heavy chunks on the foundry ramps.
        for (let remaining = slot.age ? dt : 0; remaining > 0; remaining -= 1 / 60) {
          const step = Math.min(remaining, 1 / 60)
          velocity.y -= 21 * step
          const p = bone.position.addScaledVector(velocity, step)
          const floor = bounce(p, velocity, radius * shrink, open)
          if (p.y <= floor && velocity.y < 0) {
            p.y = floor
            velocity.multiplyScalar(.65)
            velocity.y = velocity.y < -.92 ? -velocity.y * .58 : 0
            spin.multiplyScalar(.61)
          }
          bone.rotation.x += spin.x * step
          bone.rotation.y += spin.y * step
          bone.rotation.z += spin.z * step
        }
        bone.scale.setScalar(shrink)
        const p = bone.position, y = ground(p.x, p.z)
        pose.position.set(p.x, y + .026, p.z)
        pose.scale.setScalar(5.4 * radius * shrink / (1 + .85 * (p.y - y)))
        pose.updateMatrix()
        shadows.setMatrixAt(shadows.count++, pose.matrix)
      }
    }
    shadows.instanceMatrix.needsUpdate = true
  }
  return update
}
