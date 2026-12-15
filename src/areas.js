// จำนวนช่างตามจังหวัดและเขต พร้อมความถนัด ใช้ตัวกรองเดิมของหน้าค้นหา
(async () => {
 const root = document.getElementById('areas'), pick = id => document.getElementById(id).value, num = v => Number(v).toLocaleString('th-TH')
 const el = (p, tag, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; p.append(n); return n }
 const go = (p, text, href, cls) => { el(p, 'a', text, 'go ' + (cls || '')).href = href }
 const group = (list, key) => { const m = new Map(); for (const x of list) m.set(x[key], [...(m.get(x[key]) || []), x]); return [...m].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], 'th')) }
 const tally = list => { const m = new Map(); for (const x of list) for (const s of [...x.products, ...x.services.filter(s => s !== 'โรงงาน OEM' && s !== 'ช่างเย็บตามบ้าน')]) m.set(s, (m.get(s) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1]).map(([s, n]) => s + ' ' + n + ' ทีม').join(' · ') }
 const amount = m => m.moq && m.max ? 'รับ ' + num(m.moq) + '–' + num(m.max) + ' ตัวต่อแบบ' : m.moq ? 'รับ ' + num(m.moq) + ' ตัวขึ้นไปต่อแบบ' : m.max ? 'รับไม่เกิน ' + num(m.max) + ' ตัวต่อแบบ' : ''
 const kind = (m, s) => m.services.includes(s) || m.type === s || (s === 'ช่างเย็บตามบ้าน' && m.type === 'ช่างอิสระ / ช่างเย็บที่บ้าน')
 try {
  const r = await fetch('__SUPABASE_URL__/rest/v1/rpc/fillshion_areas_v1', {method: 'POST', headers: {apikey: '__PUBLIC_KEY__', 'Content-Type': 'application/json'}, body: '{}'}); if (!r.ok) throw Error()
  const all = await r.json(), province = pick('province'), type = pick('type'), service = pick('service')
  const hits = all.filter(m => (!province || m.province === province) && (!type || m.products.includes(type)) && (!service || kind(m, service)))
  root.replaceChildren()
  if (!hits.length) {
   const n = el(root, 'div', null, 'none'); el(n, 'h2', all.length ? 'ยังไม่มีช่างตรงเงื่อนไขนี้' : 'กำลังคัดเลือกช่างรุ่นแรก'); el(n, 'p', all.length ? 'ลองเลือกทุกจังหวัดหรือทุกหมวด หรือส่งโจทย์ให้ทีมงานช่วยหา' : 'เมื่อทีมงานตรวจช่างแล้ว จำนวนช่างและความถนัดของแต่ละเขตจะขึ้นที่นี่')
   go(n, 'ทำใบสเปกเสื้อผ้า', '/match.html'); go(n, 'สมัครเป็นช่าง', '/apply.html', 'alt'); return
  }
  for (const [p, list] of group(hits, 'province')) {
   const ds = group(list, 'district'); el(root, 'h2', p + ' ' + num(list.length) + ' ทีม'); el(root, 'p', 'มีช่างใน ' + num(ds.length) + (p === 'กรุงเทพมหานคร' ? ' เขต' : ' อำเภอ'), 'sum'); const g = el(root, 'div', null, 'areas')
   for (const [d, ms] of ds) {
    const b = el(g, 'details', null, 'area'), s = el(b, 'summary'); el(s, 'h3', d); el(s, 'span', num(ms.length) + ' ทีม', 'n'); el(s, 'span', tally(ms), 'skills'); const more = el(s, 'span', 'ดูแต่ละทีม', 'more'); b.ontoggle = () => { more.textContent = b.open ? 'ซ่อน' : 'ดูแต่ละทีม' }
    const u = el(b, 'ul'); for (const m of ms) { const li = el(u, 'li'); el(li, 'b', 'ช่าง F-' + m.no); if (m.type) li.append(' · ' + m.type); el(li, 'div', m.main ? 'ถนัด' + m.main : 'รับ ' + m.products.join(', ')); const rest = m.products.filter(x => x !== m.main); if (m.main && rest.length) el(li, 'div', 'รับเพิ่ม ' + rest.join(', ')); if (amount(m)) el(li, 'div', amount(m)); el(li, 'small', m.level === 'proven' ? 'ผ่านงานจริงแล้ว' : 'ตรวจผลงานแล้ว ยังไม่เคยผ่านงานจริงกับเรา') }
   }
  }
  const e = el(root, 'p'); go(e, 'ทำใบสเปกแล้วเลือกช่าง', '/match.html')
 } catch { root.replaceChildren(); el(root, 'p', 'โหลดรายชื่อช่างไม่ได้ กรุณาลองใหม่อีกครั้ง') }
})()
