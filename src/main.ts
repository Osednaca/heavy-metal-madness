import { inject } from '@vercel/analytics'
import { audio } from './audio'
import { icon, decorate } from './landing/icons'
import type { Engine, EngineSettings, Hooks } from './game/engine'

// Initialize Vercel Analytics
inject()

const get=(id:string)=>document.getElementById(id)!
const home=get('home'), screen=get('screen'), panel=get('panel'), hud=get('hud')
const cinema=get('cinema'), arena=get('arena'), caption=get('caption')
const modal=get('modal') as HTMLDialogElement, details=get('details')
const mute=document.querySelector<HTMLButtonElement>('[data-do=mute]')!
const touchMode=()=>document.body.classList.contains('touch')
document.body.classList.toggle('touch',matchMedia('(pointer: coarse)').matches ||
  (navigator.maxTouchPoints>0 && !matchMedia('(any-pointer: fine)').matches))
// In a hybrid device the gesture that starts or resumes a game selects the input.
document.addEventListener('pointerdown',event=>{
  const action=(event.target as Element).closest<HTMLElement>('[data-do]')?.dataset.do
  if(action && ['play','campaign','start','resume','retry','controls'].includes(action) && event.pointerType)
    document.body.classList.toggle('touch',event.pointerType!=='mouse')
})
const settings:EngineSettings & {sync:number}={
  quality:'medium',resolution:1,shadows:false,post:true,sensitivity:1,sync:.75,
  reduced:matchMedia('(prefers-reduced-motion:reduce)').matches
}
try{ Object.assign(settings,JSON.parse(localStorage.getItem('hmm-video')||'{}')) }catch{}
let engine:Engine|undefined
let view='home', summary='', checkpoint=false, campaign=false
let viewer:ReturnType<typeof import('./landing/viewer').mount>|undefined
let resumeAfterVideo=false
let timer=0

function configure(){
  audio.setSync(settings.sync,settings.reduced)
  document.body.classList.toggle('reduced',settings.reduced)
  engine?.configure(settings)
}
configure()
decorate()

function updateSound(){
  const silent=audio.muted||!audio.playing
  const label=silent?'Activar sonido':'Silenciar'
  if(mute.title!==label||!mute.firstChild){
    mute.title=label
    mute.setAttribute('aria-label',label)
    mute.innerHTML=icon(silent?'muted':'loud')
  }
}
const bars=Array.from({length:17},()=>get('wave').appendChild(document.createElement('i')))
function player(){
  updateSound()
  if(get('track').textContent!==audio.track)get('track').textContent=audio.track
  const {bass,mid,high}=audio.getBands()
  bars.forEach((bar,i)=>{
    const level=[bass,mid,high][i%3]
    const height=.17+Math.sin(i*2.3)**2*.53
    bar.style.setProperty('--h',String(Math.min(1,height*(.74+level*1.5))))
  })
}
player()
setInterval(()=>{if(!home.hidden&&!audio.isOpen)player()},110)

function show(name:string){
  view=name
  home.hidden=name!=='home'
  arena.hidden=name==='home'||name==='loading'
  screen.hidden=['home','fly','trailer','play'].includes(name)
  if(!screen.hidden)screen.scrollTop=0
  cinema.hidden=name!=='fly'&&name!=='trailer'
  arena.classList.toggle('arrival',name==='fly'&&!settings.reduced)
  hud.hidden=name!=='play'
  if(hud.hidden)caption.textContent=''
}
function front(){
  engine?.dispose()
  engine=undefined
  audio.setScene('menu')
  show('home')
}
const button=(action:string,label:string,primary=false)=>
  `<button class="${primary?'primary':'menu-item'}" data-do="${action}">${label}</button>`
