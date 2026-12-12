import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createActor, loadCast } from '../assets/actors'
import { skull } from '../assets/manifest'
import { Forge, amber, blood, cab, coal, cyan, iron, random, release, rust, steel } from '../assets/forge'
import { ground, TOWERS } from './map'
import { landscape, truss } from './visualLand'
import { defenseZone } from './defense'
import type { GameEvent, Simulation, Pickup, Enemy } from './simulation'

type Bands={bass:number;mid:number;high:number}
const light=(color:number)=>new T.MeshBasicMaterial({color,toneMapped:false})

function radial(){
  const c=document.createElement('canvas')
  c.width=c.height=128
  const ctx=c.getContext('2d')!, gradient=ctx.createRadialGradient(64,64,0,64,64,64)
  gradient.addColorStop(0,'white')
  gradient.addColorStop(.25,'#ffffff80')
  gradient.addColorStop(1,'#ffffff00')
  ctx.fillStyle=gradient
  ctx.fillRect(0,0,128,128)
  return new T.CanvasTexture(c)
}

function marker(id:number,color:number){
  const c=document.createElement('canvas')
  c.width=c.height=256
  const ctx=c.getContext('2d')!
  ctx.fillStyle='#141315'
  ctx.strokeStyle='#'+color.toString(16).padStart(6,'0')
  ctx.lineWidth=11
  ctx.beginPath()
  const n=[4,6,16][id]
  for(let i=0;i<n;i++)ctx.lineTo(128+117*Math.sin(i*2*Math.PI/n),128-117*Math.cos(i*2*Math.PI/n))
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle=ctx.strokeStyle
  ctx.font='bold 105px Arial'
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.fillText('I'.repeat(id+1),128,135)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  const sign=new T.Sprite(new T.SpriteMaterial({map,toneMapped:false}))
  sign.scale.set(3.7,3.7,1)
  return sign
}

function tower(site:typeof TOWERS[number],id:number){
  const frame=new Forge()
  const group=new T.Group()
  group.position.set(site.x,site.y,site.z)
  truss(frame,0,0,0,8,1.43)
  for(const s of [-1,1])for(const a of [-1,1]){
    frame.pipe(steel,[s*.717,7.93,a*.717],[s*.717,8.86,a*.717],.113,.006)
  }
  for(let i=0;i<2;i++)cab(frame,rust,[0,4.6+1.88*i,0],1.5,1)
  const signal=light(site.color)
  const post=new T.Mesh(new T.CylinderGeometry(.291,.31,3.67,8),signal)
  post.position.y=1.94
  const sign=marker(id,site.color)
  sign.position.y=10.11
  const woofer=new T.Mesh(new T.CylinderGeometry(.192,.238,.21,16),signal)
  woofer.rotation.x=Math.PI/2
  woofer.position.set(0,4.405,.686)
  const band=new T.Mesh(new T.TorusGeometry(1.44,.047,6,38),signal)
  band.rotation.x=Math.PI/2
  band.position.y=.06
  group.add(frame.mesh(),sign,post,woofer,band)
  return {group,update(active:boolean,b:Bands){
    sign.visible=!active
    signal.color.setHex(active?0x86ffb7:site.color).multiplyScalar(.84+b.mid*.57)
    woofer.scale.y=1+b.bass*2.37
    band.scale.setScalar(active?1:1.4)
  }}
}

