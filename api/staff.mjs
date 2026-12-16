import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { isIP, SocketAddress } from 'node:net'
import { dashboard, login } from '../server/staff-view.mjs'

const cookieName = '__Host-fillshion-staff'
const absent = 'ยังไม่เปิดให้เข้าระบบ กรุณาติดต่อเจ้าของเว็บไซต์'
const unavailable = 'ไม่สามารถตรวจสอบสิทธิ์ได้ในขณะนี้ กรุณาลองใหม่'
const digest = value => createHash('sha256').update(value, 'utf8').digest()
const token = () => randomBytes(32).toString('hex')

function cookie(res, value = '') {
  res.setHeader('Set-Cookie', cookieName+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+(value ? 1800 : 0))
}
function sessionCookie(req) {
  return (req.headers.cookie || '').split(';').map(v=>v.trim()).find(v=>v.startsWith(cookieName+'='))?.slice(cookieName.length+1)
}
function ipBucket(req) {
  // Vercel supplies the trusted client address. Don't use arbitrary client-provided forwarding chains.
  const address = (req.headers['x-vercel-forwarded-for'] || req.headers['x-real-ip'] || '').split(',')[0].trim()
  if(isIP(address)===4)return address
  if(isIP(address)===6){
    const normalized = new SocketAddress({address, family:'ipv6'}).address
    if(normalized.startsWith('::ffff:'))return normalized.slice(7)
    const [left,right] = normalized.split('::')
    const a=left?left.split(':'):[], b=right?right.split(':'):[]
    return [...a,...Array(8-a.length-b.length).fill('0'),...b].slice(0,4).join(':')+'/64'
  }
  return 'unknown'
}

async function gateway(p, env, fn='fillshion_staff_gateway') {
  const endpoint = new URL('/rest/v1/rpc/'+fn,env.SUPABASE_URL)
  if(endpoint.protocol!=='https:' || !endpoint.hostname.endsWith('.supabase.co'))throw Error()
  const r = await fetch(endpoint, {
    method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000),
    headers:{'Content-Type':'application/json',apikey:env.SUPABASE_PUBLISHABLE_KEY,
      'x-staff-gateway':env.STAFF_GATEWAY_TOKEN},
    body:JSON.stringify({p})
  })
  if(!r.ok)throw Error()
  const result=await r.json()
  if(typeof result?.ok!=='boolean')throw Error()
  return result
}

