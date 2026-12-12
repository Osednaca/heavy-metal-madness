import { Effects } from './effects'
import { BattleSamples } from './samples'
import { RadioDialog } from './radio'
import { Soundtrack, transitionDelay, type Scene } from './score'
import { Playlist, Spectrum, type Track } from './signal'

const defaults = { master: .8, music: .65, effects: .85, voice: 1 }
const base = new URL(import.meta.env.BASE_URL, document.baseURI).href
export type Channel = keyof typeof defaults

function preferences() {
  const values = { ...defaults }
  try {
    const saved = JSON.parse(localStorage.getItem('hmm-mix') ?? '{}')
    for (const key of Object.keys(values) as Channel[]) {
      if (Number.isFinite(saved[key])) values[key] = Math.max(0, Math.min(1, saved[key]))
    }
  } catch { /* Preferences are optional in private browsing. */ }
  return values
}

function mixer(media: HTMLAudioElement) {
  const ctx = new AudioContext()
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -8
  limiter.ratio.value = 8
  limiter.connect(ctx.destination)
  const master = ctx.createGain()
  const music = ctx.createGain()
  const effects = ctx.createGain()
  const voice = ctx.createGain()
  master.connect(limiter)
  for (const bus of [music, effects, voice]) bus.connect(master)
  const analyser = ctx.createAnalyser()
  analyser.fftSize = 2048
  analyser.smoothingTimeConstant = .35
  // Lower the music briefly for dialogue without changing Metal Sync or user settings.
  const duck = ctx.createGain()
  analyser.connect(duck).connect(music)
  const fade = ctx.createGain()
  ctx.createMediaElementSource(media).connect(fade).connect(analyser)
  return {
    ctx, master, music, effects, voice, analyser,
    fade, duck, samples: new BattleSamples(ctx, effects, voice, duck), fx: new Effects(ctx, effects),
  }
}

export class Radio {
  readonly list = new Playlist()
  readonly score = new Soundtrack(base)
  readonly levels = preferences()
  private media = new Audio()
  private loaded?: Track
  private positions = new WeakMap<Track, number>()
  private transition = 0
  private meter = new Spectrum()
  private bins = new Float32Array(1024)
  private bands = { bass: 0, mid: 0, high: 0 }
  private mix?: ReturnType<typeof mixer>
  private scene: Scene = 'menu'
  private dialog?: RadioDialog
  private request = 0
  private intensity = 1
  private lastRead = -1
  private reduced = false
  private paused = false
  private locked = false

  local = false
  muted = false
  message = ''

  constructor() {
    this.media.onended = () => {
      if (!this.paused && this.media.ended && this.loaded === this.queue.current) this.move(1, true)
    }
    this.media.onerror = () => {
      // Decoding can also fail well after play() resolves.
      if (!this.paused && this.media.error &&
          this.media.currentSrc === this.queue.current?.url) this.skipBroken()
    }
    window.addEventListener('pagehide', e => {
      if (!e.persisted) {
        this.clearSource()
        for (const entry of this.list.tracks) URL.revokeObjectURL(entry.url)
        void this.mix?.ctx.close()
      }
    })
    document.addEventListener('visibilitychange', () => {
      const context = this.mix?.ctx
      if (!context) return
      if (document.hidden) {
        this.request++
        this.media.pause()
        this.stopBattle()
        void context.suspend()
      } else {
        void this.unlock()
        if (!this.paused) void this.playFile()
      }
    })
  }

  get queue() { return this.local ? this.list : this.score }
  get track() { return this.queue.current?.name ?? 'My Metal Playlist' }
  get elapsed() { return this.loaded === this.queue.current ? this.media.currentTime : 0 }
  get duration() { return this.loaded === this.queue.current ? this.media.duration || 0 : 0 }
  get playing() { return Boolean(this.mix) && !this.paused && !this.locked }
  get isOpen() { return !!this.dialog?.element.open }

