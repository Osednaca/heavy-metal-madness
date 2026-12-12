import * as T from 'three'
import { createActor, loadCast, type Kind } from '../assets/actors'

export function mount(canvas: HTMLCanvasElement, reduced: boolean) {
  const renderer = new T.WebGLRenderer({canvas, alpha:true, antialias:true})
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(36,1,.01,40)
  const sun = new T.DirectionalLight(0xffdfb8,3)
  const rim = new T.DirectionalLight(0xff4811,6)
  sun.position.set(-3,5,3)
  rim.position.set(2,2,-3)
  scene.add(sun,rim,new T.HemisphereLight(0xfff0df,0x755655,1.7))

  let actor:ReturnType<typeof createActor>
  let last=0, frame=0, generation=0
  canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId)
  canvas.onpointermove=e=>{
    if(canvas.hasPointerCapture(e.pointerId)) actor.root.rotation.y+=e.movementX*.02
  }
  function draw(now:number){
    frame=requestAnimationFrame(draw)
    const dt=Math.min(.05,(now-last)/1000)
    last=now
    if(!canvas.clientWidth || !canvas.clientHeight)return
    if(canvas.width!==canvas.clientWidth||canvas.height!==canvas.clientHeight){
      renderer.setSize(canvas.clientWidth,canvas.clientHeight,false)
      camera.aspect=canvas.width/canvas.height
      camera.updateProjectionMatrix()
    }
    if(!reduced && !canvas.matches(':active'))actor.root.rotation.y+=dt*.4
    actor.update(dt)
    renderer.render(scene,camera)
  }
  return {
    show(kind:Kind){
      if(actor){scene.remove(actor.root);actor.dispose()}
      actor=createActor(kind)
      scene.add(actor.root)
      actor.root.rotation.y=Math.PI-.38
      const box=new T.Box3().setFromObject(actor.root)
      const height=box.max.y-box.min.y
      camera.position.set(0,box.min.y+height/2,height*1.97)
      if(!frame)draw(performance.now())
      const token = ++generation
      void loadCast(kind).then(() => {
        if(token !== generation)return
        const angle = actor.root.rotation.y
        actor.dispose()
        actor = createActor(kind)
        actor.root.rotation.y = angle
        scene.add(actor.root)
      })
    },
    dispose(){
      generation++
      cancelAnimationFrame(frame)
      actor?.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    }
  }
}
