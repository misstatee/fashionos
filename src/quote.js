(() => {
 const byId = id => document.getElementById(id)
 const form = byId('brief'), fields = form.elements, send = byId('send'), msg = byId('msg')
 const query = new URLSearchParams(location.search)
 for (const [field, key] of [['category','type'],['area','province']]) {
  if ([...fields[field].options].some(o => o.value && o.value === query.get(key))) fields[field].value = query.get(key)
 }
 const find = query.get('ask') === 'find'
 const topic = find ? 'ช่วยหาช่าง' : 'ขอราคา'
 const title = () => {
  const place = fields.area.selectedIndex ? 'ใน'+fields.area.value : ''
  byId('title').textContent = (find ? 'ให้ทีมงานช่วยหาช่าง' : 'สอบถามราคาช่าง')+place
  const next = new URLSearchParams()
  if (fields.category.value) next.set('type',fields.category.value)
  if (place) next.set('province',fields.area.value)
  byId('full').href = '/brand-post.html'+(next.size ? '?'+next : '')
 }
 title()
 form.oninput = e => { e.target.setCustomValidity(''); title() }
 form.onsubmit = async event => {
  event.preventDefault()
  if (send.disabled) return
  const contact = fields.contact.value.trim()
  if (contact.length < 3) fields.contact.setCustomValidity('กรุณากรอก LINE ID หรือเบอร์โทรศัพท์')
  if (!form.reportValidity()) return
  const p = {
   kind:topic, work:topic+' · '+fields.category.value, quantity:fields.quantity.value, area:fields.area.value,
   contact, notes:fields.notes.value.trim(), confirm:fields.confirm.checked, share:false,
   policy:'/privacy.html', form:'quote-1'
  }
  send.disabled = true
  msg.textContent = 'กำลังส่งคำขอ…'
  try {
   const res = await fetch('__SUPABASE_URL__/rest/v1/rpc/fashionos_request_match_v1',{
    method:'POST', headers:{apikey:'__PUBLIC_KEY__','Content-Type':'application/json'}, body:JSON.stringify({p})
   })
   const ticket = await res.json()
   if (!res.ok || typeof ticket !== 'string' || !/^[a-f0-9-]{36}$/.test(ticket)) throw Error()
   const done = byId('done')
   done.querySelector('p').textContent = 'เลขรับเรื่อง '+ticket
   form.reset()
   form.hidden = true
   done.hidden = false
   done.focus()
  } catch {
   msg.textContent = 'ยังยืนยันการรับข้อมูลไม่ได้ โปรดตรวจสอบการเชื่อมต่อแล้วลองอีกครั้ง'
   send.disabled = false
  }
 }
})()
