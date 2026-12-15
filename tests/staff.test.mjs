import test from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import staff from '../api/staff.mjs'

const random = () => randomBytes(32).toString('hex')
const host = 'example.invalid'
const origin = 'https://'+host
const form = password => ({action:'login',password})
const list = {source:'supplier',term:'',page:0,ticket:null}

test('staff access is server only; sessions are revocable and code-bound',async t=>{
  const code = random(), secret = random()
  const original = process.env
  process.env = {VERCEL_ENV:'production',STAFF_GATEWAY_TOKEN:secret,SUPABASE_URL:'https://test.supabase.co',
    SUPABASE_PUBLISHABLE_KEY:random(),SITE_URL:origin}
  t.after(()=>{process.env=original})
  const live=new Set()
  let blocked=false
  const gateway=t.mock.method(globalThis,'fetch',async (url,opts)=>{
    assert(!opts.body.includes(code))
    const {p}=JSON.parse(opts.body)
    if(blocked)return Response.json({ok:false,retry:900})
    if(p.op==='login'&&p.valid){live.delete(p.previous);live.add(p.sid)}
    if(p.op==='logout')live.delete(p.sid)
    return Response.json({ok:live.has(p.sid),ttl:900,rows:[]})
  })
  async function send(body,cookie='',headers={}) {
    const request={method:body?'POST':'GET',body,headers:{
      origin,host,cookie,'content-type':body?.source?'application/json':'application/x-www-form-urlencoded',...headers}}
    const res={headers:{},setHeader(k,v){this.headers[k]=v},end(s){this.body=s}}
    await staff(request,res)
    assert.match(res.headers['Cache-Control'],/no-store/)
    assert(!JSON.stringify(res).includes(code))
    assert(!JSON.stringify(res).includes(secret))
    return res
  }
  assert.equal((await send(form(code))).statusCode,503)
  process.env.STAFF_ACCESS_CODE='  '
  assert.equal((await send(form('  '))).statusCode,503)
  assert.equal((await send(list)).statusCode,503)
  process.env.STAFF_ACCESS_CODE=code
  assert.equal((await send(form(code),'',{origin:'https://other.invalid'})).statusCode,403)
  assert.equal((await send(form(code),'',{host:'old.example.invalid'})).statusCode,403)
  assert.equal((await send(list)).statusCode,401)
  assert.doesNotMatch((await send()).body,/<script|id=inbox/)
  assert.equal(gateway.mock.callCount(),0)
  assert.equal((await send(form(random()))).statusCode,401)
  blocked=true
  const limit=await send(form(code))
  assert.equal(limit.statusCode,429)
  assert.equal(limit.headers['Retry-After'],'900')
  assert(!limit.headers['Set-Cookie'])
  blocked=false
  const login=await send(form(code))
  assert.equal(login.statusCode,303)
  const cookie=login.headers['Set-Cookie']
  assert.match(cookie,/^__Host-fillshion-staff=[a-f0-9]{64}; Path=\/; HttpOnly; Secure; SameSite=Strict; Max-Age=1800$/)
  const sid=cookie.split(';')[0]
  assert.match((await send(null,sid)).body,/id=inbox/)
  assert.equal((await send(list,sid)).statusCode,200)
  assert(!JSON.stringify([...live]).includes(sid.split('=')[1]))
  process.env.STAFF_ACCESS_CODE=random()
  assert.equal((await send(list,sid)).statusCode,401)
  delete process.env.STAFF_ACCESS_CODE
  assert.equal((await send(list,sid)).statusCode,503)
  process.env.STAFF_ACCESS_CODE=code
  const logout=await send({action:'logout'},sid)
  assert.match(logout.headers['Set-Cookie'],/Max-Age=0/)
  assert.equal((await send(list,sid)).statusCode,401)
  assert.equal(live.size,0)
  gateway.mock.mockImplementation(async()=>{throw Error()})
  assert.equal((await send(form(code))).statusCode,503)
})