  async unlock() {
    try {
      if (!this.mix) {
        this.mix = mixer(this.media)
        this.apply()
        this.mix.fx.ambient(this.scene !== 'menu')
        if (!this.paused) void this.playFile()
      }
      if (this.mix.ctx.state !== 'running') await this.mix.ctx.resume()
      this.locked = false
    } catch {
      this.locked = true
      this.message = 'No se pudo activar el audio. Pulsa reproducir para reintentar.'
      this.refresh()
    }
  }

  private apply() {
    const mix = this.mix
    if (!mix) return
    for (const channel of Object.keys(this.levels) as Channel[]) {
      const gain = channel === 'master' && this.muted ? 0 : this.levels[channel]
      mix[channel].gain.setTargetAtTime(gain, mix.ctx.currentTime, .015)
    }
    if (this.muted || !this.levels.master) mix.samples.stop()
    else if (!this.levels.voice) mix.samples.stop(true)
  }

  volume(channel: Channel, percent: number) {
    this.levels[channel] = percent / 100
    this.apply()
    try { localStorage.setItem('hmm-mix', JSON.stringify(this.levels)) } catch { /* Memory only. */ }
  }

  toggleMute() {
    this.muted = !this.muted
    this.apply()
    this.refresh()
  }

  setScene(scene: Scene) {
    if (this.scene === scene) return
    const delay = transitionDelay(this.scene, scene)
    this.scene = scene
    this.mix?.fx.ambient(scene !== 'menu')
    if (scene === 'menu') this.stopBattle()
    clearTimeout(this.transition)
    const change = () => {
      if (this.local || this.paused || !this.score.follow(scene)) return
      if (this.mix) void this.playFile()
      this.refresh()
    }
    if (delay) this.transition = window.setTimeout(change, delay)
    else change()
  }

  prepareBattle() {
    return this.mix?.samples.prepare(base)
  }

  stopBattle() {
    this.mix?.samples.stop()
  }

  stopLine() {
    this.mix?.samples.stop(true)
  }

  sfx(name: string, boss = false) {
    if (!this.mix || document.hidden || this.muted || !this.levels.master) return
    if (!(name === 'intro' ? this.levels.voice : this.levels.effects)) return
    if (!this.mix.samples.play(name, boss)) this.mix.fx.play(name)
  }

  setSync(intensity: number, reducedMotion: boolean) {
    this.intensity = Math.max(0, Math.min(1, intensity))
    this.reduced = reducedMotion
  }

  getBands() {
    const mix = this.mix
    if (!mix || mix.ctx.state !== 'running' || !this.intensity) {
      this.bands.bass = this.bands.mid = this.bands.high = 0
      return this.bands
    }
    const now = mix.ctx.currentTime
    if (now - this.lastRead < 1 / 90) return this.bands
    this.lastRead = now
    mix.analyser.getFloatFrequencyData(this.bins)
    const raw = this.meter.sample(this.bins, mix.ctx.sampleRate, now)
    const strength = this.intensity * (this.reduced ? .25 : 1)
    this.bands.bass = (raw.bass + (this.meter.peak ? .09 : 0)) * strength
    this.bands.mid = raw.mid * strength
    this.bands.high = raw.high * strength
    return this.bands
  }

  private clearSource() {
    this.request++
    this.media.pause()
    this.loaded = undefined
    this.media.removeAttribute('src')
    this.media.load()
  }

  private skipBroken() {
    if (!this.queue.current) return
    this.queue.current.broken = true
    this.message = this.local ? 'Se omitió una pista dañada o incompatible.' :
      'Falta una pista de la banda sonora o no se pudo reproducir.'
    this.move(1)
  }