async function stage(parent:T.Group,halo:T.Texture){
  const model=await new GLTFLoader().loadAsync(skull.url).then(g=>g.scene).catch(()=>{
    const f=new Forge()
    f.oval(steel,[0,0,0],[8,6,4])
    for(const s of [-1,1]){
      f.pipe(iron,[s*5,0,0],[s*12,8,0],2,.017)
      for(let i=0;i<4;i++)f.pipe(steel,[s*(i+.51),-3,3],[s*(i+.51),-7,4],.6,.19)
    }
    return f.mesh()
  })
  model.position.set(0,15,-64)
  parent.add(model)
  const flame=light(0xff4006), ember=light(0xffc642)
  const haze=new T.SpriteMaterial({map:halo,color:0xff5c08,transparent:true,blending:T.AdditiveBlending,depthWrite:false})
  for(const s of [-1,1]){
    const eye=new T.Mesh(new T.IcosahedronGeometry(1,1),flame)
    eye.position.set(s*3.19,15.09,-59.51)
    eye.scale.set(2.13,1.01,.52)
    eye.rotation.z=s*.31
    const hot=new T.Mesh(new T.IcosahedronGeometry(.61,1),ember)
    hot.position.set(s*3.11,15.11,-58.99)
    const glow=new T.Sprite(haze)
    glow.position.set(s*3.19,15.08,-58.32)
    glow.scale.set(9,8,1)
    parent.add(eye,hot,glow)
  }
  const cave=new T.Mesh(new T.PlaneGeometry(11.5,10.8),light(coal))
  cave.position.set(0,5.49,-62)
  parent.add(cave)
  const plasma=new T.ShaderMaterial({
    transparent:true, depthWrite:false, side:T.DoubleSide,forceSinglePass:true,
    uniforms:{clock:{value:0},power:{value:1}},
    vertexShader:`varying vec2 vUv;
      void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 vUv;
      uniform float clock,power;
      float hash(vec2 p){
        vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p){
        vec2 a=floor(p),b=fract(p); b=b*b*(3.-2.*b);
        return mix(mix(hash(a),hash(a+vec2(1.,0.)),b.x),mix(hash(a+vec2(0.,1.)),hash(a+1.),b.x),b.y);
      }
      void main(){
        vec2 uv=vUv;
        float h=uv.y/power;
        vec2 p=vec2(uv.x*12.+sin(h*8.+clock*2.)*.4,h*4.-clock*2.6);
        float n=.62*noise(p)+.26*noise(p*2.33)+.12*noise(p*5.);
        float energy=(n+.18-h-.4*pow(abs(2.*uv.x-1.),3.))*1.6;
        float mask=smoothstep(-.1,.23,energy)*smoothstep(0.,.21,min(uv.x,1.-uv.x))*(1.-smoothstep(.79,1.,uv.y));
        vec3 color=mix(vec3(.98,.086,.009),vec3(1.,.64,.027),smoothstep(.03,.49,energy));
        color=mix(color,vec3(1.,1.,.84),smoothstep(.54,.86,energy));
        gl_FragColor=vec4(color,mask);
      }`
  })
  const plane=new T.PlaneGeometry(1,1)
  for(const s of [-1,0,1]){
    const fire=new T.Mesh(plane,plasma)
    fire.scale.set(s?4:14,s?6:10,1)
    fire.position.set(s*9,fire.scale.y/2,-57.78)
    parent.add(fire)
  }
  const glow=new T.Sprite(haze)
  glow.position.set(0,4,-56.7)
  glow.scale.set(25,17,1)
  parent.add(glow)
  return (t:number,b:Bands,towers:boolean[])=>{
    haze.opacity=.81+b.mid*.186
    flame.color.setHex(0xff4108).multiplyScalar(1+b.mid)
    plasma.uniforms.clock.value=t
    plasma.uniforms.power.value=(towers[2]?.91:.63)+b.bass*.27
  }
}

function supply(p:Pickup){
  const f=new Forge()
  const health=p.kind==='health'
  const color=health?0x8cff8d:amber
  f.box(coal,[0,0,0],[.71,.48,.418])
  f.box(iron,[0,.25,0],[.761,.086,.487])
  for(const s of [-1,1]){
    f.box(steel,[s*.284,.03,0],[.055,.533,.48])
    if(health){
      f.box(color,[0,0,s*.221],[.309,.098,.031])
      f.box(color,[0,0,s*.221],[.097,.307,.031])
    }else for(let n=-1;n<=1;n++){
      f.box(color,[n*.13,0,s*.221],[.071,.24,.031],[0,0,-.23])
    }
  }
  const mesh=f.mesh()
  const rim=new T.Mesh(new T.RingGeometry(.48,.526,24),light(color))
  rim.rotation.x=-Math.PI/2
  const root=new T.Group()
  root.add(mesh,rim)
  root.position.set(p.x,p.y+.04,p.z)
  return {root,mesh}
}

