const $=s=>document.querySelector(s), frame=$('iframe'), list=$('article')
const zones={lt:'左上',lb:'左下',rt:'右上',rb:'右下',free:'自由定位',top:'顶部',linked:'跟随时钟'}
const defs=[
 ['clock','北京时间','lt','◷'],['festival','节日装饰','linked','✿'],['weather','室外天气','lb','☼'],
 ['perf','渲染监测','lb','⌁'],['people','家庭成员','rt','♙'],['mac','设备状态','rb','▣'],
 ['server','家庭基础设施','rb','▤'],['power','国家电网','rb','ϟ'],['alerts','设备提醒','top','♧']
]
const defaults=profile=>defs.map(([id,title,pos,icon])=>({id,title,pos,icon,show:id!=='perf'||profile==='dash',opacity:100,size:100,x:5,y:33}))
let cards,api,selected='clock',editing=true,tab='all',history=[],profiles={},profile='desktop',saved=''
const copy=v=>JSON.parse(JSON.stringify(v))
const dirty=()=>JSON.stringify(cards)!==saved
const selectedCard=()=>cards.find(c=>c.id===selected)
const custom=c=>c.id.startsWith('sensor-')
function resize(){
 const [w,h]=$('#size').value.split(' × ').map(Number),stage=$('#stage')
 const H=stage.clientHeight-(innerWidth<=720?42:56)
 const scale=Math.min((stage.clientWidth-(editing?32:6))/w,(H-10)/h)
 Object.assign(frame.style,{width:w+'px',height:h+'px',transform:'scale('+scale+')'})
 Object.assign($('#screen').style,{width:scale*w+'px',height:scale*h+'px',left:(stage.clientWidth-w*scale)/2+'px',top:(H-h*scale)/2+'px'})
}
new ResizeObserver(resize).observe($('#stage'));$('#size').onchange=resize
function load(){
 cards=copy(profiles[profile]?.cards||defaults(profile))
 saved=JSON.stringify(cards);history=[];selected='clock';tab='all';draw()
}
function preview(){
 api.arrange(cards,selected,editing,profile)
 $('#status').textContent=dirty()?'有未保存的调整':profiles[profile]?.cards?'已保存到服务器':'默认模板'
 $('#save').disabled=!dirty();$('#undo').disabled=!history.length
 const warn=cards.some(c=>c.show&&c.pos==='free'&&c.x>7&&c.x<73)
 $('#hint').classList.toggle('warn',warn)
 $('#hint').textContent=warn?'自由定位可能遮挡户型，可在设置中改回四角':editing?'拖动卡片可自由定位，点击卡片可调整样式':'实时数据 · 禁止设备控制'
}
function change(fn,redraw=true){
 history.push(copy(cards));if(history.length>50)history.shift()
 fn();if(redraw)draw();else preview()
}
function el(tag,text,parent,cls){
 const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;parent.append(n);return n
}
function button(parent,text,fn,cls){
 const n=el('button',text,parent,cls);n.onclick=e=>{e.stopPropagation();fn()};return n
}
function pick(id){selected=id;tab='edit';draw();list.scrollTop=0}
function draw(){
 if(!api)return
 if(!selectedCard())selected='clock'
 const y=list.scrollTop;list.replaceChildren()
 $('#all').classList.toggle('active',tab==='all');$('#edit').classList.toggle('active',tab==='edit')
 if(tab==='all'){
   for(const [pos,label] of Object.entries(zones)){
     const group=cards.filter(c=>c.pos===pos)
     if(!group.length)continue
     el('h4',label,list)
     group.forEach((c,i)=>{
       const row=el('div',null,list,'row'+(selected===c.id?' chosen':''))
       row.tabIndex=0;row.onclick=()=>pick(c.id);row.onkeydown=e=>{if(e.key==='Enter'&&e.target===row)pick(c.id)}
       el('i',c.icon,row);el('span',c.title,row,'spacer')
       if(group.length>1)for(const [dir,glyph] of [[-1,'↑'],[1,'↓']]){
         const other=group[i+dir]
         const b=button(row,glyph,()=>change(()=>{
           const x=cards.indexOf(c),y=cards.indexOf(other);cards[x]=other;cards[y]=c
         }));b.disabled=!other;b.title=dir<0?'上移':'下移'
       }
       const tog=button(row,'',()=>change(()=>c.show=!c.show),'switch')
       tog.setAttribute('role','switch');tog.setAttribute('aria-checked',c.show);tog.setAttribute('aria-label',c.title)
       button(row,'›',()=>pick(c.id)).title='设置'
     })
   }
   el('p','点击卡片名称进入设置。桌面与 dash 大屏独立保存，恢复模板后需保存才会生效。',list)
   list.scrollTop=y
 }else settings(selectedCard())
 preview()
}
function settings(c){
 const label=(s,cls)=>el('label',s,list,cls)
 function check(key,title){
   const n=el('input',null,label(title,'between'));n.type='checkbox';n.checked=!!c[key];n.onchange=()=>change(()=>c[key]=n.checked,false)
 }
 function choose(key,title,options){
   const n=el('select',null,label(title))
   for(const [v,t] of Object.entries(options))n.add(new Option(t,v))
   n.value=c[key]||'';n.onchange=()=>change(()=>{
     if(key==='entity'&&custom(c)){
       const prev=api.entities.find(s=>s.id===c.entity),next=api.entities.find(s=>s.id===n.value)
       if(next&&(!c.title||c.title===prev?.name.slice(0,22)))c.title=next.name.slice(0,22)
     }
     c[key]=n.value
   })
   return n
 }
 function slider(key,title,min,max){
   const l=label(''),t=el('span',title+'  '+Math.round(c[key])+'%',l),n=el('input',null,l);n.type='range';n.min=min;n.max=max;n.value=c[key]
   let start
   n.oninput=()=>{if(!start){start=copy(cards);history.push(start)}c[key]=+n.value;t.textContent=title+'  '+n.value+'%';preview()}
   n.onchange=()=>start=null
 }
 el('h2',c.icon+'  '+c.title,list)
 check('show','显示卡片')
 if(c.id==='festival'){el('p','装饰随北京时间自动切换，和时钟一起移动。普通日期不显示。',list);return}
 if(c.id==='alerts'){slider('opacity','不透明度',25,100);el('p','提醒固定在顶部，有异常时才显示。',list);return}
 choose('pos','停靠位置',Object.fromEntries(Object.entries(zones).slice(0,5)))
 if(c.pos==='free'){slider('x','水平位置',0,80);slider('y','垂直位置',0,85)}
 if(custom(c)){
   const n=el('input',null,label('显示名称'));n.value=c.title;n.maxLength=22
   n.oninput=()=>change(()=>c.title=n.value,false)
   choose('icon','图标',Object.fromEntries(['◈','⌁','ϟ','☼','◌','♧','◷','✦'].map(x=>[x,x])))
 }
 const rule=custom(c)?s=>s.id.startsWith('sensor.'):{weather:s=>s.id.startsWith('weather.'),people:s=>s.id.startsWith('person.'),mac:s=>s.unit==='W',server:s=>s.unit==='%'&&/cpu|处理器/i.test(s.name+s.id)}[c.id]
 if(rule){
   const sources=api.entities.filter(rule)
  const choices=sources.map(s=>[s.id,s.name+' · '+s.value+(s.unit||'')])
  if(c.entity&&!sources.some(s=>s.id===c.entity))choices.unshift([c.entity,'未连接 · '+c.entity])
   if(!custom(c))choices.unshift(['','自动 · 当前模板'])
   const search=choices.length>12?el('input',null,label('查找实体')):null
   const selector=choose('entity',({weather:'天气首选源',server:'CPU 传感器',mac:'功率传感器',people:'显示成员'})[c.id]||'传感器',Object.fromEntries(choices))
   if(search){
     search.placeholder='输入名称或实体 ID'
     search.oninput=()=>{
       const term=search.value.toLowerCase().trim()
       selector.replaceChildren()
       for(const [v,t] of choices)if(!v||v===c.entity||(v+' '+t).toLowerCase().includes(term))selector.add(new Option(t,v))
       selector.value=c.entity||''
     }
   }
   if(c.entity)el('p',c.entity,list).style.overflowWrap='anywhere'
 }
 if(c.id==='power')el('p','沿用已确认的户号尾号 1988。',list)
 if(c.id==='perf')el('p','此处测量当前浏览器的渲染开销，非 Fold3 真机读数。',list)
 slider('size','卡片大小',75,100);slider('opacity','不透明度',25,100)
 {
   const l=label('强调色','between'),n=el('input',null,l);n.type='color';n.value=c.color||'#93e1c7';n.oninput=()=>change(()=>c.color=n.value,false)
   button(l,'默认',()=>change(()=>delete c.color))
 }
 if(c.pos!=='free'){check('group','合并相邻卡片');el('p','同一位置的相邻卡片都启用后，会共用一块底色。',list)}
 if(!['clock','power'].includes(c.id))check('fold','收起内容')
 choose('only','显示终端',{'':'当前配置内始终显示',desktop:'仅桌面',dash:'仅 dash 大屏'})
 if(custom(c)){
   choose('when','显示条件',{'':'始终显示',on:'数值大于 0',bad:'不可用或低于指定值（含）'})
   if(c.when==='bad'){
     const n=el('input',null,label('数值上限'));n.type='number';n.value=c.limit??0;n.onchange=()=>change(()=>c.limit=+n.value)
   }
   button(list,'移除此卡片',()=>change(()=>{cards=cards.filter(x=>x!==c);tab='all'}),'danger')
 }else button(list,'还原此卡片',()=>change(()=>Object.assign(c,{color:'',fold:false,group:false,only:'',entity:''},defaults(profile).find(d=>d.id===c.id))))
}
$('#all').onclick=()=>{tab='all';draw()}
$('#edit').onclick=()=>pick(selected)
$('#add').onclick=()=>{
 if(!api||cards.length>=48)return
 const sensors=api.entities.filter(s=>s.id.startsWith('sensor.'))
 const first=sensors.find(s=>/tds|净水水质/i.test(s.name+s.id))||sensors[0]
 if(!first){$('#status').textContent='等待 HA 传感器连接';return}
 change(()=>{
   selected='sensor-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9)
   cards.push({id:selected,title:first.name.slice(0,22),entity:first.id,icon:'◈',pos:'lt',size:100,opacity:100,x:5,y:35,limit:10,show:true})
   tab='edit'
 });list.scrollTop=0
}
$('#reset').onclick=()=>{if(api)change(()=>{cards=defaults(profile);tab='all';selected='clock'})}
$('#undo').onclick=()=>{cards=history.pop();draw()}
$('#profile').onchange=e=>{
 if(!api||dirty()&&!confirm('切换后放弃本次未保存的更改？')){e.target.value=profile;return}
 profile=e.target.value;load()
}
$('#save').onclick=async()=>{
 const data=copy(cards),target=profile
 try{
   const r=await fetch('./api/card-profiles',{method:'PUT',headers:{'Content-Type':'application/json','If-Match':String(profiles[target].revision)},body:JSON.stringify({profile:target,cards:data})})
   if(r.status===409){
     const latest=await r.json()
     $('#status').textContent='版本冲突，已停止保存'
     if(confirm('布局已被其他页面更新。放弃当前草稿并查看最新布局？')){profiles=latest;load()}
     return
   }
   if(!r.ok)throw Error()
   profiles[target]=await r.json();if(profile===target){saved=JSON.stringify(data);preview()}
 }catch{$('#status').textContent='保存失败，草稿已保留'}
}
$('#preview').onclick=()=>{
 if(!api)return
 editing=!editing;document.body.classList.toggle('full',!editing);$('#preview').textContent=editing?'预览':'返回编辑';preview()
}
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!editing)$('#preview').click()})
window.addEventListener('beforeunload',e=>{if(api&&dirty()){e.preventDefault();e.returnValue=''}})
window.addEventListener('pick',({detail:d})=>{
 const c=cards.find(c=>c.id===d.id);if(!c)return
 if(d.x!=null)change(()=>{c.pos='free';c.x=d.x;c.y=d.y},false)
 pick(c.id)
})
async function init(){
 try{
   const r=await fetch('./api/card-profiles')
   if(!r.ok)throw Error()
   profiles=await r.json()
 }catch{$('#status').textContent='无法读取布局，请刷新重试';return}
 api=frame.contentWindow.cardDemo;load()
}
if(frame.contentWindow.cardDemo)init();else window.addEventListener('readyCards',init)
window.addEventListener('entitiesReady',()=>{if(api&&tab==='edit'&&!list.contains(document.activeElement))draw()})
setTimeout(()=>{if(!api)$('#status').textContent='预览未就绪，请检查户型和连接'},18000)
