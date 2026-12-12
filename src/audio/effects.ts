export class Effects {
  private noise: AudioBuffer
  private last = new Map<string, number>()
  private wind: GainNode

  constructor(private ctx: AudioContext, private out: GainNode) {
    this.noise = ctx.createBuffer(1, 48000, 24000)
    const pcm = this.noise.getChannelData(0)
    for (let i = 0; i < pcm.length; i++) pcm[i] = Math.random() * 2 - 1
    const loop = ctx.createBufferSource()
    loop.buffer = this.noise
    loop.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 390
    const lfo = ctx.createOscillator()
    lfo.frequency.value = .13
    const depth = ctx.createGain()
    depth.gain.value = 175
    lfo.connect(depth).connect(filter.frequency)
    this.wind = ctx.createGain()
    this.wind.gain.value = 0
    loop.connect(filter).connect(this.wind).connect(out)
    loop.start()
    lfo.start()
  }

  ambient(enabled: boolean) {
    this.wind.gain.setTargetAtTime(enabled ? .18 : 0, this.ctx.currentTime, .3)
  }

  // Foley and interface cues. Combat synthesis is only a fallback while loading
  // or if an individual sample is missing.
  play(name: string) {
    const now = this.ctx.currentTime
    if (now - (this.last.get(name) ?? -1) < (name === 'step' ? .2 : .045)) return
    this.last.set(name, now)
    const variation = .94 + .12 * Math.random()
    const sound = (from: number, to: number, duration: number, level: number, delay = 0,
      type: OscillatorType | 'noise' = 'sine') => {
      const t = now + delay
      const gain = this.ctx.createGain()
      gain.gain.setValueAtTime(0, t)
      gain.gain.linearRampToValueAtTime(level, t + .006)
      gain.gain.exponentialRampToValueAtTime(.0001, t + duration)
      gain.connect(this.out)
      const source = type === 'noise' ? this.ctx.createBufferSource() : this.ctx.createOscillator()
      if (source instanceof AudioBufferSourceNode) {
        source.buffer = this.noise
        source.loop = true
        const filter = this.ctx.createBiquadFilter()
        filter.type = 'bandpass'
        filter.frequency.setValueAtTime(from * variation, t)
        filter.frequency.exponentialRampToValueAtTime(to, t + duration)
        source.connect(filter).connect(gain)
      } else {
        source.type = type as OscillatorType
        source.frequency.setValueAtTime(from * variation, t)
        source.frequency.exponentialRampToValueAtTime(to, t + duration)
        source.connect(gain)
      }
      source.start(t)
      source.stop(t + duration)
    }
    const noise = (from: number, to: number, duration: number, level: number, delay = 0) =>
      sound(from, to, duration, level, delay, 'noise')
    const chain = () => {
      for (let i = 0; i < 4; i++) sound(1280 + i * 305, 1260 + i * 305, .14, .08, i * .024)
    }
    switch (name) {
      case 'phase':
        noise(430, 80, 2, 1.2)
        sound(100, 32, 1.7, .24, 0, 'sawtooth')
        break
      case 'slam':
      case 'shotgun':
        noise(2600, 75, .85, 1.1)
        sound(180, 38, .68, .78)
        if (name === 'shotgun') noise(3300, 1600, .24, .48, .32)
        break
      case 'smg':
        noise(3400, 615, .16, .67)
        sound(230, 65, .2, .54)
        break
      case 'knife':
        noise(630, 4100, .27, .85)
        sound(1700, 460, .3, .14, .06)
        break
      case 'hurt':
        sound(160, 30, .6, .54, 0, 'triangle')
        noise(1650, 450, .38, .47)
        break
      case 'wave': sound(80, 440, 1.15, .6, 0, 'triangle'); break
      case 'dodge': noise(3500, 260, .5, .5); break
      case 'jump': noise(340, 1600, .39, .62); break
      case 'step':
        sound(105, 45, .15, .18)
        noise(1300, 300, .16, .32)
        if (Math.random() < .12) chain()
        break
      case 'reload':
        chain()
        noise(3700, 950, .22, .6, .3)
        break
      case 'hit': noise(5200, 800, .18, .5); break
      case 'kill': sound(470, 60, .44, .21, 0, 'triangle'); break
      case 'tower':
      case 'victory':
        ;[165, 247, 330, 494, 660].forEach((f, i) => sound(f, f, 1.4, .32, .1 * i, 'triangle'))
        noise(850, 2350, 4, .44, .38)
        if (name === 'victory') {
          for (let i = 0; i < 18; i++) sound(350 + i * 23, 440 + i * 12, 3, .05, Math.random() * .8)
        }
        break
      case 'defeat': sound(165, 26, 2.3, .34, 0, 'triangle'); break
      case 'pickup': sound(493, 988, .38, .22); break
      case 'click': sound(610, 510, .09, .14); break
      case 'confirm': sound(332, 664, .22, .19); break
      case 'back': sound(425, 206, .21, .18); break
    }
  }
}
