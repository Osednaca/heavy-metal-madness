import { BOSS, SPAWN, TOWERS, ground, type Point } from './map'
import { Physics } from './physics'
import { distance, nextWaypoint, passable } from './navigation'

export type Stage = 'yard' | 'intro' | 'boss' | 'victory' | 'defeat'
export type EnemyKind = 'runner' | 'amp' | 'tank' | 'boss'
export interface Input {
  forward: number
  right: number
  yaw: number
  pitch: number
  run: boolean
  aim: boolean
  fire: boolean
  jump: boolean
  dodge: boolean
  interact: boolean
  reload: boolean
  weapon?: number
}
export interface GameEvent extends Point {
  type: 'step' | 'jump' | 'dodge' | 'knife' | 'shotgun' | 'smg' | 'reload' | 'hit' | 'hurt'
    | 'kill' | 'charge' | 'wave' | 'slam' | 'tower' | 'pickup' | 'intro' | 'phase' | 'victory' | 'defeat'
  enemyKind?: EnemyKind
  yaw?: number
}
interface Actor extends Point {
  yaw: number
  hp: number
  maxHp: number
  speed: number
  hit: number
}
export interface Player extends Actor {
  weapon: number
  pitch: number
  fire: number
  dodge: number
  reload: number
  aim: number
  ammo: number[]
  reserve: number[]
  grounded: boolean
}
export interface Enemy extends Actor {
  kind: EnemyKind
  id: number
  state: 'chase' | 'windup' | 'attack' | 'recover' | 'dead'
  phase: number
  timer: number
  attack: 'charge' | 'slam' | 'wave' | 'pulse'
  attacks: number
  awake: boolean
  waypoint?: Point
  navigate: number
  blocked?: boolean
}
export interface Wave extends Point {
  radius: number
  maxRadius: number
  damage: number
  speed: number
  hit: boolean
}
export interface Pickup extends Point {
  kind: 'health' | 'ammo'
  active: boolean
}

interface Defense {
  index: number
  duration: number
  bonus: number
  remaining: number
  paused: boolean
  frames: number
  nextSpawn: number
  group: number
  firstEnemy: number
}
export const DEFENSE_RADIUS = 16
export const AUTO_START_RADIUS = 6
export const CHARGE_PER_KILL = 3
export const NUMERALS = ['I', 'II', 'III']
const DURATIONS = [30, 40, 50]
// Approach from the two rows of cars, both foundry ramps or the edges of the pit.
const entrances: [number, number][][] = [
  [[-43, 19], [-30, 34], [-44, 31], [-30, 15]],
  [[39, 21], [31, -2], [31, 21], [39, -2]],
  [[-16, -19], [-33, -10], [-29, -24], [-16, -10]],
]
const setlists: EnemyKind[][] = [
  ['runner', 'runner', 'amp', 'runner', 'tank'],
  ['amp', 'runner', 'amp', 'tank', 'runner'],
  ['tank', 'amp', 'runner', 'tank', 'runner'],
]
const returns = [
  { x: -32, y: 0, z: 25 }, { x: 35, y: 3, z: 7 }, { x: -22, y: 0, z: -15 },
]

export const DT = 1 / 60
export const WEAPONS = [
  { name: 'Cuchillo', event: 'knife', clip: 0, reserve: 0, delay: .35, reload: 0, damage: 48, range: 2.7, spread: .95 },
  { name: 'Escopeta', event: 'shotgun', clip: 6, reserve: 36, delay: .8, reload: 1.5, damage: 110, range: 20, spread: .16 },
  { name: 'Metralleta', event: 'smg', clip: 36, reserve: 216, delay: .1, reload: 1.25, damage: 15, range: 46, spread: .069 },
] as const
const FOES = {
  runner: { hp: 70, speed: 3.65, damage: 7, range: 4, windup: .68, rest: 1.6 },
  amp: { hp: 105, speed: 2.45, damage: 8, range: 16, windup: 1.2, rest: 2.6 },
  tank: { hp: 215, speed: 1.95, damage: 13, range: 4.5, windup: 1.4, rest: 2.4 },
  boss: { hp: 2650, speed: 3, damage: 15, range: 7, windup: 1.32, rest: 2.3 },
}

function playerAt(point: Point): Player {
  return { ...point, yaw: 0, pitch: -.08, speed: 0, hp: 100, maxHp: 100, weapon: 1, hit: 0,
    fire: 0, reload: 0, dodge: 0, aim: 0, grounded: true,
    ammo: WEAPONS.map(w => w.clip), reserve: WEAPONS.map(w => w.reserve) }
}

