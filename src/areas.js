import {directory, readJSON, matches, maker, recruiting, label} from './makers.js'
// จำนวนช่างตามจังหวัดและเขต พร้อมความถนัด ใช้ตัวกรองเดิมของหน้าค้นหา
(async () => {
 const root = document.getElementById('areas'), pick = id => document.getElementById(id).value, num = v => Number(v).toLocaleString('th-TH')
 const el = (p, tag, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; p.append(n); return n }
 const go = (p, text, href, cls) => { el(p, 'a', text, 'go ' + (cls || '')).href = href }
 const group = (list, key) => { const m = new Map(); for (const x of list) m.set(x[key], [...(m.get(x[key]) || []), x]); return [...m].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], 'th')) }
 const tally = list => { const m = new Map(); for (const x of list) for (const s of [...x.products, ...x.services.filter(s => s !== 'โรงงาน OEM' && s !== 'ช่างเย็บตามบ้าน')]) m.set(s, (m.get(s) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1]).map(([s, n]) => label(s) + ' ' + n + ' ทีม').join(' · ') }
 try {
  const [all,names] = await Promise.all([directory(),readJSON('/districts.json')])
  const province = pick('province'), type = pick('type'), service = pick('service')
  const field = document.getElementById('district')
  function populate() {
   field.length = 1
   const selected = pick('province')
   field.disabled = !selected
   for (const d of names[selected] || []) field.add(new Option((selected==='กรุงเทพมหานคร'?'เขต':'อำเภอ') + d,d))
  }
  document.getElementById('province').onchange = populate
  populate()
  const district = new URLSearchParams(location.search).get('district') || ''
  if (names[province]?.includes(district)) {
   field.value = district
   document.getElementById('heading').textContent += ' · ' + field.selectedOptions[0].text
  }
  const filters = {province,district:field.value,type,service}
  document.getElementById('matchLink').href = '/brand-post.html?' + new URLSearchParams(filters)
  const hits = all.filter(m => matches(m,filters))
  root.replaceChildren()
  if (!hits.length) {
   const n = el(root, 'div', null, 'none'); el(n, 'h2', province && !all.some(m=>matches(m,{province,district:field.value})) ? recruiting : 'ยังไม่มีช่างตรงเงื่อนไขนี้'); el(n, 'p', all.length ? 'ลองเลือกทุกจังหวัดหรือทุกหมวด หรือส่งโจทย์ให้ทีมงานช่วยหา' : 'เมื่อทีมงานตรวจช่างแล้ว จำนวนช่างและความถนัดของแต่ละเขตจะขึ้นที่นี่')
   go(n, 'ทำใบสเปกเสื้อผ้า', '/match.html'); go(n, 'สมัครเป็นช่าง', '/apply.html', 'alt'); return
  }
  for (const [p, list] of group(hits, 'province')) {
   const ds = group(list, 'district'); el(root, 'h2', p + ' ' + num(list.length) + ' ทีม'); el(root, 'p', 'มีช่างใน ' + num(ds.length) + (p === 'กรุงเทพมหานคร' ? ' เขต' : ' อำเภอ'), 'sum'); const g = el(root, 'div', null, 'areas')
   for (const [d, ms] of ds) {
    const b = el(g, 'details', null, 'area'), s = el(b, 'summary'); el(s, 'h3', d); el(s, 'span', num(ms.length) + ' ทีม', 'n'); el(s, 'span', tally(ms), 'skills'); const more = el(s, 'span', 'ดูแต่ละทีม', 'more'); b.ontoggle = () => { more.textContent = b.open ? 'ซ่อน' : 'ดูแต่ละทีม' }
    if (field.value || ds.length === 1 && province) b.open = true
    const u = el(b, 'ul'); for (const m of ms) { const li = el(u, 'li'); maker(li,m); el(li, 'small', m.level === 'proven' ? 'ผ่านงานจริงแล้ว' : 'ตรวจผลงานแล้ว ยังไม่เคยผ่านงานจริงกับเรา') }
   }
  }
  const e = el(root, 'p'); go(e, 'ทำใบสเปกแล้วเลือกช่าง', '/match.html')
 } catch { root.replaceChildren(); el(root, 'p', 'โหลดรายชื่อช่างไม่ได้ กรุณาลองใหม่อีกครั้ง') }
})()
