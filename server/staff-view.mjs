function frame(nonce,logout=false){
 return `<!doctype html><html lang="th"><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>หลังบ้าน • Fillshion</title><link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48 64x64 128x128">
<style nonce="${nonce}">
*{box-sizing:border-box}body{margin:0;background:#faf8f3;color:#123f39;font:16px/1.6 system-ui,sans-serif}header,nav{display:flex;align-items:center;justify-content:space-between;gap:12px}header{padding:18px 6%;background:white;border-bottom:1px solid #dae5dc}header img{width:145px}main{margin:5vh auto;width:min(94%,980px)}form,dialog,article{background:white;border:1px solid #dae5dc;border-radius:22px;padding:clamp(18px,4vw,38px)}form,dialog{width:min(94%,460px);margin:9vh auto;box-shadow:0 16px 60px #123f390a}form{border-top:5px solid #ffb4ba}h1,h2{margin:8px 0 22px;line-height:1.3}small,label{color:#54716b}input,button{font:inherit;border:1px solid #b8ccc4;border-radius:12px;padding:11px 15px;min-width:0}input{width:100%;background:#fdfefd}form input{margin:5px 0 18px}button{cursor:pointer;background:#035448;color:white;white-space:nowrap}button:hover{filter:brightness(.9)}button:disabled{opacity:.45}form button{width:100%}nav button,header button{background:white;color:inherit}section nav{margin:18px 0}.row{background:white;color:inherit;width:100%;display:grid;grid-template-columns:2fr 1fr 1fr auto;align-items:center;gap:12px;text-align:left;border:0;border-bottom:1px solid #dae5dc;border-radius:0;padding:17px 6px;white-space:normal}b,dd,small,h2{overflow-wrap:anywhere}dd{margin:0 0 13px;white-space:pre-wrap}dt{color:#54716b;font-size:14px}dialog{color:inherit;max-height:82vh}dialog::backdrop{background:#03282177}dialog img{width:100%;border-radius:14px}#msg{text-align:center;color:#993935}form:has(+section[hidden]){margin-bottom:12px}@media(max-width:650px){.row{grid-template-columns:1fr auto}.row b{grid-column:1/-1}.row span:last-child{display:none}header img{width:112px}h1{font-size:25px}}
#logout{background:none;margin:0;padding:0;border:0;box-shadow:none;width:auto}
#logout button{background:white;color:#104639}
#login{border-top:4px solid #0b6957}
#login h1{font-size:26px;line-height:1.5;margin-bottom:8px}
#login p{margin:8px 0 24px}
#login button:disabled{cursor:not-allowed}
#login input:focus{outline:2px solid #0b6957}
#login [role=status]{color:#943523;overflow-wrap:anywhere}
#login small{display:block}
[hidden]{display:none!important}
@media(max-width:520px){header{padding:10px 4%}header img{width:96px}#logout button{padding:8px}header small{display:none}}
</style>
<header><a href="/"><img src="/fillshion-logo.svg" alt="Fillshion"></a><small>สำหรับทีมงาน</small>
${logout?'<form id="logout" action="/api/staff" method="post"><input type="hidden" name="action" value="logout"><button>ออกจากระบบ</button></form>':''}</header><nav style="display:flex;flex-wrap:wrap;gap:14px;padding:12px 5%"><a href="/">หน้าแรก</a><a href="/directory.html">ค้นหาผู้ผลิต</a><a href="/supplier.html">สำหรับผู้ผลิต</a><a href="/brand.html">สำหรับเจ้าของแบรนด์</a><a href="/supplier.html#faq">คำถามที่พบบ่อย</a></nav>`
}

export function login(nonce,notice='',disabled=false){
 return frame(nonce)+`<main><form id="login" method="post" action="/api/staff">
 <small>Fillshion · สำหรับทีมงาน</small>
 <h1>เข้าสู่ระบบหลังบ้าน</h1>
 <p>ตรวจสอบใบสมัครผู้ผลิตและคำขอผลิต</p>
 <input type="hidden" name="action" value="login">
 <label for="password">รหัสผ่านทีมงาน</label>
 <input name="password" id="password" type="password" autocomplete="current-password" required ${disabled?'disabled':''}>
 <button type="submit" ${disabled?'disabled':''}>เข้าสู่ระบบ</button>
 <p role="status">${notice}</p>
 <small>ระบบจะออกจากบัญชีอัตโนมัติหลังเข้าสู่ระบบ 30 นาที</small>
 </form></main></html>`
}