const packs: [number, number, Pickup['kind']][] = [
  [-6, 39, 'health'], [5, 23, 'ammo'], [-34, 30, 'ammo'], [-32, 18, 'health'],
  [26, 21, 'health'], [35, 19, 'ammo'], [33, -6, 'health'], [-14, -15, 'ammo'],
  [-27, -21, 'health'], [2, -22, 'ammo'], [14, -39, 'health'], [-14, -39, 'health'],
  [13, -55, 'ammo'], [-13, -55, 'ammo'],
]
const guards: [EnemyKind, number, number][] = [
  ['runner', 0, 42], ['runner', -8, 28], ['amp', -30, 20], ['runner', -37, 33],
  ['tank', -18, 10], ['runner', 22, 27], ['amp', 32, 11], ['tank', 37, -3],
  ['amp', -19, -17], ['tank', -29, -13], ['runner', -33, -18], ['runner', -9, -19],
  ['amp', 11, -19], ['runner', 17, 0], ['tank', 1, -20],
]

export class Simulation {
  player = playerAt(SPAWN)
  stage: Stage = 'yard'
  time = 0
  kills = 0
  prompt = ''
  interactableTower?: number
  checkpoint = false
  campaign = false
  defense?: Defense
  private lastTower?: number
  private savedGuards: typeof guards = []
  private savedNotice = 0
  towers = [false, false, false]
  enemies: Enemy[] = []
  boss?: Enemy
  pickups: Pickup[] = []
  waves: Wave[] = []
  events: GameEvent[] = []
  intro = 0
  private checkpointTime = 0
  private checkpointKills = 0
  private stride = 0
  private dodgeCooldown = 0
  private vertical = 0
  private invulnerable = 0
  private serial = 0
  private physics: Physics

  private constructor() {
    this.physics = new Physics(SPAWN)
    this.restart(false)
  }

  static async create() {
    await Physics.ready()
    return new Simulation()
  }

  dispose() {
    this.physics.dispose()
  }

  cameraPortrait = 0

  camera(): Point {
    return this.physics.camera(this.player, this.cameraPortrait)
  }

  traceFraction(from: Point, to: Point) {
    return this.physics.traceFraction(from, to)
  }

  get nextTower() {
    if (this.defense) return this.defense.index
    let closest = -1, best = Infinity
    for (let i = 0; i < TOWERS.length; i++) {
      if (this.towers[i]) continue
      const meters = distance(this.player, TOWERS[i])
      if (meters < best) {
        closest = i
        best = meters
      }
    }
    return closest
  }

  private get direction() {
    const i = this.nextTower
    return i < 0 ? 'Cruza la puerta de la calavera' : 'Ve a la torre ' + NUMERALS[i]
  }

  restart(fromCheckpoint = true) {
    this.checkpoint = fromCheckpoint && this.checkpoint
    this.defense = undefined
    this.savedNotice = 0
    if (!fromCheckpoint || !this.campaign) this.lastTower = undefined
    const tower = this.lastTower
    const saved = this.checkpoint || tower !== undefined
    this.time = saved ? this.checkpointTime : 0
    this.kills = saved ? this.checkpointKills : 0
    this.player = playerAt(this.checkpoint ? { x: 0, y: 0, z: -34 } : tower === undefined ? SPAWN : returns[tower])
    if (this.checkpoint || tower === undefined) this.towers.fill(this.checkpoint)
    this.physics.reset(this.player, this.towers.every(Boolean))
    this.stage = 'yard'
    this.boss = undefined
    this.prompt = ''
    this.interactableTower = undefined
    this.intro = this.stride = this.dodgeCooldown = this.vertical = this.invulnerable = 0
    this.events.length = this.waves.length = this.enemies.length = 0
    this.pickups = packs.map(([x, z, kind]) => ({ x, z, y: ground(x, z), kind, active: true }))
    if (this.checkpoint) this.enterArena()
    else for (const guard of tower === undefined ? guards : this.savedGuards) this.spawn(...guard)
  }

  skipIntro() {
    if (this.stage === 'intro') {
      this.intro = 0
      this.stage = 'boss'
    }
  }

  private emit(type: GameEvent['type'], at: Point = this.player) {
    this.events.push({ type, x: at.x, y: at.y, z: at.z })
  }

