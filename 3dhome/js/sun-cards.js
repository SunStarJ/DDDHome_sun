export const studio=new URLSearchParams(location.search).get('cardStudio')==='1'
export const cardChoices={}
export async function mountCards(root,ha,state,perf){
 const $=s=>root.querySelector(s)
 if(!studio&&!state.controlOnly){
   const link=document.createElement('a')
   link.href='./cards.html'
   link.textContent='卡片管理'
   link.style.cssText='padding:0 10px;line-height:40px;color:#99e4cd;font-size:13px;text-decoration:none;white-space:nowrap'
   $('.tools').prepend(link)
   const fit=()=>link.hidden=innerWidth<1000||innerHeight<601
   fit();window.addEventListener('resize',fit)
 }
 const wide=matchMedia('(min-width: 1000px) and (min-height: 601px)')
 if(!wide.matches){wide.addEventListener('change',()=>mountCardsWide(),{once:true});return}
 await mountCardsWide()
 async function mountCardsWide(){
 const rail=$('#rail'),left=$('#weatherStack'),right=$('#summary'),clock=$('#clock'),panels=[...right.querySelectorAll('.panel')]
 const nodes={clock,weather:$('aside'),people:panels[0],mac:panels[1],server:panels[2],power:$('#energy'),perf,alerts:$('#notices')}
 const css=document.createElement('style')
 css.textContent=`
 #rail.floating.split :is(#summary,#weatherStack){overflow:visible}
 #rail.floating.split .studio-item{position:relative;min-width:0;pointer-events:auto;flex:none;margin:0!important;box-sizing:border-box}
 #rail.floating.split #summary .studio-item.panel:last-child,#rail.floating.split aside.studio-item{margin-top:0}
 #rail.floating.split [data-bottom].studio-item{margin-top:auto!important}
 #rail.floating.split .studio-item[data-hide],#notices[data-hide],#rail #clock[data-noart] .sun-festival{display:none!important}
 #rail #clock.festive:not([data-noart]){padding-bottom:66px!important}
 #rail #clock.festive:not([data-noart]) #sec{bottom:66px}
 #rail #clock.festive .sun-festival{top:auto!important;bottom:22px}
 #rail .studio-item[data-selected],#notices[data-selected]{outline:1.5px dashed #7af0c5;outline-offset:4px;border-radius:10px!important;background:#64e8bd0a!important}
 #rail.floating.split .studio-item[data-float]{position:fixed;margin:0!important;width:var(--column);z-index:5}
 #rail.floating.split .studio-item[data-group]{border-left:2px solid #8de1c680!important;background:#24424477!important;padding:9px!important;border-radius:8px!important}
 #rail.floating.split .studio-item[data-fold] :is(.body,main,footer,article,.stats,.work,.reading,.sub){display:none}
 #rail.floating.split .studio-item[data-hide]{display:none!important}
 #rail.floating.split .studio-item[data-kind=power]{padding:0 8px}
 #rail.floating.split .studio-item[data-next]{border-bottom-left-radius:0!important;border-bottom-right-radius:0!important}
 #rail.floating.split .studio-item[data-linked]{border-top:1px solid #a3c6bf33!important;border-top-left-radius:0!important;border-top-right-radius:0!important;margin-top:-12px!important}

 #rail.floating.split .studio-item[data-kind=weather][data-accent] :is(main b,header span),#rail.floating.split .studio-item[data-kind=people][data-accent] .who b{color:var(--accent)!important}
 .sensor-card{overflow-wrap:anywhere;padding:12px 8px;border-top:1px solid #9cdacf40;font-size:13px}
 .sensor-card b{display:block;font:600 26px system-ui}
 .sensor-card span{font:13px system-ui;color:#bcd3d0}
 #rail .studio-item[data-accent] :is(h3,time,.power,.perf-title,.daily b,.sensor-label,.reading,.zone){color:var(--accent)!important}
 #rail.floating.split .studio-item[data-kind=clock] time{font-size:min(6.65vw,103px)}
 #rail.floating.split .studio-item[data-kind=clock]{min-height:0}
 #rail.floating.split .studio-item[data-kind=clock] #dial{width:40px}
 #rail.floating.split .studio-item[data-kind=clock] #sec{right:5px}
 #rail.floating.split :is(#summary,#weatherStack)[data-scroll]{overflow-y:auto;overflow-x:hidden;pointer-events:auto;padding:5px}
 #rail.floating.split #weatherStack>.panel{line-height:1.35}
 #rail.floating.split #summary.join .studio-item.panel{border-top:0}
 `
 if(studio) root.append(css)
 let edit=false, current, signature=''
 function live(id){return ha.ready && ha.status==='connected' ? ha.getState(id) : null}
 function bind(cards){
   for(const c of cards)if(['weather','mac','people','server'].includes(c.id))cardChoices[c.id]=c.entity||''
 }
 const custom=new Map()
 function sensor(c){
   let el=custom.get(c.id)
   if(!el){el=document.createElement('div');el.className='sensor-card';custom.set(c.id,el)}
   const src=live(c.entity)
   const title=document.createElement('div'),reading=document.createElement('b'),unit=document.createElement('span')
   title.className='sensor-label';title.textContent=(c.icon||'◈')+'  '+(c.title||src?.attributes.friendly_name||'传感器')
   reading.className='reading';reading.textContent=src?.state||'—'
   unit.textContent=' '+(src?.attributes.unit_of_measurement||'');reading.append(unit);el.replaceChildren(title,reading)
   return el
 }
 function arrange(cards,selected,editing,profile){
   current=[cards,selected,editing,profile]
   if(!rail.classList.contains('split'))return
   if(!css.isConnected)root.append(css)
   bind(cards);edit=editing
   signature=sample(cards)
   for(const [id,n] of custom)if(!cards.some(c=>c.id===id)){n.remove();custom.delete(id)}
   const bottom=new Set(), previous=new Map()
   const sorted=[...cards].sort((a,b)=>Number(a.pos.endsWith('b'))-Number(b.pos.endsWith('b')))
   for(const c of sorted){
     if(c.id==='festival'){clock.toggleAttribute('data-noart',!c.show);continue}
     const n=nodes[c.id]||sensor(c)
     const src=live(c.entity)
     const hidden=!c.show||(c.only&&c.only!==profile)||(c.when==='on'&&!(src?.state==='on'||+src?.state>0))||(c.when==='bad'&&!(!src||src.state==='unavailable'||src?.state==='unknown'||+src?.state<=+c.limit))
     n.dataset.kind=c.id; n.style.touchAction=editing?'none':'auto'
     n.toggleAttribute('data-hide',!!hidden)
     n.toggleAttribute('data-selected',editing&&(selected===c.id||(selected==='festival'&&c.id==='clock')))
     n.style.opacity=c.opacity/100
     if(c.id==='alerts')continue
     if(c.id==='perf')state.cardTiming=!hidden
     const box=c.pos.startsWith('l')?left:right
     n.classList.add('studio-item')
     n.style.zoom=c.size/100
     n.style.setProperty('--accent',c.color||'#9ce6d0')
     n.toggleAttribute('data-accent',!!c.color)
     n.toggleAttribute('data-fold',!!c.fold)
     n.toggleAttribute('data-group',!!c.group)
     n.toggleAttribute('data-float',c.pos==='free')
     n.style.left=c.pos==='free'?Math.min(innerWidth-rail.offsetWidth-12,innerWidth*c.x/100)*100/c.size+'px':''
     n.style.top=c.pos==='free'?Math.min(innerHeight-Math.max(100,n.offsetHeight*c.size/100)-10,innerHeight*c.y/100)*100/c.size+'px':''
     const low=c.pos.endsWith('b')&&!bottom.has(c.pos)&&!hidden
     n.toggleAttribute('data-bottom',low)
     if(low)bottom.add(c.pos)
     const prev=previous.get(c.pos)
     const merged=!!(c.group && prev?.hasAttribute('data-group') && !hidden && c.pos!=='free')
     n.toggleAttribute('data-linked',merged)
     n.removeAttribute('data-next')
     if(merged)prev.setAttribute('data-next','')
     if(!hidden)previous.set(c.pos,n)
     box.append(n)
   }
   requestAnimationFrame(check)
 }
 function check(){
   for(const box of [left,right]){
     const height=[...box.children].filter(n=>n.offsetHeight&&!n.hasAttribute('data-float')).reduce((sum,n)=>sum+n.getBoundingClientRect().height+12,0)
     box.toggleAttribute('data-scroll',height>box.clientHeight+12)
   }
 }
 const ro=new ResizeObserver(()=>{if(current&&rail.classList.contains("split"))check()})
 for(const n of Object.values(nodes))ro.observe(n)
 const send=(name,detail)=>parent.dispatchEvent(new CustomEvent(name,{detail}))
 let drag
 root.addEventListener('pointerdown',e=>{
   const n=e.target.closest('[data-kind]')
   if(!edit||!n||n.id==='notices'||e.target.closest('button,summary'))return
   const rect=n.getBoundingClientRect()
   drag={id:n.dataset.kind,n,x:e.clientX,y:e.clientY,dx:e.clientX-rect.left,dy:e.clientY-rect.top}
   n.setPointerCapture(e.pointerId);e.preventDefault();e.stopPropagation()
 },true)
 window.addEventListener('pointermove',e=>{
   if(!drag)return
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y
   if(Math.hypot(dx,dy)<6&&!drag.moved)return
   drag.moved=true
   const zoom=parseFloat(getComputedStyle(drag.n).zoom)||1;drag.n.style.translate=dx/zoom+'px '+dy/zoom+'px'
   drag.n.style.zIndex=12
 })
 window.addEventListener('pointerup',e=>{
   if(!drag)return
   drag.n.style.translate='';drag.n.style.zIndex=''
   send('pick',{id:drag.id,...(drag.moved?{x:Math.min(100,Math.max(0,(e.clientX-drag.dx)/innerWidth*100)),y:Math.min(100,Math.max(0,(e.clientY-drag.dy)/innerHeight*100))}:{})})
   drag=null
 })
 window.addEventListener('pointercancel',()=>{if(drag){drag.n.style.translate='';drag.n.style.zIndex='';drag=null}})

 function sample(cards){
   return JSON.stringify(cards.filter(c=>c.id.startsWith('sensor-')).map(c=>{
     const s=live(c.entity)
     return [s?.state,s?.attributes?.unit_of_measurement]
   }))
 }
 const profile=state.wallDisplay?'dash':'desktop'
 // Restore the native compact view on narrow windows, including cards moved to the opposite side.
 wide.addEventListener('change',()=>{
   if(!current)return
   if(wide.matches){arrange(...current);return}
   css.remove()
   Object.keys(cardChoices).forEach(k=>delete cardChoices[k])
   for(const n of Object.values(nodes)){
     for(const k of ['zoom','opacity','left','top','touch-action'])n.style.removeProperty(k)
   }
   for(const el of custom.values())el.remove()
   right.append(...panels);panels[2].append(nodes.power)
   state.cardTiming=false
   if(!state.wallDisplay)perf.remove()
 })
 let lastCount=-1
 setInterval(()=>{
   if(current&&wide.matches&&!drag&&signature!==sample(current[0]))arrange(...current)
   if(studio&&lastCount!==ha.states.size){lastCount=ha.states.size;send('entitiesReady')}
 },1500)
 if(studio){
   const lock=document.createElement('style')
   lock.textContent='body>*:not(#ddd-climate),body>*:not(#ddd-climate) *{pointer-events:none!important}'
   document.head.append(lock)
   for(const el of document.body.children)if(el!==root.host && el.id!=='boot-loader')el.inert=true
   root.addEventListener('click',e=>{e.stopPropagation();e.preventDefault()},true)
   window.cardDemo={arrange,get entities(){
     return [...ha.states.values()].filter(s=>/^(person|weather|sensor)\./.test(s.entity_id)).map(s=>({
       id:s.entity_id,name:String(s.attributes?.friendly_name||s.entity_id),unit:s.attributes?.unit_of_measurement,
       value:String(s.state).slice(0,35)
     })).sort((a,b)=>a.name.localeCompare(b.name,'zh-CN'))
   }}
   send('readyCards')
   return
 }
 let revision=-1,busy=false
 async function refresh(){
   if(busy||document.hidden)return
   busy=true
   try{
     const res=await fetch('./api/card-profiles',{cache:'no-store'})
     if(!res.ok)return
     const item=(await res.json())[profile]
     if(item?.cards&&item.revision!==revision){
       arrange(item.cards,'',false,profile)
       revision=item.revision
     }
   }catch{ /* Keep the last working arrangement while offline. */ }
   finally{busy=false}
 }
 await refresh()
 setInterval(refresh,60000)
 document.addEventListener('visibilitychange',refresh)
 }
}
