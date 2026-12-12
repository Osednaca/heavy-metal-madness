import * as T from 'three'
import { ground } from './map'
import { passable } from './navigation'
import { DT, type Enemy, type Simulation, type Wave } from './simulation'

const { sin, cos, min, max, PI } = Math
const windup = { boss: 1.32, runner: .68, amp: 1.2, tank: 1.4 }
const ash = new T.Color(0x3a0d11), red = new T.Color(0xf2200c), ember = new T.Color(0xff780e)
const gold = new T.Color(0xffcb39), core = new T.Color(0xfff5ce), sand = new T.Color(0xb45631)

export function anticipation(enemy: Enemy) {
  return T.MathUtils.clamp(1 - enemy.timer / windup[enemy.kind], 0, 1)
}

// One sequence of quads for all threats, another for soft light and dust.
// Each frame only the occupied part of the buffers is sent to the GPU.
function surface(parent: T.Group, count: number, halo?: T.Texture) {
  const geometry = new T.BufferGeometry()
  const positions = new T.BufferAttribute(new Float32Array(count * 12), 3).setUsage(T.DynamicDrawUsage)
  const colors = new T.BufferAttribute(new Float32Array(count * 16), 4).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position', positions)
  geometry.setAttribute('color', colors)
  const indices = new Uint16Array(count * 6)
  const uv = new Float32Array(count * 8)
  for (let i = 0; i < count; i++) {
    const v = i * 4
    indices.set([v,v+1,v+2,v+2,v+1,v+3], i*6)
    if (halo) uv.set([0,0,1,0,0,1,1,1], i*8)
  }
  if (halo) geometry.setAttribute('uv', new T.BufferAttribute(uv, 2))
  geometry.setIndex(new T.BufferAttribute(indices, 1))
  const material = new T.MeshBasicMaterial({
    vertexColors: true, transparent: true, side: T.DoubleSide,
    depthWrite: false, toneMapped: false, map: halo ?? null,
  })
  material.forceSinglePass = true
  const mesh = new T.Mesh(geometry, material)
  mesh.name = halo ? 'attack-haze' : 'attack-front'
  mesh.renderOrder = halo ? 1 : 2
  mesh.visible = mesh.frustumCulled = false
  parent.add(mesh)
  let length = 0
  function vertex(x: number, y: number, z: number, color: T.Color, alpha: number) {
    if (length >= positions.count) return
    positions.setXYZ(length, x, y, z)
    colors.setXYZW(length++, color.r, color.g, color.b, alpha)
  }
  function submit() {
    mesh.visible = length > 0
    geometry.setDrawRange(0, length / 4 * 6)
    if (length) {
      for (const attr of [positions, colors]) {
        attr.clearUpdateRanges()
        attr.addUpdateRange(0, length * attr.itemSize)
        attr.needsUpdate = true
      }
    }
    length = 0
  }
  return { vertex, submit }
}

// Stable per-spoke irregularity keeps the wave from shimmering frame to frame.
const noise = Array.from({ length: 256 }, (_, i) => Math.abs(sin(i*72.13+7.9)*471.17) % 1)

