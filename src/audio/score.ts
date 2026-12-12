import { Playlist, type Track } from './signal'

export type Scene = 'menu' | 'explore' | 'combat' | 'boss' | 'victory'

const themes: Record<Scene, number> = {
  menu: 0, explore: 0, combat: 1, boss: 2, victory: 0,
}

// A detour for pickups should not chop a fight into alternating fragments.
export function transitionDelay(from: Scene, to: Scene) {
  return from === 'combat' && to === 'explore' ? 12_000 : 0
}

export class Soundtrack extends Playlist {
  automatic = true

  constructor(base: string) {
    super()
    this.tracks = [
      ['Acero y ceniza', 'acero-y-ceniza'],
      ['Motor de rabia', 'motor-de-rabia'],
      ['El Coloso', 'el-coloso'],
    ].map(([name, slug]) => ({ name, url: new URL('music/' + slug + '.mp3', base).href }))
  }

  follow(scene: Scene): Track | undefined {
    const index = themes[scene]
    if (!this.automatic || this.index === index || this.tracks[index].broken) return
    this.index = index
    return this.current
  }
}