  private enemyEvent(type: 'kill' | 'charge' | 'wave' | 'slam', enemy: Enemy) {
    // The tower may remove this enemy before the renderer consumes the event.
    const { x, y, z, kind, yaw } = enemy
    this.events.push({ type, x, y, z, enemyKind: kind, yaw })
  }

  private spawn(kind: EnemyKind, x: number, z: number, awake = false) {
    const hp = FOES[kind].hp
    const enemy: Enemy = {
      x, z, y: ground(x, z), kind, hp, maxHp: hp, id: this.serial++, speed: 0, yaw: Math.PI,
      state: 'chase', hit: 0, phase: 1, timer: 0, attacks: 0, attack: 'slam', awake, navigate: 0,
    }
    this.enemies.push(enemy)
    return enemy
  }

  private enterArena() {
    this.stage = 'intro'
    this.intro = 3
    this.checkpoint = true
    this.checkpointTime = this.time
    this.checkpointKills = this.kills
    this.waves.length = this.enemies.length = 0
    this.boss = this.spawn('boss', BOSS.x, BOSS.z, true)
    this.emit('intro', this.boss)
  }

  step(input: Partial<Input>) {
    this.events.length = 0
    if (this.stage === 'intro') {
      this.intro -= DT
      if (this.intro <= 0 || input.interact) this.skipIntro()
      return
    }
    if (this.stage !== 'yard' && this.stage !== 'boss') return
    this.time += DT
    this.move(input)
    this.interact(input)
    if (this.intro > 0) return
    this.combat(input)
    if (this.player.hp <= 0 || this.boss?.hp === 0) return
    for (const enemy of this.enemies) this.updateEnemy(enemy)
    this.updateWaves()
  }

  private move(input: Partial<Input>) {
    const p = this.player
    p.yaw = input.yaw ?? p.yaw
    p.pitch = input.pitch ?? p.pitch
    p.aim += (Number(!!input.aim) - p.aim) * (1 - Math.exp(-18 * DT))
    p.hit = Math.max(0, p.hit - DT)
    this.invulnerable = Math.max(0, this.invulnerable - DT)
    this.dodgeCooldown = Math.max(0, this.dodgeCooldown - DT)
    p.dodge = Math.max(0, p.dodge - DT)
    if (input.dodge && this.dodgeCooldown === 0) {
      p.dodge = .3
      this.invulnerable = .42
      this.dodgeCooldown = 1.05
      this.emit('dodge')
    }
    if (input.jump && p.grounded) {
      this.vertical = 7.5
      this.emit('jump')
    }
    this.vertical = Math.max(-20, this.vertical - 22 * DT)
    const right = input.right ?? 0
    const forward = input.forward || (p.dodge && !right ? 1 : 0)
    const magnitude = Math.hypot(right, forward)
    const speed = p.dodge ? 14 : input.aim ? 3.2 : input.run ? 7.6 : 4.85
    const scale = speed * DT / Math.max(1, magnitude)
    const c = Math.cos(p.yaw), s = Math.sin(p.yaw)
    let dx = (right * c + forward * s) * scale
    let dz = (right * s - forward * c) * scale
    for (const enemy of this.enemies) {
      if (!enemy.hp || Math.abs(p.y - enemy.y) > 1.8) continue
      const gap = distance(enemy, p)
      const radius = enemy === this.boss ? 2.5 : .88
      if (gap >= radius || (p.dodge > 0 && enemy !== this.boss)) continue
      const push = Math.min(radius - gap, .25) / Math.max(.001, gap)
      dx += (p.x - enemy.x) * push
      dz += (p.z - enemy.z) * push
    }
    if (this.checkpoint) dz = Math.min(dz, -31 - p.z)
    const x = p.x, z = p.z
    this.physics.move(p, { x: dx, y: this.vertical * DT, z: dz })
    if (p.grounded && this.vertical < 0) this.vertical = 0
    p.speed = Math.hypot(p.x - x, p.z - z) / DT
    if (p.grounded && (this.stride += p.speed * DT) >= 1.85) {
      this.stride = 0
      this.emit('step')
    }
  }

