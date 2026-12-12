import { BLOCKS, TOWERS, ground, type Point } from './map'

type Node = Point & { links: Node[] }
type Plane = Pick<Point, 'x' | 'z'>

export function distance(a: Plane, b: Plane) {
  return Math.hypot(a.x - b.x, a.z - b.z)
}

const obstacles = BLOCKS.filter(b => b.kind !== 'platform' && b.kind !== 'ramp')

export function passable(x: number, z: number, margin = .55) {
  return !obstacles.some(b => Math.abs(x - b.x) < b.w / 2 + margin && Math.abs(z - b.z) < b.d / 2 + margin)
    && !TOWERS.some(t => Math.hypot(t.x - x, t.z - z) < .95 + margin)
}

// One node per walkable surface, linked only when the entire edge is traversable.
const graph: Node[] = []
const grid = new Map<number, Node>()
const key = (x: number, z: number) => x * 1000 + z

for (let x = -46; x <= 46; x += 2) {
  for (let z = -26; z <= 64; z += 2) {
    if (!passable(x, z, .8)) continue
    const node: Node = { x, z, y: ground(x, z), links: [] }
    graph.push(node)
    grid.set(key(x, z), node)
    for (const [dx, dz] of [[-2, 0], [0, -2], [-2, -2], [-2, 2]]) {
      const other = grid.get(key(x + dx, z + dz))
      if (!other || Math.abs(node.y - other.y) > .51 || !passable(x + dx / 2, z + dz / 2)) continue
      if (dx && dz && (!grid.has(key(x + dx, z)) || !grid.has(key(x, z + dz)))) continue
      node.links.push(other)
      other.links.push(node)
    }
  }
}

function nearest(at: Point) {
  const close = grid.get(key(Math.round(at.x / 2) * 2, Math.round(at.z / 2) * 2))
  if (close && Math.abs(close.y - at.y) < 1) return close
  let best = Infinity, found = graph[0]
  for (const n of graph) {
    const d = (at.x - n.x) ** 2 + (at.z - n.z) ** 2 + 2 * (at.y - n.y) ** 2
    if (d < best) { found = n; best = d }
  }
  return found
}

export function nextWaypoint(from: Point, to: Point): Point {
  const first = nearest(from), goal = nearest(to)
  if (distance(from, first) > 1.55) return first
  if (goal === first) return to
  return search(first, goal)
}

// The player needs several steps to see around corners. Enemies only need the first.
export function guidanceRoute(from: Point, to: Point): Point[] {
  const path: Point[] = []
  search(nearest(from), nearest(to), path)
  return path
}

function search(first: Node, goal: Node, path?: Point[]): Point {
  if (first === goal) return first
  const frontier = new Set([first])
  const costs = new Map([[first, 0]])
  const priority = new Map([[first, distance(first, goal)]])
  const parent = new Map<Node, Node>()
  while (frontier.size) {
    let current = first, best = Infinity
    for (const node of frontier) {
      const f = priority.get(node)!
      if (f < best) { current = node; best = f }
    }
    if (current === goal) {
      while (parent.get(current) !== first) {
        path?.push(current)
        current = parent.get(current)!
      }
      if (path) {
        path.push(current)
        path.reverse()
      }
      return current
    }
    frontier.delete(current)
    for (const link of current.links) {
      const cost = costs.get(current)! + distance(current, link)
      if (cost >= (costs.get(link) ?? Infinity)) continue
      parent.set(link, current)
      costs.set(link, cost)
      priority.set(link, cost + distance(link, goal))
      frontier.add(link)
    }
  }
  return first
}
