// ส่วนที่หน้าลูกค้าและหน้าช่างใช้ร่วมกัน ข้อความจากผู้ใช้ใส่ด้วย textContent เท่านั้น
window.JobUI = (() => {
 const ALL = 'ทั่วประเทศไทย'
 const el = (p, tag, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; p?.append(n); return n }
 const btn = (p, text, fn, cls) => { const b = el(p, 'button', text, cls); b.type = 'button'; b.onclick = () => fn(b); return b }
 const date = v => v ? new Date(v + 'T12:00:00+07:00').toLocaleDateString('th-TH', {day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Bangkok'}) : 'ต้องสอบถาม'
 const when = v => new Date(v).toLocaleString('th-TH', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok'})
 const num = v => Number(v).toLocaleString('th-TH', {maximumFractionDigits: 2})
 const day = n => new Intl.DateTimeFormat('sv-SE', {timeZone: 'Asia/Bangkok'}).format(Date.now() + n * 864e5)
 const dl = (p, rows) => { const d = el(p, 'dl'); for (const [k, v] of rows) if (v) { el(d, 'dt', k); el(d, 'dd', v) } return d }
 async function rpc(fn, data) {
  const r = await fetch('__SUPABASE_URL__/rest/v1/rpc/' + fn, {method: 'POST', cache: 'no-store', headers: {apikey: '__PUBLIC_KEY__', 'Content-Type': 'application/json'}, body: JSON.stringify(data)})
  const body = await r.json().catch(() => null)
  if (!r.ok) throw Object.assign(Error(body?.message || 'error'), {status: r.status})
  return body
 }
 const explain = e => ({'maker unavailable': 'ช่างรายนี้ไม่ว่างสำหรับงานนี้แล้ว กรุณาเลือกรายอื่น', 'quote changed': 'ใบเสนอราคานี้เปลี่ยนไปแล้ว ดูใบล่าสุดก่อนตอบ', 'not allowed now': 'สถานะงานเปลี่ยนไปแล้ว โหลดหน้านี้ใหม่', busy: 'มีคนส่งงานเข้ามามาก กรุณาลองใหม่ในอีกสักครู่'})[e.message] || 'ทำรายการไม่สำเร็จ ตรวจข้อมูลและอินเทอร์เน็ตแล้วลองอีกครั้ง'
 async function openFile(call, n) {
  const tab = window.open('', '_blank')
  try {
   const f = await call('file', {n}); if (!f?.data) throw Error()
   const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(f.data), c => c.charCodeAt(0))], {type: f.mime}))
   if (tab) tab.location.replace(url); else location.href = url
   setTimeout(() => URL.revokeObjectURL(url), 6e5)
  } catch (e) { tab?.close(); throw e }
 }
 function files(p, list, call, status) {
  if (!list.length) { el(p, 'p', 'ไม่มีไฟล์แนบ', 'mute'); return }
  const u = el(p, 'ul', null, 'files'); for (const f of list) { const li = el(u, 'li'); el(li, 'span', f.name); btn(li, 'เปิดไฟล์', async b => { b.disabled = true; try { await openFile(call, f.n) } catch (e) { status.textContent = explain(e) } b.disabled = false }, 'link') }
 }
 // The current agreement stays visible while a change awaits the customer's decision.
 function terms(list) {
  const approved = list.findLast(m => m.quote === 'accepted')
  const latest = list.findLast(m => m.quote)
  return {approved, proposal: ['sent','revise'].includes(latest?.quote) ? latest : null, latest}
 }
 function summary(box, {approved, proposal}, quantity) {
  box.replaceChildren()
  box.hidden = !approved && !proposal
  for (const q of [approved, proposal]) {
   if (!q) continue
   const card = el(box, 'div', null, 'deal' + (q === approved ? ' current' : ' pending'))
   el(card, 'b', q === approved ? 'ลูกค้าอนุมัติแล้ว' : q.quote === 'sent' ? 'รอลูกค้าอนุมัติ' : 'ลูกค้าขอให้ปรับข้อเสนอ')
   const row = el(card, 'div', null, 'figures')
   for (const [k, v] of [['วันส่งมอบ', date(q.delivery)], [q === approved ? 'ราคาที่อนุมัติ / ตัว' : 'ราคาที่เสนอ / ตัว', num(q.price) + ' บาท'], ['ยอดรวม', num(q.price * quantity) + ' บาท']]) {
    const cell = el(row, 'div')
    el(cell, 'small', k)
    el(cell, 'strong', v)
   }
  }
 }
 // วาดเฉพาะข้อความ ช่องที่กำลังพิมพ์จึงไม่หาย
 function log(box, list, me, qty, act) {
  const key = JSON.stringify(list); if (box.dataset.key === key) return
  const end = !box.dataset.key || box.scrollHeight - box.scrollTop - box.clientHeight < 80; box.dataset.key = key; box.replaceChildren()
  const {approved} = terms(list)
  for (const m of list) {
   if (m.quote) {
    const past = m.quote === 'accepted' && m !== approved
    const q = el(box, 'section', null, 'quote' + (m === approved || m.quote === 'sent' ? '' : ' old')); q.setAttribute('aria-label', 'ใบเสนอราคา'); el(q, 'b', 'ใบเสนอราคา'); el(q, 'div', num(m.price * qty) + ' บาท', 'big')
    dl(q, [['ราคา', num(m.price) + ' บาท × ' + num(qty) + ' ตัว'], ['ส่งมอบ', date(m.delivery)]])
    if (m.quote === 'sent' && act) act(q, m); else el(q, 'small', past ? 'อนุมัติครั้งก่อน · มีข้อตกลงใหม่แล้ว' : {sent: 'รอลูกค้าตอบ', accepted: 'ตกลงราคาแล้ว', revise: 'ลูกค้าขอปรับ', replaced: 'มีใบเสนอราคาใหม่แทนแล้ว'}[m.quote])
   } else if (m.from === 'system') el(box, 'p', m.body + ' · ' + when(m.at), 'sys')
   else { const b = el(box, 'div', null, 'msg' + (m.from === me ? ' me' : '')); el(b, 'div', m.body); el(b, 'small', when(m.at)) }
  }
  if (end) box.scrollTop = box.scrollHeight
 }
 function say(p, send, status) {
  const f = el(p, 'form', null, 'say'), l = el(f, 'label'); el(l, 'span', 'พิมพ์ข้อความ', 'vh'); const i = el(l, 'input'); i.placeholder = 'พิมพ์ข้อความ'; i.maxLength = 1000; i.autocomplete = 'off'; const b = el(f, 'button', 'ส่ง')
  f.onsubmit = async e => { e.preventDefault(); const t = i.value.trim(); if (!t || b.disabled) return; b.disabled = true; status.textContent = ''; try { await send(t); i.value = '' } catch (x) { status.textContent = explain(x) } b.disabled = false; i.focus() }
 }
 function poll(fn) { let t, cancelled = false; const go = async () => { if (!document.hidden) await fn().catch(() => {}); if (!cancelled) t = setTimeout(go, 6000) }; t = setTimeout(go, 6000); return () => { cancelled = true; clearTimeout(t) } }
 return {terms, summary, ALL, el, btn, date, when, num, day, dl, rpc, explain, files, log, say, poll}
})()