  private interact(input: Partial<Input>) {
    const p = this.player
    this.prompt = ''
    this.interactableTower = undefined
    for (const pack of this.pickups) {
      if (!pack.active || distance(pack, p) > 1.8 || Math.abs(pack.y - p.y) > 1.6) continue
      if (pack.kind === 'health') {
        if (p.hp >= p.maxHp) continue
        p.hp = Math.min(p.maxHp, p.hp + 45)
      } else {
        p.reserve[1] += 12
        p.reserve[2] += 72
      }
      pack.active = false
      this.emit('pickup', pack)
    }
    if (this.checkpoint) return
    if (this.defense) {
      this.defend(this.defense)
      return
    }
    if (this.savedNotice > 0) this.showProgress()
    else if (p.z < -23 && Math.abs(p.x) < 7 && !this.towers.every(Boolean)) {
      this.prompt = 'Activa las tres torres para abrir la puerta · ' + this.direction
    }
    for (const [index, tower] of TOWERS.entries()) {
      const meters = distance(tower, p)
      if (this.towers[index] || meters > (this.campaign ? 8 : 4) || Math.abs(tower.y - p.y) > 1.6) continue
      if (!input.interact && (!this.campaign || meters > AUTO_START_RADIUS)) {
        this.interactableTower = index
        this.prompt = this.campaign ? 'Entra en el círculo o pulsa E para empezar' : 'E · Activar torre ' + NUMERALS[index]
        continue
      }
      this.prompt = ''
      if (this.campaign) {
        const duration = DURATIONS[this.towers.filter(Boolean).length]
        this.defense = { index, duration, remaining: duration, paused: false, bonus: 0,
          frames: 0, nextSpawn: 0, group: 0, firstEnemy: this.serial }
        this.emit('tower', tower)
        this.defend(this.defense)
        return
      }
      this.towers[index] = true
      this.savedNotice = 4
      this.showProgress()
      this.emit('tower', tower)
      this.spawn('runner', tower.x + 4, tower.z + 7, true)
      this.spawn(index === 0 ? 'amp' : 'tank', tower.x - 4, tower.z - 7, true)
      if (this.towers.every(Boolean)) this.physics.openGate()
    }
    if (this.towers.every(Boolean) && p.z < -31) {
      p.hp = p.maxHp
      p.reserve[1] = Math.max(p.reserve[1], WEAPONS[1].reserve)
      p.reserve[2] = Math.max(p.reserve[2], WEAPONS[2].reserve)
      this.enterArena()
    }
  }

  private showProgress() {
    this.savedNotice -= DT
    const total = this.towers.filter(Boolean).length
    this.prompt = total === 3 ? '3/3 · Puerta abierta · Cruza bajo la calavera'
      : 'Torre activa · ' + total + '/3 · ' + this.direction
  }

  private defend(d: Defense) {
    const p = this.player
    const tower = TOWERS[d.index]
    d.paused = distance(p, tower) > DEFENSE_RADIUS
    if (d.paused) {
      this.prompt = 'Defensa en pausa · Regresa a la torre ' + NUMERALS[d.index]
      return
    }
    if (d.frames % (15 * 60) === 0) {
      p.hp = Math.min(p.maxHp, p.hp + 24)
      p.reserve[1] = Math.max(p.reserve[1], 16)
      p.reserve[2] = Math.max(p.reserve[2], 108)
      for (const pack of this.pickups) if (distance(pack, tower) < 18) pack.active = true
      if (d.frames > 0) this.emit('pickup', tower)
    }
    if (d.frames < 135) {
      this.prompt = 'Defiende el círculo · Cada baja resta ' + CHARGE_PER_KILL + ' s'
    }
    if (d.frames >= d.nextSpawn) {
      this.enemies = this.enemies.filter(e => e.hp > 0 || e.timer < 1)
      const active = this.enemies.filter(e => e.hp && e.awake && distance(e, p) < 22).length
      const count = d.duration === 50 && d.group % 3 === 2 ? 2 : 1
      const lanes = entrances[d.index]
      const roster = setlists[d.index]
      for (let n = 0; n < count && active + n < 3; n++) {
        const [x, z] = lanes[(d.group + n * 2) % lanes.length]
        const safeLane = distance(p, { x, z }) < 5 ? lanes[(d.group + n * 2 + 1) % lanes.length] : [x, z]
        this.spawn(roster[(d.group + n) % roster.length], safeLane[0], safeLane[1], true)
      }
      d.nextSpawn += d.duration === 30 ? 360 : 300
      d.group++
    }
    d.frames++
    this.charge(d)
  }

