import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { runInNewContext } from 'node:vm'
const source=stripTypeScriptTypes(readFileSync('supabase/functions/maker-intake/index.ts','utf8'))
for (const visibility of ['public','none','nda','staff','later']) {
 test('intake with simulated storage and RPCs / '+visibility, async()=>{
  const file=['staff','public'].includes(visibility)
  let handler, data, image
  const photo='data:image/jpeg;base64,/9j/2Q=='
  const fetch=async (url,options)=>{
   if(url.endsWith('/bucket/maker-originals'))return Response.json({public:false})
   if(url.endsWith('/fillshion_maker_join_v1')){
    data=JSON.parse(options.body).p
    return Response.json({id:'sample'})
   }
   if(url.endsWith('/fillshion_staff_gateway')){
    const {sid}=JSON.parse(options.body).p
    return Response.json({ok:sid==='valid',rows:[{id:'sample',detail:{ready:data}}]})
   }
   assert.ok(url.endsWith('/maker-originals/sample.jpg'))
   assert.equal(options.headers.Authorization,'Bearer SUPABASE_SERVICE_ROLE_KEY')
   if(options.method==='POST')image=options.body
   else assert.ok(url.includes('/object/authenticated/'))
   return new Response(image)
  }
  runInNewContext(source,{Deno:{env:{get:k=>k},serve:f=>handler=f},fetch,Response,atob,btoa})
  const call=(p,staff=false)=>handler(new Request('https://example.org',{method:'POST',headers:staff?{'x-staff-gateway':'test'}:{},body:JSON.stringify({p})}))
  const p={visibility,listing:true,queue_state:visibility==='later'?'full':'open'}
  if(!file)assert.equal((await call({...p,photo})).status,400)
  const res=await call({...p,photo:file?photo:''})
  assert.equal(res.status,200)
  assert.equal(data.photo,'')
  assert.equal(data.stored,file)
  assert.equal(data.photo_listing,visibility==='public')
  assert.equal(!!image,file)
  assert.equal((await call({ticket:'sample',sid:'invalid'},true)).status,403)
  if(file)assert.equal((await (await call({ticket:'sample',sid:'valid'},true)).json()).photo,photo)
 })
}
