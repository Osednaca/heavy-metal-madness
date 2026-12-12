import type { Kind } from './actors'

export const skull = {
  id:'la-boca', url:import.meta.env.BASE_URL+'models/la-boca.glb',
  scale:1, clips:[], quality:'full', fallback:'forge-skull'
}

export const characters = (['hero','runner','amp','tank','boss'] as Kind[]).map((id,i)=>({
  id, url:'./src/assets/actors.ts#'+id,
  scale:[1,.97,1.08,1.24,2.8][i], clips:['respirar'], quality:'procedural', fallback:id
}))

