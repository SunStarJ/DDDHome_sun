import test from 'node:test'
import assert from 'node:assert/strict'
import {testApplication} from './server-test-helpers.mjs'

test('card profiles are separate, protected by revision and read only for dash',async t=>{
 const {base}=await testApplication(t,{addonIngress:true,peerAddress:()=>'172.30.32.2',displayUserId:'display'})
 const headers=id=>({'x-remote-user-id':id,'x-remote-user-groups':id==='display'?'system-users':'system-admin'})
 for (const h of [{}, {...headers('display'), 'x-remote-user-id':'unlisted'}]) {
   assert.equal((await fetch(base+'/api/card-profiles',{headers:h})).status,403)
 }
 const get=id=>fetch(base+'/api/card-profiles',{headers:headers(id)}).then(r=>r.json())
 const cards=['clock','festival','weather','people','mac','server','power','perf','alerts'].map(id=>({
   id,title:id,icon:'◷',size:100,opacity:100,x:5,y:33,show:true,pos:id==='alerts'?'top':id==='festival'?'linked':'lt'
 }))
 const put=(id,profile,revision)=>fetch(base+'/api/card-profiles',{method:'PUT',headers:{...headers(id),'Content-Type':'application/json','If-Match':String(revision)},body:JSON.stringify({profile,cards})})
 assert.equal((await get('admin')).desktop.revision,0)
 assert.equal((await put('admin','desktop',0)).status,200)
 assert.equal((await put('admin','dash',0)).status,200)
 assert.equal((await put('admin','dash',0)).status,409)
 assert.equal((await put('display','dash',1)).status,403)
 assert.equal((await get('other')).desktop.revision,0)
 const view=await get('display')
 assert.equal(view.desktop,undefined)
 assert.deepEqual(view.dash.cards,cards)
 cards[0].color='url(bad)'
 assert.equal((await put('admin','dash',1)).status,400)
 assert.equal((await get('display')).dash.revision,1)
 assert.equal((await fetch(base+'/cards.html',{headers:headers('display')})).status,403)
})
