const $=id=>document.getElementById(id), val=id=>$(id).value.trim(), show=(id,v)=>$(id).textContent=typeof v==='string'?v:JSON.stringify(v,null,2)
let token='',list=[],reviewed=''
const labels='ชื่อร้าน|ประเภทผู้ผลิต|ชื่อผู้ติดต่อ|โทรศัพท์|อีเมล|LINE|จังหวัด|อำเภอ|ตำบล|ส่งต่างจังหวัด|สินค้า|ทำเอง|ส่งต่อ|ขั้นต่ำต่อแบบ|ผลิตต่อวัน|ผลิตต่อเดือน|จำนวนช่าง|เครื่องจักร|ราคาเริ่มต้น|ค่าตัวอย่าง|เวลาทำตัวอย่าง|เวลาผลิต|คิวว่าง|งานด่วน|ปีประสบการณ์|ผลงาน|คำแนะนำตัว'.split('|')
let kit,names
async function teamTools(){
 const current=token
 const res=await fetch('/api/team',{headers:{Authorization:'Bearer '+current},cache:'no-store'})
 if(!res.ok)return
 const data=await res.json()
 if(!current||token!==current||kit)return
 kit=data.kit
 $('team').innerHTML=data.markup
 names=Object.keys(kit.fields).slice(0,27)
for(const t of kit.checks){
 const label=document.createElement('label'),c=document.createElement('input')
 c.type='checkbox';label.append(c,' '+t);$('checks').append(label)
}
$('preview').onclick=run(parse)
for(const id of ['invite','promptBtn','confirmText'])$(id).onclick=run(async()=>{
 const text=id==='invite'?kit.invite:id==='promptBtn'?kit.prompt+'\nส่งแหล่งที่มาแยกเป็น JSON ใช้ชื่อช่องตามหัวข้อ 7 และค่าเช่น [ข้อความ]':'พี่คะ รบกวนตรวจร่างนี้และแจ้งแก้ไขได้เลยค่ะ\n'+parse().summary+'\nหากถูกต้อง กรุณาตอบว่า “ยืนยันข้อมูล และยินยอมให้ {{brand}} เผยแพร่ข้อมูลธุรกิจนี้หลังตรวจสอบ” ใช้รหัสแทนชื่อร้าน ข้อมูลติดต่อและตำบลต้องขออนุญาตแยกก่อนเปิดให้คู่ที่มีสิทธิ์ ถอนได้ทุกเมื่อค่ะ'
 await navigator.clipboard.writeText(text);show('msg','คัดลอกแล้ว')
})
$('owner').oninput=reset
 bindActions($('team'))
}
function parse(){
 show('summary','')
 const d=JSON.parse(val('draft')),src=JSON.parse(val('sources'))
 if(!d||d.verified!==false||Object.keys(d).some(k=>!Object.hasOwn(kit.fields,k)))throw Error('รับเฉพาะร่างตามแบบที่ verified เป็น false')
 const p={...kit.fields,...d}, missing=[],lines=[]
 names.forEach((k,i)=>{
  const v=p[k]
  if(Array.isArray(kit.fields[k])&&!Array.isArray(v))throw Error('ตรวจรายการ '+labels[i])
  if(v==null||v===''||Array.isArray(v)&&!v.length){missing.push(k);return}
  const source=src[k]
  if(typeof source!=='string'||!/^\[(เสียง|ข้อความ|ใบราคา|นามบัตร|เพจ|รูป #\d+)\]/.test(source))throw Error('ระบุแหล่งข้อมูลของ '+k)
  if(source.startsWith('[รูป')&&([11,13,14,15,16,17,18,19,20,21,24].includes(i)||!source.includes('ต้องยืนยัน')))throw Error('ต้องให้ช่างยืนยัน '+labels[i]+' และระบุแหล่งใหม่')
  if(i===1&&!kit.options[0].includes(v)||[11,12].includes(i)&&v.some(x=>!kit.options[1].includes(x))||i===10&&v.some(x=>!kit.options[2].includes(x)))throw Error('ตรวจตัวเลือก '+labels[i])
  lines.push(labels[i]+' · '+(typeof v==='object'?JSON.stringify(v):v)+' '+source)
 })
 p.missing_fields=missing
 const ask=missing.slice(0,5).map(k=>'ขอทราบ'+labels[names.indexOf(k)]+'เพิ่มเติมได้ไหมคะ')
 const summary=lines.join('\n')
 show('summary',summary+'\nครบ '+lines.length+' / '+names.length+' ช่อง\nยังขาด '+missing.map(k=>labels[names.indexOf(k)]).join(' · ')+'\n'+ask.join('\n')+'\nข้อควรระวัง '+p.admin_flags+'\nต้องยืนยัน '+p.needs_confirmation)
 return {data:{...p,sources:src,origin:'ai',public_source:$('claim').checked},summary}
}
function run(fn){return async e=>{e.preventDefault();show('msg','');try{await fn()}catch(err){show('msg',err instanceof SyntaxError?'ตรวจรูปแบบ JSON อีกครั้ง':err.message)}}}
async function post(path,body){
 const res=await fetch(base+path,{method:'POST',headers:{apikey:key,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)})
 if(!res.ok)throw Error('ทำรายการไม่ได้ ตรวจบัญชี สิทธิ์ ความยินยอม และโควตา')
 return res.json()
}
const rpc=(op,target,p)=>post('/rest/v1/rpc/fos_member',{op,target,p})
async function load(){
 list=await post('/rest/v1/rpc/fos_directory',{})
 const id=new URLSearchParams(location.search).get('supplier')
 const selected=list.find(x=>x.id===id)
 if(selected){$('filter').value=selected.code;$('pair').value=id;$('pair').closest('details').open=true}
 render()
}
function render(){
 $('cards').replaceChildren()
 for(const row of list.filter(x=>JSON.stringify(x).toLowerCase().includes(val('filter').toLowerCase()))){
 const card=document.createElement('article'),btn=document.createElement('button'),p=row.profile
 card.innerText=[row.code,row.status==='verified'?'ผ่านการทดลองงานจริง':'ยังไม่ผ่านการทดลองงาน',[p.type,p.district,p.province].filter(Boolean).join(' · '),p.products,p.services,p.summary,p.moq_band?'ขั้นต่ำ '+p.moq_band:''].filter(Boolean).join('\n')
 btn.textContent='เลือกผู้ผลิต';btn.onclick=()=>{$('pair').value=row.id;$('pair').closest('details').open=true;show('info','');$('pair').scrollIntoView()}
 card.append(document.createElement('br'),btn);$('cards').append(card)
 }
 if(!$('cards').children.length)show('cards','ยังไม่มีผู้ผลิตที่แสดงได้ตามเงื่อนไข')
}
$('filter').oninput=render
const callback='__SITE_URL__/members.html'
const authClient=new window.FosAuth({url:base+'/auth/v1',headers:{apikey:key},storageKey:'fos-session-v1',storage:localStorage,flowType:'pkce',autoRefreshToken:true,persistSession:true,detectSessionInUrl:true})
const titles={auth:'เข้าสู่ระบบ',signup:'สมัครสมาชิกฟรี',forgot:'ส่งลิงก์ตั้งรหัสผ่านใหม่',resend:'ส่งอีเมลยืนยันอีกครั้ง',reset:'บันทึกรหัสผ่านใหม่'}
let mode='auth',googleEnabled=false
const incoming=new URLSearchParams(location.search)
const recovery=incoming.has('code')&&(localStorage.getItem('fos-recovery')==='yes'||location.hash==='#reset')
function switchMode(m){
 mode=m
 const create=m==='signup',change=m==='reset',pw=create||change||m==='auth'
 $('auth').open=true
 show('titleAuth',titles[m]);show('submitAuth',titles[m])
 $('pwRow').hidden=!pw;$('pass').required=pw;$('pass').minLength=create||change?8:1
 $('pass').autocomplete=create||change?'new-password':'current-password'
 $('pass').value=$('again').value=''
 $('emailRow').hidden=change;$('email').required=!change
 $('againRow').hidden=!(create||change);$('again').required=create||change
 $('policyRow').hidden=!create;$('policyCheck').required=create; $('roleRow').hidden=!create;$('role').required=create
 $('google').hidden=!googleEnabled||!(create||m==='auth')
 document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('plain',b.dataset.mode!==m);b.hidden=change})
 show('help',create?'ใช้รหัสผ่านอย่างน้อย 8 ตัว ยืนยันอีเมลในเบราว์เซอร์เดิม การสมัครบัญชียังไม่เผยแพร่โปรไฟล์ผู้ผลิต':m==='auth'?'':'เปิดลิงก์จากอีเมลในเบราว์เซอร์เดิม')
 if(change)show('help','ตั้งรหัสผ่านใหม่อย่างน้อย 8 ตัว')
}
$('chosen').innerHTML=$('role').innerHTML
function roleView(role){
 const valid=['brand','supplier','both'].includes(role)
 $('chosen').value=valid?role:''
 $('brandTools').hidden=!valid||role==='supplier'
 $('supplierTools').hidden=!valid||role==='brand'
}
async function dashboard(session){
 if(!session)return
 token=session.access_token
 teamTools().catch(()=>{})
 $('guest').hidden=true;$('dash').hidden=false;$('auth').open=true
 show('titleAuth','แดชบอร์ดของฉัน');show('identity',session.user.email)
 roleView(session.user.user_metadata?.fashion_role)
 if(!$('chosen').value)show('msg','เลือกบทบาทเพื่อจัดเมนูของคุณ')
 await load()
}
function checked({data,error}){
 if(error)throw Error(error.status===429?'ส่งคำขอบ่อยเกินไป กรุณารอสักครู่':({invalid_credentials:'อีเมลหรือรหัสผ่านไม่ถูกต้อง',email_not_confirmed:'โปรดยืนยันอีเมลก่อนเข้าสู่ระบบ',weak_password:'รหัสผ่านไม่ปลอดภัยพอ กรุณาเปลี่ยนใหม่',same_password:'กรุณาใช้รหัสผ่านใหม่',email_address_not_authorized:'ระบบอีเมลยังไม่รองรับผู้รับรายนี้ กรุณาติดต่อทีมงาน'})[error.code]||'ทำรายการไม่สำเร็จ กรุณาลองอีกครั้งหรือขอลิงก์ใหม่')
 return data
}
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{show('msg','');location.hash=b.dataset.mode;switchMode(b.dataset.mode)})
$('login').onsubmit=run(async()=>{
 const email=val('email'),password=$('pass').value
 if($('again').required&&password!==$('again').value)throw Error('รหัสผ่านทั้งสองช่องไม่ตรงกัน')
 $('submitAuth').disabled=true
 try{
 if(mode==='reset'){
 checked(await authClient.updateUser({password}))
 await authClient.signOut()
 location.replace('/members.html#updated');location.reload();return
 }
 localStorage.removeItem('fos-recovery')
 if(mode==='auth'){
 const data=checked(await authClient.signInWithPassword({email,password}))
 $('login').reset();history.replaceState({},'',location.pathname+location.search+'#auth')
 await dashboard(data.session);return
 }
 if(mode==='signup'){
 const data=checked(await authClient.signUp({email,password,options:{emailRedirectTo:callback,data:{fashion_role:val('role')}}}))
 if(data.session){await dashboard(data.session);return}
 }else if(mode==='forgot'){
 checked(await authClient.resetPasswordForEmail(email,{redirectTo:callback}))
 localStorage.setItem('fos-recovery','yes')
 }else checked(await authClient.resend({type:'signup',email,options:{emailRedirectTo:callback}}))
 show('msg',mode==='forgot'?'หากมีบัญชีนี้ โปรดเปิดลิงก์ตั้งรหัสผ่านในอีเมลด้วยเบราว์เซอร์เดิม':'ตรวจอีเมลและโฟลเดอร์สแปมเพื่อยืนยันบัญชี หากเคยสมัครแล้วให้เข้าสู่ระบบ')
 history.replaceState({},'',location.pathname+'#auth');switchMode('auth')
 }finally{$('submitAuth').disabled=false}
})
$('preferences').onsubmit=run(async()=>{
 const user=checked(await authClient.updateUser({data:{fashion_role:val('chosen')}})).user
 roleView(user.user_metadata.fashion_role);show('msg','บันทึกบทบาทแล้ว')
})
$('logout').onclick=run(async()=>{
 await authClient.signOut({scope:'local'});localStorage.removeItem('fos-session-v1');location.replace('/members.html#auth');location.reload()
})
$('google').onclick=run(async()=>{if(mode==='signup'&&!$('policyCheck').reportValidity())return;localStorage.removeItem('fos-recovery');checked(await authClient.signInWithOAuth({provider:'google',options:{redirectTo:callback}}))})
fetch(base+'/auth/v1/settings',{headers:{apikey:key}}).then(r=>r.json()).then(s=>{
 googleEnabled=s.external?.google===true;$('google').hidden=!googleEnabled||!['signup','auth'].includes(mode)
}).catch(()=>{})
authClient.onAuthStateChange((event,s)=>{
 if(event==='TOKEN_REFRESHED')token=s.access_token
 if(event==='SIGNED_OUT'&&token){token='';location.reload()}
})
async function initAuth(){
 const result=await authClient.initialize()
 const session=(await authClient.getSession()).data.session
 if(result.error||incoming.has('error')||location.hash.includes('error=')||(incoming.has('code')&&!session)){
 history.replaceState({},'','/members.html#auth')
 show('msg','ลิงก์หมดอายุหรือเปิดจากเบราว์เซอร์อื่น กรุณาขอลิงก์ใหม่')
 }
 if(incoming.has('code')&&session){
 history.replaceState({},'','/members.html#auth')
 if(recovery||localStorage.getItem('fos-recovery')==='yes'){switchMode('reset');return}
 }
 if(session){await dashboard(session);return}
 switchMode(['signup','forgot','resend'].includes(location.hash.slice(1))?location.hash.slice(1):'auth')
 if(location.hash==='#updated')show('msg','ตั้งรหัสผ่านใหม่แล้ว กรุณาเข้าสู่ระบบ')
}
initAuth().catch(()=>show('msg','เชื่อมต่อระบบสมาชิกไม่ได้ กรุณาโหลดหน้าอีกครั้ง'))
function reset(){reviewed='';document.querySelectorAll('#checks input').forEach(c=>c.checked=false);if($('record'))show('record','')}
function bindActions(root){
for(const btn of root.querySelectorAll('[data-op]'))btn.onclick=run(async()=>{
 if(!token)throw Error('กรุณาเข้าสู่ระบบสมาชิกก่อน')
 let op=btn.dataset.op,target=$('owner')?.value.trim()||null,p={}
 if(['details','send','direct'].includes(op)){
 target=val('pair');if(!target)throw Error('เลือกผู้ผลิตก่อน')
 show('info','')
 if(op==='send'){
 if(!val('brief')||!val('contact'))throw Error('กรอกโจทย์และช่องทางติดต่อ')
 p={brief:val('brief'),contact:val('contact'),pack:val('pack')}
 }
 if(op==='direct'&&!confirm('ใช้โควตาปลดล็อกหนึ่งครั้งหรือไม่'))return
 }
 if(op==='draft')p=parse().data
 if(['consent','withdraw'].includes(op)){p={purpose:val('purpose'),allowed:op==='consent',evidence:val('proof')||(op==='withdraw'?'ถอนผ่านเว็บไซต์':''),channel:val('channel')};op='consent'}
 if(['pause','resume'].includes(op)){target=null;p={paused:op==='pause'};op='pause'}
 if(op==='review'){
 const checked=reviewed===target&&target&&[...document.querySelectorAll('#checks input')].slice(0,6).every(c=>c.checked)
 if(['listed','verified'].includes(val('state'))&&!checked)throw Error('อ่านโปรไฟล์และยืนยันเช็กลิสต์ 6 ข้อแรกก่อน')
 p={checked:!!checked,status:val('state'),notes:val('notes'),trial:val('trial')}
 }
 const data=await rpc(op,target,p)
 if(op==='read'){reset();reviewed=target;show('record',data)}
 else if(op==='jobs'){
 $('jobs').replaceChildren()
 for(const job of data){
 const el=document.createElement('article');el.innerText=[job.state,job.brief,job.contact,job.pack].filter(Boolean).join('\n')
 if(job.state==='open'&&job.contact===null)for(const action of ['accept','reject']){
 const b=document.createElement('button');b.textContent=action==='accept'?'สนใจรับงาน':'ปฏิเสธ';b.onclick=run(async()=>{await rpc(action,job.id,{});btn.click()});el.append(b)}
 $('jobs').append(el)
 }
 if(!data.length)show('jobs','ยังไม่มีโจทย์')
 }
 else if(['audit','queue'].includes(op))show('logs',data)
 else if(op==='details')show('info',data)
 else {reset();show('info','');$('jobs').replaceChildren();await load()}
 show('msg','ทำรายการสำเร็จ')
})
}
bindActions(document)
if(!incoming.has('code'))load().catch(()=>show('cards','ยังเชื่อมต่อรายชื่อไม่ได้'))

function openPanel(){
 if(!token&&['signup','forgot','auth','resend'].includes(location.hash.slice(1)))switchMode(location.hash.slice(1))

 const panel=document.getElementById(location.hash.slice(1))
 if(panel?.tagName==='DETAILS'){panel.open=true;panel.scrollIntoView()}
}
window.addEventListener('hashchange',openPanel)
openPanel()
