import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { characters } from './manifest'
import { Forge, amber, blood, bone, cab, coal, cyan, iron, jackal, random, release, rust, steel, type Point } from './forge'

export type Kind = 'hero'|'runner'|'amp'|'tank'|'boss'
const scales={hero:1,runner:.97,amp:1.08,tank:1.24,boss:2.8}
const hide=0x241e22, leather=0x322b2c, denim=0x344256
const parts=new Map<string,T.BufferGeometry>()
const refs=new Map<Kind,number>()

// Keep the five small CPU meshes, but never share an animated bone tree.
const cast = new Map<Kind, T.SkinnedMesh>()
const pending = new Map<Kind, Promise<void>>()

// Read-only rig template. Debris must outlive the corresponding detached actor.
export function fractureSource(kind: Exclude<Kind, 'hero'>) {
  return { body: cast.get(kind), scale: scales[kind] }
}
export async function loadCast(kind?: Kind) {
  const loader = new GLTFLoader()
  await Promise.all(characters.filter(spec => !kind || spec.id === kind).map(({id,url}) => {
    if (cast.has(id)) return
    if (!pending.has(id)) {
      const request = loader.loadAsync(url).then(gltf => {
        const mesh = gltf.scene.getObjectByName(id)
        if (!(mesh instanceof T.SkinnedMesh) || !mesh.geometry.hasAttribute('color')) {
          throw new Error('Malla sin esqueleto o color')
        }
        cast.set(id, mesh)
      }).catch(() => {
        console.warn('Modelo de respaldo activo', id)
      }).finally(() => pending.delete(id))
      pending.set(id, request)
    }
    return pending.get(id)
  }))
}

function duplicateRig(template:T.SkinnedMesh) {
  const root = template.skeleton.getBoneByName('hips')!.clone()
  const bones = template.skeleton.bones.map(bone => root.getObjectByName(bone.name) as T.Bone)
  return { bones, geometry:template.geometry }
}

function outfit(kind:Kind, spine:T.Bone) {
  const f = new Forge()
  if (kind === 'hero') {
    jackal(f, [0, .261, .199], .287)
  } else if (kind === 'amp' || kind === 'boss') {
    for(const s of [-1,1]){
      for(let i=0;i<2;i++){
        const x=s*(.377+i*.083)
        f.pipe(steel,[x,.517,.106],[x,.852-i*.065,.126],.033)
        f.pipe(coal,[x,.85-i*.065,.126],[x,.865-i*.065,.126],.027)
      }
    }
    if(kind==='boss'){
      for (const side of [-1,1]) {
        chain(f,side*.283,.49,-.137,side)
        for (let i=0;i<5;i++) {
          const y=.14+i*.059
          f.pipe(iron,[side*.013,y,-.284],[side*.142,y+.029,-.251],.014,.021)
          f.pipe(steel,[side*.142,y+.029,-.251],[side*.246,y+.044,-.118],.021,.015)
        }
      }
      f.pipe(iron,[0,.093,-.277],[0,.478,-.266],.023)
    }
  } else if (kind === 'tank') {
    for(const s of [-1,1]){
      for(let i=0;i<4;i++)f.pipe(steel,[s*.32,.53,.062*i-.09],[s*.411,.67,.083*i-.12],.025,.001)
    }
  } else return
  const details = f.mesh()
  spine.add(details)
  return details
}

function chain(f:Forge,x:number,y:number,z:number,side:number){
  for(let i=0;i<13;i++){
    const a=i/12*Math.PI
    f.oval(i%2===0?steel:iron,[x+side*.046*Math.sin(a),y-.21*Math.sin(a),z-.135*Math.cos(a)],
      [.01,.023,.015],true)
  }
}

