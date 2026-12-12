export interface Track {
  name: string
  url: string
  broken?: boolean
}

export class Playlist {
  tracks: Track[] = []
  index = 0
  shuffle = false
  repeat = false

  get current(): Track | undefined {
    return this.tracks[this.index]
  }

  advance(direction: 1 | -1, ended = false): Track | undefined {
    if (ended && this.repeat && !this.current?.broken) return this.current
    const valid = this.tracks.filter(track => !track.broken)
    if (!valid.length) return
    if (this.shuffle && valid.length > 1) {
      const others = valid.filter(track => track !== this.current)
      this.index = this.tracks.indexOf(others[Math.floor(Math.random() * others.length)])
    } else {
      const count = this.tracks.length
      do {
        this.index = (this.index + direction + count) % count
      } while (this.current?.broken)
    }
    return this.current
  }

  remove(index: number) {
    this.tracks.splice(index, 1)
    if (index < this.index) this.index--
    if (this.index >= this.tracks.length) this.index = 0
  }
}

const bands = ['bass', 'mid', 'high'] as const
const edges = [35, 200, 2400, 12500]

export class Spectrum {
  private average = [0, 0, 0]
  private last = -1
  private lastPeak = -1
  bands = { bass: 0, mid: 0, high: 0 }
  peak = false

  sample(decibels: Float32Array, rate: number, now: number) {
    const dt = this.last < 0 ? 1 / 60 : Math.min(.2, now - this.last)
    this.last = now
    this.peak = false
    const binHz = rate / (2 * decibels.length)
    for (let i = 0; i < 3; i++) {
      const end = Math.min(decibels.length, Math.ceil(edges[i + 1] / binHz))
      let energy = 0
      for (let j = Math.ceil(edges[i] / binHz); j < end; j++) {
        if (decibels[j] > -85) energy += 10 ** (decibels[j] / 10)
      }
      const amplitude = Math.sqrt(energy)
      const ratio = amplitude / Math.max(.016, this.average[i])
      this.average[i] += (amplitude - this.average[i]) * (1 - Math.exp(-dt / .85))
      if (ratio > 1.6 && now - this.lastPeak >= .2) {
        this.peak = true
        this.lastPeak = now
      }
      const target = Math.min(.86, ratio * .42)
      const key = bands[i]
      const level = this.bands[key]
      const attack = target > level
      const next = level + (target - level) * (1 - Math.exp(-dt / (attack ? .04 : .19)))
      this.bands[key] = next < .002 ? 0 : next
    }
    return this.bands
  }
}
