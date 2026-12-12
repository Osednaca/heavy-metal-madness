// Mix levels are relative to the effects bus. Keep space for the music, especially
// when rapid fire, contact and a defeat all occur in the same frame.
const mix = {
  shotgun: { gain: .84, limit: 2 },
  smg: { gain: .6, limit: 3 },
  hit: { gain: .37, limit: 2 },
  kill: { gain: .74, limit: 2 },
  wave: { gain: .72, limit: 2 },
  charge: { gain: .78, limit: 2 },
  slam: { gain: .8, limit: 2 },
  intro: { gain: 1, limit: 1 },
}
type Cue = keyof typeof mix
type Playing = { source: AudioBufferSourceNode, level: GainNode }

export class BattleSamples {
  private clips = new Map<Cue, AudioBuffer>()
  private active = new Map<Cue, Playing[]>()
  private loading?: Promise<void>

  constructor(private ctx: AudioContext, private effects: GainNode,
    private voice: GainNode, private duck: GainNode) {}

  prepare(base: string) {
    return this.loading ??= this.load(base)
  }

  private async load(base: string) {
    const cues = Object.keys(mix) as Cue[]
    await Promise.all(cues.map(async name => {
      if (this.clips.has(name)) return
      try {
        const response = await fetch(new URL('fx/' + name + '.mp3', base))
        if (!response.ok) throw Error(String(response.status))
        this.clips.set(name, await this.ctx.decodeAudioData(await response.arrayBuffer()))
      } catch {
        // Keep the other cues. Never schedule a late effect after its event has passed.
        console.warn('No se pudo cargar el audio de ' + name)
      }
    }))
    this.loading = undefined
  }

  play(name: string, boss: boolean) {
    const cue = name as Cue
    const clip = this.clips.get(cue)
    if (!clip) return false
    const line = cue === 'intro'
    const current = this.active.get(cue) ?? []
    if (line && current.length) return true
    const { gain, limit } = mix[cue]
    if (current.length >= limit) this.fade(current.shift()!)
    const source = this.ctx.createBufferSource()
    source.buffer = clip
    const level = this.ctx.createGain()
    const smallCharge = cue === 'charge' && !boss
    if (!line) {
      const rate = smallCharge ? 1.35 : boss ? .88 : 1
      source.playbackRate.value = rate * (.966 + Math.random() * .068)
    }
    level.gain.value = gain * (smallCharge ? .54 : 1)
    source.connect(level).connect(line ? this.voice : this.effects)
    const playing = { source, level }
    current.push(playing)
    this.active.set(cue, current)
    source.onended = () => {
      source.disconnect()
      level.disconnect()
      const index = current.indexOf(playing)
      if (index < 0) return
      current.splice(index, 1)
      if (line) this.restoreMusic()
    }
    const now = this.ctx.currentTime
    if (line) this.duck.gain.setTargetAtTime(.68, now, .022)
    // Separate the initial crack and the debris transient.
    source.start(now + (cue === 'kill' ? .044 : cue === 'hit' ? .022 : 0))
    return true
  }

  private fade(playing: Playing) {
    const now = this.ctx.currentTime
    playing.level.gain.setTargetAtTime(0, now, .003)
    playing.source.stop(now + .018)
  }

  private restoreMusic() {
    this.duck.gain.setTargetAtTime(1, this.ctx.currentTime, .085)
  }

  stop(voiceOnly = false) {
    for (const [name, current] of this.active) {
      if (voiceOnly && name !== 'intro') continue
      for (const playing of current) this.fade(playing)
      current.length = 0
    }
    this.restoreMusic()
  }
}