function sculpt(kind:Kind,coarse=false, targetRig?:T.Bone[]){
  const hero=kind==='hero', boss=kind==='boss', armored=kind==='tank'||boss
  const skin=hero?0xc27b54:boss?0x756152:0x957968
  const coat=hero?leather:armored?iron:denim
  const shoulder=armored?.315:.255
  const rand=random(27)
  const f=new Forge()
  f.coarse=coarse
  const bones:T.Bone[]=[], origins:Point[]=[]
  function joint(name:string,parent:number,p:Point){
    const b=new T.Bone()
    b.name=name
    if(parent!==-1){
      bones[parent].add(b)
      b.position.fromArray(p).sub(new T.Vector3(...origins[parent]))
    } else b.position.fromArray(p)
    origins.push(p)
    f.bone=bones.push(b)-1
    return f.bone
  }

  const hips=joint('hips',-1,[0,.92,0])
  f.oval(hide,[0,.9,0],[.213,.16,.136])
  f.pipe(coal,[0,.942,0],[0,1.02,0],.196,.191,14)
  f.box(steel,[0,.98,-.193],[.105,.07,.016])
  f.box(hide,[0,.98,-.204],[.079,.047,.01])
  for(let i=0;i<19;i++){
    const a=i*Math.PI*2/19
    f.oval(steel,[Math.cos(a)*.195,.99,Math.sin(a)*.195],[.01,.01,.01],true)
  }
  for(const s of [-1,1]){
    f.bone=hips
    chain(f,.18*s,.978,0,s)
    const thigh=joint('thigh'+s,hips,[.111*s,.91,0])
    const x=.145*s
    f.pipe(denim,[.107*s,.916,0],[x,.56,-.025],.119,.084)
    f.oval(hide,[x,.55,-.026],[.095,.117,.098])
    for(let n=0;n<4;n++)f.pipe(n%2?leather:denim,[x,.58+n*.025,-.017],[x,.595+n*.025,-.017],.099+n*.003,.091)
    f.box(leather,[s*.213,.757,.005],[.052,.14,.137],[0,0,-s*.1])
    f.box(hide,[s*.234,.795,.005],[.028,.04,.145])
    f.oval(steel,[s*.25,.79,.005],[.01,.01,.01],true)
    joint('boot'+s,thigh,[x,.52,-.026])
    f.pipe(denim,[x,.527,-.025],[x,.235,.007],.08,.065)
    f.oval(armored?rust:skin,[x,.519,-.096],[.072,.077,.042],true)
    f.pipe(hide,[x,.32,0],[x,.085,0],.09,.079)
    for(const y of [.137,.215,.303]){
      f.pipe(leather,[x,y,0],[x,y+.032,0],.095)
      f.box(steel,[x+s*.087,y+.015,0],[.017,.026,.05])
    }
    f.box(coal,[x,.035,-.05],[.172,.067,.315])
    f.oval(leather,[x,.083,-.052],[.097,.083,.18])
    f.box(armored?steel:hide,[x,.081,-.144],[.161,.083,.114],[-.12,0,0])
    if(armored)f.pipe(rust,[x,.17,0],[x,.41,-.01],.119,.134)
  }

  const chest=joint('spine',hips,[0,1,0])
  f.pipe(skin,[0,.99,0],[0,1.429,0],.156,.204,11)
  f.oval(coat,[0,1.37,.047],[shoulder+.015,.212,.14])
  f.oval(skin,[0,1.55,0],[.097,.136,.09])
  f.pipe(hide,[0,1.485,.037],[0,1.555,.045],.149,.159,12)
  f.box(coat,[0,1.259,.136],[.367,.419,.096])
  if(hero)jackal(f,[0,1.267,.193],.347)
  for(const s of [-1,1]){
    f.bone=chest
    f.oval(skin,[s*.088,1.383,-.152],[.108,.091,.058])
    for(let i=0;i<3;i++)f.oval(skin,[s*.042,1.093+i*.08,-.156],[.05,.05,.035],true)
    f.pipe(coat,[s*.131,1.037,0],[s*.168,1.456,0],.091,.132,9)
    f.box(coat,[s*.141,1.25,-.145],[.124,.441,.117],[0,0,-s*.143])
    f.box(hide,[s*.117,1.441,-.155],[.102,.218,.111],[.04,0,-s*.45])
    for(let i=0;i<7;i++){
      f.oval(steel,[s*(.052+.008*i),1.067+i*.06,-.207],[.01,.01,.009],true)
      f.oval(steel,[s*.174,1.08+i*.058,.187],[.009,.009,.008],true)
    }
    f.oval(hide,[s*shoulder,1.476,0],[.13,.08,.161])
    for(let i=-2;i<=2;i++)f.pipe(steel,[s*shoulder,1.532,i*.047],[s*(shoulder+.035),1.6-Math.abs(i)*.017,i*.069],.017,.001,5)
    if(armored){
      for(let n=0;n<5;n++)f.pipe(steel,[s*.024,1.15+n*.069,-.238],[s*(.23+n*.014),1.088+n*.082,-.108],.017,.026)
      chain(f,s*.273,1.453,-.093,s)
    }
    if(boss||kind==='amp'){
      cab(f,rust,[s*.415,1.501,0],boss?.369:.283,-1)
      for(let i=0;i<2;i++){
        const x=s*(.377+i*.083)
        f.pipe(steel,[x,1.517,.106],[x,1.852-i*.065,.126],.033)
        f.pipe(coal,[x,1.85-i*.065,.126],[x,1.865-i*.065,.126],.027)
      }
    }
    const arm=joint('arm'+s,chest,[s*shoulder,1.441,0])
    const x=s*(shoulder+.052)
    f.oval(skin,[s*shoulder,1.408,0],[.102,.121,.115])
    f.pipe(skin,[s*shoulder,1.38,0],[x,1.154,0],.086,.065)
    f.oval(skin,[x,1.29,-.027],[.079,.114,.067])
    f.pipe(hide,[x,1.27,0],[x,1.309,0],.092)
    for(let n=0;n<8;n++)f.oval(steel,[x+.093*Math.cos(n*.785),1.29,.093*Math.sin(n*.785)],[.013,.013,.013],true)
    joint('elbow'+s,arm,[x,1.162,0])
    f.pipe(skin,[x,1.186,0],[x,.92,0],.066,.052)
    f.pipe(armored?rust:hide,[x,1.072,0],[x,.919,0],armored?.133:.082,.072)
    for(let n=0;n<3;n++){
      f.pipe(iron,[x,1.054-n*.055,0],[x,1.072-n*.055,0],armored?.129:.085)
      f.pipe(steel,[x+s*.074,1.069-n*.055,0],[x+s*(armored?.201:.114),1.093-n*.055,0],.017,.001,5)
    }
    f.oval(hero?hide:skin,[x,.877,0],[.078,.095,.066])
    for(let n=0;n<4;n++){
      const dz=-.049+n*.03
      f.pipe(skin,[x+s*.041,.874,dz],[x,.808-(hero?0:.065),dz],.019,.011,5)
    }
  }
  joint('skull',chest,[0,1.534,0])
  f.oval(skin,[0,1.705,-.029],[.138,.17,.147])
  f.oval(skin,[0,1.62,-.074],[.105,.104,.11])
  f.pipe(skin,[0,1.702,-.159],[0,1.645,-.201],.022,.026)
  for(const s of [-1,1]){
    f.oval(skin,[s*.133,1.667,-.01],[.024,.046,.029],true)
    f.oval(coal,[s*.054,1.692,-.154],[.049,.04,.028])
    if(!hero)f.oval(cyan,[s*.054,1.688,-.186],[.023,.022,.01])
    f.box(skin,[s*.057,1.727,-.163],[.115,.035,.036],[0,0,s*.21])
    f.pipe(steel,[s*.137,1.637,-.012],[s*.144,1.596,-.014],.009)
  }
  f.oval(coal,[0,1.599,-.175],[.062,hero?.009:.058,.021])
  if(hero){
    f.oval(hide,[0,1.77,.019],[.093,.109,.131])
    for(let i=0;i<47;i++){
      const a=-.97+rand()*3.1, top=.234+rand()*.121
      f.pipe(i%3?0xda1424:0xff3723,[(rand()-.5)*.083,1.723+Math.cos(a)*.114,Math.sin(a)*.105-.025],
        [(rand()-.5)*.155,1.72+Math.cos(a)*top,Math.sin(a)*top+.024],.016+rand()*.021,.0008,5)
    }
  } else {
    for(let i=-2;i<=2;i++)f.pipe(bone,[i*.019,1.632,-.193],[i*.019,1.61,-.196],.009,.004,5)
    for(let i=0;i<34;i++){
      const a=rand()*4.6-2.3,s=Math.sin(a),c=Math.cos(a), col=i%3?0xddd0b5:0x99836f
      const mid:Point=[.169*s,1.72,.182*c]
      f.pipe(col,[s*.041,1.86,-.029],mid,.044,.037,5)
      f.pipe(col,mid,[s*(.159+rand()*.173),1.214+rand()*.275,c*.264+.111],.042,.001,5)
    }
  }
  const key=kind+(targetRig?'-far-glb':coarse?'-far':'')
  if(!parts.has(key)){
    const mesh = f.geometry()
    // Blender and the fallback create the same bones in a different order.
    // Translate the single rigid weight of each distant vertex once per model.
    if(targetRig){
      const map = bones.map(b=>targetRig.findIndex(t=>b.name===t.name))
      const joint = mesh.getAttribute('skinIndex')
      for(let i=0;i<joint.count;i++)joint.setX(i,map[joint.getX(i)])
    }
    parts.set(key,mesh)
  }
  return {bones,geometry:parts.get(key)!}
}