  private charge(d: Defense) {
    // Bonuses reduce the countdown without skipping supply or spawn ticks.
    d.remaining = d.duration - d.frames * DT - d.bonus
    if (d.remaining > 0) return
    const tower = TOWERS[d.index]
    this.defense = undefined
    this.towers[d.index] = true
    this.emit('tower', tower)
    if (this.towers.every(Boolean)) this.physics.openGate()
    this.enemies = this.enemies.filter(e => e.id < d.firstEnemy && e.hp > 0)
    this.waves.length = 0
    this.lastTower = d.index
    this.savedGuards = this.enemies.map(e => [e.kind, e.x, e.z])
    this.checkpointTime = this.time
    this.checkpointKills = this.kills
    this.savedNotice = 4
    this.showProgress()
    this.player.hp = this.player.maxHp
  }

  private combat(input: Partial<Input>) {
    const p = this.player
    if (input.weapon !== undefined && WEAPONS[input.weapon] && input.weapon !== p.weapon) {
      p.weapon = input.weapon
      p.reload = 0
    }
    const slot = p.weapon
    const action = WEAPONS[slot]
    p.fire = Math.max(0, p.fire - DT)
    if (p.reload > 0) {
      p.reload = Math.max(0, p.reload - DT)
      if (p.reload === 0) {
        const count = Math.min(action.clip - p.ammo[slot], p.reserve[slot])
        p.reserve[slot] -= count
        p.ammo[slot] += count
      }
      return
    }
    if (p.fire > 0 || p.dodge > 0) return
    if ((input.reload || !p.ammo[slot]) && p.ammo[slot] < action.clip && p.reserve[slot] > 0) {
      p.reload = action.reload
      this.emit('reload')
      return
    }
    if (!input.fire) return
    if (slot && !p.ammo[slot]) { p.weapon = 0; return }
    if (slot) p.ammo[slot]--
    p.fire = action.delay
    this.emit(action.event)
    const eye = this.camera()
    const c = Math.cos(p.yaw), s = Math.sin(p.yaw)
    const muzzle = { x: p.x, y: p.y + 1.3, z: p.z }
    let best = Infinity
    let target: Enemy | undefined
    for (const e of this.enemies) {
      if (!e.hp || distance(p, e) > action.range + (e === this.boss ? 1.7 : 0)) continue
      const point = { x: e.x, y: e.y + (e === this.boss ? 2.7 : 1.05), z: e.z }
      const dx = e.x - eye.x, dz = e.z - eye.z
      const depth = s * dx - c * dz
      const side = Math.abs(c * dx + s * dz)
      const vertical = Math.abs(point.y - eye.y - Math.tan(p.pitch) * depth)
      const pad = action.spread * depth + (e === this.boss ? 2 : 1.15)
      if (depth < 0 || side > pad || vertical > pad + .5) continue
      const score = side + vertical * .25 + depth * .07
      if (score >= best || !this.physics.visible(eye, point) || !this.physics.visible(muzzle, point)) continue
      best = score
      target = e
    }
    if (!target) return
    target.awake = true
    target.hp = Math.max(0, target.hp - action.damage)
    target.hit = .14
    this.emit('hit', target)
    if (target.hp === 0) {
      target.state = 'dead'
      target.speed = 0
      this.kills++
      this.enemyEvent('kill', target)
      if (this.defense && !this.defense.paused) {
        p.hp = Math.min(p.maxHp, p.hp + 4)
        this.defense.bonus += CHARGE_PER_KILL
        this.charge(this.defense)
      }
      if (target === this.boss) {
        this.stage = 'victory'
        this.emit('victory')
      }
    } else if (target === this.boss && target.phase === 1 && target.hp <= target.maxHp / 2) {
      target.phase = 2
      target.attacks = 0
      target.state = 'recover'
      target.timer = 1.45
      this.emit('phase', target)
    }
  }

  private hurt(amount: number) {
    if (this.invulnerable > 0 || !this.player.hp) return
    this.player.hp = Math.max(0, this.player.hp - amount)
    this.player.hit = .3
    this.invulnerable = .68
    this.emit('hurt')
    if (!this.player.hp) {
      this.stage = 'defeat'
      this.emit('defeat')
    }
  }

  private visible(e: Enemy) {
    const p = this.player
    return this.physics.visible({ x: e.x, y: e.y + 1.1, z: e.z }, { x: p.x, y: p.y + 1.1, z: p.z })
  }

