import assert from 'node:assert/strict'
import {createHmac} from 'node:crypto'
let handle,ops=[]
globalThis.Deno={env:{get:k=>k==='LINE_ADMIN_USER_ID'?'U'+'0'.repeat(32):'mock'},serve:f=>handle=f}
globalThis.fetch=async (url,o)=>{
 const body=o.body&&JSON.parse(o.body)
 if(body?.op){ops.push(body.op);return Response.json(body.op==='claim'?[{id:'id',kind:'apply',uid:'admin'}]:true)}
 if(url.endsWith('/info'))return Response.json({basicId:'@demo',userId:'bot'})
 if(url.endsWith('/push')){assert.equal(o.headers['X-Line-Retry-Key'],'id');assert.ok(body.messages[0].text.includes('/staff'));ops.push('push')}
 return Response.json({})
}
await import('../supabase/functions/fillshion-line/index.js')
const body=JSON.stringify({destination:'bot',events:[{source:{type:'user',userId:'u'},message:{text:'Fillshion '+'a'.repeat(32)}}]})
const send=(path,headers)=>handle(new Request('https://example.com/'+path,{method:'POST',body,headers}))
assert.equal((await send('',{})).status,403)
assert.equal((await send('',{'x-line-signature':createHmac('sha256','mock').update(body).digest('base64')})).status,200)
assert.equal((await send('send',{})).status,403)
assert.equal((await send('send',{'x-worker-key':'a'.repeat(36)})).status,200)
assert.deepEqual(ops,['enable','pair','claim','push','ack'])
console.log('PASS')