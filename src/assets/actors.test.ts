import { describe, expect, it } from 'vitest'
import * as T from 'three'
import { createActor } from './actors'
import { characters } from './manifest'

describe('Mallas articuladas en metros', () => {
  for (const spec of characters) {
    it(spec.id + ' conserva la pose de reposo y las articulaciones válidas', () => {
      const model = createActor(spec.id)
      const mesh = model.root.children[0] as T.SkinnedMesh
      try {
        model.update(1 / 60)
        model.root.updateMatrixWorld()
        mesh.computeBoundingBox()
        const box = mesh.boundingBox!.clone().applyMatrix4(mesh.matrixWorld)
        expect(box.min.y).toBeCloseTo(0, 1)
        expect(box.max.y / spec.scale).toBeGreaterThan(1.8)
        expect(box.max.y / spec.scale).toBeLessThan(2.12)
        const high = mesh.geometry.index!.count / 3
        expect(high).toBeLessThan(spec.id === 'hero' ? 35000 : spec.id === 'boss' ? 60000 : 15000)

        // Both shoulders should follow the spine, including during a wind-up.
        for (const side of ['1', '-1']) {
          const arm = mesh.skeleton.getBoneByName('arm' + side)!
          expect(arm.parent?.name).toBe('spine')
          expect(mesh.skeleton.getBoneByName('elbow' + side)!.parent).toBe(arm)
        }
        model.update(1 / 60, { state: 'windup', speed: 4, phase: 2 })
        model.distance(48)
        if (spec.id !== 'hero' && spec.id !== 'boss') {
          expect(mesh.geometry.index!.count / 3).toBeLessThan(high)
        }
        model.distance(3)
        expect(mesh.geometry.index!.count / 3).toBe(high)
        const joint = mesh.geometry.getAttribute('skinIndex')
        const weights = mesh.geometry.getAttribute('skinWeight')
        expect(joint.count).toBe(mesh.geometry.getAttribute('position').count)
        expect(Array.from(joint.array).every(x => x < mesh.skeleton.bones.length)).toBe(true)
        expect(Array.from(weights.array).every((x,i) => x === Number(i % 4 === 0))).toBe(true)
      } finally {
        model.dispose()
      }
    })
  }
})
