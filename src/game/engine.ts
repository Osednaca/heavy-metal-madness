import {
  ACESFilmicToneMapping, PCFShadowMap, PerspectiveCamera, Scene, WebGLRenderer,
} from 'three'
import { audio } from '../audio'
import { Shot, trailerInput } from './engineCamera'
import { Controls } from './input'
import { DT, Simulation, type GameEvent } from './simulation'
import { createWorld } from './visual'

export interface EngineSettings {
  sensitivity: number
  quality: 'low' | 'medium' | 'high'
  resolution: number
  shadows: boolean
  post: boolean
  reduced: boolean
}

export interface Hooks {
  onPause(): void
  onRadio(): void
  onHud(sim: Simulation, events: GameEvent[]): void
  onProgress(fraction: number): void
  onEnd(won: boolean): void
  onFilmEnd(): void
  onCaption(text: string): void
}

type Film = 'fly' | 'trailer'
type Mode = 'idle' | 'play' | 'paused' | 'ending' | Film

export interface Engine {
  start(campaign?: boolean): void
  retry(): void
  resume(): void
  pause(): void
  film(mode: Film): void
  skip(): void
  dispose(): void
  configure(settings: EngineSettings): void
}

const defaults: EngineSettings = {
  quality: 'medium', resolution: 1, sensitivity: 1, shadows: false, post: false, reduced: false,
}
const bossLine = '¡Que tiemble el desierto!'