  private async playFile() {
    const entry = this.queue.current
    if (!entry || !this.mix || document.hidden) return
    const id = ++this.request
    this.paused = false
    this.refresh()
    const { fade, ctx } = this.mix
    const gain = fade.gain
    gain.cancelScheduledValues(ctx.currentTime)
    if (this.loaded !== entry && !this.media.paused && !this.media.error) {
      gain.setTargetAtTime(0, ctx.currentTime, .034)
      await new Promise(resolve => setTimeout(resolve, 160))
      if (id !== this.request) return
    }
    if (this.loaded !== entry || this.media.error) {
      // One source at all times. Returning to a scene continues its riff.
      if (this.loaded) this.positions.set(this.loaded, this.media.ended ? 0 : this.media.currentTime)
      this.media.pause()
      this.media.src = entry.url
      this.loaded = entry
      this.media.currentTime = this.positions.get(entry) ?? 0
      gain.setValueAtTime(0, ctx.currentTime)
    } else if (this.media.ended) this.media.currentTime = 0
    try {
      await this.media.play()
      if (id === this.request) gain.setTargetAtTime(1, ctx.currentTime, .075)
    } catch (error) {
      if (id !== this.request) return
      if (error instanceof DOMException && ['NotAllowedError', 'AbortError'].includes(error.name)) {
        this.message = 'Pulsa reproducir para reanudar el audio.'
        this.paused = true
        this.refresh()
      } else this.skipBroken()
    }
  }

  private move(delta: 1 | -1, ended = false) {
    if (this.queue.advance(delta, ended)) {
      if (this.loaded === this.queue.current) this.media.currentTime = 0
      void this.playFile()
    } else {
      this.clearSource()
      this.message = this.local ? 'Ninguna pista es compatible. Añade otro archivo o vuelve a Original Soundtrack.' :
        'No se pudo cargar la banda sonora. Prueba de nuevo o añade archivos desde tu dispositivo.'
      this.paused = true
    }
    this.refresh()
  }

  private step(direction: 1 | -1) {
    if (!this.local) this.score.automatic = false
    this.message = ''
    this.move(direction)
  }

  next() { this.step(1) }
  previous() { this.step(-1) }

  toggle() {
    const resume = !this.playing
    void this.unlock()
    this.paused = !resume
    if (this.paused) {
      this.request++
      this.media.pause()
    } else if (this.queue.current) {
      this.queue.current.broken = false
      this.message = ''
      void this.playFile()
    }
    this.refresh()
  }

  original() {
    this.local = false
    this.message = ''
    this.score.follow(this.scene)
    void this.playFile()
  }

  chooseSong(index: number) {
    this.score.automatic = false
    this.score.index = index
    this.score.tracks[index].broken = false
    this.original()
  }

  followGame() {
    this.score.automatic = !this.score.automatic
    if (this.score.automatic) {
      this.score.shuffle = this.score.repeat = false
      this.original()
    }
    this.refresh()
  }

  select(index: number) {
    const track = this.list.tracks[index]
    if (!track) return
    this.local = true
    this.message = ''
    this.list.index = index
    track.broken = false
    void this.playFile()
  }

  add(files: FileList) {
    if (!files.length) return
    void this.unlock()
    const index = this.list.tracks.length
    for (const file of files) this.list.tracks.push({ name: file.name, url: URL.createObjectURL(file) })
    this.select(index)
  }

  remove(index: number) {
    const track = this.list.tracks[index]
    const active = index === this.list.index
    if (this.loaded === track) this.clearSource()
    URL.revokeObjectURL(track.url)
    this.list.remove(index)
    if (this.local && active) {
      if (!this.list.tracks.length) this.original()
      else if (!this.paused) this.select(this.list.index)
    }
    this.refresh()
  }

  open(onClose: () => void = () => {}) {
    if (this.isOpen) return
    void this.unlock()
    this.dialog ??= new RadioDialog(this)
    this.dialog.show(onClose)
  }

  close() { this.dialog?.element.close() }
  private refresh() { if (this.isOpen) this.dialog?.render() }
}

export const audio = new Radio()