// One fixed-size particle buffer for floating ash and event bursts.
function particles(scene:T.Group,halo:T.Texture){
  const rand=random(97), count=770, ambient=580
  const coords=new T.BufferAttribute(new Float32Array(count*3),3)
  const geom=new T.BufferGeometry()
  geom.setAttribute('position',coords)
  const mat=new T.PointsMaterial({color:0xffac56,map:halo,size:.17,blending:T.AdditiveBlending,transparent:true,depthWrite:false})
  const ash=new T.Points(geom,mat)
  ash.frustumCulled=false
  scene.add(ash)
  const drift=Array.from({length:count},(_,i)=>{
    coords.setXYZ(i,rand()*96-48,i<ambient?rand()*16:-8,rand()*130-65)
    return new T.Vector3(rand()*1.6-.35,.13+rand()*.41,rand()*.42)
  })
  let cursor=ambient
  return (sim:Simulation,dt:number,events:GameEvent[],bands:Bands)=>{
    for(const e of events){
      const shot=e.type==='smg'||e.type==='shotgun'
      if(!shot&&!['hit','kill','slam','tower','phase','pickup'].includes(e.type))continue
      const p=sim.player
      for(let n=0;n<(shot?11:29);n++){
        const i=cursor++
        if(cursor===count)cursor=ambient
        const u=Math.sin(p.yaw),v=Math.cos(p.yaw)
        coords.setXYZ(i,e.x+(shot?u*1.11+v*.345:0),e.y+(shot?1.31+p.pitch:e.type==='slam'?.21:1.12),e.z+(shot?-v*1.11+u*.345:0))
        drift[i].set((rand()-.5)*5+(shot?u*8:0),rand()*4,(rand()-.5)*5-(shot?v*8:0))
      }
    }
    for(let i=0;i<count;i++){
      const d=drift[i]
      if(i>=ambient){
        if(coords.getY(i)<0)continue
        d.y-=dt*18
      }
      coords.setXYZ(i,coords.getX(i)+d.x*dt,coords.getY(i)+d.y*dt,coords.getZ(i)+d.z*dt)
      if(i<ambient&&coords.getY(i)>16)coords.setXYZ(i,rand()*96-48,0,rand()*130-65)
    }
    mat.size=.154+bands.high*.137
    coords.needsUpdate=true
  }
}

