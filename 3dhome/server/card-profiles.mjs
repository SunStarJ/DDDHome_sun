import {readFileSync,writeFileSync,renameSync,existsSync} from 'node:fs'
import path from 'node:path'

const required=['clock','festival','weather','people','mac','server','power','perf','alerts']
const fields=new Set('id title pos icon show size opacity x y fold group entity color only when limit'.split(' '))
const between=(x,min,max)=>Number.isFinite(x)&&x>=min&&x<=max
export function validCards(cards){
  if(!Array.isArray(cards)||cards.length>48||JSON.stringify(cards).length>48000)return false
  const ids=new Set(cards.map(c=>c?.id))
  if(ids.size!==cards.length||required.some(id=>!ids.has(id)))return false
  return cards.every(c=>{
    if(!c||Object.keys(c).some(k=>!fields.has(k)))return false
    const custom=/^sensor-[a-z0-9-]{1,64}$/.test(c.id)
    if(typeof c.id!=='string'||(!required.includes(c.id)&&!custom))return false
    if(![c.title,c.icon,c.entity??'',c.color??''].every(s=>typeof s==='string'&&s.length<300)||c.icon.length>12||c.title.length>90)return false
    if(typeof c.show!=='boolean'||['fold','group'].some(k=>k in c&&typeof c[k]!=='boolean'))return false
    if(!between(c.size,75,100)||!between(c.opacity,25,100)||!between(c.x,0,100)||!between(c.y,0,100))return false
    if(c.color&&!/^#[a-f0-9]{6}$/i.test(c.color))return false
    if(!['desktop','dash',''].includes(c.only??'')||!['on','bad',''].includes(c.when??'')||('limit' in c&&!Number.isFinite(c.limit)))return false
    if(c.id==='festival'?c.pos!=='linked':c.id==='alerts'?c.pos!=='top':!['lt','lb','rt','rb','free'].includes(c.pos))return false
    const domain=c.id==='people'?'person':c.id==='weather'?'weather':'sensor'
    return !c.entity?!custom:c.entity.startsWith(domain+'.')&&/^[a-z]+\.[a-z0-9_]+$/.test(c.entity)
  })
}

// Separate from the floor plan and its history. One writer in the add-on process.
export function cardProfiles(dir){
  const file=path.join(dir,'card-profiles.json')
  const read=()=>existsSync(file)?JSON.parse(readFileSync(file,'utf8')):{}
  return (user,display,patch,revision)=>{
    const db=read(), desktop='desktop-'+user
    const snapshot=()=>Object.fromEntries((display?['dash']:['desktop','dash']).map(name=>{
      const item=db[name==='dash'?name:desktop]
      return [name,item??{revision:0,cards:null}]
    }))
    if(patch===undefined)return [200,snapshot()]
    const {profile,cards}=patch
    if(display)return [403,{error:'Read only'}]
    if(!['desktop','dash'].includes(profile)||!validCards(cards))return [400,{error:'Invalid cards'}]
    if(revision===null)return [428,{error:'Missing revision'}]
    if(snapshot()[profile].revision!==revision)return [409,snapshot()]
    const item={revision:revision+1,cards}
    db[profile==='desktop'?desktop:profile]=item
    writeFileSync(file+'.tmp',JSON.stringify(db),{mode:0o600})
    renameSync(file+'.tmp',file)
    return [200,item]
  }
}
