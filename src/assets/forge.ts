import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export type Point = [number, number, number]
export const steel = 0xa6a09a, iron = 0x434048, coal = 0x19171d, rust = 0x904024
export const amber = 0xff9a36, blood = 0xb01a23, bone = 0xffddba, cyan = 0x53e5f0

export function random(seed: number) {
  return () => ((seed = Math.imul(1664525,seed) + 1013904223 >>> 0) / 4294967296)
}

const box = new T.BoxGeometry()
const cabinet = new RoundedBoxGeometry(1,1.22,.72,1,.075)
const sphere = new T.IcosahedronGeometry(1,1)
const stud = new T.IcosahedronGeometry(1,0)
const sections = new Map<string,T.CylinderGeometry>()
const up = new T.Vector3(0,1,0)
const white = new T.Vector3(1,1,1)
const xyz = (p:Point) => new T.Vector3(...p)

// Batch each articulated character or scenery module into one indexed surface.
// Only the currently selected joint owns the following vertices (rigid weights).
export class Forge {
  positions:number[]=[]
  colors:number[]=[]
  indices:number[]=[]
  joints:number[]=[]
  bone=-1
  coarse=false
  matrix = new T.Matrix4()
  private v = new T.Vector3()
  private tint = new T.Color()
  private transform = new T.Matrix4()
  private jitter = random(749)
  private vertex(p:T.Vector3, color:number) {
    this.positions.push(p.x,p.y,p.z)
    const c=this.tint.setHex(color).multiplyScalar(.8+this.jitter()*.34)
    this.colors.push(c.r,c.g,c.b)
    if(this.bone>=0) this.joints.push(this.bone,0,0,0)
  }
  private add(color:number, geo:T.BufferGeometry, pos:T.Vector3, size:T.Vector3, q:T.Quaternion) {
    if(this.coarse){
      if(geo===sphere||geo===stud){
        if(Math.max(size.x,size.y,size.z)<.049)return
        geo=stud
      }else if(geo===box){
        if(Math.max(size.x,size.y,size.z)<.105)return
      }else if(size.x<.026)return
    }
    this.transform.compose(pos,q,size).premultiply(this.matrix)
    const attr=geo.getAttribute('position')
    const base=this.positions.length/3
    for(let n=0;n<attr.count;n++) this.vertex(this.v.fromBufferAttribute(attr,n).applyMatrix4(this.transform),color)
    const index=geo.index
    for(let n=0;n<(index?.count??attr.count);n++) this.indices.push(base+(index?.getX(n)??n))
  }
  box(color:number,p:Point,size:Point,r:Point=[0,0,0]){
    this.add(color,box,xyz(p),xyz(size),new T.Quaternion().setFromEuler(new T.Euler(...r)))
  }
  cabinet(p:Point,size:number){
    this.add(coal,cabinet,xyz(p),new T.Vector3().setScalar(size),new T.Quaternion())
  }
  // One continuous cross-section for the rim, rubber surround, cone and dust cap.
  driver(p:Point,radius:number,front:number,steps:number){
    const profile=[
      [1,0,iron],[.98,.051,steel],[.94,.06,bone],[.91,.06,iron],
      [.87,.081,coal],[.79,.097,iron],[.74,.065,coal],[.38,.015,iron],
      [.32,.028,0x0f0e12],[.23,.082,0x242328],[0,.111,0x29242a],
    ]
    for(const [k,[r,d,color]] of profile.entries()){
      const start=this.positions.length/3
      for(let i=0;i<(r?steps:1);i++){
        const angle=i*Math.PI*2/steps
        this.v.set(p[0]+radius*r*Math.cos(angle),p[1]+front*radius*r*Math.sin(angle),p[2]+front*radius*d)
        this.vertex(this.v.applyMatrix4(this.matrix),color)
      }
      if(k===0)continue
      for(let i=0;i<steps;i++){
        const a=start+i,b=start+(i+1)%steps
        this.indices.push(a-steps,b-steps,r?b:start)
        if(r)this.indices.push(a-steps,b,a)
      }
    }
  }
  oval(color:number,p:Point,radii:Point,low=false){
    this.add(color,low?stud:sphere,xyz(p),xyz(radii),new T.Quaternion())
  }
  pipe(color:number,a:Point,b:Point,r:number,tip=r,segments=8){
    const v=xyz(a), end=xyz(b), diff=end.clone().sub(v)
    if(diff.lengthSq()<1e-10)return
    if(this.coarse)segments=Math.min(5,segments)
    const ratio=+(tip/r).toFixed(2)
    const key=ratio+'_'+segments
    if(!sections.has(key))sections.set(key,new T.CylinderGeometry(ratio,1,1,segments))
    this.add(color,sections.get(key)!,v.lerp(end,.5),
      new T.Vector3(r,diff.length(),r),new T.Quaternion().setFromUnitVectors(up,diff.normalize()))
  }
  plate(color:number,points:Point[]){
    const base=this.positions.length/3
    for(const pt of points) this.vertex(xyz(pt).applyMatrix4(this.matrix),color)
    for(let i=2;i<points.length;i++)this.indices.push(base,base+i-1,base+i)
  }
  geometry(){
    const g=new T.BufferGeometry()
    g.setIndex(this.indices)
    g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    if(this.joints.length){
      g.setAttribute('skinIndex',new T.Uint16BufferAttribute(this.joints,4))
      g.setAttribute('skinWeight',new T.Float32BufferAttribute(this.joints.map((_,i)=>+(i%4===0)),4))
    }
    g.computeVertexNormals()
    return g
  }
  mesh(){
    const m=new T.Mesh(this.geometry(),new T.MeshStandardMaterial({
      vertexColors:true,metalness:.18,roughness:.73,side:T.DoubleSide,
    }))
    m.castShadow=m.receiveShadow=true
    return m
  }
  position(x:number,y:number,z:number,rotation:Point=[0,0,0],size=white){
    this.matrix.compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(...rotation)),size)
  }
}

