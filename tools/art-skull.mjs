// node --experimental-strip-types tools/art-skull.mjs
import { writeFile, mkdir } from 'node:fs/promises'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { Forge, iron, steel, coal, rust } from '../src/assets/forge.ts'

// Exporter's binary mode only needs this small subset of the FileReader API.
globalThis.FileReader=class {
  async readAsArrayBuffer(blob) {
    this.result=await blob.arrayBuffer()
    this.onloadend()
  }
}

const f=new Forge()
const plate=0xa89886, seam=0x675647
f.oval(iron,[0,1,-1],[8.3,6.4,4.7])
f.oval(coal,[0,-1,1],[7.6,4.13,3.1])
for(const s of [-1,1]){
  const p=(x,y,z)=>[x*s,y,z]
  const panel=(color,...pts)=>f.plate(color,pts.map(a=>p(...a)))
  const rivet=(x,y,z)=>f.oval(iron,p(x,y,z),[.135,.135,.12],true)
  // Radially welded face plates leave cavities for the two stage fires.
  panel(plate,[0,2,5.43],[3.8,3.6,4.86],[3.25,6.3,2.67],[0,7.5,2.87])
  panel(steel,[0,7.5,2.87],[3.25,6.3,2.67],[2.9,5.8,-2],[0,7.1,-1.3])
  panel(seam,[3.8,3.6,4.86],[6.8,4.2,3.66],[6.1,5.3,2.1],[3.25,6.3,2.67])
  panel(iron,[6.8,4.2,3.66],[8.1,.31,1.38],[8.6,2,-2],[6.1,5.3,2.1])
  panel(plate,[0,2,5.43],[.7,.05,5.97],[4.45,2.12,5.12],[3.8,3.6,4.86])
  panel(steel,[3.8,3.6,4.86],[4.45,2.12,5.12],[6.4,2.35,4.6],[6.8,4.2,3.66])
  panel(seam,[6.4,2.35,4.6],[5.66,-1.03,4.48],[7.72,-1.04,3.12],[6.8,4.2,3.66])
  panel(plate,[5.66,-1.03,4.48],[4.16,-2.2,4.93],[6.33,-3.98,4.13],[7.72,-1.04,3.12])
  panel(seam,[4.16,-2.2,4.93],[3.52,-3.9,5.23],[6.33,-3.98,4.13])
  panel(steel,[4.16,-2.2,4.93],[1.35,-1.4,5.12],[1.31,-3.55,5.91],[3.52,-3.9,5.23])
  panel(plate,[.7,.05,5.97],[1.35,-1.4,5.12],[1.31,-3.55,5.91],[.15,-1.2,6.32])
  panel(steel,[0,2,5.43],[0,-1.2,6.32],[.15,-1.2,6.32],[.7,.05,5.97])
  panel(coal,[0,-1.18,6.3],[0,-3.9,5.95],[1.3,-3.58,5.91],[.15,-1.2,6.32])
  panel(iron,[0,-3.9,5.95],[0,-4.45,5.77],[3.7,-4.95,5.1],[3.52,-3.9,5.23],[1.31,-3.55,5.91])
  f.pipe(steel,p(.64,.04,5.9),p(4.56,2.21,5.14),.49,.35)
  f.pipe(iron,p(3.8,3.61,4.89),p(3.25,6.3,2.71),.105)
  for(let n=0;n<5;n++)rivet(.25,2.37+n*1.09,5.3-n*.51)
  for(let n=0;n<5;n++)rivet(1.09+n*.73,1.37+n*.31,5.8-n*.16)
  for(let n=0;n<4;n++){
    const x=.5+n*1.01
    f.pipe(plate,p(x,-4.07-n*.12,5.5-n*.14),p(x,-5.87-n*.11-(n===3?1.9:0),5.84-n*.16),.55,n===3?.037:.35,6)
  }
  f.pipe(iron,p(6.39,-3.51,3.85),p(5.81,-8.81,4.74),.94,.13,6)
  const path=[[6.3,2.4,0,2.36],[9.31,2.32,.3,1.96],[11.88,3.56,.8,1.63],[13.1,5.64,.8,1.27],[13.42,7.66,1,.87],[12.36,9.68,1.6,.52],[10.28,12.78,2,.008]]
  for(let i=1;i<path.length;i++){
    const [x,y,z,r]=path[i-1],[a,b,c,t]=path[i]
    f.pipe(i%2?iron:seam,p(x,y,z),p(a,b,c),r,t,12)
    f.oval(coal,p(x,y,z),[r,r,r])
    f.pipe(i===1?rust:steel,p(x,y,z),p(.9*x+.1*a,.9*y+.1*b,.9*z+.1*c),r*1.04,r,12)
  }
}
const model=f.mesh()
model.name='LaBoca'
const data=await new GLTFExporter().parseAsync(model,{binary:true})
await mkdir('public/models',{recursive:true})
await writeFile('public/models/la-boca.glb',new Uint8Array(data))
console.log(data.byteLength,'bytes,',f.indices.length/3,'triangles')
