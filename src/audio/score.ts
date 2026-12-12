export const scenes = ['menu', 'explore', 'combat', 'boss', 'victory'] as const
export type Scene = typeof scenes[number]
export const titles: Record<Scene, string> = {
  menu: 'Acero y ceniza', explore: 'Carretera al sur', combat: 'Motor de rabia',
  boss: 'El Coloso', victory: 'Último bis',
}

const sixteenth = 60 / 148 / 4
const roots = [0, 0, 3, 5, 0, 0, 8, 7]
const motif = [0, 7, 10, 3]
const patterns: Record<Scene, string> = {
  menu:    'X...x.xx..X.x.x.',
  explore: 'X.....x...X.....',
  combat:  'X.xxX..xx.X.xx.x',
  boss:    'XxxxX.xxXxx.x.xx',
  victory: 'X.....X.X...X...',
}

// A shared harmonic grid keeps section changes on the same beat.
export function pattern(scene: Scene, tick: number) {
  const step = tick % 16
  const bar = Math.floor(tick / 16) % 8
  const heavy = scene === 'combat' || scene === 'boss'
  const root = scene === 'victory' ? [0, 3, 5, 7][bar % 4] : roots[bar]
  const type = patterns[scene][step]
  const fill = bar % 4 === 3 && step >= 12
  const lead = scene === 'victory' || bar % 4 === 2 || (scene === 'menu' && bar % 2)
  return {
    root, type,
    kick: step === 0 || step === 10 || (heavy && type !== '.' && step % 4 !== 0),
    snare: step === (heavy ? 4 : 8) || (heavy && step === 12) || fill,
    hat: step % (scene === 'explore' ? 4 : 2) === 0,
    crash: step === 0 && bar % 2 === 0,
    lead: lead && step % 4 === 0 ? motif[step / 4] + (scene === 'victory' ? 12 : 0) : null,
  }
}

type Instrument = 'chord' | 'mute' | 'bass' | 'lead' | 'kick' | 'snare' | 'hat' | 'crash'
const lengths = { chord: .83, mute: .16, bass: .44, lead: .85, kick: .36, snare: .33, hat: .09, crash: 1.2 }
const tau = Math.PI * 2

// Small, reusable PCM instruments. Distort the strings together to generate
// intermodulation, then low-pass the result like a guitar cabinet.
function synth(ctx: AudioContext, instrument: Instrument, note: number) {
  const rate = 32000
  const duration = lengths[instrument]
  const pcm = ctx.createBuffer(1, Math.round(rate * duration), rate)
  const data = pcm.getChannelData(0)
  const freq = 82.4069 * 2 ** (note / 12)
  let filtered = 0
  let last = 0
  for (let i = 0; i < data.length; i++) {
    const t = i / rate
    const noise = 2 * Math.random() - 1
    const phase = t * tau * freq
    let signal: number
    switch (instrument) {
      case 'chord':
      case 'mute': {
        const palm = instrument === 'mute'
        const bend = phase + .22 * (1 - Math.exp(-90 * t))
        const wire = Math.sin(bend) + .72 * Math.sin(1.5 * bend) + .55 * Math.sin(2.007 * bend)
        const pick = noise * Math.exp(-130 * t)
        const driven = Math.tanh((wire + pick) * (palm ? 3 : 5))
        filtered += (driven - filtered) * (palm ? .26 : .46)
        signal = filtered * Math.exp(-(palm ? 14 : 2) * t)
        break
      }
      case 'bass':
        signal = Math.tanh(1.8 * Math.sin(phase * .5) + .35 * Math.sin(phase)) * Math.exp(-4 * t)
        break
      case 'lead': {
        const vibrato = .4 * Math.sin(37 * t)
        signal = Math.tanh(2 * Math.sin(phase * 2 + vibrato) + .45 * Math.sin(phase * 4)) * Math.exp(-3 * t)
        break
      }
      case 'kick':
        signal = (Math.sin(tau * (52 * t + 2.1 * (1 - Math.exp(-72 * t)))) + noise * Math.exp(-150 * t)) * Math.exp(-15 * t)
        break
      case 'snare':
        signal = Math.sin(186 * tau * t) * Math.exp(-31 * t) + noise * Math.exp(-15 * t)
        break
      default:
        signal = (noise - last) * Math.exp(-(instrument === 'hat' ? 44 : 4) * t)
        last = noise
    }
    data[i] = signal * Math.min(1, i / 30, (data.length - i) / 320)
  }
  return pcm
}

export class Score {
  scene: Scene = 'menu'
  private time = 0
  private tick = 0
  private timer?: number
  private bank = new Map<string, AudioBuffer>()
  private output: GainNode
  private notes = new Set<AudioBufferSourceNode>()

  constructor(private ctx: AudioContext, bus: AudioNode) {
    this.output = ctx.createGain()
    this.output.connect(bus)
  }

  private note(name: Instrument, volume: number, pitch = 0, offset = 0, pan = 0) {
    const key = name + pitch
    if (!this.bank.has(key)) this.bank.set(key, synth(this.ctx, name, pitch))
    const source = this.ctx.createBufferSource()
    source.buffer = this.bank.get(key)!
    const gain = this.ctx.createGain()
    gain.gain.value = volume
    source.connect(gain)
    if (pan) {
      const stereo = this.ctx.createStereoPanner()
      stereo.pan.value = pan
      source.detune.value = pan * 8
      gain.connect(stereo).connect(this.output)
    } else gain.connect(this.output)
    this.notes.add(source)
    source.onended = () => this.notes.delete(source)
    source.start(this.time + offset)
  }

  private schedule = () => {
    if (this.time < this.ctx.currentTime) this.time = this.ctx.currentTime + .012
    while (this.time < this.ctx.currentTime + .26) {
      const beat = pattern(this.scene, this.tick)
      if (beat.type !== '.') {
        const string = beat.type === 'X' ? 'chord' : 'mute'
        this.note(string, .19, beat.root, 0, -.76)
        this.note(string, .19, beat.root, .009, .76)
        this.note('bass', .24, beat.root)
      }
      if (beat.kick) this.note('kick', .55)
      if (beat.snare) this.note('snare', .31)
      if (beat.crash) this.note('crash', .14)
      else if (beat.hat) this.note('hat', .09, 0, 0, .42)
      if (beat.lead !== null) {
        this.note('lead', .13, beat.lead)
        this.note('lead', .05, beat.lead, 3 * sixteenth, -.5)
      }
      this.tick = (this.tick + 1) % 128
      this.time += sixteenth
    }
  }

  play() {
    if (this.timer !== undefined) return
    this.time = this.ctx.currentTime + .03
    this.output.gain.setTargetAtTime(1, this.ctx.currentTime, .015)
    this.schedule()
    this.timer = window.setInterval(this.schedule, 60)
  }

  pause() {
    if (this.timer === undefined) return
    clearInterval(this.timer)
    this.timer = undefined
    const now = this.ctx.currentTime
    this.output.gain.setTargetAtTime(0, now, .007)
    for (const source of this.notes) source.stop(now + .035)
    this.notes.clear()
  }
}