export function dashboard(nonce,ttl){
 return frame(nonce,true)+`<main><section id=inbox><h1>รายการจากเว็บไซต์</h1><select id="source" aria-label="ประเภทฟอร์ม"><option value="supplier">ใบสมัครผู้ผลิต</option><option value="match">โจทย์งานผลิต</option><option value="jobs">งานจับคู่ช่าง</option><option value="talk">ข้อความช่าง</option></select><article><nav><input type=search id=q maxlength=120 placeholder="ค้นหาเลขรับเรื่อง ชื่อกิจการ หรือพื้นที่" aria-label="ค้นหา"><button id=reload>โหลดใหม่</button></nav><small>เรียงจากล่าสุด · เลือกรายการเพื่อดูรายละเอียด</small><div id=rows></div><nav><button id=prev>ก่อนหน้า</button><span id=num></span><button id=next>ถัดไป</button></nav></article></section><p role=status id=msg></p></main>
<link rel="stylesheet" href="/staff-match.css" nonce="${nonce}"><script nonce="${nonce}" src="/staff-match.js"></script>
<dialog id=modal><nav><small>รายละเอียด · เฉพาะทีมงาน</small><button id=closeBtn>ปิด ×</button></nav><div id=info></div></dialog>
<script nonce="${nonce}">
const $=id=>document.getElementById(id)
let page=0,seq=0,delay
function add(parent,tag,value){let el=document.createElement(tag);el.textContent=value||'—';parent.append(el);return el}
function clearInbox(){
 seq++;clearTimeout(delay);$('modal').close();$('info').replaceChildren();$('rows').replaceChildren();$('q').value=''
}
function expire(){clearInbox();location.replace('/staff')}
window.addEventListener('pagehide',clearInbox)
window.addEventListener('pageshow',event=>{if(event.persisted)expire()})
const expires=Date.now()+${ttl}*1000
setTimeout(expire,${ttl}*1000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()>=expires)expire()})
$('logout').onsubmit=clearInbox
function date(r){return new Date(r.submitted).toLocaleString('th-TH',{timeZone:'Asia/Bangkok',dateStyle:'medium',timeStyle:'short'})}
async function matchCall(op,data){
 const r=await fetch('/api/staff',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({match:{op,...data}})})
 if(r.status===401){expire();throw Error()}
 if(!r.ok)throw Error()
 return r.json()
}
async function show(ticket=null){
 const id=++seq;$('msg').textContent='กำลังโหลด…'
 const talk=$('source').value==='talk',jobs=talk||$('source').value==='jobs';$('q').hidden=jobs;$('prev').hidden=$('next').hidden=$('num').hidden=jobs
 if(jobs){
 try{$('rows').replaceChildren();const box=document.createElement('div');await FillshionStaff[talk?'inbox':'jobs'](box,matchCall,location.origin);if(id!==seq)return;$('rows').replaceChildren(box);$('msg').textContent=''}
 catch{if(id===seq)$('msg').textContent='โหลดข้อมูลไม่ได้ กรุณาลองใหม่'}
 return
 }
 if(!ticket){$('rows').replaceChildren();$('prev').disabled=$('next').disabled=true}
 try{
 const match=$('source').value==='match'
 const response=await fetch('/api/staff',{method:'POST',cache:'no-store',
   headers:{'Content-Type':'application/json'},body:JSON.stringify({source:match?'match':'supplier',
   ticket,term:ticket?'':$('q').value,page:ticket?0:page})})
 if(response.status===401||response.status===403||response.status===503){expire();return}
 if(!response.ok)throw Error()
 const list=await response.json()
 if(id!==seq)return
 $('msg').textContent=''
 if(ticket){
 const r=list[0],d=r.detail,box=$('info');box.replaceChildren();add(box,'h2',r.business)
 const dl=document.createElement('dl');box.append(dl)
 const fields=match?{
   'ประเภทคำขอ':r.kind,'แบบเสื้อผ้า / งาน':d.work,'ชนิดผ้า':d.fabric,'ไซส์':d.sizes,'จำนวน':d.quantity,
   'ทำตัวอย่างก่อนผลิต':d.sample,'งบต่อตัว / ชุด (บาท)':d.unit_budget,'งบรวม (บาท)':d.total_budget,
   'วันที่รับสินค้า':d.delivery,'พื้นที่ผลิต':d.area,'รายละเอียดเพิ่มเติม':d.notes,'โทรศัพท์':d.phone,
   'LINE ID':d.line_id,'LINE หรือเบอร์ติดต่อ':d.contact,'ยินยอมให้ใช้ข้อมูล':d.confirm?'ยินยอม':'—'
 }:{'ประเภท':r.kind,'อำเภอ / เขต':r.district,'จังหวัด':r.province,'งานที่รับ':d.skill,'ขั้นต่ำ':d.moq,'ติดต่อ':d.contact}
 for(const [k,v] of Object.entries({'เลขรับเรื่อง':r.id,'วันที่ส่ง (เวลาไทย)':date(r),...fields})){
   if(v===undefined)continue
   add(dl,'dt',k);add(dl,'dd',v)
 }
 if(!match && d.ready){
 const names={"years": "ประสบการณ์ (ปี)", "team": "จำนวนช่าง (คน)", "machines": "ประเภทเครื่องจักร · เลือกได้หลายข้อ", "fabrics": "ประเภทผ้าที่ถนัด · เลือกได้หลายข้อ", "samples": "รับทำตัวอย่างหรือไม่", "materials": "จัดหาวัตถุดิบได้หรือไม่", "urgent": "รับงานเร่งด่วนหรือไม่", "remote": "รับงานต่างจังหวัดหรือไม่", "queue_state": "สถานะคิวงาน", "extra": "จำนวนที่รับเพิ่มได้ (ตัว)", "per_day": "กำลังผลิตต่อวัน (ตัว)", "monthly_capacity": "กำลังผลิตต่อเดือน (ตัว)", "visibility": "คุณสะดวกแสดงผลงานในรูปแบบใด", "proof": "สามารถแสดงทักษะด้วยวิธีอื่นได้หรือไม่", "available_from": "วันที่พร้อมเริ่มงาน"}
 for(const [key,title] of Object.entries(names)){
 let value=d.ready[key]
 if(key==='visibility')value={"public": "อนุญาตให้แสดงภาพผลงานบนโปรไฟล์", "staff": "ให้เฉพาะทีมงาน Fillshion ตรวจสอบ", "nda": "ไม่สามารถเปิดเผยได้เนื่องจากข้อตกลงกับลูกค้า", "none": "ยังไม่มีภาพผลงาน", "later": "ต้องการเพิ่มเติมภายหลัง"}[value]
 if(key==='queue_state')value={"open": "พร้อมรับงานทันที", "limited": "รับงานได้บางส่วน", "advance": "รับจองคิวล่วงหน้า", "full": "คิวเต็ม", "stopped": "หยุดรับงานชั่วคราว"}[value]
 add(dl,'dt',title);add(dl,'dd',String(value||'')||'—')
 }}
 if(d.photoMissing)add(box,'p','ไม่สามารถโหลดรูปส่วนตัว กรุณาลองอีกครั้ง')
 const photos=match&&Array.isArray(d.photos)?d.photos.slice(0,5).map(x=>'data:image/jpeg;base64,'+x):[d.photo]
 for(const [i,url] of photos.entries()){
   if(typeof url!=='string'||!url.startsWith('data:image/jpeg;base64,/9j/'))continue
   const img=new Image();img.alt=(match?'แบบเสื้อผ้า ':'ผลงาน ')+(i+1);img.src=url;box.append(img)
 }
 $('modal').showModal()
 if(!match)FillshionStaff.maker(box,r,matchCall)
 return
 }

 $('prev').disabled=!page;$('next').disabled=list.length<=20;$('num').textContent='หน้า '+(page+1)
 if(!list.length)add($('rows'),'p','ไม่พบรายการ')
 for(const r of list.slice(0,20)){
 const btn=document.createElement('button');btn.className='row';btn.onclick=()=>show(r.id)
 const b=add(btn,'b',r.business);b.append(document.createElement('br'));add(b,'small',r.id);add(btn,'span',r.province);add(btn,'small',date(r));add(btn,'span','ดูข้อมูล ›');$('rows').append(btn)
 }
 }catch{if(id===seq)$('msg').textContent='โหลดข้อมูลไม่ได้ กรุณาลองใหม่'}
}
$('closeBtn').onclick=()=>$('modal').close()
$('modal').onclose=()=>$('info').replaceChildren()
$('source').onchange=()=>{clearTimeout(delay);page=0;$('q').value='';show()}
$('q').oninput=()=>{clearTimeout(delay);seq++;page=0;$('rows').replaceChildren();$('prev').disabled=$('next').disabled=true;delay=setTimeout(()=>show(),300)}
$('reload').onclick=()=>{page=0;show()};$('prev').onclick=()=>{page--;show()};$('next').onclick=()=>{page++;show()}

FillshionStaff.badge=n=>{$('source').querySelector('[value=talk]').textContent='ข้อความช่าง'+(n?' ('+n+' ใหม่)':'')}
matchCall('inbox',{}).then(l=>FillshionStaff.badge(l.filter(x=>x.unread).length)).catch(()=>{})
show()
</script></html>`
}
