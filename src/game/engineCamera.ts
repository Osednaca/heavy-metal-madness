import { MathUtils, type PerspectiveCamera } from 'three'
import { BOSS, TOWERS } from './map'
import type { GameEvent, Input, Simulation } from './simulation'

const { clamp, damp, lerp, smoothstep } = MathUtils

export class Shot {
  private impulse = 0
  private trauma = 0
  private sprint = 0
  private introTime = 0

  constructor(private camera: PerspectiveCamera) {}

  resize(sim: Simulation, width: number, height: number) {
    this.camera.aspect = width / height
    // Blend from the original square/landscape framing to a tall 20:8 phone.
    sim.cameraPortrait = clamp((1 - this.camera.aspect) / 0.6, 0, 1)
    this.camera.updateProjectionMatrix()
  }

  reset() {
    this.impulse = this.trauma = this.sprint = this.introTime = 0
  }

  private setLens(fov: number) {
    if (this.camera.fov !== fov) {
      this.camera.fov = fov
      this.camera.updateProjectionMatrix()
    }
  }

  private frame(x: number, y: number, z: number, tx: number, ty: number, tz: number, fov: number) {
    const scale = Math.max(1, Math.min(1.8, 0.96 / this.camera.aspect))
    this.camera.position.set(tx + (x - tx) * scale, ty + (y - ty) * scale, tz + (z - tz) * scale)
    this.camera.lookAt(tx, ty, tz)
    this.setLens(fov)
  }

  private boss(sim: Simulation, t: number) {
    const { x, y, z } = sim.boss ?? BOSS
    this.frame(x - 3 + t * 6, y + 1.1, z + 10 - t * 3, x, y + 3.5, z, 50)
  }

  play(sim: Simulation, events: GameEvent[], dt: number, reduced: boolean) {
    if (sim.stage === 'intro' && !reduced) {
      this.introTime += dt
      this.boss(sim, smoothstep(this.introTime, 0, 3))
      return
    }

    const p = sim.player
    const eye = sim.camera()
    this.camera.position.set(eye.x, eye.y, eye.z)
    // Roll about the optical axis preserves the centre ray used by the simulation.
    this.camera.rotation.set(p.pitch, -p.yaw, 0, 'YXZ')
    this.impulse *= Math.exp(-dt / 0.135)
    this.trauma = Math.max(0, this.trauma - 2.4 * dt)
    if (!reduced) {
      for (const event of events) {
        switch (event.type) {
          case 'dodge': this.impulse = 5; break
          case 'hurt': this.trauma += 0.52; break
          case 'shotgun': this.impulse = 2.6; this.trauma += 0.25; break
          case 'smg': this.impulse = 0.65; break
          case 'phase': this.trauma += 0.6; break
        }
      }
      this.trauma = Math.min(0.75, this.trauma)
      this.camera.rotation.z = this.trauma ** 2 * 0.08 * Math.sin(sim.time * 46)
    }
    this.sprint = damp(this.sprint, p.speed > 6 && !reduced ? 4 : 0, 9, dt)
    const lens = lerp(58 + this.sprint, 42, p.aim) + 18 * sim.cameraPortrait
    this.setLens(lens + (reduced ? 0 : this.impulse))
  }

  fly(t: number) {
    const x = smoothstep(t, 0, 1)
    this.frame(-17 * (1 - x), 8 + 15 * (1 - x), 55 - x * 110, 0, 8, -59, 57)
  }

  trailer(sim: Simulation, dt: number, t: number, reduced: boolean) {
    if (t < 4) {
      const s = reduced ? 0.5 : t / 4
      this.frame(-33 + s * 25, 31 - 16 * s, 60 - 16 * s, 0, 4, -5, 51)
    } else if (t < 11) {
      this.play(sim, sim.events, dt, reduced)
    } else if (t < 17) {
      const { x, y, z } = TOWERS[0]
      const angle = reduced ? 0 : (t - 14) * 0.18
      this.frame(x + 9 * Math.sin(angle), 3 + 5 * Math.cos(angle), z + 9 * Math.cos(angle), x, y + 4, z, 55)
    } else if (t < 25) {
      this.boss(sim, reduced ? 0.5 : (t - 17) / 8)
    } else {
      this.frame(0, 5, -25, 0, 12, -60, 51)
    }
  }
}

export function trailerInput(sim: Simulation, t: number): Input {
  const p = sim.player
  const enemy = sim.enemies.find(e => e.hp > 0 && e.z < p.z)
  const yaw = enemy ? Math.atan2(enemy.x - p.x - 1, p.z - enemy.z + 2.65) : 0
  return {
    yaw: damp(p.yaw, clamp(yaw, -0.55, 0.55), 8, 1 / 60),
    pitch: -0.08,
    forward: t < 9 ? 1 : 0, right: 0,
    fire: t > 5, run: false, aim: false, jump: false, dodge: false,
    interact: false, reload: false,
    weapon: t > 7 ? 2 : 1,
  }
}
