(() => {
 const {ALL, el, btn, date, when, num, day, dl, rpc, explain, files, log, say, poll} = JobUI
 const app = document.getElementById('app'), KEY = 'fillshion-jobs'
 let token = '', v = null, skip = 0, mode = '', stop = () => {}, status
 const call = (op, p = {}) => rpc('fillshion_job_v1', {token, op, p})
 const saved = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]').filter(x => /^[0-9a-f]{64}$/.test(x.token)) } catch { return [] } }
 const keep = x => { try { localStorage.setItem(KEY, JSON.stringify([x, ...saved().filter(y => y.token !== x.token)].slice(0, 20))) } catch {} }
 const step = n => [...document.querySelectorAll('#steps li')].forEach((li, i) => { li.className = i <= n ? 'on' : ''; i === n ? li.setAttribute('aria-current', 'step') : li.removeAttribute('aria-current') })
 const page = (cls, title) => { stop(); stop = () => {}; app.className = cls; app.replaceChildren(); const h = title && el(app, 'h1', title); return h }
 const note = p => { status = el(p, 'p'); status.setAttribute('role', 'status'); return status }
 async function act(b, op, p, after) { b.disabled = true; status.textContent = ''; try { v = await call(op, {skip, ...p}); mode = ''; after?.(); draw(); scrollTo(0, 0) } catch (e) { b.disabled = false; status.textContent = explain(e); if (['maker unavailable', 'not allowed now', 'quote changed'].includes(e.message)) { const m = status.textContent; v = await call('view', {skip}); draw(); status.textContent = m } } }
 const brief = d => [d.category + ' ' + num(d.quantity) + ' ตัว', 'ภายใน ' + date(d.delivery), 'ไม่เกิน ' + num(d.budget) + ' บาทต่อตัว', d.area].join(' · ')
 function summary(p) { const r = el(p, 'div', null, 'row between'); el(r, 'p', brief(v.details)); btn(r, 'แก้รายละเอียดงาน', () => { mode = 'edit'; draw() }, 'link') }

 function fields(p, d) {
  const g = el(p, 'div', null, 'fields'), out = {}
  const add = (label, k, node, parent = g) => { const l = el(parent, 'label', label); node.name = k; node.id = 'f-' + k; if (d[k] != null) node.value = d[k]; l.append(node); out[k] = node; return node }
  const pick = k => document.getElementById('options').content.querySelector(`[data-k=${k}]`).cloneNode(true), input = a => Object.assign(document.createElement('input'), a)
  add('หมวดเสื้อผ้า', 'category', pick('category')); add('จำนวน (ตัว)', 'quantity', input({type: 'number', min: 1, max: 9999999, step: 1, inputMode: 'numeric', required: true}))
  add('ต้องได้ของภายใน', 'delivery', input({type: 'date', min: day(1), required: true})); add('งบต่อตัว (บาท)', 'budget', input({type: 'number', min: 1, max: 9999999, step: '.01', inputMode: 'decimal', required: true}))
  add('ไซส์', 'sizes', input({maxLength: 150, required: true, placeholder: 'เช่น 80, 90, 100'})); add('พื้นที่ช่าง', 'area', pick('area'))
  add('ชนิดผ้า (ไม่บังคับ)', 'fabric', input({maxLength: 150, placeholder: 'เช่น คอตตอนยืด'}), p)
  add('รายละเอียดเพิ่ม (ไม่บังคับ)', 'notes', Object.assign(document.createElement('textarea'), {rows: 3, maxLength: 900, placeholder: 'เช่น กระดุมแป๊ก 4 เม็ด มีแพตเทิร์นแล้ว'}), p)
  return () => Object.fromEntries(Object.entries(out).map(([k, n]) => [k, n.value.trim()]))
 }
 const b64 = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(f) })
 function picker(p, max) {
  const l = el(p, 'label', 'แนบ techpack'), i = el(l, 'input'), s = el(p, 'small', 'PDF, JPG หรือ PNG ไม่เกิน ' + max + ' ไฟล์ ไฟล์ละไม่เกิน 3 MB'); i.type = 'file'; i.multiple = true; i.accept = 'application/pdf,image/jpeg,image/png'; i.id = 'techpack'; s.setAttribute('aria-live', 'polite'); let list = []
  i.onchange = () => { const all = [...i.files], ok = all.filter(f => ['application/pdf', 'image/jpeg', 'image/png'].includes(f.type) && f.size <= 3145728 && f.size >= 64); list = ok.slice(0, max); s.textContent = (list.length ? 'เลือกแล้ว: ' + list.map(f => f.name).join(', ') : 'ยังไม่ได้เลือกไฟล์') + (list.length < all.length ? ' · มีไฟล์ที่ใช้ไม่ได้ ตรวจชนิดและขนาดไฟล์' : '') }
  return async () => { for (const f of list) v = await call('attach', {name: f.name.slice(0, 120), mime: f.type, data: await b64(f)}) }
 }
 const S = {
  start() {
   step(0); page('split'); const a = el(app, 'section', null, 'drop'); a.append(document.getElementById('art').content.cloneNode(true)); const upload = picker(a, 3); el(a, 'p', 'เห็นเฉพาะช่างที่คุณเลือกและทีมงาน ช่างรายอื่นไม่เห็นไฟล์นี้')
   const f = el(app, 'form', null, 'stack'); f.style.flex = '1 1 440px'; const h = el(f, 'h1', 'ส่งแบบครั้งเดียว'); h.append(document.createElement('br'), 'เลือกช่างที่ทำงานนี้ได้')
   const old = saved(); if (old.length) { const n = el(f, 'div', null, 'note'); el(n, 'b', 'งานที่ส่งไว้ในเครื่องนี้'); for (const x of old.slice(0, 5)) { const r = el(n, 'div'), k = el(r, 'a', x.label); k.href = '#' + x.token } }
   const read = fields(f, {area: ALL}), c = el(f, 'div', null, 'fields')
   const tel = el(el(c, 'label', 'เบอร์โทรศัพท์'), 'input'), line = el(el(c, 'label', 'LINE ID'), 'input'); Object.assign(tel, {type: 'tel', id: 'f-phone', autocomplete: 'tel', required: true, minLength: 8, maxLength: 24, pattern: '[+0-9 \\(\\)\\-]{8,24}'}); Object.assign(line, {id: 'f-line', required: true, maxLength: 50, autocapitalize: 'off', spellcheck: false})
   el(f, 'small', 'เบอร์และ LINE ให้ทีมงานติดต่อกลับเท่านั้น ช่างไม่เห็น'); const k = el(f, 'label', null, 'check'), box = el(k, 'input'), t = el(k, 'span', 'ยินยอมให้ใช้ข้อมูลและไฟล์นี้เพื่อจับคู่ช่าง และส่งให้ช่างที่ฉันเลือก ตาม'); box.type = 'checkbox'; box.required = true; const pv = el(t, 'a', 'นโยบายความเป็นส่วนตัว'); pv.href = '/privacy.html'; pv.target = '_blank'
   const b = el(el(f, 'div', null, 'row'), 'button', 'หาช่างให้งานนี้'); note(f)
   f.onsubmit = async e => { e.preventDefault(); if (b.disabled) return; b.disabled = true; status.textContent = 'กำลังส่ง…'
    try { const d = read(); if (!token) { token = await rpc('fillshion_job_create_v1', {p: {...d, phone: tel.value.trim(), line_id: line.value.trim(), confirm: true}}); keep({token, label: d.category + ' ' + num(d.quantity) + ' ตัว ส่ง ' + date(day(0))}) }
     let bad = false; try { await upload() } catch { bad = true }
     v = await call('view'); history.replaceState(null, '', '#' + token); draw(); if (bad) status.textContent = 'ส่งงานแล้ว แต่แนบบางไฟล์ไม่สำเร็จ กด “แก้รายละเอียดงาน” เพื่อแนบใหม่ก่อนเลือกช่าง'; scrollTo(0, 0)
    } catch (x) { b.disabled = false; status.textContent = explain(x) } }
  },
  edit() {
   step(0); page('stack narrow', 'แก้รายละเอียดงาน'); files(app, v.files, call, {set textContent(x) { status.textContent = x }})
   const f = el(app, 'form', null, 'stack'); const read = fields(f, v.details), upload = v.files.length < 3 ? picker(f, 3 - v.files.length) : async () => {}
   const r = el(f, 'div', null, 'row'), b = el(r, 'button', 'บันทึกและหาช่าง'); btn(r, 'กลับ', () => { mode = ''; draw() }, 'alt'); note(f)
   f.onsubmit = async e => { e.preventDefault(); b.disabled = true; status.textContent = 'กำลังบันทึก…'; try { v = await call('change', {details: read()}); await upload(); skip = 0; v = await call('view'); mode = ''; draw(); scrollTo(0, 0) } catch (x) { b.disabled = false; status.textContent = explain(x) } }
  },
  choose() {
   step(1); const n = v.makers.length; page('stack', v.state === 'declined' ? 'ช่าง F-' + v.offer.no + (v.offer.state === 'expired' ? ' ไม่ได้ตอบภายใน 24 ชั่วโมง' : ' ไม่สะดวกรับงานนี้') : v.state === 'notfound' ? 'ยังหาช่างเพิ่มไม่ได้' : n ? 'ช่างที่รับงานนี้ได้ ' + num(v.total) + ' ราย' : 'ยังไม่มีช่างตรงเงื่อนไขนี้')
   if (v.state === 'declined') el(app, 'p', n ? 'รายละเอียดและไฟล์ยังอยู่ครบ เลือกรายอื่นต่อได้เลย' : 'รายละเอียดและไฟล์ยังอยู่ครบ ให้ระบบจัดหาช่าง หรือปรับเงื่อนไขได้')
   else if (v.state === 'notfound') el(app, 'p', 'ทีมงานลองติดต่อช่างนอกรายชื่อแล้ว ยังไม่พบรายที่รับงานนี้ได้ ลองปรับเงื่อนไขหรือเลือกจากช่างที่มี')
   else if (!n) el(app, 'p', 'ให้ทีมงานช่วยจัดหาได้ หรือลองปรับจำนวน งบ และวันส่ง')
   summary(app)
   if (n) { const g = el(app, 'div', null, 'makers'); for (const m of v.makers) card(g, m) }
   const r = el(app, 'section', null, 'band row between'), t = el(r, 'div'); el(t, 'h2', 'ช่างสำรอง ระบบจัดหาให้'); el(t, 'p', 'ทีมงานจะหาช่างเพิ่มตามเงื่อนไขนี้ ใช้เวลา 2–3 วัน และยังไม่รับประกันว่าจะหาได้'); btn(r, 'ให้ระบบจัดหา', b => act(b, 'source'), n ? 'alt' : '')
   const x = el(app, 'div', null, 'row'); if (n) el(x, 'span', 'ยังไม่ใช่ช่างที่ต้องการ'); btn(x, 'เลือกใหม่', () => { mode = 'again'; draw(); scrollTo(0, 0) }, 'alt'); note(app)
  },
  async again() {
   step(1); page('stack', 'อยากเลือกใหม่แบบไหน'); summary(app); const next = v.total - skip - v.makers.length
   const a = el(app, 'section', null, 'band mint row between'), t = el(a, 'div'); el(t, 'h2', 'ดูช่างชุดอื่น'); el(t, 'p', next > 0 ? 'ยังมีช่างอีก ' + num(next) + ' รายที่ตรงเงื่อนไขเดิม' : 'ดูครบทุกรายที่ตรงเงื่อนไขเดิมแล้ว')
   if (next > 0) btn(a, 'ดูช่างชุดถัดไป', b => { skip += 3; act(b, 'view') }); else if (skip) btn(a, 'กลับไปดูชุดแรก', b => { skip = 0; act(b, 'view') }, 'alt')
   const s = el(app, 'section'); el(s, 'h2', 'หรือลดข้อกำหนดลง'); const w = el(s, 'p', 'กำลังคำนวณ…', 'mute')
   const r = el(app, 'div', null, 'row'); btn(r, 'แก้เงื่อนไขเอง', () => { mode = 'edit'; draw() }, 'alt'); btn(r, 'กลับ', () => { mode = ''; draw() }, 'alt'); note(app)
   try { const list = await call('options'); if (mode !== 'again') return; if (!list.length) { w.textContent = 'ปรับทีละข้อแล้วยังไม่ได้ช่างเพิ่ม ลองแก้หลายข้อพร้อมกัน หรือให้ระบบจัดหา'; return } w.remove(); const u = el(s, 'ul', null, 'opts'), d = v.details
    for (const o of list) { const li = el(u, 'li', null, 'row between'), q = el(li, 'div'), T = {delivery: ['เลื่อนวันรับของเป็น ' + date(o.value), 'จากเดิม ' + date(d.delivery)], budget: ['เพิ่มงบเป็น ' + num(o.value) + ' บาทต่อตัว', 'จากเดิม ' + num(d.budget) + ' บาท'], quantity: ['เพิ่มจำนวนเป็น ' + num(o.value) + ' ตัว', 'จากเดิม ' + num(d.quantity) + ' ตัว'], area: ['รับช่างทั่วประเทศ', 'จากเดิม ' + d.area]}[o.key]; q.style.flex = '1 1 260px'; el(q, 'b', T[0]); el(q, 'div', T[1], 'mute'); el(li, 'b', 'ได้เพิ่ม ' + num(o.gain) + ' ราย'); btn(li, 'ใช้เงื่อนไขนี้', b => { skip = 0; act(b, 'change', {details: {[o.key]: o.value}}) }, 'alt') }
   } catch { w.textContent = 'คำนวณไม่สำเร็จ แก้เงื่อนไขเองได้' }
  },
  wait() { step(2); page('stack narrow', 'รอช่าง F-' + v.offer.no + ' ยืนยัน'); el(app, 'p', 'ช่างมีเวลาตอบถึง ' + when(v.offer.expires_at) + ' น. พอรับงานแล้ว ห้องแชตจะเปิดในหน้านี้'); dl(app, [['งาน', v.details.category + ' ' + num(v.details.quantity) + ' ตัว'], ['ส่งมอบได้ราว', date(v.offer.ready)], ['ราคาเริ่มต้น', v.offer.price ? num(v.offer.price) + ' บาทต่อตัว' : 'ต้องสอบถาม']]); el(app, 'p', 'ถ้าช่างไม่สะดวกหรือไม่ตอบ คุณเลือกรายอื่นต่อได้ ไม่ต้องกรอกงานใหม่', 'mute'); link(app); const r = el(app, 'div', null, 'row'); btn(r, 'ยกเลิกแล้วเลือกใหม่', b => act(b, 'cancel'), 'alt'); note(app); watch() },
  source() { step(1); page('stack narrow', 'ระบบกำลังจัดหาช่างให้'); const d = el(app, 'div', null, 'band'); el(d, 'div', 'แจ้งผลภายใน'); el(d, 'div', date(v.source_until), 'big'); el(app, 'p', 'ทีมงานกำลังติดต่อช่างนอกรายชื่อ ถ้าหาไม่ได้เราจะบอก ระหว่างรอ คุณเปลี่ยนใจไปเลือกช่างอื่นได้ตลอด'); summary(app); link(app); const r = el(app, 'div', null, 'row'); btn(r, 'ไม่รอแล้ว เลือกใหม่', b => act(b, 'cancel'), 'alt'); note(app); watch() },
  found() { step(1); page('stack', 'ระบบหาช่างให้ได้แล้ว'); summary(app); const g = el(app, 'div', null, 'makers'); card(g, v.offer, true); const r = el(app, 'div', null, 'row'); btn(r, 'ไม่เลือก ดูช่างอื่น', b => act(b, 'cancel'), 'alt'); note(app) },
  chat() {
   step(3); const done = v.state === 'agreed'; page('split'); const c = el(app, 'section', null, 'chat'); el(c, 'h1', 'คุยกับช่าง F-' + v.offer.no); const box = el(c, 'div', null, 'log'); box.tabIndex = 0; box.setAttribute('role', 'log'); box.setAttribute('aria-label', 'ข้อความ')
   const paint = () => log(box, v.log, 'brand', v.details.quantity, (q, m) => { const r = el(q, 'div', null, 'row'); btn(r, 'ตกลงราคานี้', b => act(b, 'agree', {id: m.id})); btn(r, 'ขอปรับราคา', b => act(b, 'revise', {id: m.id}), 'alt') })
   say(c, async body => { v = await call('say', {body}); paint() }, {set textContent(x) { status.textContent = x }}); note(c)
   const a = el(app, 'aside', null, 'side'); el(a, 'h2', 'งานนี้'); dl(a, [['สินค้า', v.details.category], ['จำนวน', num(v.details.quantity) + ' ตัว'], ['ไซส์', v.details.sizes], ['ผ้า', v.details.fabric], ['ต้องได้ของ', date(v.details.delivery)], ['เพิ่มเติม', v.details.notes]]); files(a, v.files, call, status); el(a, 'p', done ? 'ตกลงราคาแล้ว ให้ช่างทำตัวอย่างและรอคุณอนุมัติก่อนเย็บทั้งล็อต' : 'หลังตกลงราคา ช่างจะทำตัวอย่างให้คุณอนุมัติก่อนเย็บทั้งล็อต'); link(a); paint()
   stop = poll(async () => { const s = v.state; v = await call('view'); v.state === s ? paint() : draw() })
  }
 }
 function card(g, m, take) {
  const a = el(g, 'article', null, 'maker'), h = el(a, 'header'); el(h, 'h2', 'ช่าง F-' + m.no); el(h, 'div', m.province); const b = el(a, 'div'), t = el(b, 'div'); el(t, 'small', 'ส่งมอบได้ราว'); el(t, 'div', date(m.ready), 'big')
  const amount = m.moq && m.max ? num(m.moq) + '–' + num(m.max) + ' ตัว' : m.moq ? num(m.moq) + ' ตัวขึ้นไป' : m.max ? 'ไม่เกิน ' + num(m.max) + ' ตัว' : 'ต้องสอบถาม'
  dl(b, [['รับได้', amount], ['เริ่มต้น', m.price ? num(m.price) + ' บาทต่อตัว' : 'ต้องสอบถาม']]); el(b, 'p', [m.main && 'ถนัด' + v.details.category, m.level === 'proven' ? 'ผ่านงานจริงแล้ว' : 'ตรวจผลงานแล้ว ยังไม่เคยผ่านงานจริงกับเรา', m.reference && 'ลูกค้าเก่ายืนยัน'].filter(Boolean).join(' · ')); btn(b, 'เลือกช่างนี้', x => act(x, take ? 'take' : 'pick', {no: m.no}))
 }
 function link(p) { const n = el(p, 'div', null, 'note'); el(n, 'p', 'เก็บลิงก์หน้านี้ไว้ ใช้กลับมาดูงานและแชต อย่าส่งต่อให้คนที่ไม่เกี่ยวข้อง'); btn(n, 'คัดลอกลิงก์', async b => { try { await navigator.clipboard.writeText(location.href); b.textContent = 'คัดลอกแล้ว' } catch { b.textContent = 'คัดลอกจากแถบที่อยู่ด้านบนได้เลย' } }, 'link') }
 function watch() { stop = poll(async () => { const s = v.state; const n = await call('view', {skip}); if (n.state !== s) { v = n; draw() } }) }
 function draw() { if (mode) return S[mode](); ({choose: S.choose, declined: S.choose, notfound: S.choose, wait: S.wait, source: S.source, found: S.found, chat: S.chat, agreed: S.chat})[v.state]() }
 async function open() {
  stop(); token = location.hash.slice(1); skip = 0; mode = ''; v = null
  if (!token) return S.start()
  page('stack narrow'); el(app, 'p', 'กำลังเปิดงาน…')
  try { v = await call('view'); keep({token, label: saved().find(x => x.token === token)?.label || v.details.category + ' ' + num(v.details.quantity) + ' ตัว'}); draw() }
  catch (e) { page('stack narrow', e.status ? 'ไม่พบงานนี้' : 'เปิดงานไม่ได้'); el(app, 'p', e.status ? 'ตรวจว่าคัดลอกลิงก์มาครบทั้งบรรทัด' : 'ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง'); btn(app, 'ลองอีกครั้ง', open) }
 }
 document.getElementById('mine').onclick = e => { e.preventDefault(); if (location.hash) location.hash = ''; else open() }
 window.onhashchange = open; open()
})()
