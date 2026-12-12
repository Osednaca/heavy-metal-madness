export interface Point { x: number; y: number; z: number }
export interface Block extends Point {
  kind: 'wall' | 'cars' | 'crate' | 'platform' | 'ramp'
  w: number
  h: number
  d: number
  rx: number
}

export const SPAWN = { x: 0, y: 0, z: 57 }
export const BOSS = { x: 0, y: 0, z: -52 }
export const TOWERS = [
  { x: -35, y: 0, z: 25, name: 'Cementerio de motores', color: 0x53e5f0 },
  { x: 35, y: 3, z: 10, name: 'Fundición', color: 0xff912b },
  { x: -25, y: 0, z: -15, name: 'Foso de amplificadores', color: 0xff3458 },
]

function block(kind: Block['kind'], x: number, z: number, w: number, h: number, d: number): Block {
  return { kind, x, y: h / 2, z, w, h, d, rx: 0 }
}

function ramp(side: number): Block {
  const rx = side * Math.atan(3 / 12)
  // Offset the centre so the top plane meets both floor and deck without a lip.
  return { kind: 'ramp', x: 35, y: 1.5 - .25 * Math.cos(rx), z: 10 + side * 12 - .25 * Math.sin(rx),
    w: 12, h: .5, d: Math.hypot(3, 12), rx }
}

export const GATE = block('wall', 0, -28, 12, 6, 2)
export const BLOCKS: Block[] = [
  block('wall', 0, 66, 100, 6, 2),
  block('wall', 0, -66, 100, 6, 2),
  block('platform', 35, 10, 12, 3, 12), ramp(-1), ramp(1),
  block('cars', -25, 25, 5, 3, 18),
  block('cars', -38, 12, 14, 2.4, 4),
  block('cars', -14, 19, 12, 2.3, 4),
  block('crate', -36, 37, 5, 2, 4),
  block('cars', -22, -4, 18, 2.4, 4),
  block('crate', -36, -16, 4, 3, 4),
  block('crate', 13, 22, 6, 2.5, 5),
  block('cars', 21, 10, 5, 3, 14),
  block('cars', 25, -13, 12, 3, 4),
  ...[-1, 1].flatMap(side => [
    block('wall', side * 49, 0, 2, 6, 132),
    block('wall', side * 27, -28, 42, 6, 2),
    block('wall', side * 34, -47, 28, 5, 36),
    block('cars', side * 12, 48, 7, 3, 15),
    block('cars', side * 12, 33, 10, 2.5, 4),
    block('crate', side * 9, -12, 4, 2, 6),
  ]),
]

export function ground(x: number, z: number) {
  return Math.abs(x - 35) <= 6 ? Math.max(0, Math.min(3, (18 - Math.abs(z - 10)) / 4)) : 0
}