export function cab(f:Forge, color:number, center:Point, size:number, front:number) {
  const [x,y,z]=center
  if(size>=1)f.cabinet(center,size)
  else f.box(coal,center,[size,size*1.22,size*.72])
  const plane=z+front*size*.36
  for(const s of [-1,1]){
    f.box(color,[x+s*.454*size,y,plane],[.044*size,1.115*size,.04*size])
    f.box(color,[x,y+s*.56*size,plane],[.949*size,.045*size,.04*size])
    if(size>=1)for(const u of [-1,1]){
      f.oval(steel,[x+s*.451*size,y+u*.551*size,plane+front*.02*size],[.046,.046,.032],true)
    }
  }
  for(const [u,v,r] of [[0,-.13,.39],[-.2,.36,.145],[.2,.36,.145]]){
    const p=(dz:number):Point=>[x+size*u,y+size*v,plane+front*dz*size]
    if(size>=1){
      f.driver(p(.002),r*size,front,r>.2?28:16)
      continue
    }
    f.pipe(steel,p(0),p(.025),r*size,r*size,14)
    f.pipe(0x100f14,p(.025),p(.042),r*.91*size,r*.88*size,14)
    f.pipe(iron,p(.042),p(.065),r*.7*size,r*.3*size,12)
    f.oval(0x211c1e,p(.065),[.23*r*size,.23*r*size,.12*r*size],true)
  }
}

export function jackal(f:Forge, pos:Point, size:number){
  const [x,y,z]=pos
  const face=(points:number[][],color=bone)=>f.plate(color,points.map(([u,v])=>[x+u*size,y+v*size,z]))
  face([[-.52,-.04],[-.06,.32],[.32,.18],[.18,-.08],[-.46,-.19]])
  face([[-.19,.19],[.17,.58],[.09,.16]])
  face([[.03,.22],[.47,.52],[.26,.15]])
  face([[.11,.2],[.53,.26],[.25,-.02]])
  face([[.17,.13],[.46,-.12],[.07,-.05]])
  face([[.18,.03],[.24,-.12],[-.3,-.52]])
  face([[-.48,-.13],[-.38,-.11],[-.4,-.29]])
  face([[-.28,-.1],[-.17,-.08],[-.25,-.18]])
  f.plate(coal,[[x-.21*size,y+.03*size,z+.002],[x+.05*size,y+.16*size,z+.002],[x-.08*size,y+.02*size,z+.002]])
}

export function release(object:T.Object3D){
  const disposed=new Set<unknown>()
  object.traverse(o=>{
    if(o instanceof T.Light) o.dispose()
    if(o instanceof T.InstancedMesh) o.dispose()
    if(o instanceof T.SkinnedMesh) o.skeleton.dispose()
    if(!(o instanceof T.Mesh||o instanceof T.Sprite||o instanceof T.Points||o instanceof T.Line))return
    if(!disposed.has(o.geometry)){
      o.geometry.dispose()
      disposed.add(o.geometry)
    }
    for(const m of Array.isArray(o.material)?o.material:[o.material]){
      if(disposed.has(m))continue
      for(const tex of Object.values(m))if(tex instanceof T.Texture&&!disposed.has(tex)){
        tex.dispose()
        disposed.add(tex)
      }
      m.dispose()
      disposed.add(m)
    }
  })
  object.removeFromParent()
}
