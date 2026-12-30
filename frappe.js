/* Frappe AAO · nombre de dégâts en pixels CSS. Dépend uniquement de frappe.css.
   Écarts avec le dossier Frappe-AAO livré : 30 px au lieu de 60 (v1.626) ; les teintes adverse, adversecrit (v1.653), poison et necrose, une par nature de talent, xp et or (hit.tone) ; l'échelle et la durée d'un coup
   (hit.scale, hit.hold, v1.601) ;
   ni compte de coups ni total : chaque dégât garde son chiffre (v1.600) ; height(id) ;
   en mêlée, une pile ne s'écarte de sa voisine que de sa largeur réelle, du côté le plus proche, et garde son écart jusqu'à sa fin. */
window.FrappeAAO=(()=>{
 'use strict'
 const defaults=Object.freeze({size:30,outline:.18,punch:1.28,rise:12,slide:145,hold:760,fade:275,window:630,margin:6})
 const styles={
  normal:['#100f1e','#080714',['#fff','#fff','#eceefa']],
  crit:['#3c0e0b','#270707',['#fff1a7','#ffbe55','#f27a25']],
  adverse:['#1d0206','#0e0103',['#ff9a8f','#ff3b34','#d3121c']],
  adversecrit:['#2e0004','#160002',['#fff0a8','#ff5a35','#e0101a']],
  poison:['#1d0f2b','#12081c',['#fbeaff','#dd9cf2','#b968d3']],
  necrose:['#1c1f0a','#111305',['#fbffd6','#dbe384','#bfc65e']],
  heal:['#09251c','#041912',['#ecffe6','#96ff96','#45e79b']],
  xp:['#3b1504','#240c02',['#ffe2bd','#ffad4d','#f4761b']],
  or:['#3a2503','#231602',['#fff8d2','#ffe07a','#e2a52e']],
  act:['#0a1a38','#050d20',['#e8f4ff','#8ecbff','#3a93f5']],
  abon:['#04251f','#021511',['#e6fff9','#7de8d2','#1fbf9f']],
  mvt:['#2a1407','#180a03',['#fff0e0','#e3a56c','#b0692f']],
  reac:['#1d0d38','#10061f',['#f6edff','#cda6fb','#9257e6']],
  mait:['#2e1d03','#1a1001',['#fffbe6','#ffe07a','#e0a51f']],
  critique:['#350c16','#20060c',['#ffecee','#ff9aa3','#e04a5c']],
  pass:['#14182a','#0a0c17',['#ffffff','#c9d2e4','#8b97b4']]
 }
 const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v))
 const out=t=>1-(1-clamp(t))**3
 const mix=(a,b,t)=>a+(b-a)*t
 // L'échelle d'une pile : celle de sa plus grande ligne lisible.
 const ampleur=hits=>Math.max(...hits.slice(0,3).map(h=>h.scale||1))
 const number=n=>n.toLocaleString('en-US',{maximumFractionDigits:0,useGrouping:true})
 const font=h=>'italic 900 '+h+'px "Frappe AAO"'
 const ready=async()=>{
  const faces=await document.fonts.load(font(60),'0123456789')
  if(!faces.length)throw Error('Frappe AAO introuvable. Vérifier la feuille frappe.css et les URL des polices.')
 }
 // Contour collectif en premier, puis toutes les faces. Les contours ne recouvrent jamais le chiffre voisin.
 function ink(ctx,text,x,base,em,tone='normal',outline=defaults.outline,alpha=1){
  const [edge,under,fill]=styles[tone]||styles.normal
  const parts=Array.isArray(text)?text:[[String(text),1]]
  ctx.save()
  ctx.globalAlpha*=clamp(alpha);ctx.lineJoin='round';ctx.lineCap='round'
  ctx.textAlign='left';ctx.textBaseline='alphabetic';ctx.fontKerning='none'
  const gap=em*.162
  let width=-gap
  const runs=parts.map(([str,k])=>{
   const size=k*em;ctx.font=font(size)
   const w=ctx.measureText(str).width
   width+=w+gap
   return {str,size,w}
  })
  let offset=x-width/2
  for(const a of runs){a.x=offset;offset+=a.w+gap}
  for(let pass=0;pass<3;pass++){
   for(const a of runs){
    ctx.font=font(a.size)
    const y=base-(em-a.size)*.04
    if(pass!==2){
     ctx.lineWidth=outline*a.size
     ctx.strokeStyle=pass?edge:under
     ctx.shadowColor=pass?'transparent':'rgba(24,8,2,.52)'
     ctx.shadowBlur=pass?0:em*.065
     ctx.shadowOffsetY=pass?0:em*.048
     ctx.strokeText(a.str,a.x,y+(pass?0:a.size*.048))
    }else{
     ctx.shadowColor='transparent'
     const g=ctx.createLinearGradient(0,y-a.size*.71,0,y)
     g.addColorStop(0,fill[0]);g.addColorStop(.52,fill[1]);g.addColorStop(1,fill[2])
     ctx.fillStyle=g;ctx.fillText(a.str,a.x,y)
    }
   }
  }
  ctx.restore()
  return width
 }
 // Le débit du jeu est indépendant de l'animation. Le temps est fourni en millisecondes.
 function paint(ctx,data,now,x,bottom,opts={}){
  const hits=data.hits
  if(!hits.length)return false
  const cfg={...defaults,...opts,...(hits[0].hold?{hold:hits[0].hold}:{})}
  const age=now-hits[0].t,h=cfg.size,still=cfg.reduced
  if(age<0||age>=cfg.hold+cfg.fade)return false
  const opacity=1-clamp((age-cfg.hold)/cfg.fade)
  const lift=still?0:cfg.rise*out(age/(cfg.hold+cfg.fade))+13*clamp((age-cfg.hold)/cfg.fade)
  const slide=still?1:1-(1-clamp(age/cfg.slide))**4
  const y=bottom-lift, sizes=[1,.77,.64,.55],k=i=>hits[i].scale||1
  // La hauteur du coup i au-dessus du coup d, le dernier : la somme des lignes entre les deux.
  const haut=(i,d)=>{let s=0;for(let j=d;j<i;j++)s+=sizes[j-d]*k(j);return s*.9}
  for(let i=Math.min(3,hits.length-1);i>=0;i--){
   const hit=hits[i],a=now-hit.t
   let size,dy,alpha
   if(i===0){
    // L'impact entre vite, dépasse sa taille finale puis revient en deux temps.
    size=still?1:a<62?mix(.60,cfg.punch,out(a/62)):a<155?mix(cfg.punch,.96,out((a-62)/93)):mix(.96,1,out((a-155)/75))
    dy=still?0:-(1-out(a/108))*.24
    alpha=still?1:clamp(.24+a/34)
   }else{
    size=mix(sizes[i-1],sizes[i],slide)
    dy=mix(haut(i,1),haut(i,0),slide)
    alpha=mix([1,.95,.81][i-1],[.95,.81,0][i-1],slide)
   }
   if(alpha<.005)continue
   const value=hit.label??((hit.heal?'+':'')+number(hit.value))
   ink(ctx,value,x,y-dy*h,h*size*k(i),hit.heal?'heal':hit.tone||(hit.crit?'crit':'normal'),cfg.outline,opacity*alpha)
  }
  return true
 }
 function push(data,hit,cfg=defaults){
  if(!data||hit.t-data.hits[0].t>cfg.window||!!hit.heal!==!!data.hits[0].heal)data={hits:[]}
  data.hits.unshift(hit);data.hits.length=Math.min(4,data.hits.length)
  return data
 }
 function resize(ctx,width,height){
  const dpr=clamp(window.devicePixelRatio||1,1,3)
  const w=Math.round(width*dpr),h=Math.round(height*dpr)
  if(ctx.canvas.width!==w||ctx.canvas.height!==h){ctx.canvas.width=w;ctx.canvas.height=h}
  ctx.setTransform(dpr,0,0,dpr,0,0)
 }
 // Intégration. La fonction anchor retourne le bord supérieur du pion dans le repère du conteneur.
 async function mount(host,anchor,settings={}){
  await ready()
  const cfg={...defaults,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,...settings}
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
  canvas.className='aao-frappe-layer';canvas.setAttribute('aria-hidden','true')
  host.appendChild(canvas)
  const targets=new Map()
  let raf=0,dead=false
  const tall=d=>cfg.size*ampleur(d.hits)*([0,1.1,1.9,2.55][Math.min(3,d.hits.length)])+cfg.rise+9
  const duree=d=>(d.hits[0].hold||cfg.hold)+cfg.fade
  function frame(now){
   raf=0
   const w=host.clientWidth,h=host.clientHeight
   resize(ctx,w,h);ctx.clearRect(0,0,w,h)
   const occupied=[]
   for(const [id,d] of targets){
    if(now-d.hits[0].t>=duree(d)){targets.delete(id);continue}
    const p=anchor(id)
    if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y))continue
    const base=cfg.size*ampleur(d.hits)
    const span=base*(Math.max(...d.hits.map(h=>(h.label??number(h.value)).length))*.3+.1)
    const lim=Math.min(w/2,span+8)
    const x=clamp(p.x,lim,w-lim)
    const height=tall(d)
    let y=p.y-cfg.margin
    if(y<height)y=p.y+(p.height||0)+height+cfg.margin
    y=clamp(y,Math.min(height,h-8),h-8)
    let dest=x
    // Décaler les piles voisines si un couloir est libre.
    const free=c=>occupied.every(a=>Math.abs(a.x-c)>=a.span+span||y<a.y-a.height||a.y<y-height)
    for(const c of [x+(d.shift||0),x,...occupied.flatMap(a=>[a.x+a.span+span+6,a.x-a.span-span-6]).sort((a,b)=>Math.abs(a-x)-Math.abs(b-x))]){
     if(c>=lim&&c<=w-lim&&free(c)){dest=c;break}
    }
    d.shift=dest-x
    occupied.push({x:dest,y,span,height})
    paint(ctx,d,now,dest,y,cfg)
   }
   if(targets.size)raf=requestAnimationFrame(frame)
  }
  function clear(){targets.clear();cancelAnimationFrame(raf);raf=0;ctx.clearRect(0,0,canvas.width,canvas.height)}
  return {
   hit(id,value,options={}){
    if(dead||!Number.isFinite(value)||value<0)return
    const hit={...options,value:Math.round(value),t:performance.now()}
    targets.set(id,push(targets.get(id),hit,cfg))
    if(!raf)raf=requestAnimationFrame(frame)
   },
   height(id){const d=targets.get(id);return d&&performance.now()-d.hits[0].t<duree(d)?tall(d)+cfg.margin:0},
   clear,destroy(){dead=true;clear();canvas.remove()}
  }
 }
 return Object.freeze({defaults,ink,paint,push,resize,mount,ready})
})()
