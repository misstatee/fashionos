(() => {
 const {el, btn, date, when, num, day, dl, rpc, explain, files, log, say, poll} = JobUI
 const app = document.getElementById('app'); let token, v, stop = () => {}, status
 const call = (op, p = {}) => rpc('fillshion_work_v1', {token, op, p})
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
  const box = el(app, 'div', null, 'log'); box.tabIndex = 0; box.setAttribute('role', 'log'); box.setAttribute('aria-label', 'ข้อความ'); const paint = () => log(box, v.log, 'maker', d.quantity); note(app)
  if (v.state === 'chat') {
   const f = el(app, 'form', null, 'band stack'); f.style.gap = '14px'; el(f, 'h2', 'เสนอราคา'); const g = el(f, 'div', null, 'fields'); g.style.gridTemplateColumns = 'repeat(auto-fit,minmax(130px,1fr))'
   const a = el(el(g, 'label', 'ราคาต่อตัว (บาท)'), 'input'), b = el(el(g, 'label', 'วันส่งมอบ'), 'input'); Object.assign(a, {id: 'q-price', type: 'number', min: 1, max: 9999999, step: '.01', inputMode: 'decimal', required: true}); Object.assign(b, {id: 'q-date', type: 'date', min: day(1), required: true, value: v.ready && v.ready > day(0) ? v.ready : ''})
   const t = el(f, 'div', null, 'row between'); el(t, 'span', 'รวม ' + num(d.quantity) + ' ตัว'); const sum = el(t, 'b', '–'); a.oninput = () => sum.textContent = a.value > 0 ? num(a.value * d.quantity) + ' บาท' : '–'; const go = el(f, 'button', 'ส่งใบเสนอราคา')
   f.onsubmit = async e => { e.preventDefault(); go.disabled = true; status.textContent = ''; try { v = await call('quote', {price: a.value, delivery: b.value}); if (v.state !== 'chat') return draw(); paint(); a.value = ''; sum.textContent = '–' } catch (x) { status.textContent = explain(x) } go.disabled = false }
  }
  say(app, async body => { v = await call('say', {body}); paint() }, late); paint()
  stop = poll(async () => { const s = v.state; v = await call('view'); v.state === s ? paint() : draw() })
 }
 async function open() {
  stop(); token = location.hash.slice(1); app.replaceChildren(); el(app, 'p', 'กำลังเปิดงาน…')
  try { v = await call('view'); draw() } catch (e) { app.replaceChildren(); el(app, 'h1', e.status ? 'ลิงก์นี้ใช้ไม่ได้แล้ว' : 'เปิดงานไม่ได้'); el(app, 'p', e.status ? 'อาจมีลิงก์ใหม่แทน ขอลิงก์ล่าสุดจากทีมงานได้ค่ะ' : 'ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง'); btn(app, 'ลองอีกครั้ง', open) }
 }
 try { document.getElementById('home').hidden = !localStorage.getItem('fillshion-maker') } catch {}
 window.onhashchange = open; open()
})()