export async function createWorld(scene:T.Scene){
  const group=new T.Group()
  const halo=radial()
  const stagePromise=stage(group,halo)
  const {gate,sun}=await landscape(group)
  const updateZone=defenseZone(group)
  const towers=TOWERS.map(tower)
  group.add(...towers.map(t=>t.group))
  scene.fog=new T.FogExp2(0xd87e53,.0084)
  scene.add(group)
  const updateFx=particles(group,halo)
  const [updateStage]=await Promise.all([stagePromise,loadCast()])
  const main=createActor('hero'),hero=main.root
  group.add(hero)
  const shadowMat=new T.MeshBasicMaterial({map:halo,color:0x150e12,transparent:true,opacity:.93,depthWrite:false})
  const shadowGeo=new T.PlaneGeometry(1.79,1.79)
  function shadow(){
    const blob=new T.Mesh(shadowGeo,shadowMat)
    blob.rotation.x=-Math.PI/2
    group.add(blob)
    return blob
  }
  const heroShadow=shadow()
  const enemies=new Map<Enemy,{actor:ReturnType<typeof createActor>;blob:T.Mesh}>()
  const packs:ReturnType<typeof supply>[]=[]
  const lanes:T.Mesh[]=[]
  const stripe=new T.PlaneGeometry(1,1)
  const danger=new T.MeshBasicMaterial({color:0xff2411,transparent:true,opacity:.38,depthWrite:false,side:T.DoubleSide})
  const rings:T.Mesh<T.RingGeometry,T.MeshBasicMaterial>[]=[]
  function ring(i:number,x:number,y:number,z:number,r:number,color:number){
    if(!rings[i]){
      rings[i]=new T.Mesh(new T.RingGeometry(.943,1,64),new T.MeshBasicMaterial({transparent:true,opacity:.82,side:T.DoubleSide,depthWrite:false,toneMapped:false}))
      rings[i].rotation.x=-Math.PI/2
      group.add(rings[i])
    }
    const m=rings[i]
    m.visible=true
    m.position.set(x,y+.083,z)
    m.scale.setScalar(Math.max(.12,r))
    m.material.color.setHex(color)
  }
  function update(sim:Simulation,dt:number,bands:Bands,time:number,events:GameEvent[]){
    const p=sim.player
    gate.visible=!sim.towers.every(Boolean)
    updateZone(sim)
    hero.position.set(p.x,p.y,p.z)
    hero.rotation.y=-p.yaw
    main.update(dt,{...p,dead:p.hp<=0})
    heroShadow.position.set(p.x,ground(p.x,p.z)+.021,p.z)
    heroShadow.visible=hero.visible
    sun.position.set(p.x-31,37,p.z-50)
    sun.target.position.set(p.x,0,p.z)
    towers.forEach((t,i)=>t.update(sim.towers[i],bands))
    updateStage(time,bands,sim.towers)
    updateFx(sim,dt,events,bands)
    for(const [e,entry] of enemies){
      if(!sim.enemies.includes(e)){
        entry.actor.dispose()
        entry.blob.removeFromParent()
        enemies.delete(e)
      }
    }
    let i=0,charges=0
    for(const e of sim.enemies){
      if(!enemies.has(e)){
        const actor=createActor(e.kind)
        group.add(actor.root)
        enemies.set(e,{actor,blob:shadow()})
      }
      const {actor,blob}=enemies.get(e)!
      actor.root.position.set(e.x,e.y,e.z)
      actor.root.rotation.y=-e.yaw
      if(e.kind==='boss'&&sim.stage==='intro')actor.root.position.y+=Math.max(0,sim.intro-2.37)**2*12
      actor.distance(Math.hypot(e.x-p.x,e.z-p.z))
      actor.update(dt,{...e,bass:bands.bass})
      blob.position.set(e.x,e.y+.02,e.z)
      blob.scale.setScalar(e.kind==='boss'?3.7:1)
      if(e.state==='windup'){
        ring(i++,e.x,e.y,e.z,e.attack==='slam'?(e.kind==='boss'?7:4.5):1.34,0xff3d20)
        if(e.attack==='charge'){
          if(!lanes[charges]){
            lanes[charges]=new T.Mesh(stripe,danger)
            group.add(lanes[charges])
          }
          const lane=lanes[charges++],length=e.kind==='boss'?17:4
          lane.visible=true
          lane.rotation.set(-Math.PI/2,-e.yaw,0,'YXZ')
          lane.scale.set(e.kind==='boss'?3.5:1.5,length,1)
          lane.position.set(e.x+Math.sin(e.yaw)*length/2,e.y+.072,e.z-Math.cos(e.yaw)*length/2)
        }
      }
    }
    for(;charges<lanes.length;charges++)lanes[charges].visible=false
    for(const w of sim.waves)if(w.radius>0)ring(i++,w.x,w.y,w.z,w.radius,0xff7333)
    for(;i<rings.length;i++)rings[i].visible=false
    sim.pickups.forEach((item,n)=>{
      if(!packs[n]){
        packs[n]=supply(item)
        group.add(packs[n].root)
      }
      const {root,mesh}=packs[n]
      root.visible=item.active
      mesh.position.y=.429+Math.cos(time*1.67+n)*.095
      mesh.rotation.y=time*.91
    })
  }
  function dispose(){
    main.dispose()
    for(const {actor} of enemies.values())actor.dispose()
    enemies.clear()
    release(group)
    scene.fog=null
  }
  return {update,dispose,hero}
}
