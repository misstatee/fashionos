(() => {
 const {el, btn, date, when, num, day, dl, rpc, explain, files, log, say, poll} = JobUI
 const app = document.getElementById('app'); let token, v, stop = () => {}, status
 const call = async (op, p = {}) => {
  const owner = token
  const data = await rpc('fillshion_work_v1', {token, op, p})
  if (owner !== token) throw Error('link changed')
  return data
 }
 const note = p => { status = el(p, 'p'); status.setAttribute('role', 'status') }, late = {set textContent(x) { status.textContent = x }}
 const info = (p, long) => { const d = v.details; dl(p, [['งาน', d.category + ' ' + num(d.quantity) + ' ตัว'], ['ไซส์', d.sizes], ['ผ้า', d.fabric], ['ต้องได้ของ', date(d.delivery)], ['เพิ่มเติม', d.notes]]); files(p, v.files, call, late) }
 async function act(b, op, p) { b.disabled = true; status.textContent = ''; try { v = await call(op, p); draw(); scrollTo(0, 0) } catch (e) { b.disabled = false; status.textContent = explain(e) } }
 function draw() {
  stop(); stop = () => {}; app.replaceChildren(); app.className = 'stack narrow'
  if (v.state === 'closed') { el(app, 'h1', v.reason === 'declined' ? 'รับทราบค่ะ ขอบคุณที่ตอบ' : v.reason === 'expired' ? 'หมดเวลาตอบงานนี้แล้ว' : 'งานนี้ปิดแล้ว'); el(app, 'p', v.reason === 'declined' ? 'ไว้มีงานที่ตรงกว่านี้จะติดต่อไปใหม่ค่ะ' : 'ลูกค้าเลือกใหม่หรือยกเลิกงานนี้แล้ว ถ้ามีข้อสงสัย ติดต่อทีมงานที่ส่งลิงก์นี้ให้ค่ะ'); return }
  if (v.state === 'wait') {
   el(app, 'h1', 'มีลูกค้าเลือกคุณ'); info(app); el(app, 'p', 'รับแล้วจะได้คุยและเสนอราคา ยังไม่ผูกมัดว่าต้องผลิต ไม่มีค่าใช้จ่าย'); el(app, 'p', 'ตอบภายใน ' + when(v.expires_at) + ' น.', 'mute')
   const r = el(app, 'div', null, 'stack'); r.style.gap = '10px'; btn(r, 'รับงานนี้', b => act(b, 'accept')); btn(r, 'ไม่สะดวก', b => act(b, 'decline'), 'alt'); note(app); return
  }
  const d = v.details; el(app, 'h1', d.category + ' ' + num(d.quantity) + ' ตัว'); const more = el(app, 'details'), s = el(more, 'summary', 'รายละเอียดงานและไฟล์'); s.style.cssText = 'cursor:pointer;padding:8px 0;font-weight:500'; info(more)
  const summary = el(app, 'div', null, 'deals')
  const editor = el(app, 'details', null, 'quote-editor')
  const heading = el(editor, 'summary')
  const f = el(editor, 'form', null, 'stack')
  const hint = el(f, 'p')
  const g = el(f, 'div', null, 'fields')
  const amount = el(el(g, 'label', 'ราคาต่อตัว (บาท)'), 'input')
  const delivery = el(el(g, 'label', 'วันส่งมอบ'), 'input')
  Object.assign(amount, {id:'q-price',type:'number',min:1,max:9999999,step:'.01',inputMode:'decimal',required:true})
  Object.assign(delivery, {id:'q-date',type:'date',min:day(1),required:true})
  const row = el(f, 'div', null, 'row between')
  el(row, 'span', 'รวม ' + num(d.quantity) + ' ตัว')
  const sum = el(row, 'b')
  const updateSum = () => { sum.textContent = amount.value > 0 ? num(amount.value * d.quantity) + ' บาท' : '–' }
  amount.oninput = updateSum
  const send = el(f, 'button')
  note(app)
  const box = el(app, 'div', null, 'log')
  box.tabIndex = 0
  box.setAttribute('role', 'log')
  box.setAttribute('aria-label', 'ข้อความ')
  let version, dirty = false, base
  f.oninput = () => { dirty = true }
  function paint() {
   log(box, v.log, 'maker', d.quantity)
   const next = JobUI.terms(v.log)
   const key = JSON.stringify([next.latest?.id,next.latest?.quote,next.approved?.id])
   if (key === version) return
   status.className = ''
   if (version && !dirty) status.textContent = ''
   if (dirty) status.textContent = 'ลูกค้าหรือช่างเปลี่ยนข้อเสนอแล้ว โปรดตรวจข้อมูลล่าสุดก่อนส่งอีกครั้ง'
   version = key
   base = next
   dirty = false
   JobUI.summary(summary, next, d.quantity)
   const changing = !!next.approved
   heading.textContent = next.latest ? 'แก้วันส่ง / ราคา' : 'เสนอราคา'
   hint.textContent = changing ? 'ข้อตกลงเดิมยังมีผลจนกว่าลูกค้าจะอนุมัติการเปลี่ยนแปลง' : 'ลูกค้าจะเห็นราคาและวันส่งในแชต'
   amount.value = next.latest?.price ?? ''
   delivery.value = next.latest?.delivery || (v.ready > day(0) ? v.ready : '')
   send.textContent = changing ? 'ส่งให้ลูกค้าอนุมัติอีกครั้ง' : 'ส่งใบเสนอราคา'
   updateSum()
  }
  f.onsubmit = async e => {
   e.preventDefault()
   if (send.disabled) return
   status.className = ''
   if (base.latest && base.latest.quote !== 'revise' && Number(amount.value) === base.latest?.price && delivery.value === base.latest.delivery) {
    status.textContent = 'กรุณาเปลี่ยนราคาหรือวันส่งก่อนส่งอีกครั้ง'
    return
   }
   send.disabled = true
   status.textContent = ''
   try {
    const data = {price:amount.value,delivery:delivery.value,approved:base.approved?.id,previous:base.latest?.id || null}
    v = await call(base.approved ? 'amend' : 'quote', data)
    dirty = false
    paint()
    editor.open = false
    status.className = 'success'
    status.textContent = 'ส่งข้อเสนอแล้ว รอลูกค้าอนุมัติ'
   } catch (x) { status.textContent = explain(x) }
   finally { send.disabled = false }
  }
  editor.open = new URLSearchParams(location.search).has('edit') || !JobUI.terms(v.log).latest
  say(app, async body => { v = await call('say', {body}); paint() }, late); paint()
  stop = poll(async () => { const prior = v; const data = await call('view'); if (prior !== v) return; v = data; v.state === prior.state ? paint() : draw() })
 }
 async function open() {
  stop(); token = location.hash.slice(1); app.replaceChildren(); el(app, 'p', 'กำลังเปิดงาน…')
  try { v = await call('view'); draw() } catch (e) { app.replaceChildren(); el(app, 'h1', e.status ? 'ลิงก์นี้ใช้ไม่ได้แล้ว' : 'เปิดงานไม่ได้'); el(app, 'p', e.status ? 'อาจมีลิงก์ใหม่แทน ขอลิงก์ล่าสุดจากทีมงานได้ค่ะ' : 'ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง'); btn(app, 'ลองอีกครั้ง', open) }
 }
 try { document.getElementById('home').hidden = !localStorage.getItem('fillshion-maker') } catch {}
 window.onhashchange = open; open()
})()
