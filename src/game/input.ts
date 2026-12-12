import type { Input } from './simulation'
import { TouchControls } from './touch'

const controls = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyR', 'KeyM', 'KeyJ', 'KeyK',
  'Digit1', 'Digit2', 'Digit3', 'ShiftLeft', 'ShiftRight', 'ControlLeft',
  'ControlRight', 'Escape', 'Enter', 'Space', 'Tab',
])

// Discard isolated cursor jumps before smoothing. Even a burst of smaller
// events can leave at most one radian of motion ahead of the camera.
const maxSamplePixels = 512
const maxSampleRadians = 0.8
const pendingTurn = (current: number, target: number) =>
  Math.max(current - 1, Math.min(current + 1, target))

type Commands = {
  pause(): void
  radio(): void
  previous(): void
  next(): void
  skip(): void
  cinematic(): boolean
}

// Hold continuous actions, but keep taps until the next simulation step.
export class Controls {
  private held = new Set<string>()
  private tapped = new Set<string>()
  private events = new AbortController()
  private active = false
  private captured = false
  private touch?: TouchControls
  private selection?: number
  private wheel = 0
  private targetYaw = 0
  private targetPitch = 0
  private yaw = 0
  private pitch = 0
  sensitivity = 1

  constructor(private canvas: HTMLCanvasElement, private commands: Commands) {
    const { signal } = this.events
    const pause = () => { if (this.active) commands.pause() }
    window.addEventListener('blur', pause, { signal })
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) pause()
    }, { signal })
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement === canvas) {
        if (this.active && !this.touch) this.captured = true
        else document.exitPointerLock()
      } else if (this.captured) {
        pause()
      }
    }, { signal })
    document.addEventListener('pointerlockerror', () => { if (!this.touch) pause() }, { signal })
    window.addEventListener('keydown', event => {
      const code = event.code
      if (commands.cinematic() && (code === 'Space' || code === 'Enter' || (code === 'Escape' && !this.active))) {
        event.preventDefault()
        if (!event.repeat) commands.skip()
        return
      }
      if (!this.active || !controls.has(code)) return
      event.preventDefault()
      if (event.repeat) return
      switch (code) {
        case 'Tab':
        case 'Escape': return commands.pause()
        case 'KeyM': return commands.radio()
        case 'KeyJ': return commands.previous()
        case 'KeyK': return commands.next()
        case 'Digit1':
        case 'Digit2':
        case 'Digit3':
          this.selection = Number(code.at(-1)) - 1
          this.wheel = 0
          break
        default:
          this.held.add(code)
          this.tapped.add(code)
      }
    }, { signal })
    window.addEventListener('keyup', event => this.held.delete(event.code), { signal })
    canvas.addEventListener('wheel', event => {
      if (!this.active) return
      event.preventDefault()
      this.wheel += Math.sign(event.deltaY)
    }, { signal, passive: false })
    canvas.addEventListener('contextmenu', event => {
      if (this.active) event.preventDefault()
    }, { signal })
    canvas.addEventListener('mousedown', event => {
      if (!this.active || this.touch) return
      event.preventDefault()
      this.held.add('Mouse' + event.button)
      this.tapped.add('Mouse' + event.button)
    }, { signal })
    window.addEventListener('mouseup', event => this.held.delete('Mouse' + event.button), { signal })
    document.addEventListener('mousemove', event => {
      if (!this.active || !this.captured || document.pointerLockElement !== canvas || commands.cinematic()) return
      const scale = 0.0022 * this.sensitivity * (this.aiming ? 0.66 : 1)
      const distance = Math.hypot(event.movementX, event.movementY)
      if (!Number.isFinite(distance * scale) || distance > maxSamplePixels || distance * scale > maxSampleRadians) return
      this.turn(event.movementX * scale, event.movementY * scale)
    }, { signal })
  }

  private turn(dx: number, dy: number) {
    this.targetYaw = pendingTurn(this.yaw, this.targetYaw + dx)
    const pitch = pendingTurn(this.pitch, this.targetPitch - dy)
    this.targetPitch = Math.max(-1.15, Math.min(1.15, pitch))
  }

  get aiming() {
    return this.held.has('Mouse2')
  }

  // Called synchronously from a menu gesture, never from a RAF or focus listener.
  capture(yaw: number, pitch: number) {
    this.yaw = this.targetYaw = yaw
    this.pitch = this.targetPitch = pitch
    this.active = true
    const surface = document.body?.classList.contains('touch') && document.getElementById('touchControls')
    if (surface) {
      this.touch = new TouchControls(surface, {
        pause: this.commands.pause,
        skip: this.commands.skip,
        cinematic: this.commands.cinematic,
        look: (dx, dy) => {
          const scale = this.sensitivity * (this.touch?.aiming ? 0.66 : 1)
          this.turn(dx * scale, dy * scale)
        },
      })
      return
    }
    if (document.pointerLockElement === this.canvas) {
      this.captured = true
      return
    }
    const denied = () => { if (this.active && !this.captured && !this.touch) this.commands.pause() }
    try {
      this.canvas.requestPointerLock()?.catch(denied)
    } catch {
      queueMicrotask(denied)
    }
  }

  release() {
    this.active = this.captured = false
    this.touch?.dispose()
    this.touch = undefined
    this.targetYaw = this.yaw
    this.targetPitch = this.pitch
    this.held.clear()
    this.tapped.clear()
    this.selection = undefined
    this.wheel = 0
    if (document.pointerLockElement === this.canvas) document.exitPointerLock()
  }

  read(currentWeapon: number, dt: number): Input {
    const follow = 1 - Math.exp(-82 * dt)
    this.yaw += (this.targetYaw - this.yaw) * follow
    this.pitch += (this.targetPitch - this.pitch) * follow
    const held = this.held
    const tapped = this.tapped
    const weapon = this.wheel
      ? (((this.selection ?? currentWeapon) + this.wheel) % 3 + 3) % 3
      : this.selection
    const next: Input = {
      yaw: this.yaw, pitch: this.pitch, weapon,
      forward: Number(held.has('KeyW')) - Number(held.has('KeyS')),
      right: Number(held.has('KeyD')) - Number(held.has('KeyA')),
      run: held.has('ShiftLeft') || held.has('ShiftRight'),
      aim: this.aiming,
      fire: held.has('Mouse0') || tapped.has('Mouse0'),
      jump: tapped.has('Space'),
      dodge: tapped.has('ControlLeft') || tapped.has('ControlRight'),
      interact: tapped.has('KeyE'),
      reload: tapped.has('KeyR'),
    }
    this.touch?.apply(next, currentWeapon)
    tapped.clear()
    this.selection = undefined
    this.wheel = 0
    return next
  }

  dispose() {
    this.release()
    this.events.abort()
  }
}
