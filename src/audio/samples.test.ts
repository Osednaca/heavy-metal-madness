import { afterEach, expect, it, vi } from 'vitest'
import { Simulation } from '../game/simulation'
import { BattleSamples } from './samples'

const base = 'http://localhost/cartel/demo/'
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function rig() {
  const node = () => ({ connect: vi.fn((out: unknown) => out), disconnect: vi.fn() })
  const gain = () => ({ ...node(), gain: { value: 1, setTargetAtTime: vi.fn() } })
  const source = () => ({
    ...node(), start: vi.fn(), stop: vi.fn(), playbackRate: { value: 1 }, onended() {},
  })
  const ctx = {
    currentTime: 2, createGain: vi.fn(gain), createBufferSource: vi.fn(source),
    decodeAudioData: vi.fn(async () => ({})),
  }
  const fetch = vi.fn(async (_url: URL) => new Response('clip'))
  vi.stubGlobal('fetch', fetch)
  const duck = gain(), voice = gain(), effects = gain()
  const samples = new BattleSamples(ctx as unknown as AudioContext, effects as unknown as GainNode,
    voice as unknown as GainNode, duck as unknown as GainNode)
  return { samples, ctx, duck, fetch, voice, effects }
}

it('waits for the game load, shares decodes and retries only missing clips next time', async () => {
  const { samples, ctx, fetch } = rig()
  expect(samples.play('intro', false)).toBe(false)
  expect(fetch).not.toHaveBeenCalled()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  fetch.mockResolvedValueOnce(new Response(null, { status: 404 }))
  await Promise.all([samples.prepare(base), samples.prepare(base)])
  expect(fetch).toHaveBeenCalledTimes(8)
  expect(fetch.mock.calls.every(([url]) => url.href.startsWith(base + 'fx/'))).toBe(true)
  expect(samples.play('shotgun', false)).toBe(false)
  expect(ctx.createBufferSource).not.toHaveBeenCalled()
  await samples.prepare(base)
  expect(fetch).toHaveBeenCalledTimes(9)
  expect(ctx.decodeAudioData).toHaveBeenCalledTimes(8)
  expect(samples.play('shotgun', false)).toBe(true)
})

it('plays one unpitched line and never unducks a new line from an old end callback', async () => {
  const { samples, ctx, duck, voice } = rig()
  await samples.prepare(base)
  samples.play('intro', true)
  samples.play('intro', true)
  expect(ctx.createBufferSource).toHaveBeenCalledOnce()
  const first = ctx.createBufferSource.mock.results[0].value
  expect(first.playbackRate.value).toBe(1)
  expect(ctx.createGain.mock.results[0].value.connect).toHaveBeenCalledWith(voice)
  samples.stop(true)
  expect(first.stop).toHaveBeenCalledOnce()
  samples.play('intro', true)
  first.onended()
  expect(duck.gain.setTargetAtTime.mock.calls.at(-1)?.[0]).toBeLessThan(1)
  ctx.createBufferSource.mock.results[1].value.onended()
  expect(duck.gain.setTargetAtTime.mock.calls.at(-1)?.[0]).toBe(1)
})

it('caps rapid fire independently from the effects and dialogue channels', async () => {
  const { samples, ctx, effects } = rig()
  await samples.prepare(base)
  for (let i = 0; i < 12; i++) samples.play('smg', false)
  const sources = ctx.createBufferSource.mock.results.map(result => result.value)
  samples.stop(true)
  expect(sources.filter(s => !s.stop.mock.calls.length)).toHaveLength(3)
  expect(ctx.createGain.mock.results[0].value.connect).toHaveBeenCalledWith(effects)
  samples.stop()
  expect(sources.every(s => s.stop.mock.calls.length === 1)).toBe(true)
})

it('emits charge once on contact with the attack state and snapshots the defeated actor', async () => {
  const sim = await Simulation.create()
  try {
    const runner = sim.enemies[0]
    runner.state = 'windup'
    runner.attack = 'charge'
    runner.timer = 0
    runner.awake = true
    sim.step({})
    expect(sim.events.filter(e => e.type === 'charge')).toHaveLength(1)
    sim.step({})
    expect(sim.events.some(e => e.type === 'charge')).toBe(false)
    sim.restart(false)
    sim.step({ fire: true })
    const defeated = sim.enemies[0]
    expect(sim.events.find(e => e.type === 'kill')).toMatchObject({
      enemyKind: defeated.kind, yaw: defeated.yaw, x: defeated.x, y: defeated.y, z: defeated.z,
    })
  } finally {
    sim.dispose()
  }
})
