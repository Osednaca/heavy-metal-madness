import { afterEach, expect, it, vi } from 'vitest'
import { PerspectiveCamera, Vector3 } from 'three'
import { Controls } from './input'
import { Shot } from './engineCamera'
import type { Simulation } from './simulation'

afterEach(() => vi.unstubAllGlobals())

function rig() {
  const win = new EventTarget()
  const doc = Object.assign(new EventTarget(), {
    pointerLockElement: null as EventTarget | null,
    exitPointerLock() {
      doc.pointerLockElement = null
      doc.dispatchEvent(new Event('pointerlockchange'))
    },
  })
  const canvas = Object.assign(new EventTarget(), {
    requestPointerLock() {
      doc.pointerLockElement = canvas
      doc.dispatchEvent(new Event('pointerlockchange'))
      return Promise.resolve()
    },
  })
  vi.stubGlobal('window', win)
  vi.stubGlobal('document', doc)
  const pause = vi.fn(() => input.release())
  const radio = vi.fn()
  const input: Controls = new Controls(canvas as unknown as HTMLCanvasElement, {
    pause, radio, previous: vi.fn(), next: vi.fn(), cinematic: () => false, skip: vi.fn(),
  })
  const key = (code: string) => win.dispatchEvent(Object.assign(new Event('keydown'), { code }))
  input.capture(0, 0)
  return { doc, canvas, input, key, pause, radio }
}

it('keeps clicks between frames, consumes single actions once and wraps weapon selection', () => {
  const { canvas, input, key } = rig()
  key('KeyW')
  key('Space')
  canvas.dispatchEvent(Object.assign(new Event('mousedown'), { button: 0 }))
  window.dispatchEvent(Object.assign(new Event('mouseup'), { button: 0 }))
  canvas.dispatchEvent(Object.assign(new Event('wheel'), { deltaY: -1 }))
  expect(input.read(0, 1 / 60)).toMatchObject({ forward: 1, jump: true, fire: true, weapon: 2 })
  expect(input.read(2, 1 / 60)).toMatchObject({ forward: 1, jump: false, fire: false, weapon: undefined })
  input.dispose()
})

it('drops held keys and pauses exactly once on capture loss, including after re-entry', () => {
  const { doc, input, key, pause, radio } = rig()
  for (let i = 1; i <= 3; i++) {
    key('KeyW')
    doc.exitPointerLock()
    window.dispatchEvent(new Event('blur'))
    expect(pause).toHaveBeenCalledTimes(i)
    input.capture(0, 0)
    expect(input.read(1, 1 / 60).forward).toBe(0)
  }
  input.dispose()
  key('KeyM')
  expect(radio).not.toHaveBeenCalled()
})

it('preserves the physics centre ray during impact, including ADS and reduced motion', () => {
  const camera = new PerspectiveCamera()
  const shot = new Shot(camera)
  const yaw = 0.8, pitch = 0.24
  const sim = {
    player: { yaw, pitch, speed: 0, aim: 1 },
    time: 0.17, camera: () => ({ x: 2, y: 3, z: 4 }),
  } as Simulation
  shot.play(sim, [{ type: 'hurt', x: 0, y: 0, z: 0 }], 1 / 60, false)
  expect(camera.position.toArray()).toEqual([2, 3, 4])
  expect(camera.rotation.z).not.toBe(0)
  const ray = camera.getWorldDirection(new Vector3())
  expect(ray.x).toBeCloseTo(Math.sin(yaw) * Math.cos(pitch))
  expect(ray.y).toBeCloseTo(Math.sin(pitch))
  expect(ray.z).toBeCloseTo(-Math.cos(yaw) * Math.cos(pitch))
  shot.play(sim, [], 1 / 60, true)
  expect(camera.rotation.z).toBe(0)
  expect(camera.fov).toBe(42)
})
