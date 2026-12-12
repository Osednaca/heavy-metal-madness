import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { wreckAsset } from '../assets/manifest'
import { BLOCKS, GATE, TOWERS } from './map'
import { Forge, amber, blood, bone, cab, coal, iron, jackal, random, rust, steel, type Point } from '../assets/forge'

function sunset(){
  const sky=new T.Mesh(new T.SphereGeometry(260,32,16),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 dir;
      void main(){dir=position-cameraPosition;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 dir;
      float hash(vec2 p) {
        vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p) {
        vec2 a=floor(p),b=fract(p); b=b*b*(3.-2.*b);
        return mix(mix(hash(a),hash(a+vec2(1.,0.)),b.x),mix(hash(a+vec2(0.,1.)),hash(a+1.),b.x),b.y);
      }
      void main(){
        vec3 v=normalize(dir);
        float h=max(v.y,0.);
        vec2 uv=v.xz/(h+.032)*vec2(.51,1.48);
        float n=noise(uv)*.52+noise(uv*2.37)*.25+noise(uv*5.2)*.15+noise(uv*11.9)*.08;
        vec3 c=mix(vec3(1.,.65,.28),vec3(.99,.31,.113),smoothstep(.015,.25,h));
        c=mix(c,vec3(.174,.114,.225),smoothstep(.15,.72,h));
        c=mix(c,vec3(.285,.162,.21),smoothstep(.38,.73,n)*smoothstep(.015,.24,h));
        float d=clamp(dot(v,normalize(vec3(-.31,.127,-1.))),0.,1.);
        c+=vec3(1.,.52,.21)*(pow(d,24.)*.68+pow(d,290.)*.59+smoothstep(.99915,.99927,d)*2.);
        gl_FragColor=vec4(c,1.);
      }`
  }))
  sky.frustumCulled=false
  sky.renderOrder=-100
  return sky
}

// Bake the static masses onto a second texel grid. Shadows remain even on low quality.
function contact(){
  const c=document.createElement('canvas')
  c.width=c.height=1024
  const ctx=c.getContext('2d')!
  ctx.fillStyle='black'
  ctx.translate(512,512)
  ctx.scale(1024/120,1024/152)
  // Worn tracks sit in world space, so the route never repeats with the sand.
  for(const side of [-1,1])for(const wheel of [-1,1]){
    const u=wheel*.89
    ctx.beginPath()
    ctx.moveTo(side*3+u,66)
    ctx.bezierCurveTo(side*2+u,40,side*10+u,47,side*3+u,20)
    ctx.bezierCurveTo(-side*3+u,0,side*4+u,-10,u,-35)
    ctx.globalAlpha=.32
    ctx.lineWidth=.38
    ctx.filter='blur(2px)'
    ctx.stroke()
    ctx.filter='none'
    ctx.setLineDash([.19,.13])
    ctx.globalAlpha=.2
    ctx.stroke()
    ctx.setLineDash([])
  }
  for(const b of BLOCKS){
    if(b.kind==='ramp')continue
    const x=b.x-b.w/2,z=b.z-b.d/2
    ctx.globalAlpha=.55
    ctx.filter='blur(11px)'
    ctx.fillRect(x-.8,z-.8,b.w+2.5,b.d+3.5)
    ctx.filter='blur(3px)'
    ctx.fillRect(x-.27,z-.27,b.w+.78,b.d+.74)
    ctx.globalAlpha=.38
    ctx.filter='blur(4px)'
    const dx=b.h*.84,dz=b.h*1.35
    ctx.beginPath()
    ctx.moveTo(x,z)
    ctx.lineTo(x+b.w,z)
    ctx.lineTo(x+b.w+dx,z+dz)
    ctx.lineTo(x+b.w+dx,z+b.d+dz)
    ctx.lineTo(x+dx,z+b.d+dz)
    ctx.lineTo(x,z+b.d)
    ctx.fill()
  }
  for(const {x,y,z} of TOWERS){
    if(y)continue
    ctx.globalAlpha=.68
    ctx.filter='blur(6px)'
    ctx.fillRect(x-1.3,z-1.3,2.85,2.8)
    ctx.filter='blur(2px)'
    ctx.globalAlpha=.43
    ctx.lineWidth=1.65
    ctx.beginPath()
    ctx.moveTo(x,z)
    ctx.lineTo(x+6.7,z+10.8)
    ctx.stroke()
  }
  const mesh=new T.Mesh(new T.PlaneGeometry(120,152),new T.MeshBasicMaterial({
    map:new T.CanvasTexture(c),transparent:true,opacity:.88,depthWrite:false
  }))
  mesh.rotation.x=-Math.PI/2
  mesh.position.y=.009
  return mesh
}

function dirt(){
  const canvas=document.createElement('canvas')
  const rand=random(377)
  canvas.width=canvas.height=1024
  const c=canvas.getContext('2d')!
  c.fillStyle='#936044'
  c.fillRect(0,0,1024,1024)
  // Interpolate periodic noise at multiple scales, keeping the border seamless.
  const layer=document.createElement('canvas')
  const brush=layer.getContext('2d')!
  for(let n=8;n<=1024;n*=2){
    layer.width=layer.height=n+1
    const pixels=brush.createImageData(n+1,n+1)
    for(let i=0;i<pixels.data.length;i+=4){
      const shade=rand()
      pixels.data[i]=56+shade*176
      pixels.data[i+1]=29+shade*132
      pixels.data[i+2]=31+shade*78
      pixels.data[i+3]=255
    }
    brush.putImageData(pixels,0,0)
    brush.drawImage(layer,0,0,n,1,0,n,n,1)
    brush.drawImage(layer,0,0,1,n+1,n,0,1,n+1)
    c.globalAlpha=n===1024?.19:.13
    c.drawImage(layer,.5,.5,n,n,0,0,1024,1024)
  }
  c.globalAlpha=1
  for(let i=0;i<5700;i++){
    const x=rand()*1024,y=rand()*1024,r=rand()**4*4
    c.fillStyle='#4a292370'
    c.beginPath()
    c.ellipse(x,y,r,r*.61,rand()*1.5,0,Math.PI*2)
    c.fill()
    c.fillStyle='#f0b684aa'
    c.fillRect(x,y,r,.4)
  }
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.repeat.set(17,19)
  texture.anisotropy=4
  const mesh=new T.Mesh(new T.PlaneGeometry(204,228),new T.MeshStandardMaterial({map:texture,roughness:1}))
  mesh.rotation.x=-Math.PI/2
  mesh.receiveShadow=true
  return mesh
}

function wreck(color:number){
  const f=new Forge()
  const rand=random(color)
  f.box(coal,[0,.43,0],[4.1,.39,1.81])
  f.box(color,[0,.711,0],[4.23,.533,1.89])
  f.box(0x292632,[.14,1.081,0],[2.31,.483,1.739])
  f.box(color,[.16,1.338,0],[2.264,.114,1.826])
  for(const s of [-1,1]){
    for(const a of [-1,1]){
      f.pipe(color,[s*1.45+.12,.916,a*.898],[s*1.054+.152,1.345,a*.863],.058)
      const hub=(z:number):Point=>[s*1.337,.381,a*z]
      f.pipe(coal,hub(.808),hub(.981),.381,.381,10)
      f.pipe(iron,hub(.981),hub(1.018),.224)
      f.pipe(rust,hub(1.018),hub(1.035),.134)
      f.box(s===1?blood:bone,[s*2.127,.794,a*.653],[.056,.173,.361])
    }
    f.box(iron,[s*2.14,.459,0],[.111,.132,1.991])
    f.box(coal,[s*2.122,.76,0],[.042,.24,.831])
    f.box(iron,[.017,1.071,s*.876],[.072,.51,.076])
    f.box(steel,[.139,.86,s*.95],[.16,.04,.03])
    for(let i=0;i<19;i++){
      const x=rand()*4-2,y=.54+rand()*.38,w=rand()*.34
      f.plate(i%2?0x592917:0xa2613f,[[x,y,s*.948],[x+w,y-.023,s*.948],[x+w*.36,y-rand()*.149,s*.948]])
    }
    for(const a of [-1,1]){
      const y=.95+rand()*.22
      f.plate(0x605958,[[a*.42,y,s*.886],[a*.39,1.3,s*.886],[a*.4,y+.131,s*.886],[a*.85,1.04,s*.886]])
    }
    for(let i=0;i<4;i++)f.box(iron,[s*2.151,.773,-.33+.21*i],[.04,.221,.044])
  }
  return f.mesh()
}

export function truss(f:Forge,x:number,y:number,z:number,h:number,w:number){
  const tiers=Math.ceil(h/(w*1.45))
  const speaker=h===8
  for(const s of [-1,1]){
    for(const a of [-1,1]){
      const u=x+s*w/2,v=z+a*w/2
      f.pipe(iron,[u,y,v],[u,y+h,v],.094)
      if(speaker){
        f.pipe(steel,[u,y,v],[u,y+.37,v],.19,.114,12)
        for(const height of [.4,3.73,7.66])f.pipe(rust,[u,y+height,v],[u,y+height+.2,v],.132)
      }
      for(let i=0;i<tiers;i++){
        const start=y+i*h/tiers,end=start+h/tiers
        if(speaker&&a>0&&i>=tiers/2)continue
        f.pipe(i%2?iron:rust,[u,start,v],[x-s*w/2,end,v],.054,.054,6)
      }
    }
  }
  for(let n=0;n<=tiers;n++){
    const shelf=speaker&&n>=tiers/2?3.65+(n-tiers/2)*1.89:n*h/tiers
    f.box(coal,[x,y+shelf,z],[w+.18,.105,w+.18])
  }
}

function pennant(f:Forge,x:number,y:number,z:number,w:number){
  const hem=(i:number,t:number):Point=>[
    x+w*(i/21-.5+.074*t*t),y-w*t*(t===1?2+.21*Math.cos(i*1.3)+.13*Math.sin(i*4):2),
    z+w*(.023*Math.cos(i*.89)+t*t*.061*Math.sin(i*.5)),
  ]
  for(let i=0;i<21;i++){
    f.plate(blood,[hem(i,0),hem(i,.72),hem(i+1,.72),hem(i+1,0)])
    f.plate(blood,[hem(i,.72),hem(i,1),hem(i+1,1),hem(i+1,.72)])
  }
  jackal(f,[x,y-.801*w,z+w*.064],w*.84)
}

function salvageTexture(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=256
  const c=canvas.getContext('2d')!
  const rand=random(1892)
  c.fillStyle='#fff3e5'
  c.fillRect(0,0,256,256)
  for(let i=0;i<45;i++){
    const x=rand()*256,y=rand()*256
    c.fillStyle='#83402364'
    for(let j=0;j<17;j++){
      c.beginPath()
      c.ellipse(x+rand()*16,y+rand()*10,rand()*4,rand()*2,rand()*.8,0,Math.PI*2)
      c.fill()
    }
  }
  for(let i=0;i<3900;i++){
    const x=rand()*256,y=rand()*256
    const r=.43+rand()**7*2.5
    c.fillStyle=i%3?'#461b0c77':'#f9dad087'
    c.fillRect(x,y,r,r*rand())
    if(i%13===0)c.fillRect(x,y,r*.23,r*4)
  }
  for(let i=0;i<112;i++){
    c.fillStyle=i%2?'#130e0c81':'#ddd0bc9f'
    c.fillRect(rand()*256,rand()*256,rand()*24,.63)
  }
  const map=new T.CanvasTexture(canvas)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.colorSpace=T.SRGBColorSpace
  return map
}

async function salvage(){
  try{
    const {scene}=await new GLTFLoader().loadAsync(wreckAsset.url)
    const near=scene.getObjectByName('wreck_near')
    const far=scene.getObjectByName('wreck_far')
    if(near instanceof T.Mesh && far instanceof T.Mesh){
      near.material.map=salvageTexture()
      if(near.material!==far.material)far.material.dispose()
      return {near,far}
    }
  }catch{
    // Missing or unreadable optional GLB. Keep the same wall geometry and physics.
  }
  const near=wreck(0xc8ad8e)
  return {near,far:near}
}

function badlands(){
  const rand=random(857)
  const rock=new Forge()
  const layers=[[-.2,2.25,0x763c31],[.19,1.43,0x9b4730],[.34,1,0x843325],
    [.46,.92,0x913828],[.51,.83,0x643331],[.56,.81,0x93452e],
    [.86,.65,0x864030],[.93,.69,0x63312e],[1,.59,0xaf5733],[1.02,.11,0xac5d40]]
  const tint=new T.Color()
  for(let i=0;i<70;i++){
    const angle=(i+rand())*Math.PI*2/70
    const x=Math.sin(angle)*100,z=Math.cos(angle)*107
    const radius=6+rand()*11
    const height=(9+rand()**2*27)*(x<0&&x>-80&&z<0?.28:1)
    const base=rock.positions.length/3
    const lean=.55-rand()
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6
      const ridge=.71+.51*rand()
      const slope=1+.077*Math.sin(3*a)+.09*rand()
      for(const [k,[y,w,color]] of layers.entries()){
        const r=radius*w*(ridge+.065*rand())
        rock.positions.push(x+r*Math.cos(a)+y*lean*radius,height*y*slope,z+r*Math.sin(a))
        tint.setHex(color).multiplyScalar(ridge**2)
        rock.colors.push(tint.r,tint.g,tint.b)
        if(k){
          const m=base+j*layers.length+k,n=base+(j+1)%12*layers.length+k
          rock.indices.push(m-1,m,n,m-1,n,n-1)
        }
      }
    }
  }
  const mountains=rock.mesh()
  mountains.castShadow=mountains.receiveShadow=false
  return mountains
}

export async function landscape(scene:T.Group){
  const car=await salvage()
  const sun=new T.DirectionalLight(0xffc289,3.4)
  sun.position.set(-31,37,-50)
  sun.castShadow=true
  sun.shadow.mapSize.set(1536,1536)
  Object.assign(sun.shadow.camera,{left:-36,right:36,top:36,bottom:-36,near:1,far:156})
  sun.shadow.normalBias=.023
  sun.shadow.bias=-.0005
  const fill=new T.DirectionalLight(0xddd5ff,1.1)
  fill.position.set(41,11,44)
  scene.add(sun,sun.target,fill,new T.HemisphereLight(0xffede1,0x86525c,1.63),sunset(),dirt(),contact(),badlands())
  const rand=random(812)
  const paint=[0xe88e71,0xffc887,0xcbc6c0,0x9baabb].map(n=>new T.Color(n))
  const f=new Forge()
  for(const b of BLOCKS){
    const {x,y,z,w,h,d,kind}=b
    const rot=w<d?Math.PI/2:0
    const length=Math.max(w,d),depth=Math.min(w,d)
    if(kind==='cars'){
      const count=Math.max(1,Math.round(length/4.34)),rows=Math.max(1,Math.round(depth/2))
      // Salvaged girders carry the second layer across gaps between roofs.
      f.position(x,0,z,[0,rot,0])
      for(let r=0;r<rows;r++)for(const side of [-1,1]){
        const v=((r+.5)/rows-.5)*depth+side*.34*depth/rows
        f.box(iron,[0,h*.487,v],[length,.164,.22])
        f.box(rust,[0,h*.514,v],[length,.04,.285])
      }
      const row=new T.LOD()
      row.position.set(x,0,z)
      const instances=count*rows*2
      const batches=[new T.InstancedMesh(car.near.geometry,car.near.material,instances)]
      if(car.far!==car.near)batches.push(new T.InstancedMesh(car.far.geometry,car.near.material,instances))
      let j=0
      for(let a=0;a<count;a++)for(let r=0;r<rows;r++)for(let n=0;n<2;n++){
        const u=((a+.5)/count-.5)*length,v=((r+.5)/rows-.5)*depth
        const matrix=new T.Matrix4().compose(
          new T.Vector3(rot?v:u,n*h/2,rot?-u:v),
          new T.Quaternion().setFromEuler(new T.Euler((rand()-.5)*.115,rot+Math.PI*+(rand()>.5)+rand()*.146,(rand()-.5)*.129)),
          new T.Vector3(length/count/4.27,h/2.77,depth/rows/2))
        const color=paint[Math.floor(rand()*4)]
        for(const batch of batches){
          batch.setMatrixAt(j,matrix)
          batch.setColorAt(j,color)
        }
        j++
      }
      batches.forEach((batch,i)=>{
        batch.castShadow=batch.receiveShadow=true
        row.addLevel(batch,i*17,.13)
      })
      scene.add(row)
      continue
    }
    if(kind==='ramp'||kind==='platform'){
      f.position(x,y,z,[b.rx,0,0])
      f.box(iron,[0,0,0],[w,h,d])
      for(let n=-d/2;n<=d/2;n+=.451)f.box(coal,[0,h/2,n],[w,.021,.065])
      for(const s of [-1,1])f.box(amber,[s*(w/2-.27),h/2,0],[.24,.035,d])
      continue
    }
    f.position(x,y,z,[0,rot,0])
    f.box(kind==='wall'?0x69392c:rust,[0,0,0],[length,h,depth])
    for(const side of [-1,1]){
      // The far side of a boundary wall cannot be reached from the arena.
      if(kind==='wall'&&(side*z===66||side*x===49))continue
      const face=side*depth*.5
      for(let a=-length/2;a<length/2;a+=2.27){
        const tall=h*rand()*.115
        f.box([0x6e4236,0x704737,0x3a3436,0x834328][Math.floor(rand()*4)],[a+1.14,tall/2,face],[2.28,h+tall,.052])
        for(let i=0;i<6;i++)f.box(iron,[a+i*.378,0,face+side*.046],[.073,h,.056])
        f.box(coal,[a,0,face+side*.122],[.131,h+tall+.231,.176])
      }
      for(const s of [-1,1])f.box(iron,[0,s*h*.436,face+side*.135],[length,.19,.095])
      if(kind==='crate')for(const s of [-1,1])f.pipe(steel,[s*length*.47,-h*.43,face+side*.192],[-s*length*.47,h*.43,face+side*.192],.072,.072,4)
    }
    if(kind==='wall'&&depth<3)for(let a=-length/2+4;a<length/2;a+=14){
      f.pipe(iron,[a,h*.35,0],[a,h*.5+1.93,0],.125)
      f.pipe(steel,[a-1.4,h*.5+1.47,0],[a+1.4,h*.5+1.47,0],.073)
      pennant(f,a,h*.5+1.42,depth/2+.228,2.37)
    }
  }
  f.matrix.identity()
  for(let i=0;i<725;i++){
    const r=.026+rand()**3*.21
    f.oval(rand()<.63?0x765345:rust,[(rand()-.5)*96,0,(rand()-.5)*127],[r,r*.413,r*.673],true)
  }
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      const x=s*(9+i*4)
      truss(f,x,0,-62,17+i%2*2,3.3)
      for(let n=0;n<3;n++)cab(f,rust,[x,3+n*4.3,-59],3.76,1)
      f.pipe(iron,[x,14,-62],[x,24+i*1.7,-62],.91,.91,20)
      f.pipe(rust,[x,22+i*1.7,-62],[x,23+i*1.7,-62],.98,.98,20)
    }
    pennant(f,s*13,17,-56,3.47)
    truss(f,s*7.18,0,-28,9,1.9)
    pennant(f,s*7.18,8.3,-26.55,1.91)
    for(let i=0;i<4;i++)cab(f,iron,[s*18.94,1.33,-33-i*6],2.05,1)
  }
  f.box(coal,[0,8.1,-28],[12.75,.63,1.62])
  for(const y of [7.83,8.35])f.pipe(iron,[-6.38,y,-27.18],[6.38,y,-27.18],.11)
  for(let x=-6;x<=6;x+=.75)f.pipe(rust,[x,7.86,-27.18],[x+.34,8.32,-27.18],.07)
  f.box(iron,[0,18.13,-62],[39,.73,2.59])
  scene.add(f.mesh())
  const barrier=new Forge()
  barrier.box(coal,[0,0,0],[GATE.w,GATE.h,GATE.d])
  for(let i=-5;i<=5;i++){
    barrier.box(iron,[i,0,1],[.923,6,.153])
    for(const s of [-1,1]){
      barrier.box(amber,[i,s*2.44,1.12],[.48,.975,.04],[0,0,-.45])
      barrier.pipe(rust,[i-.46,0,1.047],[i-.46,s*3,1.047],.065)
      for(const d of [-1,1])barrier.oval(steel,[i+d*.31,s*1.77,1.082],[.065,.065,.042],true)
    }
  }
  for(const s of [-1,1]){
    barrier.box(coal,[0,s*1.92,1.119],[11,.137,.15])
    barrier.box(rust,[0,s*1.93,1.204],[11,.074,.04])
    barrier.pipe(coal,[s*5.62,-3,1],[s*5.62,3,1],.24,.24,14)
  }
  barrier.box(coal,[0,0,1.18],[4.1,4.08,.18])
  barrier.box(blood,[0,0,1.28],[3.93,3.82,.13])
  jackal(barrier,[0,0,1.354],3.21)
  const gate=barrier.mesh()
  gate.position.set(GATE.x,GATE.y,GATE.z)
  scene.add(gate)
  return {gate,sun}
}
