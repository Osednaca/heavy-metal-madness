import { readFile } from 'node:fs/promises'
import { describe, expect, it, vi } from 'vitest'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { characters } from './manifest'
import { createActor, loadCast } from './actors'

describe('Reparto exportado en Blender', () => {
  for (const spec of characters) {
    it(spec.id + ' importa color, pesos y una pose independiente por instancia', async () => {
      // Replace just the network transport. Use Three's real parser, skeleton and animation.
      const transport = vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(async function (url) {
        const file = await readFile('public/models/cast/' + spec.id + '.glb')
        expect(url).toContain('models/cast/' + spec.id + '.glb')
        return this.parseAsync(Uint8Array.from(file).buffer, '')
      })
      try {
        await loadCast(spec.id)
      } finally {
        transport.mockRestore()
      }
      const first = createActor(spec.id)
      const second = createActor(spec.id)
      try {
        const body = first.root.children[0]
        const twin = second.root.children[0]
        expect(body.geometry).toBe(twin.geometry)
        expect(body.skeleton.bones.length).toBe(11)
        // GLTFLoader stores normalized RGBA16. The fallback has RGB32 instead.
        expect(body.geometry.getAttribute('color').itemSize).toBe(4)
        expect(body.geometry.index.count / 3).toBeLessThan(15000)
        const { position, normal, skinIndex, skinWeight } = body.geometry.attributes
        expect(skinIndex.count).toBe(position.count)
        expect(normal.count).toBe(position.count)
        // Smooth faces share vertices instead of splitting every triangle.
        expect(position.count).toBeLessThan(body.geometry.index.count / 3)
        let mixed = 0, maxNormalError = 0, maxWeightError = 0
        for (let i = 0; i < position.count; i++) {
          const length = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i))
          maxNormalError = Math.max(maxNormalError, Math.abs(length - 1))
          const total = skinWeight.getX(i) + skinWeight.getY(i) + skinWeight.getZ(i) + skinWeight.getW(i)
          maxWeightError = Math.max(maxWeightError, Math.abs(total - 1))
          if (skinWeight.getY(i) > 0) mixed++
        }
        expect(maxNormalError).toBeLessThan(.01)
        expect(maxWeightError).toBeLessThan(.001)
        expect(mixed).toBeGreaterThan(0)
        const elbow = body.skeleton.getBoneByName('arm1')
        const other = twin.skeleton.getBoneByName('arm1')
        expect(elbow).not.toBe(other)
        first.update(0.1, { state: 'windup', speed: 3 })
        expect(elbow.rotation.x).toBeGreaterThan(other.rotation.x)
        first.root.updateMatrixWorld()
        body.computeBoundingBox()
        expect(body.boundingBox.max.y).toBeGreaterThan(1.8)
        expect(body.boundingBox.min.y).toBeGreaterThan(-0.12)
        if (['runner', 'amp', 'tank'].includes(spec.id)) {
          first.distance(30)
          expect(body.geometry.index.count).toBeLessThan(twin.geometry.index.count)
          const far = body.geometry.attributes
          const feet = new Set()
          for (let i = 0; i < far.position.count; i++) {
            if (far.position.getY(i) < .05) feet.add(body.skeleton.bones[far.skinIndex.getX(i)].name)
          }
          expect(feet).toEqual(new Set(['boot-1', 'boot1']))
          first.distance(18)
          expect(body.geometry).toBe(twin.geometry)
        }
      } finally {
        first.dispose()
        second.dispose()
      }
    })
  }
})
