import { Effects } from './effects'
import { RadioDialog } from './radio'
import { Score, scenes, titles, type Scene } from './score'
import { Playlist, Spectrum } from './signal'

const defaults = { master: .8, music: .65, effects: .85, voice: 1 }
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
  analyser.connect(music)
  ctx.createMediaElementSource(media).connect(analyser)
  return {
    ctx, master, music, effects, voice, analyser,
    score: new Score(ctx, analyser), fx: new Effects(ctx, effects, voice),
  }
}

export class Radio {
  readonly list = new Playlist()
  readonly levels = preferences()
  private media = new Audio()
  private meter = new Spectrum()
  private bins = new Float32Array(1024)
  private bands = { bass: 0, mid: 0, high: 0 }
  private mix?: ReturnType<typeof mixer>
  private scene: Scene = 'menu'
  private song: Scene = 'menu'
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
      if (this.local && this.media.ended) this.move(1, true)
    }
    this.media.onerror = () => {
      // Decoding can also fail well after play() resolves.
      if (this.local && !this.paused && this.media.error &&
          this.media.currentSrc === this.list.current?.url) this.skipBroken()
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
        this.mix?.fx.stopVoice()
        void context.suspend()
      } else {
        void this.unlock()
        if (this.local && !this.paused) void this.playFile()
      }
    })
  }

  get track() { return this.local ? this.list.current?.name ?? 'My Metal Playlist' : titles[this.song] }
  get playing() { return Boolean(this.mix) && !this.paused && !this.locked }
  get isOpen() { return !!this.dialog?.element.open }

  async unlock() {
    try {
      if (!this.mix) {
        this.mix = mixer(this.media)
        this.apply()
        this.mix.fx.ambient(this.scene !== 'menu')
        if (!this.paused && !this.local) this.playScore()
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
    if (this.muted || !this.levels.master || !this.levels.voice) mix.fx.stopVoice()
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
    this.scene = this.song = scene
    if (this.mix) {
      this.mix.fx.ambient(scene !== 'menu')
      this.mix.score.scene = scene
    }
    this.refresh()
  }

  sfx(name: string) {
    if (!this.muted) this.mix?.fx.play(name, this.levels.master * this.levels.voice)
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

  private playScore() {
    if (this.mix) {
      this.mix.score.scene = this.song
      this.mix.score.play()
    }
  }

  private clearSource() {
    this.request++
    this.media.pause()
    this.media.removeAttribute('src')
    this.media.load()
  }

  private skipBroken() {
    if (!this.list.current) return
    this.list.current.broken = true
    this.message = 'Se omitió una pista dañada o incompatible.'
    this.move(1)
  }

  private async playFile() {
    const entry = this.list.current
    if (!entry) return
    const id = ++this.request
    if (this.media.src !== entry.url || this.media.error) this.media.src = entry.url
    else if (this.media.ended) this.media.currentTime = 0
    this.paused = false
    this.refresh()
    try {
      await this.media.play()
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
    if (!this.local) {
      this.song = scenes[(scenes.indexOf(this.song) + delta + scenes.length) % scenes.length]
      this.paused = false
      this.playScore()
    } else if (this.list.advance(delta, ended)) {
      if (this.media.src === this.list.current?.url) this.media.currentTime = 0
      void this.playFile()
    } else {
      this.clearSource()
      this.message = 'Ninguna pista es compatible. Añade otro archivo o vuelve a Original Soundtrack.'
      this.paused = true
    }
    this.refresh()
  }

  next() { this.move(1) }
  previous() { this.move(-1) }

  toggle() {
    const resume = !this.playing
    void this.unlock()
    this.paused = !resume
    if (this.paused) {
      this.request++
      this.media.pause()
      this.mix?.score.pause()
    } else if (this.local) {
      this.select(this.list.index)
    } else this.playScore()
    this.refresh()
  }

  original() {
    this.request++
    this.media.pause()
    this.paused = this.local = false
    this.message = ''
    this.song = this.scene
    this.playScore()
    this.refresh()
  }

  select(index: number) {
    const track = this.list.tracks[index]
    if (!track) return
    this.mix?.score.pause()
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
    if (active) this.clearSource()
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
