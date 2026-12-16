// หน้าช่าง: งานที่เข้ามา คุยกับทีมงาน และโปรไฟล์ที่ช่างแก้เองได้ ลิงก์ส่วนตัวอยู่หลัง # จึงไม่ถูกส่งไปกับการเปิดหน้า
(() => {
 const {el, btn, date, when, num, day, dl, rpc, log, say, poll} = JobUI, app = document.getElementById('app'), KEY = 'fillshion-maker'
 let token, v, stop = () => {}
 const call = async (op, p = {}) => {
  const owner = token
  const data = await rpc('fillshion_maker_v1', {token, op, p})
  if (token !== owner) throw Error('link changed')
  return data
 }
 const why = e => ({'location missing': 'ยังแสดงในหน้าค้นหาไม่ได้ เพราะจังหวัดไม่ถูกต้อง แจ้งทีมงานในช่องคุยได้เลย', 'not approved': 'แก้ได้หลังทีมงานตรวจแล้ว', 'offer closed': 'งานนี้ปิดแล้ว', busy: 'ส่งข้อความถี่เกินไป รอสักครู่แล้วลองใหม่', 'invalid profile': 'ตรวจตัวเลขอีกครั้ง จำนวนขั้นต่ำต้องไม่เกินจำนวนสูงสุด'})[e.message] || JobUI.explain(e)
 const STATE = {wait: 'รอคุณตอบ', chat: 'กำลังคุยกับลูกค้า', agreed: 'ตกลงราคาแล้ว'}
 const line = p => { const s = el(p, 'p'); s.setAttribute('role', 'status'); return s }
 function availability(host) {
  const card = el(host, 'section', null, 'availability')
  const top = el(card, 'div', null, 'shop-status')
  const dot = el(top, 'span', null, 'lamp')
  dot.setAttribute('aria-hidden','true')
  const copy = el(top, 'div')
  el(copy, 'small', 'สถานะรับงานใหม่')
  const title = el(copy, 'h2')
  const controls = el(card, 'div', null, 'shop-buttons')
  controls.setAttribute('role', 'group')
  controls.setAttribute('aria-label', 'เปลี่ยนสถานะรับงาน')
  const status = line(card)
  const buttons = []
  let busy = false
  for (const [value, name] of [['open','พร้อมรับงานทันที'],['limited','รับงานได้บางส่วน'],['advance','รับจองคิวล่วงหน้า'],['full','คิวเต็ม'],['stopped','หยุดรับงานชั่วคราว']]) {
   const button = btn(controls, name, async () => {
    if (busy || button.getAttribute('aria-pressed') === 'true') return
    busy = true
    buttons.forEach(b => b.disabled = true)
    status.className = ''
    status.textContent = 'กำลังบันทึก…'
    try {
     v = await call('availability', {queue:value})
     paint()
     status.className = 'ok'
     status.textContent = 'บันทึกแล้ว · งานที่รับไว้ยังอยู่ครบ'
    } catch (e) { status.textContent = why(e) }
    finally { busy = false; buttons.forEach(b => b.disabled = false) }
   }, value)
   buttons.push(button)
  }
  return () => {
   const p = v.profile
   card.hidden = !p
   if (!p) return
   const state = p.paused ? 'stopped' : p.queue_state
   card.dataset.state = state || 'unknown'
   title.textContent = {advance:'รับจองคิวล่วงหน้า',full:'คิวเต็ม',stopped:'หยุดรับงานชั่วคราว',open:'พร้อมรับงานทันที',limited:'รับงานได้บางส่วน'}[state] || 'ยังไม่ระบุความพร้อม'
   dot.textContent = ['full','stopped'].includes(state) ? '−' : state === 'open' ? '✓' : state ? '…' : '?'
   for (const b of buttons) b.setAttribute('aria-pressed', b.className === state)
  }
 }
 function jobs(box) {
  const key = JSON.stringify(v.jobs)
  if (box.dataset.key === key) return
  box.dataset.key = key
  box.replaceChildren()
  const heading = el(box, 'div', null, 'row between')
  el(heading, 'h2', 'งานของฉัน')
  el(heading, 'span', num(v.jobs.length) + ' งาน', 'count')
  if (!v.jobs.length) {
   el(box, 'p', v.status === 'review' ? 'เมื่อทีมงานตรวจข้อมูลแล้ว งานที่ลูกค้าเลือกคุณจะขึ้นตรงนี้' : 'ยังไม่มีงานเข้ามา เมื่อมีงาน คุณจะเห็นวันส่งและราคาที่ลูกค้าอนุมัติที่นี่', 'empty-jobs')
   return
  }
  const st = line(box)
  for (const j of v.jobs) {
   const card = el(box, 'article', null, 'order')
   const top = el(card, 'div', null, 'row between')
   el(top, 'h3', j.category + ' · ' + num(j.quantity) + ' ตัว')
   el(top, 'span', j.state === 'wait' ? 'รอคุณตอบ' : j.proposal ? (j.proposal.quote === 'revise' ? 'ลูกค้าขอปรับ' : 'รอลูกค้าอนุมัติ') : STATE[j.state], 'order-label')
   if (j.state === 'wait') el(card, 'b', 'ตอบภายใน ' + when(j.expires_at) + ' น.')
   el(card, 'small', 'วันที่ลูกค้าต้องการ ' + date(j.delivery))
   JobUI.summary(el(card,'div',null,'deals'), j, j.quantity)
   const actions = el(card, 'div', null, 'row')
   async function visit(edit) {
    const buttons = [...actions.querySelectorAll('button')]
    buttons.forEach(b => b.disabled = true)
    try {
     const link = await call('work', {offer:j.offer})
     buttons.forEach(b => b.disabled = false)
     location.href = '/work.html' + (edit ? '?edit=1' : '') + '#' + link
    } catch (e) { st.textContent = why(e); buttons.forEach(b => b.disabled = false) }
   }
   if (j.state !== 'wait') btn(actions, j.approved || j.proposal ? 'แก้วันส่ง / ราคา' : 'เสนอราคา', () => visit(true))
   btn(actions, j.state === 'wait' ? 'ดูแบบและตอบ' : 'เปิดแชต', () => visit(false), j.state === 'wait' ? '' : 'alt')
  }
 }
 function profile(box) {
  const p = v.profile; el(box, 'h2', 'ข้อมูลที่ลูกค้าใช้เลือกคุณ'); if (!p) { el(box, 'p', 'แก้ขั้นต่ำ ราคา และคิวงานเองได้ตรงนี้ หลังทีมงานตรวจข้อมูลแล้ว'); return }
  const f = el(box, 'form', null, 'prof')
  el(f, 'small', 'ราคาเริ่มต้นใช้สำหรับงานใหม่ การแก้ไขตรงนี้ไม่มีผลต่อราคาที่อนุมัติแล้ว')
  const g = el(f, 'div', null, 'fields'), put = (label, name, a = {}) => { const i = el(el(g, 'label', label), 'input'); Object.assign(i, {name, type: 'number', min: 1, max: 9999999, inputMode: 'numeric', ...a}); i.value = p[name] ?? ''; return i }
  put('ขั้นต่ำต่อแบบ (ตัว)', 'moq'); put('รับได้สูงสุดต่อแบบ (ตัว)', 'max_qty'); put('เย็บได้วันละ (ตัว)', 'per_day'); put('กำลังผลิตต่อเดือน (ตัว)', 'monthly_capacity'); put('ราคาเริ่มต้นต่อตัว (บาท)', 'start_price', {step: '.01', inputMode: 'decimal'}); put('เริ่มรับงานได้วันที่', 'available_from', {type: 'date', min: '', max: '', inputMode: ''})
  const c = el(f, 'label', null, 'check'), k = el(c, 'input'); k.type = 'checkbox'; k.name = 'listing'; k.checked = v.listing; el(c, 'span', 'ให้ลูกค้าเห็นฉันบนแผนที่และหน้าค้นหา แสดงรหัสช่าง จังหวัด เขต ประเภท งานที่รับ จำนวนขั้นต่ำ กำลังผลิต และคิว ไม่แสดงชื่อร้านหรือช่องทางติดต่อ')
  const go = el(f, 'button', 'บันทึก'), st = line(f)
  f.oninput = () => { st.textContent = '' }
  f.onsubmit = async e => { e.preventDefault(); if (go.disabled) return; go.disabled = true; st.textContent = ''; st.className = ''; const d = Object.fromEntries(new FormData(f)); d.listing = k.checked
   try { v = await call('save', d); st.className = 'ok'; st.textContent = 'บันทึกแล้ว ใช้กับงานใหม่หลังจากนี้'; paint() } catch (x) { st.textContent = why(x) } go.disabled = false }
  const x = el(box, 'div', null, 'fixed'); el(x, 'b', 'ช่าง F-' + p.no + ' · ' + (p.level === 'proven' ? 'ผ่านงานจริงแล้ว' : 'ตรวจผลงานแล้ว')); dl(x, [['งานที่รับ', p.products.join(', ')], ['ถนัดที่สุด', p.main], ['พื้นที่', [p.district, p.province].filter(Boolean).join(' ')]]); el(x, 'small', 'ส่วนนี้ต้องให้ทีมงานตรวจก่อน ถ้าอยากเปลี่ยน บอกในช่องคุยกับทีมงานได้เลย')
 }
 let paint = () => {}
 function draw() {
  stop(); app.replaceChildren(); const h = el(app, 'div', null, 'hello'); el(h, 'small', 'หน้าช่างของฉัน', 'maker-title'); el(h, 'h1', v.name); el(h, 'p', v.status === 'review' ? 'ได้รับข้อมูลแล้ว ทีมงานกำลังตรวจ ระหว่างนี้รับงานอื่นได้ตามปกติ' : 'ดูงาน ปรับคิว และคุยกับทีมงานได้ในหน้านี้')
  const showAvailability = availability(h)
  const keep = el(h, 'div', null, 'keep'); el(keep, 'span', 'เก็บลิงก์หน้านี้ไว้ ใช้เปิดจากเครื่องอื่นได้ อย่าส่งต่อให้คนอื่น'); btn(keep, 'คัดลอกลิงก์', async b => { const u = location.origin + '/maker.html#' + token; try { await navigator.clipboard.writeText(u); b.textContent = 'คัดลอกแล้ว' } catch { prompt('คัดลอกลิงก์นี้', u) } }, 'link')
  const L = el(app, 'div', null, 'left'), J = el(L, 'section'), P = el(L, 'section'), T = el(app, 'section', null, 'talk'); profile(P)
  el(T, 'h2', 'คุยกับทีมงาน'); const none = el(T, 'p', 'มีคำถาม อยากเปลี่ยนงานที่รับ หรือส่งข่าว พิมพ์ไว้ตรงนี้ได้เลย', 'mute'), box = el(T, 'div', null, 'log'); box.tabIndex = 0; box.setAttribute('role', 'log'); box.setAttribute('aria-label', 'ข้อความกับทีมงาน'); const st = line(T)
  say(T, async body => { try { v = await call('say', {body}) } catch (e) { throw Error(e.message) } paint() }, {set textContent(x) { st.textContent = x }})
  paint = () => { showAvailability(); jobs(J); none.hidden = v.notes.length > 0; box.hidden = !v.notes.length; log(box, v.notes, 'maker') }
  paint(); stop = poll(async () => { const s = v.status; v = await call('view'); s === v.status ? paint() : draw() })
 }
 async function open() {
  stop(); const h = location.hash.slice(1); let old; try { old = localStorage.getItem(KEY) } catch {}
  token = /^[0-9a-f]{64}$/.test(h) ? h : old; app.replaceChildren()
  if (!token) { const b = el(app, 'div', null, 'hello no-link'); el(b, 'h1', 'หน้าช่างเปิดจากลิงก์ของคุณ'); el(b, 'p', 'ลิงก์ได้ตอนสมัคร ถ้าหาไม่เจอ ขอลิงก์ใหม่จากทีมงานได้ ถ้ายังไม่เคยสมัคร เริ่มได้ที่นี่ค่ะ'); const a = el(el(b, 'p'), 'a', 'สมัครเป็นผู้ผลิตฟรี', 'btn'); a.href = '/apply.html'
   const form = el(b, 'form', null, 'unlock')
   const field = el(el(form,'label','วางลิงก์หน้าช่างของคุณ'),'input')
   Object.assign(field,{type:'password',autocomplete:'off',placeholder:'ลิงก์ส่วนตัวจากทีมงาน',required:true})
   el(form,'button','เปิดหน้าของฉัน')
   const error = line(form)
   form.onsubmit = e => {
    e.preventDefault()
    try {
     const link = new URL(field.value.trim())
     if (link.origin !== location.origin || link.pathname !== '/maker.html' || !/^#[0-9a-f]{64}$/.test(link.hash)) throw Error()
     field.value = ''
     location.hash = link.hash
    } catch { error.textContent = 'ตรวจสอบลิงก์หน้าช่างจากทีมงานอีกครั้ง' }
   }
   return }
  el(app, 'p', 'กำลังเปิดหน้าช่าง…')
  try { v = await call('view'); try { localStorage.setItem(KEY, token) } catch {} if (!h) history.replaceState(null, '', '#' + token); draw() } catch (e) {
   app.replaceChildren(); const b = el(app, 'div', null, 'hello'); if (e.status === 400 && old === token) try { localStorage.removeItem(KEY) } catch {}
   el(b, 'h1', e.status === 400 ? 'ลิงก์นี้ใช้ไม่ได้แล้ว' : 'เปิดหน้าช่างไม่ได้'); el(b, 'p', e.status === 400 ? 'อาจมีลิงก์ใหม่แทน ขอลิงก์ล่าสุดจากทีมงานได้ค่ะ' : 'ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง'); btn(el(b, 'p'), 'ลองอีกครั้ง', open) }
 }
 window.addEventListener('pageshow', e => { if (e.persisted) open() })
 window.onhashchange = open; open()
})()
