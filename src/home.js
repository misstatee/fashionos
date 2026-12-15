(async()=>{
 const root=document.getElementById('result'),count=document.getElementById('count')
 const home=!!count
 const province=document.getElementById('province').value,type=document.getElementById('type').value
 const service=document.getElementById('service').value
 if(!home)document.getElementById('matchLink').href='/brand-post.html?'+new URLSearchParams({type,province,service})
 const add=(parent,tag,label,href)=>{
  const e=document.createElement(tag);e.textContent=label
  if(href)e.href=href
  parent.append(e);return e
 }
 const labels=v=>Array.isArray(v)?v:typeof v==="string"?[v]:[]
 const matches=p=>{
  if(province&&p.province!==province)return false
  const items=[p.type,...labels(p.products),...labels(p.services)].join(' ')
  const kinds={
   'เสื้อผ้าผู้ใหญ่':/ผู้ใหญ่|เสื้อผ้าผู้ชาย|เสื้อผ้าผู้หญิง|Plus Size/i,
   'เสื้อผ้าเด็ก':/เสื้อผ้าเด็ก|ชุดเด็ก|ชุดทารก|เด็กอ่อน/,
   'เสื้อผ้าสัตว์เลี้ยง':/สัตว์เลี้ยง|ชุดสุนัข|ชุดแมว/,
   'ชุดออกกำลังกาย':/ชุดกีฬา|ออกกำลังกาย|activewear|sportswear/i,
   'ชุดว่ายน้ำ':/ว่ายน้ำ|swimwear/i,
   'อื่นๆ':/อื่น\s*ๆ/
  }
  const services={'โรงงาน OEM':/OEM/i,'ช่างเย็บตามบ้าน':/ช่างเย็บ|ช่างอิสระ|เย็บที่บ้าน/,
   'แพตเทิร์น':/แพ[ตท]เทิ?ร์น|แพทเทิร์น|pattern/i,'ปัก/สกรีน':/ปัก|สกรีน/,'งานผ้า':/งานผ้า|ของใช้ผ้า|จัดหาผ้า/}
  return (!type||kinds[type]?.test(type==='อื่นๆ'?labels(p.products).join(' '):items))&&(!service||services[service]?.test(items))
 }
 try{
  const res=await fetch('__SUPABASE_URL__/rest/v1/rpc/fos_directory',{method:'POST',headers:{apikey:'__PUBLIC_KEY__','Content-Type':'application/json'},body:JSON.stringify({home})})
  if(!res.ok)throw Error()
  const rows=(await res.json()).filter(r=>r.status==='verified')
  root.replaceChildren()
  if(home){
   count.replaceChildren()
   add(count,'a',rows.length?rows.length+' ผู้ผลิตที่ผ่านการทดลองงาน':'กำลังคัดเลือกช่างเสื้อผ้าเด็กรุ่นแรก',rows.length?'/directory.html':'/brand-post.html')
   if(!rows.length){root.textContent=''}
  }
  // หน้าค้นหาแสดงช่างตามเขตจาก areas.js
  if(!home&&!rows.length)return
  const hits=home?rows.filter(x=>x.featured).slice(0,6):rows.filter(x=>matches(x.profile))
  if(!home||hits.length){
   root.style.cssText='display:block;max-width:1000px;margin:auto;padding:12px 4%'
   add(root,'h2',home?'ผู้ผลิตแนะนำ':hits.length?'พบผู้ผลิต '+hits.length+' ราย':'ยังไม่พบผู้ผลิตที่ผ่านการทดลองงานตามเงื่อนไขนี้')
  }
  if(!home&&!hits.length)add(root,'p',rows.length?'ลองเปลี่ยนจังหวัดหรือประเภทงาน หรือให้ทีมงานช่วยค้นหา':'ขณะนี้กำลังคัดเลือกผู้ผลิต ส่งโจทย์ให้ทีมงานช่วยจับคู่ได้ฟรีช่วงทดลอง')
  for(const r of hits){
   const p=r.profile,card=add(root,'article','')
   card.className='maker'
   add(card,'strong',[r.code,p.type,p.district,p.province].filter(Boolean).join(' · '))
   add(card,'p',[...labels(p.products),...labels(p.services)].join(' · '))
   add(card,'p',[p.summary,p.moq_band?'ขั้นต่ำ '+p.moq_band+' ชิ้น':''].filter(Boolean).join(' · '))
   add(card,'a','ดูรายละเอียดผ่านระบบสมาชิก','/members.html?supplier='+encodeURIComponent(r.id)+'#auth')
  }
 }catch{root.className='foslinks';root.textContent='โหลดรายชื่อไม่ได้ กรุณาลองใหม่อีกครั้ง'}
})()
