import { TOWERS, GATE } from '../game/map'
import { WEAPONS, CHARGE_PER_KILL, NUMERALS, DEFENSE_RADIUS, type Simulation, type GameEvent } from '../game/simulation'
import { audio } from '../audio'
import { guide as routeToTower } from '../game/defense'

const get=(selector:string)=>document.querySelector<HTMLElement>(selector)!
const hud=get('#hud'), goal=get('#goal'),guide=get('#guide'),health=get('#health'),vital=get('.vital i')
const weapon=get('#weapon'),ammo=get('#ammo'),reticle=get('.reticle'),radio=get('#hudRadio')
const prompt=get('#prompt'),boss=get('#boss'),bar=get('#boss i'),phase=get('#phase')
const panel=get('.objective'),gate=get('#gateState'),instruction=get('#instruction')
const charge=get('#charge'),fill=get('#charge i')
const interact=get('[data-touch=interact]'),skip=get('[data-touch=skip]')
let flash=0
let feedback=''
let until=0
let lastTime=0

function objective(sim:Simulation,touch:boolean){
  const p=sim.player
  const n=sim.towers.filter(Boolean).length
  const d=sim.defense
  const i=sim.nextTower
  const open=i<0
  panel.classList.toggle('outside',!!d?.paused)
  panel.classList.toggle('unlocked',open)
  gate.textContent=open?'Torres 3/3 · Puerta abierta':'Torres '+n+'/3 · Puerta cerrada'
  charge.hidden=!d
  guide.hidden=sim.checkpoint
  instruction.hidden=sim.checkpoint
  if(sim.checkpoint){
    goal.textContent='Arena del Coloso'
    return
  }
  const target=open?GATE:TOWERS[i]
  // Keep the arrow pointing into the arena until the checkpoint actually triggers.
  const dx=target.x-p.x,dz=target.z-p.z-(open?5:0)
  const distance=Math.hypot(dx,dz)
  const next=routeToTower(sim)?.[1]
  const angle=(next?Math.atan2(next.x-p.x,p.z-next.z):Math.atan2(dx,-dz))-p.yaw
  const arrow='↑↗→↘↓↙←↖'[Math.round(angle*4/Math.PI)&7]
  guide.textContent=arrow+'  '+(open?'Escenario':TOWERS[i].name)+' · '+Math.ceil(distance)+' m'
  if(open){
    goal.textContent='Cruza la puerta'
    instruction.textContent='Avanza hacia la calavera'
  }else if(d){
    goal.textContent=(d.paused?'Vuelve a':'Defiende')+' la torre '+NUMERALS[i]+' · '+Math.ceil(d.remaining)+' s'
    fill.style.transform='scaleX('+(1-d.remaining/d.duration)+')'
    instruction.textContent=d.paused?'Carga en pausa · Vuelve al círculo':
      'Dentro del círculo · Cada baja resta '+CHARGE_PER_KILL+' s'
    if(!d.paused && distance>DEFENSE_RADIUS-3)instruction.textContent='¡Estás al límite! Acércate a la torre'
  }else{
    goal.textContent='Ve a la torre '+NUMERALS[i]
    instruction.textContent=i===1 && p.y<1.4 && distance<21?'Sube por una rampa':
      sim.campaign?'Entra en su círculo para activarla':touch?'Acércate y toca «Activar»':'Acércate y pulsa E para activarla'
  }
}

export function render(sim:Simulation, events:GameEvent[]){
  const p=sim.player
  const touch=document.body.classList.contains('touch')
  if(sim.time<=lastTime){feedback='';until=0}
  lastTime=sim.time
  for(const event of events){
    if(event.type==='kill')feedback=sim.defense && !sim.defense.paused?
      'Baja · −'+CHARGE_PER_KILL+' s':'Baja  × '+sim.kills
    else if(event.type==='pickup')feedback='Suministros'
    else if(event.type==='phase')feedback='¡Cuidado con la embestida!'
    else continue
    until=sim.time+(event.type==='phase'?2.4:1.25)
  }
  objective(sim,touch)
  health.textContent='+ '+Math.ceil(p.hp)
  hud.classList.toggle('critical',p.hp<=25)
  vital.style.transform='scaleX('+p.hp/p.maxHp+')'
  weapon.textContent=WEAPONS[p.weapon].name
  ammo.textContent=p.reload>0?'Recargando':p.weapon?p.ammo[p.weapon]+' / '+p.reserve[p.weapon]:'∞'
  radio.textContent=touch?'':'♫  '+audio.track+'   [M]'
  boss.hidden=!sim.boss
  if(sim.boss){
    phase.textContent=sim.boss.phase===2?'II':'I'
    bar.style.transform='scaleX('+sim.boss.hp/sim.boss.maxHp+')'
  }
  if(events.some(e=>e.type==='hit'||e.type==='kill')) flash=performance.now()+110
  reticle.classList.toggle('hit',performance.now()<flash)
  hud.classList.toggle('hurt',p.hit>0)
  const empty=p.weapon && !p.ammo[p.weapon] && !p.reload
  if(touch){
    ammo.parentElement!.classList.toggle('reloading',p.reload>0)
    const tower=sim.interactableTower
    const intro=sim.stage==='intro'
    hud.classList.toggle('boss-intro',intro)
    skip.hidden=!intro
    interact.hidden=tower===undefined
    if(tower!==undefined)interact.textContent='Activar torre '+NUMERALS[tower]
    const hint=sim.time<5?'Desliza para mirar':''
    prompt.textContent=intro||tower!==undefined?'':
      empty?(p.reserve[p.weapon]?'Recarga':'Cambia de arma'):
      sim.time<until?feedback:sim.defense?'':sim.prompt||hint
    return
  }
  const hint=sim.time<8?'WASD · Moverse     Shift · Correr     Esc · Pausa':''
  prompt.textContent=sim.prompt || (sim.stage==='intro'?'Espacio · Omitir':
    empty?(p.reserve[p.weapon]?'R · Recargar':'1 · Cuchillo'):sim.time<until?feedback:hint)
}