const controls=button('radio','Metal Radio')+button('settings','Ajustes')+button('controls','Controles')
function menu(paused=false){
  show(paused?'pause':'menu')
  const start=paused?button('resume','Reanudar',true)+button('retry',checkpoint?'Desde el punto de control':'Reiniciar'):
    button('campaign','Nueva partida',true)+button('start',touchMode()?'Partida rápida':'Partida rápida · Activa con E')
  panel.innerHTML=`<span class="kicker">Heavy Metal Madness</span><h2>${paused?'Pausa':'Hell’s Junkyard'}</h2>
  ${paused?'':touchMode()?'<p>Defiende cada círculo para cargar las tres torres y abrir la puerta. En partida rápida solo tienes que tocar «Activar» junto a cada torre.</p>':'<p>Entra en el círculo de cada torre y quédate hasta que se cargue. Cada baja acelera la carga. Con las tres torres activas se abre la puerta de la calavera.</p>'}
  ${start+controls+button('fullscreen','Pantalla completa')+button(paused?'menu':'home',paused?'Volver al menú':'Volver a la portada')}`
}
function play(action:'resume'|'retry'|'start'|'campaign'){
  show('play')
  if(action==='resume'||action==='retry')engine![action]()
  else{
    campaign=action==='campaign'
    engine!.start(campaign)
  }
}
function end(won:boolean){
  show('result')
  panel.innerHTML=`<span class="kicker">Hell’s Junkyard</span><h2>${won?'¡Victoria!':'Derrota'}</h2>
    <p>${summary}</p>${button('retry',checkpoint&&!won?'Desde el punto de control':'Reintentar',true)}
    ${button('menu','Volver al menú')}`
  if(won)panel.querySelector('button')!.dataset.do=campaign?'campaign':'start'
}
function radio(inGame=false){
  if(inGame)show('play')
  audio.open(()=>{if(inGame)play('resume')})
}
async function load(film:'trailer'|'fly'){
  if(view!=='home')return
  show('loading')
  panel.innerHTML='<span class="kicker">Hell’s Junkyard</span><h2>Cargando</h2><progress aria-label="Preparando escenario" max="1"></progress>'
  const progress=panel.querySelector('progress')!
  try{
    const canvas=get('game') as HTMLCanvasElement
    if(!canvas.getContext('webgl2',{antialias:true,powerPreference:'high-performance'}))throw Error('WebGL2')
    const [{createEngine},{render}]=await Promise.all([import('./game/engine'),import('./ui/hud')])
    const hooks:Hooks={
      onProgress:f=>progress.value=f,
      onRadio:()=>radio(true),
      onPause:()=>menu(true),
      onCaption:t=>caption.textContent=t,
      onHud(sim,events){
        render(sim,events)
        checkpoint=sim.checkpoint || (sim.campaign && sim.towers.some(Boolean))
        if(sim.stage==='defeat'||sim.stage==='victory'){
          const time=Math.floor(sim.time/60)+' min '+Math.floor(sim.time%60)+' s'
          summary=`${time} · ${sim.kills} enemigos derrotados · ${sim.towers.filter(Boolean).length}/3 torres`
        }
      },
      onFilmEnd:()=>film==='fly'?menu():front(),onEnd:end
    }
    engine=await createEngine(canvas,hooks)
    show(film)
    configure()
    get('filmTitle').textContent=film==='trailer'?'Vista previa en tiempo real':''
    engine.film(film)
  }catch(error){
    if(!(error instanceof Error && error.message==='WebGL2'))console.warn('Motor 3D',error)
    panel.innerHTML=`<h2>Sin escenario 3D</h2><p>Comprueba que tu navegador admite WebGL 2 y que la aceleración gráfica está activa. Puedes seguir escuchando Metal Radio.</p>${button('home','Volver a la portada',true)}`
  }
}
function dialog(title:string,html:string){
  details.innerHTML=`<h2 id="heading">${title}</h2>${html}`
  modal.showModal()
  modal.scrollTop=0
}
modal.onclose=()=>{
  const video=details.querySelector('video')
  if(video){
    video.pause()
    if(resumeAfterVideo && !audio.playing)audio.toggle()
    resumeAfterVideo=false
  }
  viewer?.dispose()
  viewer=undefined
  details.replaceChildren()
}
function trailer(){
  resumeAfterVideo=audio.playing
  if(resumeAfterVideo)audio.toggle()
  dialog('Tráiler',`<video playsinline controls aria-label="Tráiler de Heavy Metal Madness"></video>
    <output></output><button data-do="live" class="menu-item">Vista previa en tiempo real</button>`)
  const video=details.querySelector('video')!
  video.muted=audio.muted
  video.volume=audio.levels.master*audio.levels.music
  video.onerror=()=>{
    video.hidden=true
    details.querySelector('output')!.textContent='El vídeo no se pudo reproducir. Prueba la vista 3D.'
  }
  const mp4=video.canPlayType('video/mp4; codecs="avc1.64001f, mp4a.40.2"')
  video.src=import.meta.env.BASE_URL+(mp4?'trailer.mp4':'trailer.webm')
  void video.play().catch(()=>{ /* Native controls remain available. */ })
}
function options(){
  const range=(name:string,title:string,min:number,max:number)=>`<label>${title}<input type="range" name="${name}" min="${min}" max="${max}" step=".05"></label>`
  const check=(name:string,title:string)=>`<label>${title}<input type="checkbox" name="${name}"></label>`
  dialog('Ajustes',`<label>Calidad<select name="quality"><option value="low">Baja · 30 FPS</option><option value="medium">Media</option><option value="high">Alta</option></select></label>
    ${range('resolution','Resolución',.5,1)+range('sensitivity','Sensibilidad',.25,2.5)+range('sync','Metal Sync',0,1)}
    ${check('shadows','Sombras')+check('post','Contraste y saturación')+check('reduced','Reducir movimiento')}
    <p>Desliza Metal Sync al mínimo para apagarlo. Los cuatro volúmenes están en Metal Radio.</p>`)
  for(const el of details.querySelectorAll<HTMLInputElement>('input,select')){
    const key=el.name as keyof typeof settings
    if(el.type==='checkbox')el.checked=!!settings[key]
    else el.value=String(settings[key])
    el.oninput=()=>{
      const value=el.type==='checkbox'?el.checked:el.type==='range'?el.valueAsNumber:el.value
      Object.assign(settings,{[key]:value})
      configure()
      try{localStorage.setItem('hmm-video',JSON.stringify(settings))}catch{}
    }
  }
}
const cast=[
  ['hero','El Exiliado','Un chaleco, una cresta y una última oportunidad de subir el volumen.'],
  ['runner','El Corredor','Se agacha antes de lanzarse. Esquiva hacia un lado.'],
  ['amp','El Amplificador','Salta sus ondas expansivas antes de que te alcancen.'],
  ['tank','El Blindado','Aléjate cuando levante los brazos para golpear el suelo.'],
  ['boss','El Coloso','Cuando se enciendan los escapes, prepárate para la embestida.']
] as const
async function characters(){
  dialog('Conoce tus pesadillas','<canvas aria-label="Modelo giratorio"></canvas><div class="pager"><button aria-label="Anterior">←</button><h3></h3><button aria-label="Siguiente">→</button></div><p></p>')
  const canvas=details.querySelector('canvas')!
  let index=0
  function select(offset:number){
    index=(index+offset+cast.length)%cast.length
    const [kind,title,description]=cast[index]
    details.querySelector('h3')!.textContent=title
    details.querySelector('p')!.textContent=description
    viewer?.show(kind)
  }
  details.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>select(i?1:-1))
  select(0)
  try{
    const {mount}=await import('./landing/viewer')
    if(!canvas.isConnected)return
    if(!canvas.getContext('webgl2',{alpha:true,antialias:true}))throw Error('WebGL2')
    viewer=mount(canvas,settings.reduced)
    select(0)
  }catch{
    canvas.outerHTML='<img class="fallback" src="./cover.webp" alt="Hell’s Junkyard · vista 3D no disponible">'
  }
}
async function copy(feedback:boolean){
  const value=feedback?'Heavy Metal Madness · '+(summary||'Demo')+'\n'+details.querySelector('textarea')!.value:location.href
  const notice=modal.open?details.querySelector('output')!:get('notice')
  try{await navigator.clipboard.writeText(value);notice.textContent='Copiado'}
  catch{notice.textContent=value}
  clearTimeout(timer)
  timer=window.setTimeout(()=>notice.textContent='',4500)
}
const actions:Record<string,()=>void>={
  home:front, play:()=>load('fly'),trailer,skip:()=>engine?.skip(),
  live:()=>{modal.close();void load('trailer')},
  radio:()=>radio(),menu:()=>{audio.setScene('menu');menu()},settings:options,
  campaign:()=>play('campaign'),start:()=>play('start'),resume:()=>play('resume'),retry:()=>play('retry'),
  close:()=>modal.close(),cast:characters,link:()=>copy(false),copy:()=>copy(true),
  credits:()=>dialog('Créditos',`<p>Desarrollado por <a href="https://navium.com.co" target="_blank" rel="noopener">Navium</a></p>
    <div class="social">${document.querySelector('.social')!.innerHTML}</div>
    <p>Comparte tu experiencia. Puedes copiar el resumen y enviarlo por el canal que prefieras.</p>
    <textarea rows="3" aria-label="Comentarios" placeholder="¿Qué cambiarías?"></textarea>
    ${button('copy','Copiar resumen')+button('link','Copiar enlace')}<output></output>`),
  controls:()=>dialog('Controles',(touchMode()?[
    ['Moverse','Arrastra la palanca'],['Correr','Llévala al borde'],
    ['Mirar','Desliza sobre el escenario'],['Disparar','Mantén la estrella y desliza'],
    ['Apuntar','Toca la mira'],['Saltar / esquivar','Flecha / doble flecha'],
    ['Cambiar arma','Toca la munición'],['Recargar','Flecha circular'],
    ['Torre en campaña','Quédate en su círculo'],['Torre en partida rápida','Toca Activar junto a ella'],
    ['Metal Radio','Abre Pausa']
  ]:[
    ['Moverse / correr','WASD / Shift'],['Saltar / esquivar','Espacio / Ctrl'],
    ['Torre en campaña','Acércate o pulsa E'],['Torre en partida rápida','Pulsa E'],
    ['Acción / apuntar','Clic izq. / der.'],['Cambiar arma','1, 2, 3 / rueda'],['Recargar','R'],
    ['Metal Radio','M'],['Anterior / siguiente','J / K'],['Pausa','Esc']
  ]).map(([label,key])=>`<div class="controls">${label}<b>${key}</b></div>`).join('')),
  fullscreen:async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
    catch{get('notice').textContent='Pantalla completa no disponible';setTimeout(()=>get('notice').textContent='',2800)}
  }
}
document.onfullscreenchange=()=>{
  const full=!!document.fullscreenElement
  const b=document.querySelector<HTMLButtonElement>('.tools [data-do=fullscreen]')!
  b.innerHTML=icon(full?'collapse':'expand')
  b.title=full?'Salir de pantalla completa':'Pantalla completa'
  b.setAttribute('aria-label',b.title)
}
document.addEventListener('click',event=>{
  const action=(event.target as Element).closest<HTMLElement>('[data-do]')?.dataset.do
  if(!action)return
  const wasPlaying=audio.playing
  void audio.unlock()
  if(action==='mute'){
    if(audio.muted||wasPlaying)audio.toggleMute()
    else if(!audio.playing)audio.toggle()
    updateSound()
    return
  }
  audio.sfx(action==='play'?'confirm':'click')
  actions[action]?.()
})
document.addEventListener('keydown',e=>{
  if(e.repeat||modal.open||audio.isOpen||view==='play')return
  if(e.code==='KeyM'&&['home','menu','pause'].includes(view))radio()
  if(e.code==='Escape'&&view==='menu')front()
})
