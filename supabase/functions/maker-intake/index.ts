// Originals never leave the private bucket except through an active staff session.
const base=Deno.env.get('SUPABASE_URL')!
const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const bucket='maker-originals'
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'apikey,content-type','Cache-Control':'no-store'}
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:cors})
const storage=(path:string,method='GET',body?:BodyInit,mime='application/json')=>fetch(base+'/storage/v1/'+path,{method,body,headers:{Authorization:'Bearer '+key,apikey:key,'Content-Type':mime}})
async function ensurePrivate(){
 let check=await storage('bucket/'+bucket)
 if(!check.ok){
  await storage('bucket','POST',JSON.stringify({id:bucket,name:bucket,public:false,file_size_limit:32000,allowed_mime_types:['image/jpeg']}))
  check=await storage('bucket/'+bucket)
 }
 if(!check.ok||(await check.json()).public!==false)throw Error()
}
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers:cors})
 if(req.method!=='POST'||Number(req.headers.get('content-length'))>66000)return reply({},400)
 try{
  const {p}=await req.json()
  const gateway=req.headers.get('x-staff-gateway')
  const rpc=async(name:string,p:unknown)=>{
   const r=await fetch(base+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:Deno.env.get('SUPABASE_ANON_KEY')!,'Content-Type':'application/json',...(gateway?{'x-staff-gateway':gateway}:{})},body:JSON.stringify({p})})
   if(!r.ok)throw Error()
   return r.json()
  }
  if(gateway){
   const result=await rpc('fillshion_staff_gateway',{op:'supplier',sid:p.sid,ticket:p.ticket,page:0,term:''})
   const row=result.rows?.[0]
   if(!result.ok||!row?.detail||row.id!==p.ticket||!row.detail.ready?.stored)return reply({},403)
   const file=await storage('object/authenticated/'+bucket+'/'+row.id+'.jpg')
   if(!file.ok)return reply({},404)
   return reply({photo:'data:image/jpeg;base64,'+btoa(String.fromCharCode(...new Uint8Array(await file.arrayBuffer())))})
  }
  if(!['public','staff','nda','none','later'].includes(p.visibility)||!['open','limited','advance','full','stopped'].includes(p.queue_state))return reply({},400)
  let bytes:Uint8Array|undefined
  if(p.photo){
   if(!['public','staff'].includes(p.visibility)||typeof p.photo!=='string'||p.photo.length>41000||!/^data:image\/jpeg;base64,\/9j\//.test(p.photo))return reply({},400)
   bytes=Uint8Array.from(atob(p.photo.slice(23)),c=>c.charCodeAt(0))
   if(bytes.at(-2)!==255||bytes.at(-1)!==217)return reply({},400)
   await ensurePrivate()
  }
  const result=await rpc('fillshion_maker_join_v1',{...p,photo:'',stored:!!bytes,photo_listing:!!bytes&&p.visibility==='public'&&p.listing===true})
  if(bytes){
   try{
    const saved=await storage('object/'+bucket+'/'+result.id+'.jpg','POST',bytes,'image/jpeg')
    if(!saved.ok)throw Error()
   }catch{result.photo_failed=true}
  }
  return reply(result)
 }catch{return reply({},400)}
})