export async function createEngine(canvas: HTMLCanvasElement, hooks: Hooks): Promise<Engine> {
  void audio.prepareBattle()
  const scene = new Scene()
  const camera = new PerspectiveCamera(58, 1, 0.045, 500)
  const shot = new Shot(camera)
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.shadowMap.type = PCFShadowMap
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.2
  hooks.onProgress(0.25)
  const sim = await Simulation.create().catch(error => {
    renderer.dispose()
    throw error
  })
  hooks.onProgress(0.5)
  const world = await createWorld(scene).catch((error: unknown) => {
    sim.dispose()
    renderer.dispose()
    throw error
  })
  hooks.onProgress(0.8)

  let settings = defaults
  let mode: Mode = 'idle'
  let disposed = false
  let frame = 0
  let previous = 0
  let elapsed = 0
  let remainder = 0
  let combat = 0
  let filmTime = 0
  let caption = ''
  let endingTime = 0
  let frames = 0
  let fps = 0
  let sampleStart = 0
  let sampleFrames = 0
  const events: GameEvent[] = []
  const inputs = new Controls(canvas, {
    pause() {
      pause()
      hooks.onPause()
    },
    radio() {
      pause()
      hooks.onRadio()
    },
    previous: () => audio.previous(),
    next: () => audio.next(),
    skip,
    cinematic: () => mode === 'trailer' || mode === 'fly' || (mode === 'play' && sim.stage === 'intro'),
  })

  function resize() {
    const w = canvas.clientWidth || window.innerWidth
    const h = canvas.clientHeight || window.innerHeight
    const cap = { low: 0.75, medium: 1, high: 1.5 }[settings.quality]
    const ratio = Math.min(devicePixelRatio, cap) * Math.max(0.4, Math.min(settings.resolution, 1))
    renderer.setSize(Math.round(w * ratio), Math.round(h * ratio), false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    if (mode === 'paused' || mode === 'idle') renderer.render(scene, camera)
  }

  function configure(next: EngineSettings) {
    settings = { ...next }
    inputs.sensitivity = settings.sensitivity
    renderer.shadowMap.enabled = settings.shadows
    canvas.style.filter = settings.post ? 'contrast(1.07) saturate(1.12)' : ''
    resize()
  }

  function setCaption(text: string) {
    if (caption === text) return
    if (caption === bossLine) audio.stopLine()
    caption = text
    hooks.onCaption(text)
  }

  function stop(next: Mode) {
    cancelAnimationFrame(frame)
    audio.stopBattle()
    mode = next
    inputs.release()
  }

  function pause() {
    if (mode === 'play') {
      setCaption('')
      stop('paused')
    }
  }

  function run(next: Mode) {
    cancelAnimationFrame(frame)
    mode = next
    previous = sampleStart = performance.now()
    remainder = sampleFrames = fps = 0
    frame = requestAnimationFrame(tick)
  }

  function resume() {
    if (disposed || mode !== 'paused') return
    run('play')
    inputs.capture(sim.player.yaw, sim.player.pitch)
  }

  function start(retry: boolean, campaign = false) {
    if (disposed) return
    stop('paused')
    if (!retry) sim.campaign = campaign
    sim.restart(retry)
    world.hero.visible = true
    elapsed = combat = 0
    shot.reset()
    setCaption('')
    events.length = 0
    events.push(...sim.events)
    soundtrack(0)
    hooks.onHud(sim, events)
    resume()
  }

  function film(which: Film) {
    if (disposed) return
    stop('idle')
    sim.restart(false)
    setCaption('')
    elapsed = filmTime = 0
    shot.reset()
    audio.setScene('menu')
    run(which)
    if (which === 'fly' && settings.reduced) skip()
  }

  function skip() {
    if (mode === 'play') {
      sim.skipIntro()
      setCaption('')
      return
    }
    if (mode !== 'fly' && mode !== 'trailer') return
    stop('idle')
    setCaption('')
    audio.setScene('menu')
    world.hero.visible = false
    shot.fly(0.75)
    renderer.render(scene, camera)
    hooks.onFilmEnd()
  }

  function soundtrack(dt: number) {
    for (const event of events) audio.sfx(event.type, event.enemyKind === 'boss')
    if (sim.stage === 'intro') setCaption(bossLine)
    else setCaption('')
    if (sim.stage === 'victory') audio.setScene('victory')
    else if (sim.stage === 'defeat') audio.setScene('menu')
    else if (sim.boss) audio.setScene('boss')
    else {
      const danger = sim.enemies.some(e => e.hp > 0 && e.awake &&
        Math.hypot(e.x - sim.player.x, e.z - sim.player.z) < 22)
      combat = danger ? 3 : Math.max(0, combat - dt)
      audio.setScene(combat > 0 ? 'combat' : 'explore')
    }
  }

  function advance(dt: number, preview: boolean) {
    remainder += Math.min(dt, 6 * DT)
    while (remainder >= DT) {
      sim.step(preview ? trailerInput(sim, filmTime) : inputs.read(sim.player.weapon, DT))
      events.push(...sim.events)
      remainder -= DT
      if (sim.stage === 'victory' || sim.stage === 'defeat') break
    }
  }

  function preview(dt: number) {
    filmTime += dt
    const t = filmTime
    world.hero.visible = false
    if (mode === 'fly') {
      shot.fly(t / 3.1)
      return t >= 3.1
    }
    if (t < 4) {
      setCaption('Hell’s Junkyard')
    } else if (t < 11) {
      world.hero.visible = true
      advance(dt, true)
      audio.setScene('combat')
      setCaption('El Exiliado')
    } else if (t < 17) {
      sim.towers[0] = true
      audio.setScene('explore')
      setCaption('Metal Radio · Tu música. Tu caos.')
    } else if (t < 25) {
      if (!sim.checkpoint) {
        sim.checkpoint = true
        sim.restart()
        events.push(...sim.events)
      }
      if (sim.stage === 'intro') advance(dt, true)
      audio.setScene('boss')
      setCaption(t < 20 ? bossLine : 'El Coloso')
    } else {
      setCaption('Heavy Metal Madness · Jugar demo')
    }
    for (const event of events) audio.sfx(event.type, event.enemyKind === 'boss')
    shot.trailer(sim, dt, t, settings.reduced)
    return t >= 28
  }

  function tick(now: number) {
    if (disposed || mode === 'idle' || mode === 'paused') return
    frame = requestAnimationFrame(tick)
    const delta = now - previous
    if (settings.quality === 'low' && delta < 1000 / 30 - 1) return
    previous = now
    const dt = Math.max(0, Math.min(delta / 1000, 0.2))
    elapsed += dt
    events.length = 0
    if (mode === 'fly' || mode === 'trailer') {
      if (preview(dt)) return skip()
    } else if (mode === 'play') {
      advance(dt, false)
      soundtrack(dt)
      shot.play(sim, events, dt, settings.reduced)
      // When the boom folds against a wall, keep the view clear of the hero's head.
      const { x, z } = camera.position
      world.hero.visible = Math.hypot(x - sim.player.x, z - sim.player.z) > 0.62
      hooks.onHud(sim, events)
      if (sim.stage === 'victory' || sim.stage === 'defeat') {
        mode = 'ending'
        inputs.release()
        endingTime = sim.stage === 'victory' ? 1.5 : 0.45
      }
    } else {
      endingTime -= dt
      if (endingTime <= 0) {
        stop('idle')
        hooks.onEnd(sim.stage === 'victory')
        return
      }
    }
    world.update(sim, dt, audio.getBands(), elapsed, events, settings.reduced)
    renderer.render(scene, camera)
    frames++
    sampleFrames++
    if (now - sampleStart >= 1000) {
      fps = Math.round(1000 * sampleFrames / (now - sampleStart))
      sampleFrames = 0
      sampleStart = now
    }
  }

  // Return detached snapshots so diagnostics cannot modify the match.
  const diagnostics = '__THREE_GAME_DIAGNOSTICS__'
  Object.defineProperty(window, diagnostics, {
    configurable: true,
    get: () => structuredClone({
      fps, frames, mode, stage: sim.stage, time: sim.time, kills: sim.kills,
      player: sim.player, enemies: sim.enemies, boss: sim.boss, pickups: sim.pickups,
      towers: sim.towers, campaign: sim.campaign, defense: sim.defense,
      prompt: sim.prompt, camera: camera.position.toArray(),
      waves: sim.waves, sensitivity: settings.sensitivity,
      renderer: { ...renderer.info.render, ...renderer.info.memory, width: canvas.width, height: canvas.height },
    }),
  })

  function dispose() {
    if (disposed) return
    disposed = true
    stop('idle')
    inputs.dispose()
    window.removeEventListener('resize', resize)
    Reflect.deleteProperty(window, diagnostics)
    sim.dispose()
    world.dispose()
    renderer.dispose()
    canvas.style.filter = ''
  }

  try {
    shot.fly(0)
    world.update(sim, 0, audio.getBands(), 0, [])
    resize()
    window.addEventListener('resize', resize)
    hooks.onProgress(1)
  } catch (error) {
    dispose()
    throw error
  }

  return {
    start: campaign => start(false, campaign), retry: () => start(true), resume, pause, film, skip, configure, dispose,
  }
}