export function attackFx(parent: T.Group, halo: T.Texture) {
  const front = surface(parent, 6144)
  const haze = surface(parent, 448, halo)
  let facing = 0, quiet = false
  function cloud(x: number, y: number, z: number, size: number, color: T.Color, alpha: number) {
    const u = cos(facing)*size, v = sin(facing)*size
    haze.vertex(x-u, y-size, z-v, color, alpha)
    haze.vertex(x+u, y-size, z+v, color, alpha)
    haze.vertex(x-u, y+size, z-v, color, alpha)
    haze.vertex(x+u, y+size, z+v, color, alpha)
  }

  // Both the foot and crest use world-space thickness, even for the outer pulse.
  function wave(w: Wave) {
    const radius = w.radius
    if (radius <= 0) return
    const spokes = w.maxRadius > 20 ? 176 : 104
    const turn = 2*PI/spokes
    const scale = min(1, radius * 1.5)
    const thickness = .48*scale
    const crest = (i: number) => quiet ? .24 :
      .21+(.29*noise[i % spokes]+.08*sin(13*turn*i - radius*1.7))*scale
    let a = 1, b = 0, h = crest(0)
    function at(dx: number, dz: number, offset: number, y: number, color: T.Color, alpha: number) {
      const x = w.x+dx*(radius+offset), z = w.z+dz*(radius+offset)
      front.vertex(x, ground(x,z)+y, z, color, alpha)
    }
    for (let i=0;i<spokes;i++) {
      const u=cos((i+1)*turn), v=sin((i+1)*turn), k=crest(i+1)
      const seed=noise[i]
      // A dark foot separates the ivory leading edge from sunlit sand.
      at(a,b,thickness,.066,ash,.61)
      at(u,v,thickness,.066,ash,.61)
      at(a,b,0,.094,red,.86)
      at(u,v,0,.094,red,.86)
      // Sweep from the base to the lip without overlapping transparent triangles.
      at(a,b,0,.094,gold,1)
      at(u,v,0,.094,gold,1)
      at(a,b,-.07,h-.055,red,.92)
      at(u,v,-.07,k-.055,red,.92)
      at(a,b,-.07,h-.055,gold,.95)
      at(u,v,-.07,k-.055,gold,.95)
      at(a,b,-.11,h,core,1)
      at(u,v,-.11,k,core,1)
      if (!quiet && seed > .25) {
        // Short streamers tear off from the back of the rolling front.
        at(a,b,-.11,h,ember,.85)
        at(u,v,-.11,k,red,.54)
        at(a,b,-thickness,h+seed*.28,red,0)
        at(u,v,-thickness,k+.06,red,0)
      }
      if (!quiet && i%2 === 0) {
        const t = (radius*.32+seed*4)%1
        const behind = radius - (.18+t*1.41)*scale
        const x=w.x+a*behind, z=w.z+b*behind, y=ground(x,z)
        cloud(x,y+.18+.39*t,z,(.45+.83*t)*scale,seed>.35?sand:ember,.72*(1-t))
        const rise=.1+3.6*seed*t*(1-t)
        at(a,b,-t,rise,core,.86)
        at(a,b,-t-.058,rise,gold,.86)
        at(a,b,-t-.16,rise-.15,ember,.3)
        at(a,b,-t-.16,rise-.15,ember,.3)
      }
      a=u
      b=v
      h=k
    }
  }

  function alert(e: Enemy) {
    const landing = e.state === 'attack'
    const stomp = e.attack === 'slam'
    const boss = e.kind === 'boss'
    const r = stomp ? (boss ? 7 : 4.5) : boss ? 2.1 : 1.14
    const t = landing ? 1-e.timer/.35 : anticipation(e)
    const fade = landing ? 1-t : 1
    const edge = landing ? r*(.28+.72*Math.sqrt(t)) : r
    function at(angle: number, d: number, h: number, color: T.Color, opacity: number) {
      const x=e.x+cos(angle)*d, z=e.z+sin(angle)*d
      front.vertex(x,ground(x,z)+h,z,color,opacity*fade)
    }
    for (let n=0;n<80;n++) {
      const a=n*PI/40, b=(n+1)*PI/40
      at(a,0,.072,red,.08)
      at(b,0,.072,red,.08)
      at(a,edge,.072,red,.32+.24*t)
      at(b,edge,.072,red,.32+.24*t)
      at(a,edge,.078,ash,.92)
      at(b,edge,.078,ash,.92)
      at(a,edge-.16,.081,landing?core:ember,1)
      at(b,edge-.16,.081,landing?core:ember,1)
      if (n%5 !== 4) {
        const lift=landing ? .42+noise[n]*1.65 : .09
        const rad=landing ? edge : edge*(.32+.68*t)
        at(a,rad,.08,core,.98)
        at(b,rad,.08,core,.98)
        at(a,rad-.15,lift,landing?red:gold,landing?0:1)
        at(b,rad-.15,lift,landing?red:gold,landing?0:1)
      }
      if (quiet || n%4) continue
      const d=landing ? edge : r
      const x=e.x+d*cos(a), z=e.z+d*sin(a)
      cloud(x,ground(x,z)+.14,z,landing ? 1+noise[n] : .25+.51*t,landing?sand:red,.85*fade)
    }
  }

  function charge(e: Enemy) {
    const boss = e.kind === 'boss'
    const active = e.state === 'attack'
    const span = boss ? .86 : .34, speed = boss ? 19 : 12
    const radius = boss ? 2.6 : 1.45
    const dx = sin(e.yaw), dz = -cos(e.yaw)
    const t = active ? 1-e.timer/span : anticipation(e)
    function mark(side: number, d: number, h: number, color: T.Color, alpha: number) {
      const x=e.x+dx*d-dz*side, z=e.z+dz*d+dx*side
      front.vertex(x,ground(x,z)+h,z,color,alpha)
    }
    // End the warning where the enemy's body will stop, with a rounded contact cap.
    let end=0, last=e.y
    const steps = Math.ceil((active ? e.timer : span)/DT)
    for (let i=1;i<=steps;i++) {
      const d=i*speed*DT, x=e.x+d*dx, z=e.z+d*dz, y=ground(x,z)
      if ((boss ? z > -31 : z < -26) || Math.abs(y-last)>.25 || !passable(x,z,boss?1.75:.5)) break
      end=d
      last=y
    }
    for (let i=0;i<20;i++) {
      const a=(i/20-.5)*PI, b=a+PI/20
      mark(sin(a)*radius,end+cos(a)*radius,.088,ember,.96)
      mark(sin(b)*radius,end+cos(b)*radius,.088,ember,.96)
      mark(sin(a)*(radius-.16),end+cos(a)*(radius-.16),.088,red,.55)
      mark(sin(b)*(radius-.16),end+cos(b)*(radius-.16),.088,red,.55)
    }
    for (const sign of [-1,1]) {
      const side=radius*sign
      for (let d=0;d<end;d+=1) {
        const next=min(end,d+1)
        mark(side,d,.084,red,.46)
        mark(side,next,.084,red,.46)
        mark(0,d,.084,ash,.19)
        mark(0,next,.084,ash,.19)
        mark(side,d,.09,ash,.97)
        mark(side,next,.09,ash,.97)
        mark(side*.9,d,.09,ember,1)
        mark(side*.9,next,.09,ember,1)
      }
      const space = radius*1.06
      for (let d=space*.6;d<end;d+=space) {
        const alpha=quiet ? .78 : .65+.32*cos(d*2.28-t*PI*4)
        mark(0,d,.102,core,alpha)
        mark(side*.66,d-space*.44,.102,ember,alpha)
        mark(0,d-space*.16,.102,gold,alpha)
        mark(side*.66,d-space*.6,.102,red,alpha)
      }
      if (!active || quiet || !e.speed) continue
      const path = min(boss?7.2:3, span*speed*t)
      for (let i=0;i<22;i++) {
        const u=noise[i], v=noise[i+25]
        const d=-path*((t*2.1+u)%1)
        const reach=side*(.33+.63*v)
        const y=radius*(.28+1.31*u)
        // Streaks anchored behind the leading shoulder, pointing in the wake direction.
        mark(reach,d*.09,y,core,1)
        mark(reach,d*.09,y-.09,ember,.98)
        mark(reach*1.65,d,y+.45*v,red,0)
        mark(reach*1.65,d,y+.41*v,red,0)
        const sweep=reach*(1.1-d*.13)
        const x=e.x+dx*d-dz*sweep, z=e.z+dz*d+dx*sweep
        cloud(x,ground(x,z)+.14+u*.57,z,radius*(.3+.47*v),i%4?sand:ember,.72)
        // Fan of embers kicked out to either side, readable in the head-on view.
        const h=.17+1.87*u*(1-v)
        mark(sweep,d,h,core,.94)
        mark(sweep,d,h+.069,ember,.89)
        mark(sweep+sign*.47,d-.41,h+.22,red,0)
        mark(sweep+sign*.47,d-.41,h+.22,red,0)
      }
    }
  }

  return (sim: Simulation, reduced: boolean) => {
    facing=sim.player.yaw
    quiet=reduced
    for (const w of sim.waves) wave(w)
    for (const e of sim.enemies) {
      if(e.state!=='windup' && e.state!=='attack') continue
      if(e.attack==='charge') charge(e)
      else if(e.state==='windup' || e.attack==='slam') alert(e)
    }
    front.submit()
    haze.submit()
  }
}