export default async function staff(req,res) {
  const env=process.env
  const nonce=randomBytes(18).toString('base64')
  res.setHeader('Cache-Control','private, no-store, max-age=0')
  res.setHeader('Vercel-CDN-Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('X-Frame-Options','DENY')
  res.setHeader('Referrer-Policy','same-origin')
  res.setHeader('X-Robots-Tag','noindex, nofollow')
  res.setHeader('Content-Security-Policy',[
    "default-src 'none'","base-uri 'none'","frame-ancestors 'none'","form-action 'self'",
    "connect-src 'self'","img-src 'self' data:","script-src 'nonce-"+nonce+"'","style-src 'nonce-"+nonce+"'"
  ].join('; '))
  const send=(status,body='',type='text/html')=>{
    res.statusCode=status
    res.setHeader('Content-Type',type+'; charset=utf-8')
    res.end(body)
  }
  const redirect=()=>{res.setHeader('Location','/staff');return send(303)}
  const method=req.method
  const isJson=method==='POST' && req.headers['content-type']?.split(';')[0].trim()==='application/json'
  const deny=status=>send(status,'{}','application/json')
  try{
    if(!['GET','POST'].includes(method))return deny(405)
    const origin='https://'+req.headers.host
    // A prior build must not continue accepting its old code on a Vercel deployment URL.
    if(env.VERCEL_ENV==='production' && origin!==env.SITE_URL)return deny(403)
    if(method==='POST' && (req.headers.origin!==origin ||
        (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site']!=='same-origin')))return deny(403)
    const code=env.STAFF_ACCESS_CODE
    if(!code?.trim() || !/^[a-f0-9]{64}$/.test(env.STAFF_GATEWAY_TOKEN||'') ||
       !env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY){
      cookie(res)
      return isJson?deny(503):send(method==='GET'?200:503,login(nonce,absent,true))
    }
    const mac=(...values)=>createHmac('sha256',env.STAFF_GATEWAY_TOKEN).update(JSON.stringify(values)).digest('hex')
    const sessionId=value=>mac('session',origin,env.VERCEL_DEPLOYMENT_ID||'',code,value)
    const raw=sessionCookie(req)
    const sid=raw && /^[0-9a-f]{64}$/.test(raw) ? sessionId(raw) : null

    if(method==='GET'){
      if(sid){
        const current=await gateway({op:'session',sid},env)
        if(current.ok && Number.isInteger(current.ttl) && current.ttl>0 && current.ttl<=1800)
          return send(200,dashboard(nonce,current.ttl))
      }
      if(raw)cookie(res)
      return send(200,login(nonce))
    }
    const previewUpload=isJson && sid && req.body?.match?.op==='maker_save'
    if(Number(req.headers['content-length'])>(previewUpload?40960:8192))return deny(413)
    if(isJson){
      if(!sid)return deny(401)
      if(req.body?.match){
        const {op,app,job,offer,maker,ready,p}=req.body.match
        const talk=['inbox','thread','note','page'].includes(op)
        if(!talk&&!['maker','maker_save','jobs','link','assign','notfound'].includes(op))return deny(400)
        const result=await gateway({op,app,job,offer,maker,ready,p,sid},env,talk?'fillshion_maker_gateway_v1':'fillshion_match_gateway_v1')
        if(!result.ok){cookie(res);return deny(401)}
        return send(200,JSON.stringify(result.data??null),'application/json')
      }
      const {source,ticket,term,page}=req.body||{}
      if(!['supplier','match'].includes(source) || typeof term!=='string'||term.length>120||
         !Number.isInteger(page)||page<0||page>100000||
         (ticket!==null && (typeof ticket!=='string'||!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(ticket))))return deny(400)
      const data=await gateway({op:source,sid,ticket,term,page},env)
      if(!data.ok){cookie(res);return deny(401)}
      if(!Array.isArray(data.rows))throw Error()
      if(source==='supplier' && ticket && data.rows[0]?.detail?.ready?.stored===true){
        const file=await fetch(new URL('/functions/v1/maker-intake',env.SUPABASE_URL),{
          method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000),
          headers:{apikey:env.SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json','x-staff-gateway':env.STAFF_GATEWAY_TOKEN},
          body:JSON.stringify({p:{sid,ticket}})
        })
        if(file.ok)data.rows[0].detail.photo=(await file.json()).photo
        else data.rows[0].detail.photoMissing=true
      }
      return send(200,JSON.stringify(data.rows),'application/json')
    }
    if(req.headers['content-type']?.split(';')[0].trim()!=='application/x-www-form-urlencoded')return deny(415)
    const body=typeof req.body==='string'?Object.fromEntries(new URLSearchParams(req.body)):req.body
    if(body?.action==='logout'){
      cookie(res)
      if(sid)await gateway({op:'logout',sid},env)
      return redirect()
    }
    if(body?.action!=='login'||typeof body.password!=='string'||Buffer.byteLength(body.password)>4096)return deny(400)
    // Compare fixed-size digests locally; no password, digest, or raw cookie goes to Supabase.
    const valid=timingSafeEqual(digest(body.password),digest(code))
    const value=token()
    const result=await gateway({op:'login',ip:mac('ip',ipBucket(req)),valid,sid:sessionId(value),previous:sid},env)
    if(!result.ok || !valid){
      if(result.retry>0){
        res.setHeader('Retry-After',String(Math.ceil(result.retry)))
        return send(429,login(nonce,'ลองหลายครั้งเกินไป กรุณาลองใหม่ใน '+Math.ceil(result.retry/60)+' นาที'))
      }
      return send(401,login(nonce,'รหัสผ่านไม่ถูกต้อง กรุณาลองใหม่'))
    }
    cookie(res,value)
    return redirect()
  }catch{
    // Never log request bodies, environment values or upstream errors.
    return isJson?deny(503):send(503,login(nonce,unavailable,true))
  }
}