function tool(n:number){
  const f=new Forge()
  if(n===0){
    f.box(coal,[0,0,0],[.035,.135,.033])
    f.box(iron,[0,.072,0],[.023,.018,.114])
    f.pipe(steel,[0,.069,0],[0,.391,0],.042,.003,4)
  } else {
    f.box(iron,[0,0,0],[.096,.099,.356])
    f.box(hide,[0,-.084,.146],[.083,.127,.28],[.21,0,0])
    f.box(n===1?rust:leather,[0,-.029,-.237],[.089,.075,.264])
    f.pipe(coal,[0,.021,-.153],[0,.021,n===1?-.62:-.454],.031)
    f.pipe(steel,[0,-.025,-.153],[0,-.025,-.415],.025)
    if(n===2)f.box(coal,[0,-.13,-.069],[.066,.177,.082],[.17,0,0])
  }
  const mesh=f.mesh()
  mesh.position.set(-.029,-.29,-.069)
  mesh.rotation.x=-Math.PI/2
  return mesh
}

// Four exhausts share one dynamic strip mesh, mounted on the same bone as the cabinets.
function exhaust(spine:T.Bone) {
  const sides=7, levels=5, sparks=8
  const geometry=new T.BufferGeometry()
  const count=4*(sides*levels+sparks*3)
  const points=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
  const colors=new T.BufferAttribute(new Float32Array(count*4),4)
  const palette=[0xfff8c7,0xffda56,0xff7108,0xff2008,0x8a0e06].map(c=>new T.Color(c))
  const alpha=[1,.96,.86,.56,0]
  const indices:number[]=[]
  let n=0
  for(let i=0;i<4;i++) {
    for(let layer=0;layer<levels;layer++) for(let j=0;j<sides;j++) {
      const c=palette[layer]
      colors.setXYZW(n,c.r,c.g,c.b,alpha[layer])
      const next=j===sides-1?n+1-sides:n+1
      if(layer)indices.push(n-sides,next-sides,n,n,next-sides,next)
      n++
    }
    for(let j=0;j<sparks;j++) {
      colors.setXYZW(n,1,.04,0,0)
      colors.setXYZW(n+1,1,.39,.03,1)
      colors.setXYZW(n+2,1,.83,.27,1)
      indices.push(n,n+1,n+2)
      n+=3
    }
  }
  geometry.setIndex(indices)
  geometry.setAttribute('position',points)
  geometry.setAttribute('color',colors)
  const material=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,toneMapped:false,side:T.DoubleSide})
  material.forceSinglePass=true
  const mesh=new T.Mesh(geometry,material)
  mesh.name='exhaust'
  mesh.frustumCulled=false
  spine.add(mesh)
  return (enabled:boolean,time:number,power:number,reduced:boolean)=>{
    mesh.visible=enabled
    if(!enabled)return
    const {cos,sin,PI}=Math
    const phase=reduced?0:time*5
    if(reduced)power=0
    n=0
    for(let i=0;i<4;i++){
      const side=i<2?-1:1, outer=i%2
      const x=side*(.377+outer*.083), y=.857-outer*.065
      const height=(.28+.32*power-.095*outer)*(reduced?.64:1)
      for(let layer=0;layer<levels;layer++) for(let j=0;j<sides;j++) {
        const f=layer/(levels-1), angle=j*PI*2/sides
        const s=sin(phase+i*3+f*6+angle*2)
        const r=.031*(1-f*f)*(1+f*(.4+s*.43))
        const h=f*height*(1+.26*s)
        points.setXYZ(n++,x+cos(angle)*r+side*h*h*.58,y+h,.126+sin(angle)*r+h*h*(.25+power))
      }
      for(let j=0;j<sparks;j++){
        const t=(phase*.11+j*.381+i*.25)%1
        const u=x+side*t*(.17+.14*cos(j)), v=y+height*(.44+t), z=.126+t*t*.3
        const width=reduced?0:.011*(1-t)
        points.setXYZ(n++,u,v-.075,z)
        points.setXYZ(n++,u-width,v,z)
        points.setXYZ(n++,u+width,v,z)
      }
    }
    points.needsUpdate=true
  }
}

