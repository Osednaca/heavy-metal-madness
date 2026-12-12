import { TOWERS, GATE } from '../game/map'
import { WEAPONS, type Simulation, type GameEvent } from '../game/simulation'
import { audio } from '../audio'

const get=(selector:string)=>document.querySelector<HTMLElement>(selector)!
const hud=get('#hud'), goal=get('#goal'),guide=get('#guide'),health=get('#health'),vital=get('.vital i')
const weapon=get('#weapon'),ammo=get('#ammo'),reticle=get('.reticle'),radio=get('#hudRadio')
const prompt=get('#prompt'),boss=get('#boss'),bar=get('#boss i'),phase=get('#phase')
let flash=0
let feedback=''
let until=0
let lastTime=0
export function render(sim:Simulation, events:GameEvent[]){
  const p=sim.player
  if(sim.time<=lastTime){feedback='';until=0}
  lastTime=sim.time
  for(const event of events){
    if(event.type==='kill')feedback='Baja  × '+sim.kills
    else if(event.type==='pickup')feedback='Suministros'
    else if(event.type==='phase')feedback='¡Cuidado con la embestida!'
    else continue
    until=sim.time+(event.type==='phase'?2.4:1.25)
  }
  const n=sim.towers.filter(Boolean).length
  goal.textContent=sim.checkpoint?'Arena del Coloso':n===3?'Entra en la arena':'Torres  '+n+' / 3'
  if(!sim.checkpoint){
    const targets=n===3?[{...GATE,name:'Escenario'}]:TOWERS.filter((_,i)=>!sim.towers[i])
    const distance=(pt:typeof GATE|typeof TOWERS[number])=>Math.hypot(pt.x-p.x,pt.z-p.z)
    const target=sim.defense ? TOWERS[sim.defense.index] : targets.sort((a,b)=>distance(a)-distance(b))[0]
    const angle=Math.atan2(target.x-p.x,p.z-target.z)-p.yaw
    const arrow='↑↗→↘↓↙←↖'[Math.round(angle*4/Math.PI)&7]
    guide.textContent=arrow+'  '+target.name+' · '+Math.round(distance(target))+' m'
    if(sim.defense){
      const seconds=Math.ceil(sim.defense.remaining)
      const countdown=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
      goal.textContent='Oleada '+sim.defense.wave+' / 8 · '+countdown
      guide.textContent+=' · Torres '+n+'/3'
    }
  }else guide.textContent='3 / 3 torres'
  health.textContent='+ '+Math.ceil(p.hp)
  hud.classList.toggle('critical',p.hp<=25)
  vital.style.transform='scaleX('+p.hp/p.maxHp+')'
  weapon.textContent=WEAPONS[p.weapon].name
  ammo.textContent=p.reload>0?'Recargando':p.weapon?p.ammo[p.weapon]+' / '+p.reserve[p.weapon]:'∞'
  radio.textContent='♫  '+audio.track+'   [M]'
  boss.hidden=!sim.boss
  if(sim.boss){
    phase.textContent=sim.boss.phase===2?'II':'I'
    bar.style.transform='scaleX('+sim.boss.hp/sim.boss.maxHp+')'
  }
  if(events.some(e=>e.type==='hit'||e.type==='kill')) flash=performance.now()+110
  reticle.classList.toggle('hit',performance.now()<flash)
  hud.classList.toggle('hurt',p.hit>0)
  const hint=sim.time<8?'WASD · Moverse     Shift · Correr     Esc · Pausa':''
  const empty=p.weapon && !p.ammo[p.weapon] && !p.reload
  prompt.textContent=sim.prompt || (sim.stage==='intro'?'Espacio · Omitir':
    empty?(p.reserve[p.weapon]?'R · Recargar':'1 · Cuchillo'):sim.time<until?feedback:hint)
}
