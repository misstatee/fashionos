const env=k=>Deno.env.get(k), base=env('SUPABASE_URL'), key=env('SUPABASE_SERVICE_ROLE_KEY')
const enc=s=>new TextEncoder().encode(s)
const ok=()=>new Response('ok')
async function db(op,p){
 const r=await fetch(base+'/rest/v1/rpc/fillshion_line_worker',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({op,p})})
 if(!r.ok)throw Error('db')
 return r.json()
}
const messages={apply:'มีผู้ผลิตสมัครใหม่ รอตรวจสอบ',brief:'มีคำขอผลิตใหม่จากแบรนด์',approved:'ทีมงานตรวจโปรไฟล์แล้ว เปิดหน้าช่างเพื่อดูสถานะ',offer:'มีงานใหม่ให้พิจารณา เปิดหน้าช่างเพื่อตรวจสอบคิว',chat:'มีข้อความใหม่ กรุณาเปิดหน้าส่วนตัวเพื่ออ่าน'}
Deno.serve(async req=>{
 try{
 const token=env('LINE_CHANNEL_ACCESS_TOKEN'),secret=env('LINE_CHANNEL_SECRET'),admin=env('LINE_ADMIN_USER_ID')
 if(req.method!=='POST')return new Response(null,{status:405})
 if(!token||!secret||!/^U[a-f0-9]{32}$/.test(admin||''))return new Response('not configured',{status:503})
 const headers={Authorization:'Bearer '+token,'Content-Type':'application/json'}
 const line=(path,body,extra={})=>fetch('https://api.line.me/v2/bot/'+path,{method:body?'POST':'GET',headers:{...headers,...extra},body:JSON.stringify(body),signal:AbortSignal.timeout(7000)})
 if(new URL(req.url).pathname.endsWith('/send')){
  const worker=req.headers.get('x-worker-key')
  if(!/^[a-f0-9-]{36}$/.test(worker||''))return new Response(null,{status:403})
  const batch=await db('claim',{key:worker})
  const results=await Promise.allSettled(batch.map(async item=>{
   const staff=item.uid==='admin',to=staff?admin:item.uid
   if(!to)return item.id
   const text='Fillshion • '+messages[item.kind]+(staff?'\nhttps://fillshion.vercel.app/staff':'')
   const r=await line('message/push',{to,messages:[{type:'text',text}]},{'X-Line-Retry-Key':item.id})
   if(r.ok||(r.status===409&&r.headers.has('x-line-accepted-request-id')))return item.id
   return null
  }))
  await db('ack',{ids:results.flatMap(r=>r.status==='fulfilled'&&r.value?[r.value]:[])})
  return ok()
 }
 const sig=req.headers.get('x-line-signature')||''
 if(!/^[A-Za-z0-9+/]{43}=$/.test(sig))return new Response(null,{status:403})
 const bytes=await req.arrayBuffer()
 const mac=await crypto.subtle.importKey('raw',enc(secret),{name:'HMAC',hash:'SHA-256'},false,['verify'])
 if(!await crypto.subtle.verify('HMAC',mac,Uint8Array.from(atob(sig),c=>c.charCodeAt(0)),bytes))return new Response(null,{status:403})
 const {events,destination}=JSON.parse(new TextDecoder().decode(bytes))
 const bot=await line('info')
 if(!bot.ok)throw Error('bot')
 const info=await bot.json()
 if(info.userId!==destination && (events.length || destination))return new Response(null,{status:403})
 await db('enable',{oa:info.basicId})
 for(const e of events){
  const uid=e.source?.userId
  if(e.source?.type!=='user'||!uid)continue
  const msg=e.message?.text?.trim()||''
  if(e.type==='unfollow'||msg==='หยุดแจ้งเตือน'){await db('off',{uid});continue}
  const code=msg.match(/^Fillshion ([a-f0-9]{32})$/)?.[1]
  if(code&&await db('pair',{uid,code}))await line('message/reply',{replyToken:e.replyToken,messages:[{type:'text',text:'เปิดแจ้งเตือนแล้ว หากต้องการยกเลิก พิมพ์ หยุดแจ้งเตือน'}]})
 }
 return ok()
 }catch{return new Response('unavailable',{status:503})}
})