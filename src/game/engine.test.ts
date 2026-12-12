import { afterEach, expect, it, vi } from 'vitest'
import { PerspectiveCamera, Vector3 } from 'three'
import { Controls } from './input'
import { Shot } from './engineCamera'
import { Simulation } from './simulation'
import { GATE } from './map'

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
  const move = (movementX: number, movementY = 0) =>
    doc.dispatchEvent(Object.assign(new Event('mousemove'), { movementX, movementY }))
  input.capture(0, 0)
  return { doc, canvas, input, key, move, pause, radio }
}

it.each([[1, 2856], [2.5, 1142], [0.25, 2856]])(
  'ignores pointer jumps while strafing at sensitivity %s, without a delayed turn',
  (sensitivity, jump) => {
    const { input, key, move } = rig()
    input.sensitivity = sensitivity
    key('KeyW')
    key('KeyD')
    move(jump)
    move(-jump, 1)
    move(jump)
    move(1, -jump)
    for (let n = 0; n < 12; n++) {
      expect(input.read(1, 1 / 60)).toMatchObject({ forward: 1, right: 1, yaw: 0, pitch: 0 })
    }
    move(NaN)
    move(10, -5)
    for (let n = 0; n < 10; n++) input.read(1, 1 / 60)
    const next = input.read(1, 1 / 60)
    expect(next.yaw).toBeCloseTo(10 * 0.0022 * sensitivity, 6)
    expect(next.pitch).toBeCloseTo(5 * 0.0022 * sensitivity, 6)
    input.dispose()
  },
)

it('bounds a single burst without queuing its excess, but preserves a continuous fast sweep', () => {
  const { input, move, canvas } = rig()
  for (let i = 0; i < 30; i++) move(100)
  for (let n = 0; n < 12; n++) input.read(1, 1 / 60)
  const start = input.read(1, 1 / 60).yaw
  expect(start).toBeGreaterThan(0)
  expect(start).toBeLessThan(Math.PI / 2)
  for (let i = 0; i < 16; i++) {
    move(100)
    move(100)
    input.read(1, 1 / 60)
  }
  canvas.dispatchEvent(Object.assign(new Event('mousedown'), { button: 2 }))
  move(-100)
  for (let n = 0; n < 12; n++) input.read(1, 1 / 60)
  expect(input.read(1, 1 / 60).yaw).toBeCloseTo(start + (3200 - 100 * 0.66) * 0.0022, 6)
  input.dispose()
})

it('ignores motion before the lock loss notification and starts a fresh capture at the given angle', () => {
  const { input, doc, move } = rig()
  doc.pointerLockElement = null
  move(120, 40)
  expect(input.read(1, 1 / 60)).toMatchObject({ yaw: 0, pitch: 0 })
  doc.dispatchEvent(new Event('pointerlockchange'))
  input.capture(-2, 0.4)
  move(2856)
  expect(input.read(1, 1 / 60)).toMatchObject({ yaw: -2, pitch: 0.4 })
  input.dispose()
})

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
    time: 0.17, cameraPortrait: 0, camera: () => ({ x: 2, y: 3, z: 4 }),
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

it.each([0, 1])('keeps the hero left of the reticle in portrait and restores landscape at aim %s', async aim => {
  const sim = await Simulation.create()
  try {
    const camera = new PerspectiveCamera()
    const shot = new Shot(camera)
    const p = sim.player
    p.yaw = 0.7
    p.aim = aim
    const original = sim.camera()
    for (const [width, height] of [[390, 844], [320, 800], [768, 1024]]) {
      shot.resize(sim, width, height)
      shot.play(sim, [], 1 / 60, true)
      camera.updateMatrixWorld()
      const head = new Vector3(p.x, p.y + 1.7, p.z).project(camera)
      expect(head.x).toBeGreaterThan(-0.8)
      expect(head.x).toBeLessThan(-0.25)
      expect(Math.abs(head.y)).toBeLessThan(0.2)
      const eye = sim.camera()
      const target = new Vector3(eye.x + 10 * Math.sin(p.yaw), eye.y + 10 * Math.tan(p.pitch),
        eye.z - 10 * Math.cos(p.yaw)).project(camera)
      expect(target.x).toBeCloseTo(0, 6)
      expect(target.y).toBeCloseTo(0, 6)
    }
    shot.resize(sim, 844, 390)
    shot.play(sim, [], 1 / 60, true)
    expect(sim.camera()).toEqual(original)
    expect(camera.fov).toBe(aim ? 42 : 58)

    // The longer portrait boom must not reach through the closed gate.
    p.z = GATE.z + 2.4
    p.yaw = Math.PI
    shot.resize(sim, 390, 844)
    shot.play(sim, [], 1 / 60, true)
    expect(camera.position.z).toBeGreaterThan(GATE.z + GATE.d / 2)
    expect(camera.position.z).toBeLessThan(p.z - 1)
    expect(camera.position.z).toBe(sim.camera().z)
  } finally {
    sim.dispose()
  }
})
