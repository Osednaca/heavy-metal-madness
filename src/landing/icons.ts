const art: Record<string,string> = {
  play: '<path d="M4 2 22 12 4 22z"/>',
  expand: '<path d="M3 9V3h6M15 3h6v6m0 6v6h-6m-6 0H3v-6"/>',
  collapse: '<path d="M9 3v6H3m18 0h-6V3m0 18v-6h6M3 15h6v6"/>',
  close: '<path d="m4 4 16 16M4 20 20 4"/>',
  loud: '<path d="M3 9v6h4l5 4V5L7 9zM16 8q4 4 0 8M19 5q7 7 0 14"/>',
  muted: '<path d="M2 9v6h4l5 4V5L6 9zM16 9l6 6m0-6-6 6"/>',
  instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.25"/><path d="M17.5 6.5h.1" stroke-width="2.8"/>',
  tiktok: '<path d="M13 2h4c0 3 2.3 5.3 5 5.3v4a10 10 0 0 1-5-1.6V16a7 7 0 1 1-8-7v4a3 3 0 1 0 4 3z"/>',
  globe: '<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4" ry="9.5"/><path d="M3 12h18"/>',
}
export function icon(name:string){
  const solid = name === 'play' || name === 'tiktok'
  return `<svg viewBox="0 0 24 24" aria-hidden="true" style="fill:${solid?'currentColor':'none'}" stroke="${solid?'none':'currentColor'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${art[name]}</svg>`
}
export function decorate(){
  document.querySelectorAll<HTMLElement>('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon!))
  const embers=document.querySelector('#embers')!
  for(let i=0;i<50;i++){
    const spark=document.createElement('i')
    Object.assign(spark.style,{left:Math.random()*100+'%',top:80+Math.random()*23+'%',animationDelay:-Math.random()*11+'s',animationDuration:5+Math.random()*9+'s'})
    embers.append(spark)
  }
}