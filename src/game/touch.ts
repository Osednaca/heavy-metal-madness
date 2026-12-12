import type { Input } from './simulation'

type Commands = {
  pause(): void
  cinematic(): boolean
  skip(): void
  look(dx: number, dy: number): void
}

type Finger = {
  action: string
  button: HTMLElement
  x: number
  y: number
  radius: number
}

// Each finger keeps the action it started on, even when crossing other buttons.
export class TouchControls {
  private events = new AbortController()
  private fingers = new Map<number, Finger>()
  private taps = new Set<string>()
  private aimButton?: HTMLElement
  private forward = 0
  private right = 0
  private running = false
  private firing = false

  constructor(private surface: HTMLElement, private commands: Commands) {
    const { signal } = this.events
    surface.addEventListener('pointerdown', event => this.down(event), { signal })
    surface.addEventListener('pointermove', event => this.move(event), { signal })
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      surface.addEventListener(name, event => this.end(event.pointerId, name !== 'pointerup'), { signal })
    }
    surface.addEventListener('contextmenu', event => event.preventDefault(), { signal })
    window.addEventListener('resize', () => this.reset(), { signal })
  }

  get aiming() {
    return !!this.aimButton
  }

  private down(event: PointerEvent) {
    if (event.pointerType === 'mouse') return
    event.preventDefault()
    const button = (event.target as HTMLElement).closest<HTMLElement>('[data-touch]') ?? this.surface
    const action = button.dataset.touch ?? 'look'
    if (action === 'pause') return this.commands.pause()
    if (this.commands.cinematic()) {
      this.reset()
      if (action === 'skip') this.commands.skip()
      return
    }
    if (action === 'skip') return
    for (const finger of this.fingers.values()) if (finger.action === action) return
    this.surface.setPointerCapture(event.pointerId)
    const finger = { action, button, x: event.clientX, y: event.clientY, radius: 0 }
    this.fingers.set(event.pointerId, finger)
    if (action === 'aim') {
      this.aimButton = this.aimButton ? undefined : button
      button.classList.toggle('pressed', this.aiming)
      return
    }
    if (action === 'look') return
    button.classList.add('pressed')
    if (action === 'move') {
      const rect = button.getBoundingClientRect()
      finger.x = rect.left + rect.width / 2
      finger.y = rect.top + rect.height / 2
      finger.radius = Math.max(1, rect.width * 0.32)
      this.stick(finger, event)
    } else {
      if (action === 'fire') this.firing = true
      this.taps.add(action)
    }
  }

  private stick(finger: Finger, event: PointerEvent) {
    const dx = event.clientX - finger.x, dy = event.clientY - finger.y
    const distance = Math.hypot(dx, dy)
    const length = Math.min(1, distance / finger.radius)
    const unit = length / (distance || 1)
    const style = finger.button.style
    style.setProperty('--stick-x', dx * unit * finger.radius + 'px')
    style.setProperty('--stick-y', dy * unit * finger.radius + 'px')
    // Small dead zone for resting a thumb. Remap the remaining travel to 0..1.
    const gain = Math.max(0, length - 0.1) / (0.9 * (distance || 1))
    this.right = dx * gain
    this.forward = -dy * gain
    this.running = length >= 0.86
  }

  private move(event: PointerEvent) {
    const finger = this.fingers.get(event.pointerId)
    if (!finger || this.commands.cinematic()) return
    if (finger.action === 'move') return this.stick(finger, event)
    if (finger.action !== 'look' && finger.action !== 'fire') return
    const dx = event.clientX - finger.x, dy = event.clientY - finger.y
    finger.x = event.clientX
    finger.y = event.clientY
    // With three fingers, a separate look gesture takes precedence over fire drag.
    if (finger.action === 'fire') {
      for (const other of this.fingers.values()) if (other.action === 'look') return
    }
    const scale = Math.PI / Math.max(320, Math.min(600, this.surface.clientWidth * 0.6))
    this.commands.look(dx * scale, dy * scale)
  }

  private end(id: number, cancelled: boolean) {
    const finger = this.fingers.get(id)
    if (!finger) return
    this.fingers.delete(id)
    const { action, button } = finger
    if (cancelled) this.taps.delete(action)
    if (action === 'aim' && !cancelled) return
    button.classList.remove('pressed')
    if (action === 'aim') this.aimButton = undefined
    if (action === 'fire') this.firing = false
    if (action === 'move') {
      this.forward = this.right = 0
      this.running = false
      button.style.removeProperty('--stick-x')
      button.style.removeProperty('--stick-y')
    }
  }

  apply(input: Input, currentWeapon: number) {
    if (this.commands.cinematic()) return this.reset()
    input.forward ||= this.forward
    input.right ||= this.right
    input.run ||= this.running
    input.aim ||= this.aiming
    input.fire ||= this.firing || this.taps.has('fire')
    input.jump ||= this.taps.has('jump')
    input.dodge ||= this.taps.has('dodge')
    input.reload ||= this.taps.has('reload')
    input.interact ||= this.taps.has('interact')
    if (this.taps.has('weapon')) input.weapon = (currentWeapon + 1) % 3
    this.taps.clear()
  }

  private reset() {
    for (const id of this.fingers.keys()) {
      if (this.surface.hasPointerCapture(id)) this.surface.releasePointerCapture(id)
      this.end(id, true)
    }
    this.aimButton?.classList.remove('pressed')
    this.aimButton = undefined
    this.taps.clear()
  }

  dispose() {
    this.events.abort()
    this.reset()
  }
}
