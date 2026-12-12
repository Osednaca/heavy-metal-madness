import type { Kind } from './actors'

export const wreckAsset = {
  id:'wreck', url:import.meta.env.BASE_URL+'models/wreck.glb',
  scale:1, clips:[], quality:'lod', fallback:'forge-car'
}

export const skull = {
  id:'la-boca', url:import.meta.env.BASE_URL+'models/la-boca.glb',
  scale:1, clips:[], quality:'full', fallback:'forge-skull'
}

export const characters = (['hero','runner','amp','tank','boss'] as Kind[]).map((id,i)=>({
  id, url:import.meta.env.BASE_URL+'models/cast/'+id+'.glb',
  scale:[1,.97,1.08,1.24,2.8][i], clips:['respirar'], quality:'full', fallback:id
}))