interface Pose {
  speed?:number; weapon?:number; fire?:number; reload?:number; dodge?:number; hit?:number
  state?:string; phase?:number; pitch?:number; bass?:number; dead?:boolean
  attack?:string; anticipation?:number; reduced?:boolean
}

export function createActor(kind:Kind){
  const template=cast.get(kind)
  const {bones,geometry}=template?duplicateRig(template):sculpt(kind)
  refs.set(kind,(refs.get(kind)??0)+1)
  const farKey=kind+(template?'-far-glb':'-far')
  const far=kind==='hero'||kind==='boss'?geometry:
    (parts.get(farKey)??sculpt(kind,true,template?bones:undefined).geometry)
  const root=new T.Group()
  root.name=kind
  const body=new T.SkinnedMesh(geometry,new T.MeshStandardMaterial({
    vertexColors:true,metalness:.15,roughness:.65,side:T.DoubleSide,
  }))
  const hips=bones.find(b=>b.name==='hips')!
  body.add(hips)
  body.bind(new T.Skeleton(bones))
  body.castShadow=body.receiveShadow=true
  body.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),1.74)
  body.scale.setScalar(scales[kind])
  root.add(body)
  const byName=Object.fromEntries(bones.map(b=>[b.name,b]))
  const details=template?outfit(kind,byName.spine):undefined
  const hero=kind==='hero'
  const gear=hero?[tool(0),tool(1),tool(2)]:[]
  if(hero) byName.elbow1.add(...gear)
  
  const glow=new T.MeshBasicMaterial({color:kind==='boss'?amber:cyan,toneMapped:false})
  if(!hero){
    for(const s of [-1,1]){
      const eye=new T.Mesh(new T.SphereGeometry(.022,8,6),glow)
      eye.position.set(s*.054,.154,-.19)
      byName.skull.add(eye)
    }
  }
  const jets=kind==='boss'?exhaust(byName.spine):undefined
  if(kind==='boss'){
    const core=new T.Mesh(new T.IcosahedronGeometry(.138,1),glow)
    core.position.set(0,.247,-.149)
    byName.spine.add(core)
  }
  const mixer=new T.AnimationMixer(body)
  const breath=new T.AnimationClip('respirar',2.6,[
    new T.NumberKeyframeTrack('skull.rotation[z]',[0,1.3,2.6],[-.039,.042,-.039]),
    new T.NumberKeyframeTrack('skull.position[y]',[0,1.3,2.6],[.534,.549,.534]),
  ])
  mixer.clipAction(breath).play()
  let stride=0, movement=0, fall=0, brace=0, strike=0
  function update(dt:number,p:Pose={}){
    mixer.update(dt)
    movement=T.MathUtils.damp(movement,Math.min((p.speed??0)/3,1),14,dt)
    stride+=dt*(6+Math.min(8,p.speed??0))/(kind==='boss'?1.5:1)
    const walk=Math.sin(stride)*movement
    const warn=p.state==='windup',attack=p.state==='attack',aim=hero&&p.weapon!==undefined
    const charge=p.attack==='charge', slam=p.attack==='slam'
    brace=T.MathUtils.damp(brace,warn?.24+.76*(p.anticipation??1):0,attack?32:11,dt)
    strike=T.MathUtils.damp(strike,attack?1:0,attack?32:12,dt)
    const recoil=Math.min(1,(p.fire??0)*6), hit=Math.min(1,(p.hit??0)*8)
    const down=p.dead||p.state==='dead'
    fall=T.MathUtils.damp(fall,down?1:0,down?4:80,dt)
    body.rotation.x=-1.48*fall
    // Load the leading shoulder for a charge. The stomp recoils upright before striking down.
    const crouch=charge?.16*brace+.08*strike:slam?.19*strike:.06*brace
    byName.hips.position.y=.92-.055*Math.abs(walk)-((p.dodge??0)>0?.23:0)-crouch
    byName.spine.rotation.x=-.128*movement+hit*.18+(charge?-.54*brace-.63*strike:.26*brace-(slam?.99:.32)*strike)
    byName.spine.rotation.y=walk*.132+(aim?.16:0)+(charge?.48*brace+.28*strike:0)
    byName.skull.rotation.x=(p.pitch??0)*.5+(charge?.38*(brace+strike):.22*brace)
    for(const s of [-1,1]){
      byName['thigh'+s].rotation.x=s*walk*.63+.08
      byName['boot'+s].rotation.x=-.1-Math.max(0,Math.cos(stride)*s)*movement*.76
      const arm=byName['arm'+s], elbow=byName['elbow'+s]
      arm.rotation.x=aim?.59+(p.pitch??0)+recoil*.22:.14-s*walk*.47
      arm.rotation.z=s*(aim?.008:.14)
      arm.rotation.y=aim?(s===1?-.119:-.81):0
      elbow.rotation.x=aim?.98+(p.reload?-.65:0):.22
      if(!hero||warn){
        byName['thigh'+s].rotation.x+=crouch*(3+s)
        byName['boot'+s].rotation.x-=crouch*6
        arm.rotation.x+=charge?(s===1?1.33:-.72)*(brace+strike):
          slam?2.54*brace+.81*strike:.44*brace+1.55*strike
        arm.rotation.z+=s*(charge?.34*brace:slam?.36*brace:1.18*brace+.41*strike)
        elbow.rotation.x+=charge?(s===1?1.36:.56)*(brace+strike):.39*brace
      }
      if(aim&&p.weapon===0&&s===1) arm.rotation.x+=recoil*1.39
    }
    gear.forEach((g,i)=>g.visible=i===p.weapon)
    body.material.emissive.setHex(warn?0xff3711:0xffbe80)
    body.material.emissiveIntensity=hit*.43+(warn?.13*brace:0)
    jets?.(p.phase===2,stride,charge?strike+.46*brace:.23*brace,!!p.reduced)
    glow.color.setHex(kind==='boss'?amber:cyan).multiplyScalar(1.45+(p.bass??0)*1.9)
  }
  update(0)
  return {root,update,distance(meters:number){
    if(meters>26)body.geometry=far
    else if(meters<22)body.geometry=geometry
    if(details)details.visible=body.geometry===geometry
  },dispose(){
    mixer.stopAllAction()
    mixer.uncacheRoot(body)
    body.skeleton.dispose()
    body.material.dispose()
    glow.dispose()
    body.removeFromParent()
    hips.removeFromParent()
    release(hips)
    release(root)
    const count=(refs.get(kind)??1)-1
    refs.set(kind,count)
    if(!count){
      geometry.dispose(); parts.delete(kind)
      if(far!==geometry){far.dispose();parts.delete(farKey)}
    }
  }}
}
