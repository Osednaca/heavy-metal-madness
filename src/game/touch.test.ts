import { afterEach, expect, it, vi } from 'vitest'
import { Controls } from './input'

afterEach(() => vi.unstubAllGlobals())

function controls() {
  const captured = new Set<number>()
  const pressed = new Set<string>()
  const style = new Map<string, string>()
  let target = ''
  let intro = false
  const surface = Object.assign(new EventTarget(), {
    clientWidth: 800, dataset: {}, classList: { remove() {} },
    setPointerCapture: (id: number) => captured.add(id),
    hasPointerCapture: (id: number) => captured.has(id),
    releasePointerCapture: (id: number) => captured.delete(id),
    closest() {
      const touch = target
      return !touch ? null : {
        dataset: { touch },
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }),
        classList: {
          add: () => pressed.add(touch), remove: () => pressed.delete(touch),
          toggle: (_: string, on: boolean) => on ? pressed.add(touch) : pressed.delete(touch),
        },
        style: { setProperty: style.set.bind(style), removeProperty: style.delete.bind(style) },
      }
    },
  })
  const doc = Object.assign(new EventTarget(), {
    body: { classList: { contains: (name: string) => name === 'touch' } },
    getElementById: (id: string) => id === 'touchControls' ? surface : null,
  })
  vi.stubGlobal('window', new EventTarget())
  vi.stubGlobal('document', doc)
  const canvas = Object.assign(new EventTarget(), { requestPointerLock: vi.fn() })
  const pause = vi.fn(() => input.release())
  const skip = vi.fn(() => { intro = false })
  const input: Controls = new Controls(canvas as unknown as HTMLCanvasElement, {
    pause, skip, cinematic: () => intro, radio: vi.fn(), previous: vi.fn(), next: vi.fn(),
  })
  function pointer(type: string, id: number, x = 50, y = 50, action = '') {
    target = action
    surface.dispatchEvent(Object.assign(new Event(type), {
      pointerId: id, clientX: x, clientY: y, pointerType: 'touch',
    }))
    if (type !== 'pointerdown' && type !== 'pointermove') captured.delete(id)
  }
  const down = (action: string, id = 1) => pointer('pointerdown', id, 50, 50, action)
  const tap = (action: string, id = 1) => { down(action, id); pointer('pointerup', id) }
  input.capture(0, 0)
  return {
    input, down, tap, pointer, canvas, captured, pressed, style, skip, pause,
    intro: () => { intro = true }, read: () => input.read(2, 1),
  }
}

it('moves, sprints and drags on fire at once without requesting pointer lock', () => {
  const { down, input, canvas, pointer, style, pressed, read } = controls()
  expect(canvas.requestPointerLock).not.toHaveBeenCalled()
  down('move')
  pointer('pointermove', 1, 50, 48)
  expect(read().forward).toBeCloseTo(0)
  pointer('pointermove', 1, 50, 34)
  expect(read()).toMatchObject({ run: false, forward: expect.closeTo(4 / 9) })
  pointer('pointermove', 1, 50, -20)
  expect(style.get('--stick-y')).toBe('-32px')
  down('fire', 2)
  pointer('pointermove', 2, 98, 26)
  expect(read()).toMatchObject({
    run: true, forward: 1, fire: true, yaw: expect.closeTo(Math.PI / 10), pitch: expect.closeTo(Math.PI / 20),
  })
  pointer('pointercancel', 1)
  expect(read()).toMatchObject({ forward: 0, run: false, fire: true })
  expect(style.size).toBe(0)
  pointer('lostpointercapture', 2)
  expect(read().fire).toBe(false)
  expect(pressed.size).toBe(0)
  input.dispose()
})

it('retains short taps for one step and ignores synthetic mouse and cancelled actions', () => {
  const { down, tap, input, canvas, pointer, read } = controls()
  for (const action of ['fire', 'weapon', 'jump', 'dodge', 'interact', 'reload']) tap(action)
  expect(read()).toMatchObject({ fire: true, weapon: 0, jump: true, dodge: true, reload: true, interact: true })
  down('fire')
  pointer('pointercancel', 1)
  canvas.dispatchEvent(Object.assign(new Event('mousedown'), { button: 0 }))
  expect(read()).toMatchObject({
    fire: false, weapon: undefined, jump: false, dodge: false, reload: false, interact: false,
  })
  input.dispose()
})

it('toggles precision aim and keeps camera ownership when a second finger fires', () => {
  const { input, tap, down, pointer, read } = controls()
  input.sensitivity = 0.5
  tap('aim')
  down('')
  down('fire', 2)
  pointer('pointermove', 2, 146, 50)
  pointer('pointermove', 1, 98, 50)
  expect(read()).toMatchObject({ aim: true, fire: true, yaw: expect.closeTo(Math.PI * 0.033) })
  pointer('pointerup', 1)
  tap('aim')
  expect(read().aim).toBe(false)
  window.dispatchEvent(new Event('resize'))
  expect(read().fire).toBe(false)
  input.dispose()
})

it('clears input for the boss intro, pause and blur and releases active captures', () => {
  const { down, tap, read, intro, skip, pause, input, pressed, captured } = controls()
  tap('aim')
  down('fire')
  intro()
  expect(read()).toMatchObject({ fire: false, aim: false })
  tap('skip', 2)
  expect(skip).toHaveBeenCalledOnce()
  down('move')
  down('pause', 2)
  expect(pause).toHaveBeenCalledOnce()
  expect(pressed.size + captured.size).toBe(0)
  input.capture(0, 0)
  down('fire')
  window.dispatchEvent(new Event('blur'))
  expect(pause).toHaveBeenCalledTimes(2)
  input.capture(0, 0)
  expect(read().fire).toBe(false)
  input.dispose()
})
