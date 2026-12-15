// จุดนัดพบ: ซ้ายคืองานของลูกค้า ขวาคือช่างที่รับงานนั้นได้จริงจากรายชื่อที่ตรวจแล้ว
(() => {
 const {el, num, rpc} = JobUI, $ = id => document.getElementById(id), found = $('found'); let all = null, cat = ''
 try { const old = JSON.parse(localStorage.getItem('fillshion-jobs') || '[]').filter(x => /^[0-9a-f]{64}$/.test(x.token)).slice(0, 5); for (const x of old) el($('jobs'), 'a', x.label + ' · เปิดดูงานและแชต').href = '/match.html#' + x.token; $('mine').hidden = !old.length } catch {}
 for (const o of $('options').content.querySelectorAll('option')) { const l = el($('cats'), 'label', null, 'chip'), i = el(l, 'input'); i.type = 'radio'; i.name = 'cat'; i.value = o.value; el(l, 'span', o.value); i.onchange = () => { cat = i.value; show() } }
 const amount = m => m.moq && m.max ? num(m.moq) + '–' + num(m.max) + ' ตัว' : m.moq ? num(m.moq) + ' ตัวขึ้นไป' : m.max ? 'ไม่เกิน ' + num(m.max) + ' ตัว' : 'ต้องสอบถาม'
 function show() {
  if (!all) return; const q = Math.floor(+$('qty').value || 0), area = $('area').value, hits = all.filter(m => (!cat || m.products.includes(cat)) && (!area || m.province === area) && (!q || ((m.moq || 1) <= q && (m.max || 9999999) >= q))).sort((a, b) => (b.main === cat) - (a.main === cat) || (b.level === 'proven') - (a.level === 'proven') || a.no - b.no)
  $('found-t').textContent = hits.length ? (cat || q || area ? 'ช่างที่รับงานนี้ได้ ' : 'ช่างที่พร้อมรับงาน ') + num(hits.length) + ' ทีม' : all.length ? 'ยังไม่มีช่างตรงเงื่อนไขนี้' : 'กำลังคัดเลือกช่างรุ่นแรก'; found.replaceChildren(); $('need').querySelector('button').textContent = all.length ? 'ทำใบสเปกแล้วเลือกช่าง' : 'ทำใบสเปกเสื้อผ้า'
  for (const m of hits.slice(0, 3)) { const a = el(found, 'article', null, 'who'), t = el(a, 'div', null, 'top-line'); el(t, 'b', 'ช่าง F-' + m.no); el(t, 'span', [m.district !== 'ไม่ระบุเขต' && m.district, m.province].filter(Boolean).join(' ')); el(a, 'div', m.main ? 'ถนัด' + m.main : 'รับ ' + m.products.join(', ')); el(a, 'div', 'รับต่อแบบ ' + amount(m)); el(a, 'small', m.level === 'proven' ? 'ผ่านงานจริงแล้ว' : 'ตรวจผลงานแล้ว ยังไม่เคยผ่านงานจริงกับเรา') }
  if (!hits.length) el(found, 'p', all.length ? 'ลองปรับจำนวนหรือพื้นที่ หรือส่งแบบไว้ให้ทีมงานช่วยหา' : 'ทำใบสเปกเก็บไว้ได้เลย หรือส่งแบบให้ทีมงานช่วยหาช่าง')
  const s = el(found, 'div', null, 'who spare'); el(s, 'b', 'ช่างสำรอง ระบบจัดหาให้'); el(s, 'div', 'ใช้เวลา 2–3 วัน และหากยังไม่เจอที่ตรง เราจะแจ้งให้ทราบต่อไป')
  if (hits.length) el(found, 'a', hits.length > 3 ? 'ดูทั้งหมด ' + num(hits.length) + ' ทีม แยกตามเขต' : 'ดูช่างแยกตามเขต').href = '/directory.html?' + new URLSearchParams({province: area, type: cat})
 }
 const stages = [...document.querySelectorAll('[data-stage]')], stage = () => { const v = document.querySelector('[name=stage]:checked').value; for (const x of stages) x.hidden = x.dataset.stage !== v }
 $('stages').onchange = stage; stage()
 $('qty').oninput = $('area').onchange = show
 $('need').onsubmit = e => { e.preventDefault(); location.href = '/match.html?' + new URLSearchParams({type: cat, area: $('area').value}) }
 rpc('fillshion_areas_v1', {}).then(r => { all = r; show() }, () => { found.replaceChildren(); el(found, 'p', 'โหลดรายชื่อช่างไม่ได้ ส่งแบบไว้ก่อนได้ แล้วระบบจะหาช่างให้ในหน้าถัดไป') })
})()