  private updateEnemy(e: Enemy) {
    const p = this.player, stats = FOES[e.kind]
    const d = distance(e, p)
    e.hit = Math.max(0, e.hit - DT)
    e.speed = 0
    if (!e.hp) { e.timer += DT; return }
    if (!e.awake && d > 18) return
    e.awake = true
    e.timer -= DT
    if (e.state === 'recover') {
      if (e.timer <= 0) e.state = 'chase'
      return
    }
    if (e.state === 'windup') {
      if (e.timer > 0) return
      e.state = 'attack'
      e.timer = e.attack === 'charge' ? (e === this.boss ? .86 : .34) : .35
      if (e.attack === 'charge') {
        this.enemyEvent('charge', e)
      } else if (e.attack === 'slam') {
        this.enemyEvent('slam', e)
        if (d <= stats.range && p.y < e.y + .9 && this.visible(e)) this.hurt(stats.damage)
      } else {
        this.enemyEvent('wave', e)
        for (let n = 0; n < (e.attack === 'pulse' ? 3 : 1); n++) {
          this.waves.push({ x: e.x, y: e.y, z: e.z, radius: -n * 5, hit: false,
            speed: e.phase === 2 ? 11 : 8, damage: stats.damage, maxRadius: e === this.boss ? 36 : 19 })
        }
      }
      return
    }
    if (e.state === 'attack') {
      if (e.attack === 'charge') {
        this.walk(e, Math.sin(e.yaw), -Math.cos(e.yaw), e === this.boss ? 19 : 12)
        if (d < (e === this.boss ? 2.6 : 1.45) && Math.abs(p.y - e.y) < 1.8 && this.visible(e)) {
          this.hurt(stats.damage)
          e.timer = 0
        }
      }
      if (e.timer <= 0) {
        e.state = 'recover'
        e.timer = stats.rest / e.phase ** .4
      }
      return
    }
    const clear = this.visible(e)
    const alternate = e.attacks % 2 === 1
    e.attack = e.kind === 'runner' ? 'charge' : e.kind === 'amp' ? 'wave' : e.kind === 'tank' ? 'slam'
      : e.phase === 1 ? (alternate ? 'slam' : 'wave') : (alternate ? 'charge' : 'pulse')
    const reach = e !== this.boss ? stats.range : e.attack === 'charge' ? 17 : e.attack === 'slam' ? 7 : 34
    if (d <= reach && clear) {
      e.yaw = Math.atan2(p.x - e.x, e.z - p.z)
      e.state = 'windup'
      e.timer = stats.windup
      e.attacks++
      return
    }
    e.navigate -= DT
    const needsPath = e !== this.boss && (!clear || Math.abs(p.y - e.y) > .8 || e.blocked)
    if (needsPath && (e.navigate <= 0 || !e.waypoint || distance(e, e.waypoint) < .3)) {
      const { x, y, z } = nextWaypoint(e, p)
      e.waypoint = { x, y, z }
      e.navigate = .45
      e.blocked = false
    }
    const aim = e.waypoint && e.navigate > 0 ? e.waypoint : p
    const length = Math.max(.001, distance(e, aim))
    let dx = (aim.x - e.x) / length, dz = (aim.z - e.z) / length
    for (const other of this.enemies) {
      if (e === other || !other.hp) continue
      const separation = Math.max(.01, distance(e, other))
      if (separation >= 1.6) continue
      const force = (1.6 - separation) / separation
      dx += (e.x - other.x) * force
      dz += (e.z - other.z) * force
    }
    e.yaw = Math.atan2(dx, -dz)
    this.walk(e, dx, dz, stats.speed * (e.phase === 2 ? 1.55 : 1))
  }

  private walk(e: Enemy, dx: number, dz: number, speed: number) {
    const step = speed * DT / Math.max(1, Math.hypot(dx, dz))
    const x = e.x + dx * step, z = e.z + dz * step
    const y = ground(x, z)
    if ((e === this.boss ? z > -31 : z < -26) || !passable(x, z, e === this.boss ? 1.75 : .5)
        || Math.abs(y - e.y) > .25) {
      e.blocked = true
      e.navigate = 0
      return
    }
    e.x = x
    e.y = y
    e.z = z
    e.speed = speed
  }

  private updateWaves() {
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i]
      w.radius += w.speed * DT
      if (w.radius > w.maxRadius) { this.waves.splice(i, 1); continue }
      const p = this.player
      if (w.radius < 0 || w.hit || Math.abs(distance(p, w) - w.radius) > .48) continue
      w.hit = true
      if (p.y - ground(p.x, p.z) < .65 && this.physics.visible(
        { x: w.x, y: w.y + 1, z: w.z }, { x: p.x, y: p.y + 1, z: p.z })) this.hurt(w.damage)
    }
  }
}
