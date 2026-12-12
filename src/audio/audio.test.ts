import { describe, expect, it } from 'vitest'
import { Playlist, Spectrum } from './signal'
import { pattern } from './score'

describe('Metal Sync', () => {
  it.each([44100, 48000, 96000])('separates synthetic tones at %i Hz, decays and observes peak spacing', rate => {
    for (const [hz, band] of [[90, 'bass'], [980, 'mid'], [6500, 'high']] as const) {
      const meter = new Spectrum()
      const bins = new Float32Array(1024).fill(-Infinity)
      bins[Math.round(hz * 2048 / rate)] = -16
      const first = meter.sample(bins, rate, 0)
      expect(first[band]).toBeGreaterThan(.1)
      expect(Object.values(first).filter(Boolean)).toHaveLength(1)
      expect(meter.peak).toBe(true)
      meter.sample(bins, rate, .04)
      expect(meter.peak).toBe(false)
      bins.fill(-Infinity)
      for (let i = 1; i < 100; i++) meter.sample(bins, rate, .04 + i / 60)
      expect(meter.bands[band]).toBe(0)
    }
  })
})

describe('Metal Radio', () => {
  function playlist() {
    const list = new Playlist()
    for (const url of ['first', 'second', 'third']) list.tracks.push({ name: url, url })
    return list
  }
  it('wraps in both directions and repeats only at natural track end', () => {
    const list = playlist()
    expect(list.advance(-1)?.name).toBe('third')
    list.repeat = true
    expect(list.advance(1, true)?.name).toBe('third')
    expect(list.advance(1)?.name).toBe('first')
    list.shuffle = true
    expect(list.advance(1)?.name).not.toBe('first')
  })
  it('skips corrupt tracks even in repeat and stops at exhaustion', () => {
    const list = playlist()
    list.repeat = true
    list.current!.broken = true
    expect(list.advance(1, true)?.name).toBe('second')
    list.current!.broken = true
    expect(list.advance(-1)?.name).toBe('third')
    list.current!.broken = true
    expect(list.advance(1)).toBeUndefined()
  })
  it('keeps the current track when an earlier entry is removed', () => {
    const list = playlist()
    list.index = 1
    list.remove(0)
    expect(list.current?.name).toBe('second')
    list.remove(0)
    expect(list.current?.name).toBe('third')
    list.remove(0)
    expect(list.advance(1)).toBeUndefined()
  })
})

describe('score', () => {
  it('loops in eight bars and varies its orchestration by scene', () => {
    const sections = ['menu', 'explore', 'combat', 'boss', 'victory'] as const
    const scores = sections.map(scene => Array.from({length:128}, (_, tick) => pattern(scene, tick)))
    expect(new Set(scores.map(section => JSON.stringify(section))).size).toBe(5)
    for (const scene of sections) expect(pattern(scene, 128)).toEqual(pattern(scene, 0))
  })
})
