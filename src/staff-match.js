// ส่วนจับคู่ในหน้าทีมงาน ทุกคำสั่งวิ่งผ่าน /api/staff ด้วย call()
(() => {
 const CATS = ['เสื้อผ้าผู้ใหญ่','เสื้อผ้าเด็ก','เสื้อผ้าสัตว์เลี้ยง','ชุดออกกำลังกาย','ชุดว่ายน้ำ','อื่นๆ']
 const baht = v => Number(v).toLocaleString('th-TH', {maximumFractionDigits: 2})
 function el(parent, tag, text, cls) { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; parent.append(n); return n }
 function field(parent, label, name, value, attrs = {}) { const l = el(parent, 'label', label), i = document.createElement(attrs.tag || 'input'); delete attrs.tag; Object.assign(i, {name, ...attrs}); i.value = value ?? ''; l.append(i); return i }
 function check(parent, label, name, on, value) { const l = el(parent, 'label'), i = document.createElement('input'); i.type = 'checkbox'; i.name = name; i.checked = !!on; if (value) i.value = value; l.append(i, label); return i }
 async function guard(btn, status, fn) { btn.disabled = true; status.textContent = ''; try { await fn() } catch { status.textContent = 'ทำรายการไม่สำเร็จ ตรวจข้อมูลหรือเข้าสู่ระบบใหม่แล้วลองอีกครั้ง' } finally { if (btn.isConnected) btn.disabled = false } }
 async function copy(text, status, done) { try { await navigator.clipboard.writeText(text); status.textContent = done } catch { status.textContent = 'คัดลอกอัตโนมัติไม่ได้ กรุณาเลือกข้อความแล้วคัดลอกเอง' } }

 // Make a fresh thumbnail with no original file metadata.
 async function thumbnail(url) {
  const img = new Image()
  if (!url?.startsWith('data:image/jpeg;base64,/9j/')) throw Error()
  img.src = url
  await img.decode()
  const canvas = document.createElement('canvas')
  for (const size of [320, 240, 160, 100]) {
   const ratio = Math.min(1, size / Math.max(img.width, img.height))
   canvas.width = Math.max(1, img.width * ratio)
   canvas.height = Math.max(1, img.height * ratio)
   canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
   const jpeg = canvas.toDataURL('image/jpeg', .77)
   if (jpeg.length <= 32000) return jpeg
  }
  throw Error()
 }

 // ใบสมัคร → ช่างที่ตรวจแล้ว
 async function maker(box, row, call) {
  const sec = el(box, 'section', null, 'fm'), d = row.detail || {}
  el(sec, 'h3', 'เพิ่มเข้ารายชื่อจับคู่')
  el(sec, 'p', 'ตรวจข้อมูลกับผู้ผลิตก่อนอนุมัติ ไม่จำเป็นต้องมีรูปผลงาน ลูกค้าจะเห็นเฉพาะรหัส จังหวัด และข้อมูลการผลิต ไม่เห็นชื่อร้านหรือเบอร์')
  const status0 = el(sec, 'p', 'กำลังโหลด…'); status0.setAttribute('role', 'status')
  let m; try { m = await call('maker', {app: row.id}) } catch { status0.textContent = 'โหลดข้อมูลจับคู่ไม่ได้'; return }
  status0.remove()
  const canList = m?.listing_allowed === true, canShare = canList && m?.photo_allowed === true && !!d.photo
  const known = !!m?.application; if (!known) m = {products: (m?.suggested || []).filter(x => CATS.includes(x)), province: row.province || d.province, district: m?.district || d.district, listed: false, queue_state:d.ready?.queue_state, per_day:Number(d.ready?.per_day)||null, monthly_capacity:Number(d.ready?.monthly_capacity)||null, available_from: /เริ่มรับงานได้: [^\n]*\((20\d\d-\d\d-\d\d)\)\s*$/.exec(d.skill || '')?.[1], moq: /^[1-9][0-9]{0,6}$/.test(d.moq) ? d.moq : ''}
  const form = el(sec, 'form'); form.style.cssText = 'all:unset;display:block'
  const level = field(form, 'ระดับการตรวจ', 'level', '', {tag: 'select'})
  for (const [v, t] of [['reviewed', 'ตรวจข้อมูลโปรไฟล์แล้ว'], ['proven', 'ผ่านงานจริงกับเราแล้ว']]) { const o = el(level, 'option', t); o.value = v }
  level.value = m.level || 'reviewed'
  el(form, 'div', 'หมวดที่รับ'); const cats = el(form, 'div', null, 'fm-checks')
  for (const c of CATS) check(cats, c, 'products', m.products.includes(c), c)
  const main = field(form, 'หมวดที่ถนัดที่สุด', 'main_product', '', {tag: 'select'})
  el(main, 'option', 'ยังไม่ระบุ').value = ''; for (const c of CATS) el(main, 'option', c); main.value = m.main_product || ''
  const two = el(form, 'div', null, 'fm-two')
  field(two, 'จังหวัด', 'province', m.province, {required: true, maxLength: 60}); field(two, 'เขต / อำเภอ', 'district', m.district || d.district, {maxLength: 60})
  field(two, 'ขั้นต่ำต่อแบบ (ตัว)', 'moq', m.moq, {type: 'number', min: 1, max: 9999999})
  field(two, 'รับได้สูงสุดต่อแบบ (ตัว)', 'max_qty', m.max_qty, {type: 'number', min: 1, max: 9999999})
  field(two, 'เย็บได้วันละ (ตัว)', 'per_day', m.per_day, {type: 'number', min: 1, max: 99999})
  field(two, 'ราคาเริ่มต้นต่อตัว (บาท)', 'start_price', m.start_price, {type: 'number', min: 1, max: 9999999, step: '.01'})
  field(two, 'เริ่มรับงานได้วันที่', 'available_from', m.available_from, {type: 'date'})
  field(two, 'กำลังผลิตต่อเดือน (ตัว) ตามที่ช่างแจ้ง', 'monthly_capacity', m.monthly_capacity, {type:'number', min:1, max:9999999})
  const queue = field(two, 'สถานะคิวที่ช่างยืนยัน', 'queue_state', '', {tag:'select'})
  for (const [value, label] of [['','ไม่ระบุ'],['open','พร้อมรับงานทันที'],['limited','รับงานได้บางส่วน'],['advance','รับจองคิวล่วงหน้า'],['stopped','หยุดรับงานชั่วคราว'],['full','คิวเต็ม']]) el(queue,'option',label).value = value
  queue.value = m.queue_state || ''
  const flags = el(form, 'div', null, 'fm-checks')
  check(flags, 'ลูกค้าเก่ายืนยันแล้ว', 'reference_ok', m.reference_ok); check(flags, 'พักรับงาน', 'paused', m.paused); const listing = check(flags, canList ? 'อนุมัติแสดงในแผนที่และหน้าค้นหา' : 'ไม่มีความยินยอมให้เผยแพร่', 'listed', canList && m.listed && m.publication_approved)
  listing.disabled = !canList
  const verification={"identity": "ตรวจสอบตัวตน", "site": "ตรวจสอบสถานที่ผลิต", "skill": "ทดสอบฝีมือ", "nda": "ยอมรับข้อตกลงรักษาความลับ"}
  for(const [key,title] of Object.entries(verification))check(flags,title,'verify_'+key,m.checks?.[key]===true)
  const share = check(flags, canShare ? 'ตรวจรูปแล้ว ไม่มีข้อมูลส่วนตัวหรือช่องทางติดต่อ อนุมัติให้แสดงรูป' : 'ไม่มีรูปที่อนุญาตให้เผยแพร่', 'share_photo', !!m.public_preview && canShare)
  listing.onchange = () => { share.disabled = !canShare || !listing.checked; if (share.disabled) share.checked = false }
  listing.onchange()
  const save = el(form, 'button', known ? 'บันทึกการแก้ไข' : 'เพิ่มเข้ารายชื่อจับคู่'), status = el(form, 'p'); status.setAttribute('role', 'status')
  form.onsubmit = e => { e.preventDefault(); const f = new FormData(form), p = Object.fromEntries(f); p.products = f.getAll('products'); p.reference_ok = f.has('reference_ok'); p.paused = f.has('paused'); p.listed = f.has('listed'); p.checks=Object.fromEntries(Object.keys(verification).map(k=>[k,f.has('verify_'+k)]))
   if (!p.products.length) { status.textContent = 'เลือกหมวดที่รับอย่างน้อย 1 หมวด'; return }
   if (p.main_product && !p.products.includes(p.main_product)) { status.textContent = 'หมวดที่ถนัดที่สุดต้องอยู่ในหมวดที่รับ'; return }
   guard(save, status, async () => { if (canShare && p.listed && share.checked) p.public_preview = await thumbnail(d.photo)
    const r = await call('maker_save', {app: row.id, p}); save.textContent = 'บันทึกการแก้ไข'; status.textContent = !p.listed||p.paused?'บันทึกแล้ว ยังไม่เผยแพร่':'บันทึกแล้ว ลูกค้าจะเห็นเป็น ช่าง F-' + r.no }) }
 }

 // งานจับคู่: ส่งลิงก์ให้ช่างที่ลูกค้าเลือก และจัดหาช่างสำรอง
 const STATE = {choose: 'ลูกค้ากำลังเลือกช่าง', wait: 'รอช่างยืนยัน', declined: 'ช่างไม่รับ ลูกค้ากำลังเลือกใหม่', source: 'ต้องจัดหาช่างให้', notfound: 'แจ้งลูกค้าแล้วว่าหาไม่ได้', found: 'เสนอช่างแล้ว รอลูกค้าเลือก', chat: 'กำลังคุยกัน', agreed: 'ตกลงราคาแล้ว'}
 const day = v => v ? new Date(v + 'T12:00:00+07:00').toLocaleDateString('th-TH', {day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Bangkok'}) : '—'
 async function jobs(box, call, site) {
  const [{jobs, makers}, homes] = await Promise.all([call('jobs', {}), call('inbox', {}).catch(() => [])]), home = j => homes.find(x => x.no === j.maker_no && x.page)
  box.replaceChildren(); const sec = el(box, 'section', null, 'fm'); sec.style.cssText = 'border:0;margin:0;padding:0'; const status = el(sec, 'p'); status.setAttribute('role', 'status')
  if (!jobs.length) { el(sec, 'p', 'ยังไม่มีงานจากหน้าเลือกช่าง'); return }
  const urgent = j => j.state === 'source' || j.state === 'wait' ? 0 : 1, ul = el(sec, 'ul', null, 'fm-list')
  for (const j of [...jobs].sort((a, b) => urgent(a) - urgent(b))) {
   const d = j.details, li = el(ul, 'li'), h = el(li, 'div', null, 'fm-head'); el(h, 'b', d.category + ' ' + baht(d.quantity) + ' ตัว'); el(h, 'span', j.state === 'wait' && !j.linked ? home(j) ? 'งานขึ้นในหน้าช่างแล้ว' : 'ต้องส่งลิงก์ให้ช่าง' : STATE[j.state], urgent(j) ? '' : 'fm-ask')
   el(li, 'div', 'ต้องได้ของ ' + day(d.delivery) + ' · งบ ' + baht(d.budget) + ' บาทต่อตัว · ' + d.area); el(li, 'small', 'ลูกค้า: ' + j.phone + ' · LINE ' + j.line_id)
   if (j.maker_no) el(li, 'div', 'ช่าง F-' + j.maker_no + ' · ' + j.maker_name + ' · ' + j.maker_contact)
   if (j.state === 'wait' && home(j)) el(li, 'small', (home(j).last_seen ? 'ช่างเปิดหน้าล่าสุด ' + stamp(home(j).last_seen) : 'ช่างยังไม่เคยเปิดหน้าช่าง') + ' · ยังไม่มีแจ้งเตือนอัตโนมัติ โทรบอกช่างด้วย')
   const act = el(li, 'div', null, 'fm-row'), say = el(li, 'div')
   if (['wait', 'chat', 'agreed'].includes(j.state) && !home(j)) { if (j.state === 'wait') el(act, 'small', 'ช่างต้องตอบก่อน ' + new Date(j.expires_at).toLocaleString('th-TH', {dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Bangkok'})); const b = el(act, 'button', j.linked ? 'สร้างลิงก์ช่างใหม่' : 'สร้างลิงก์ให้ช่าง', j.linked ? 'fm-plain' : ''); b.type = 'button'
    b.onclick = () => guard(b, status, async () => { const url = site + '/work.html#' + await call('link', {offer: j.offer}); say.replaceChildren(); el(say, 'div', url, 'fm-link'); const c = el(say, 'button', 'คัดลอกข้อความส่งช่าง'); c.type = 'button'; c.style.marginTop = '8px'; c.onclick = () => copy('สวัสดีค่ะ มีลูกค้าเลือกคุณให้ทำ' + d.category + ' ' + baht(d.quantity) + ' ตัวค่ะ\nดูแบบ ตอบรับ และคุยกับลูกค้าได้ที่ลิงก์นี้ ไม่มีค่าใช้จ่าย\n' + url, status, 'คัดลอกแล้ว ส่งให้ ' + j.maker_name + ' ที่ ' + j.maker_contact); b.textContent = 'สร้างลิงก์ช่างใหม่'; b.className = 'fm-plain' }) }
   if (j.state === 'source') { el(act, 'small', 'ต้องแจ้งผลภายใน ' + day(j.source_until)); if (makers.length) { const s = field(say, 'ช่างที่ตกลงรับงานนี้กับเราแล้ว', 'maker', '', {tag: 'select'}); for (const m of makers) el(s, 'option', 'F-' + m.no + ' · ' + m.name).value = m.id; s.value = makers[0].id; const r = field(say, 'วันส่งมอบโดยประมาณ', 'ready', '', {type: 'date'}), b = el(say, 'button', 'เสนอช่างรายนี้ให้ลูกค้า'); b.type = 'button'; b.onclick = () => guard(b, status, async () => { await call('assign', {job: j.id, maker: s.value, ready: r.value}); await jobs_(box, call, site) }) } else el(say, 'p', 'เพิ่มช่างเข้ารายชื่อจับคู่จากใบสมัครผู้ผลิตก่อน')
    const n = el(act, 'button', 'หาไม่ได้ แจ้งลูกค้า', 'fm-plain'); n.type = 'button'; n.onclick = () => guard(n, status, async () => { await call('notfound', {job: j.id}); await jobs_(box, call, site) }) }
  }
 }
 const jobs_ = jobs
 // ข้อความช่าง: รายชื่อทุกคน เปิดคุย และออกลิงก์หน้าช่าง
 const stamp = v => new Date(v).toLocaleString('th-TH', {dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Bangkok'})
 async function inbox(box, call, site) {
  const list = await call('inbox', {}); FillshionStaff.badge?.(list.filter(x => x.unread).length)
  box.replaceChildren(); const sec = el(box, 'section', null, 'fm'); sec.style.cssText = 'border:0;margin:0;padding:0'
  if (!list.length) { el(sec, 'p', 'ยังไม่มีช่างสมัคร'); return }
  const ul = el(sec, 'ul', null, 'fm-list')
  for (const x of list) {
   const li = el(ul, 'li'), h = el(li, 'div', null, 'fm-head'); el(h, 'b', x.name + (x.no ? ' · F-' + x.no : ' · รอตรวจ')); el(h, 'span', x.unread ? x.unread + ' ข้อความใหม่' : stamp(x.at), x.unread ? 'fm-ask' : '')
   if (x.last) el(li, 'div', {maker: 'ช่าง: ', team: 'คุณ: ', system: ''}[x.sender] + x.last, 'fm-last'); el(li, 'small', !x.page ? 'ยังไม่มีหน้าช่าง · ' + x.contact : x.last_seen ? 'เปิดหน้าช่างล่าสุด ' + stamp(x.last_seen) : 'ยังไม่เคยเปิดหน้าช่าง · ' + x.contact)
   const b = el(el(li, 'div', null, 'fm-row'), 'button', 'เปิดคุย', x.unread ? '' : 'fm-plain'); b.type = 'button'; b.onclick = () => thread(box, x, call, site)
  }
 }
 async function thread(box, x, call, site) {
  box.replaceChildren(); const sec = el(box, 'section', null, 'fm'); sec.style.cssText = 'border:0;margin:0;padding:0'; const back = el(sec, 'button', '← ช่างทั้งหมด', 'fm-plain'); back.type = 'button'
  el(sec, 'h3', x.name + (x.no ? ' · F-' + x.no : ' · รอตรวจ')); const log = el(sec, 'div', null, 'fm-log'), status = el(sec, 'p'); status.setAttribute('role', 'status'); log.tabIndex = 0; log.setAttribute('role', 'log')
  back.onclick = () => guard(back, status, () => inbox(box, call, site))
  const paint = l => { log.replaceChildren(); if (!l.length) el(log, 'p', 'ยังไม่มีข้อความ'); for (const m of l) { const d = el(log, 'div', null, 'fm-msg ' + m.from); el(d, 'div', m.body); el(d, 'small', stamp(m.at)) } log.scrollTop = log.scrollHeight }
  try { paint(await call('thread', {app: x.app})) } catch { status.textContent = 'โหลดข้อความไม่ได้' }
  const f = el(sec, 'form'); f.style.cssText = 'all:unset;display:block'; const t = field(f, 'ตอบช่าง', 'body', '', {tag: 'textarea', rows: 3, maxLength: 1000, required: true}), send = el(f, 'button', 'ส่งข้อความ')
  f.onsubmit = e => { e.preventDefault(); if (!t.value.trim()) return; guard(send, status, async () => { paint(await call('note', {app: x.app, p: {body: t.value.trim()}})); t.value = ''; status.textContent = x.page ? 'ส่งแล้ว ช่างเห็นเมื่อเปิดหน้าช่าง' : 'บันทึกแล้ว แต่ช่างยังไม่มีลิงก์ ออกลิงก์ด้านล่างก่อน' }) }
  const g = el(sec, 'div', null, 'fm-row'), b = el(g, 'button', x.page ? 'ออกลิงก์หน้าช่างใหม่ (ลิงก์เดิมจะใช้ไม่ได้)' : 'ออกลิงก์หน้าช่าง', 'fm-plain'), out = el(sec, 'div'); b.type = 'button'
  b.onclick = () => guard(b, status, async () => { const url = site + '/maker.html#' + await call('page', {app: x.app}); x.page = true; out.replaceChildren(); el(out, 'div', url, 'fm-link'); const c = el(out, 'button', 'คัดลอกลิงก์ส่งช่าง'); c.type = 'button'; c.style.marginTop = '8px'; c.onclick = () => copy('หน้าช่างของคุณใน Fillshion ค่ะ ดูงาน ปรับคิว และคุยกับทีมงานได้ที่นี่ เก็บลิงก์ไว้ อย่าส่งต่อนะคะ\n' + url, status, 'คัดลอกแล้ว ส่งให้ ' + x.name + ' ที่ ' + x.contact); b.textContent = 'ออกลิงก์หน้าช่างใหม่ (ลิงก์เดิมจะใช้ไม่ได้)' })
 }
 window.FillshionStaff = {maker, jobs, inbox}
})()
