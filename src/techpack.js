// ตัวสร้าง tech pack ในหน้าส่งแบบ: แตะเลือก → วาดใบสเปก → ได้ PDF แนบเข้างาน ทุกอย่างทำในเบราว์เซอร์
window.Pack = (() => {
 const {ALL, el, btn, date, num, day} = JobUI, DRAFT = 'fillshion-pack', BRAND = document.querySelector('.top img').alt
 // พิกัดภาพร่าง 360×290 · แต่ละจุดวัด: [ชื่อ, x1, y1, x2, y2]
 const ARM = 'M95 58Q106 84 100 114M245 58Q234 84 240 114', BODY = 'M140 40L95 58 45 118 77 142 100 114V250H240V114L263 142 295 118 245 58 200 40Q170 72 140 40Z', TOPS = [['กว้างอก', 100, 140, 240, 140], ['ยาวตัว', 322, 40, 322, 250], ['ไหล่กว้าง', 95, 22, 245, 22], ['ยาวแขน', 84, 48, 34, 108], ['กว้างชาย', 100, 272, 240, 272]]
 const SHAPES = {
  'เสื้อยืด': {body: BODY, line: ARM + 'M134 43Q170 84 206 43', dash: 'M100 242H240M51 111L84 135M289 111L256 135', at: TOPS},
  'เสื้อเชิ้ต': {body: BODY, line: ARM + 'M140 40L170 66 157 86 131 46ZM200 40L170 66 183 86 209 46ZM163 78V250M177 78V250', dash: 'M100 242H240M51 111L84 135M289 111L256 135', at: TOPS},
  'เดรส': {body: 'M140 40L112 50Q118 84 108 108L116 146 78 258H262L224 146 232 108Q222 84 228 50L200 40Q170 80 140 40Z', line: 'M116 146H224', dash: 'M81 249H259', at: [['กว้างอก', 108, 108, 232, 108], ['ยาวตัว', 322, 40, 322, 258], ['ไหล่กว้าง', 112, 22, 228, 22], ['เอว', 116, 160, 224, 160], ['กว้างชาย', 78, 276, 262, 276]]},
  'กางเกง': {body: 'M110 40H230L250 256H196L170 126 144 256H90Z', line: 'M108 58H232M170 58V100', dash: 'M91 247H145M195 247H249', at: [['เอว', 110, 22, 230, 22], ['สะโพก', 105, 94, 235, 94], ['ยาวด้านข้าง', 48, 40, 48, 256], ['ยาวเป้าใน', 162, 132, 137, 252], ['ปลายขา', 196, 274, 250, 274]]},
  'กระโปรง': {body: 'M124 50H216L262 246H78Z', line: 'M120 68H220', dash: 'M80 237H260', at: [['เอว', 124, 30, 216, 30], ['สะโพก', 105, 130, 235, 130], ['ยาว', 306, 50, 306, 246], ['กว้างชาย', 78, 268, 262, 268]]},
  'ชุดว่ายน้ำวันพีซ': {body: 'M128 36H142Q144 84 170 88 196 84 198 36H212Q214 84 226 104 212 140 222 172L236 204Q196 214 182 250H158Q144 214 104 204L118 172Q128 140 114 104 126 84 128 36Z', line: '', dash: '', at: [['กว้างอก', 114, 108, 226, 108], ['เอว', 121, 146, 219, 146], ['สะโพก', 104, 200, 236, 200], ['ยาวตัว', 306, 36, 306, 250]]},
  'ชุดเซ็ต': {at: [['กว้างอก'], ['ยาวเสื้อ'], ['เอวกางเกง'], ['ยาวกางเกง']]},
  'เสื้อสัตว์เลี้ยง': {at: [['รอบคอ'], ['รอบอก'], ['ยาวหลัง']]},
  'ทรงอื่น': {at: [['กว้าง'], ['ยาว']]}
 }
 const KIND = {'เสื้อผ้าสัตว์เลี้ยง': ['เสื้อสัตว์เลี้ยง', 'ทรงอื่น'], 'ชุดว่ายน้ำ': ['ชุดว่ายน้ำวันพีซ', 'ชุดเซ็ต', 'กางเกง', 'ทรงอื่น']}, TOP = ['เสื้อยืด', 'เสื้อเชิ้ต', 'เดรส', 'กางเกง', 'กระโปรง', 'ชุดเซ็ต', 'ทรงอื่น']
 const SIZE = {'เสื้อผ้าเด็ก': ['80', '90', '100', '110', '120', '130'], 'เสื้อผ้าสัตว์เลี้ยง': ['XS', 'S', 'M', 'L', 'XL', 'XXL']}, ADULT = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'ฟรีไซส์']
 const FABRIC = ['คอตตอนยืด', 'ผ้าทอคอตตอน', 'ทีซี', 'ลินิน', 'โพลีเอสเตอร์', 'ให้ช่างแนะนำ'], PARTS = ['กระดุม', 'กระดุมแป๊ก', 'ซิป', 'ยางยืด', 'กระเป๋า', 'ซับใน', 'ปัก', 'สกรีน', 'ป้ายแบรนด์', 'ป้ายดูแลผ้า']
 const A = i => String.fromCharCode(65 + i), shape = P => SHAPES[P.garment], blank = () => ({path: 'make', name: '', category: '', garment: '', sizes: [], cm: {}, fabric: '', color: '', supply: '', pattern: '', parts: [], notes: '', delivery: '', budget: '', area: ALL})
 const sizesText = P => P.sizes.filter(s => s.q > 0).map(s => s.n + ' ' + s.q).join(', '), total = P => P.sizes.reduce((a, s) => a + (s.q || 0), 0)

 // ---------- ใบสเปก A4 ----------
 const W = 1240, H = 1754, M = 80, INK = '#063B35', SOFT = '#48665F', LINE = '#CFDFD9'
 const words = t => { try { return [...new Intl.Segmenter('th', {granularity: 'word'}).segment(t)].map(x => x.segment) } catch { return [...t] } }
 function wrap(c, t, w) { const out = []; for (const para of String(t).split('\n')) { let line = ''; for (const s of words(para)) for (const x of c.measureText(s).width > w ? [...s] : [s]) { if (line && c.measureText(line + x).width > w) { out.push(line); line = x.trimStart() } else line += x } out.push(line) } return out }
 function sketch(c, P, x, y, w) {
  const s = shape(P), k = w / 360; c.save(); c.translate(x, y); c.scale(k, k); c.lineJoin = c.lineCap = 'round'; c.strokeStyle = INK; c.fillStyle = '#fff'; c.lineWidth = 2.6
  const b = new Path2D(s.body); c.fill(b); c.stroke(b); c.lineWidth = 1.6; c.stroke(new Path2D(s.line)); c.setLineDash([5, 5]); c.stroke(new Path2D(s.dash)); c.setLineDash([])
  s.at.forEach(([, x1, y1, x2, y2], i) => { const L = Math.hypot(x2 - x1, y2 - y1), ux = -(y2 - y1) / L * 5, uy = (x2 - x1) / L * 5, mx = (x1 + x2) / 2, my = (y1 + y2) / 2; c.strokeStyle = '#B4525F'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); for (const [a, d] of [[x1, y1], [x2, y2]]) { c.moveTo(a - ux, d - uy); c.lineTo(a + ux, d + uy) } c.stroke(); c.fillStyle = '#B4525F'; c.beginPath(); c.arc(mx, my, 10, 0, 7); c.fill(); c.fillStyle = '#fff'; c.font = '600 13px Prompt,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(A(i), mx, my + .5) })
  c.restore()
 }
 function sheet(P, photo) {
  const pages = []; let c, y
  const font = (n, b = 400) => { c.font = b + ' ' + n + 'px Prompt,"Noto Sans Thai",sans-serif' }, text = (t, x, yy, n, b, col = INK) => { font(n, b); c.fillStyle = col; c.fillText(t, x, yy) }
  const open = () => { const k = document.createElement('canvas'); k.width = W; k.height = H; c = k.getContext('2d'); pages.push(k); c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.textBaseline = 'alphabetic'; c.fillStyle = '#A6D3C9'; c.fillRect(0, 0, W, 18); text('จำนวน วันส่ง และราคา ให้ยึดตามหน้างานใน ' + BRAND, M, H - 48, 21, 400, SOFT); c.textAlign = 'right'; text('หน้า ' + pages.length, W - M, H - 48, 21, 400, SOFT); c.textAlign = 'left'; y = 80 }
  const room = h => { if (y + h > H - 110) open() }
  open(); text('ใบสเปกเสื้อผ้า', M, 106, 46, 600); const tw = c.measureText('ใบสเปกเสื้อผ้า').width; text('Tech pack', M + tw + 18, 106, 26, 400, SOFT); c.textAlign = 'right'; text(BRAND + ' · ' + date(day(0)), W - M, 104, 24, 400, SOFT); c.textAlign = 'left'
  font(28, 500); const title = wrap(c, P.name || [P.garment, P.category].filter(Boolean).join(' · ') || 'ยังไม่ได้เลือกแบบ', W - 2 * M).slice(0, 2); title.forEach((t, i) => text(t, M, 156 + i * 38, 28, 500)); const top = 176 + title.length * 22, bw = 540, bh = 470
  c.fillStyle = '#F5D0D4'; c.fillRect(M, top, bw, bh); const s = shape(P)
  if (photo) { const k = Math.min((bw - 24) / photo.width, (bh - 24) / photo.height), w = photo.width * k, h = photo.height * k; c.drawImage(photo, M + (bw - w) / 2, top + (bh - h) / 2, w, h) }
  else if (s?.body) { sketch(c, P, M + 20, top + 14, 500); c.textAlign = 'center'; text('ภาพทรงมาตรฐานเพื่อบอกจุดวัด ไม่ใช่แบบจริง', M + bw / 2, top + bh - 18, 20, 400, INK); c.textAlign = 'left' }
  else { c.textAlign = 'center'; text(P.garment ? 'แนบรูปแบบของคุณ' : 'เลือกทรงเสื้อผ้า', M + bw / 2, top + bh / 2, 26, 500); c.textAlign = 'left' }
  const rx = M + bw + 40, rw = W - M - rx; let ry = top + 22
  for (const [k, v] of [['หมวด', P.category], ['ทรง', P.garment], ['ไซส์', P.sizes.map(x => x.n).join(', ')], ['ผ้า', P.fabric], ['สี', P.color], ['ผู้จัดหาผ้า', P.supply], ['แพตเทิร์น', P.pattern], ['งานประกอบ', P.parts.join(', ')]]) { text(k, rx, ry, 21, 400, SOFT); font(24, 500); for (const t of wrap(c, v || 'ยังไม่ระบุ', rw - 150)) { text(t, rx + 150, ry, 24, v ? 500 : 400, v ? INK : SOFT); ry += 34 } ry += 12; c.fillStyle = LINE; c.fillRect(rx, ry - 30, rw, 1.5); ry += 8 }
  y = Math.max(top + bh, ry) + 60
  if (photo && s?.body) { room(330); text('จุดวัด', M, y, 28, 600); sketch(c, P, M, y + 10, 330); y += 340 }
  if (s && P.sizes.length) {
   text('ตารางวัด', M, y, 28, 600); text('วัดวางราบ หน่วยเซนติเมตร · ช่องว่างให้ช่างยืนยันกับลูกค้าก่อนตัด', M + 140, y, 21, 400, SOFT); y += 22
   const first = 260, cw = (W - 2 * M - first) / P.sizes.length; c.fillStyle = '#EAF4F0'; c.fillRect(M, y, W - 2 * M, 50); text('จุดวัด', M + 14, y + 34, 22, 600); c.textAlign = 'center'; P.sizes.forEach((z, i) => text(z.n, M + first + cw * (i + .5), y + 34, 22, 600)); c.textAlign = 'left'; y += 50
   s.at.forEach(([n], i) => { text((s.body ? A(i) + '  ' : '') + n, M + 14, y + 34, 22, 500); c.textAlign = 'center'; P.sizes.forEach((z, j) => text(P.cm[n]?.[z.n] || '–', M + first + cw * (j + .5), y + 34, 22)); c.textAlign = 'left'; y += 50; c.fillStyle = LINE; c.fillRect(M, y, W - 2 * M, 1.5) }); y += 60
  }
  if (P.notes) { room(90); text('รายละเอียดเพิ่ม', M, y, 28, 600); y += 42; font(23); for (const t of wrap(c, P.notes, W - 2 * M)) { room(34); text(t, M, y, 23); y += 34 } }
  return pages
 }
 // PDF ที่แต่ละหน้าเป็นภาพ ตัวอักษรไทยจึงเหมือนกันทุกเครื่อง
 async function pdf(pages) {
  const enc = new TextEncoder(), out = [], at = []; let n = 0; const put = x => { const b = typeof x === 'string' ? enc.encode(x) : x; out.push(b); n += b.length }, obj = (i, x) => { at[i] = n; put(i + ' 0 obj\n' + x) }
  put('%PDF-1.4\n'); obj(1, '<</Type/Catalog/Pages 2 0 R>>\nendobj\n'); obj(2, `<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => 3 + i * 3 + ' 0 R').join(' ')}]>>\nendobj\n`)
  for (const [i, k] of pages.entries()) { const b = new Uint8Array(await (await new Promise(r => k.toBlob(r, 'image/jpeg', .88))).arrayBuffer()), o = 3 + i * 3, d = 'q 595 0 0 842 0 0 cm /I Do Q'; obj(o, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</XObject<</I ${o + 2} 0 R>>>>/Contents ${o + 1} 0 R>>\nendobj\n`); obj(o + 1, `<</Length ${d.length}>>stream\n${d}\nendstream\nendobj\n`); obj(o + 2, `<</Type/XObject/Subtype/Image/Width ${k.width}/Height ${k.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${b.length}>>stream\n`); put(b); put('\nendstream\nendobj\n') }
  const x = n; put(`xref\n0 ${at.length}\n0000000000 65535 f \n` + at.slice(1).map(v => String(v).padStart(10, '0') + ' 00000 n \n').join('') + `trailer<</Size ${at.length}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`); return new Blob(out, {type: 'application/pdf'})
 }

 // ---------- แบบฟอร์ม ----------
 function form(app, {categories, areas, head, submit}) {
  let P = blank(), photo = null, list = [], timer, count = 0, uid = 0
  try { const d = JSON.parse(localStorage.getItem(DRAFT)); if (d && Array.isArray(d.sizes) && Array.isArray(d.parts) && d.cm) P = {...P, ...d} } catch {}
  if (P.delivery && P.delivery <= day(0)) P.delivery = ''
  // ค่าที่เลือกมาจากหน้าเจ้าของแบรนด์
  const ask = new URLSearchParams(location.search), kind = ask.get('type'), where = ask.get('area')
  if (categories.includes(kind) && kind !== P.category) { P.category = kind; P.garment = ''; P.sizes = [] }
  if (where && [...areas.options].some(o => o.value === where)) P.area = where
  const left = el(app, 'div', null, 'pack-head'), h = el(left, 'h1', 'ทำใบสเปกเสื้อผ้า'); el(h, 'span', 'ไว้คุยกับช่าง'); el(left, 'p', 'เลือกทรง ใส่ขนาด แล้วแนบรูป ได้ใบสเปก (tech pack) เป็น PDF ดาวน์โหลดเก็บไว้ หรือส่งเข้าระบบเพื่อหาช่างต่อได้'); head?.(left)
  const side = el(app, 'aside', null, 'pack-sheet'), f = el(app, 'form', null, 'pack-form'); side.setAttribute('aria-label', 'ตัวอย่างใบสเปก')
  const view = el(side, 'div', null, 'pages'), tools = el(side, 'div', null, 'row between'); el(tools, 'small', 'ช่างจะได้รับใบนี้เป็น PDF'); const dlb = btn(tools, 'ดาวน์โหลด PDF', async b => { b.disabled = true; const u = URL.createObjectURL(await make()), a = document.createElement('a'); a.href = u; a.download = fileName(); a.click(); setTimeout(() => URL.revokeObjectURL(u), 6e4); b.disabled = false }, 'alt')
  const fileName = () => 'ใบสเปก ' + (P.name || P.garment || 'fillshion').replace(/[\\/:*?"<>|]/g, ' ').slice(0, 60) + '.pdf', make = async () => { await document.fonts?.ready; return pdf(sheet(P, photo)) }
  const paint = () => { clearTimeout(timer); timer = setTimeout(() => { const p = sheet(P, photo); p.forEach((k, i) => { k.setAttribute('role', 'img'); k.setAttribute('aria-label', 'ใบสเปกหน้า ' + (i + 1)) }); view.replaceChildren(...p) }, 120) }
  const change = () => { try { localStorage.setItem(DRAFT, JSON.stringify(P)) } catch {} paint() }
  function row(title, hint, only) { const s = el(f, 'section', null, 'q'), id = 'q' + ++uid, t = el(s, 'div', null, 'q-name'), b = el(t, 'h2', title); b.id = id; if (hint) el(t, 'small', hint); const v = el(s, 'div', null, 'q-body'); v.setAttribute('role', 'group'); v.setAttribute('aria-labelledby', id); s.only = only; return v }
  function chips(p, items, get, set, multi) { const name = 'c' + ++uid, box = el(p, 'div', null, 'chips'); for (const it of items) { const [val, label] = Array.isArray(it) ? it : [it, it], l = el(box, 'label', null, 'chip'), i = el(l, 'input'); i.type = multi ? 'checkbox' : 'radio'; i.name = name; i.value = val; i.checked = multi ? get().includes(val) : get() === val; el(l, 'span', label); i.onchange = () => { set(val, i.checked); change() } } return box }
  function input(p, label, k, a = {}, tag = 'input') { const l = el(p, 'label', label), i = el(l, tag); Object.assign(i, a); i.id = 'f-' + k; i.value = P[k]; i.oninput = () => { P[k] = i.value; change() }; return i }

  chips(row('มีใบสเปกหรือยัง'), [['make', 'ยังไม่มี ทำที่นี่'], ['have', 'มีไฟล์แบบแล้ว']], () => P.path, v => { P.path = v; mode() })
  const kindRow = row('หมวดเสื้อผ้า'), shapeRow = row('ทรง', '', 'make'), sizeRow = row('ไซส์และจำนวน', 'สูงสุด 8 ไซส์'), cmRow = row('ขนาด', 'ไม่บังคับ', 'make')
  chips(kindRow, categories, () => P.category, v => { const g = x => SIZE[x] || ADULT; if (g(P.category) !== g(v)) P.sizes = []; P.category = v; if (!(KIND[v] || TOP).includes(P.garment)) P.garment = ''; shapes(); sizes(); table() })
  function shapes() { shapeRow.replaceChildren(); chips(shapeRow, KIND[P.category] || TOP, () => P.garment, v => { P.garment = v; table() }) }
  function sizes() {
   sizeRow.replaceChildren(); const base = SIZE[P.category] || ADULT, all = [...base, ...P.sizes.map(s => s.n).filter(n => !base.includes(n))], box = chips(sizeRow, all, () => P.sizes.map(s => s.n), (n, on) => { P.sizes = on ? [...P.sizes, {n, q: 0}].slice(0, 8) : P.sizes.filter(s => s.n !== n); P.sizes.sort((a, b) => all.indexOf(a.n) - all.indexOf(b.n)); sizes(); table(); [...sizeRow.querySelectorAll('.chip input')].find(i => i.value === n)?.focus() }, true)
   if (P.sizes.length >= 8) box.querySelectorAll('input:not(:checked)').forEach(i => i.disabled = true)
   else { const r = el(sizeRow, 'div', null, 'add'), l = el(r, 'label'); el(l, 'span', 'ไซส์อื่น', 'vh'); const i = el(l, 'input'); i.placeholder = 'ไซส์อื่น'; i.maxLength = 8; i.id = 'f-newsize'; const go = () => { const n = i.value.replace(/[,\s]+/g, ' ').trim(); if (n && !P.sizes.some(s => s.n === n)) { P.sizes.push({n, q: 0}); const o = [...base, n]; if (base.includes(n)) P.sizes.sort((a, b) => o.indexOf(a.n) - o.indexOf(b.n)); sizes(); table(); change() } }; i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go() } }; btn(r, 'เพิ่ม', go, 'alt') }
   if (P.sizes.length) { const g = el(sizeRow, 'div', null, 'qty'), t = el(sizeRow, 'p'), say = () => { t.textContent = 'รวม ' + num(total(P)) + ' ตัว' }; for (const s of P.sizes) { const i = el(el(g, 'label', s.n + ' (ตัว)'), 'input'); Object.assign(i, {type: 'number', min: 1, max: 999999, step: 1, inputMode: 'numeric', required: true, value: s.q || ''}); i.dataset.size = s.n; i.oninput = () => { s.q = Math.max(0, Math.floor(+i.value || 0)); say(); change() } } say() }
  }
  function table() {
   cmRow.replaceChildren(); const s = shape(P); if (!s || !P.sizes.length) { el(cmRow, 'p', 'เลือกทรงและไซส์ก่อน ตารางจะขึ้นตรงนี้', 'mute'); return }
   el(cmRow, 'p', 'วัดตอนวางเสื้อราบ หน่วยเซนติเมตร ช่องที่ไม่รู้เว้นว่างได้ ช่างจะถามก่อนตัด', 'mute'); const w = el(cmRow, 'div', null, 'scroll'), t = el(w, 'table'), hr = el(el(t, 'thead'), 'tr'), b = el(t, 'tbody'); el(hr, 'th', 'จุดวัด').scope = 'col'; for (const z of P.sizes) el(hr, 'th', z.n).scope = 'col'
   s.at.forEach(([n], i) => { const r = el(b, 'tr'), hd = el(r, 'th', (s.body ? A(i) + ' ' : '') + n); hd.scope = 'row'; for (const z of P.sizes) { const c = el(el(r, 'td'), 'input'); Object.assign(c, {inputMode: 'decimal', maxLength: 6, value: P.cm[n]?.[z.n] || ''}); c.setAttribute('aria-label', n + ' ไซส์ ' + z.n); c.oninput = () => { (P.cm[n] ||= {})[z.n] = c.value.replace(/[^0-9.½¼¾/]/g, ''); change() } } })
  }
  const fab = row('ผ้าและสี'); const fi = el(null, 'input'); chips(fab, FABRIC, () => P.fabric, v => { P.fabric = v; fi.value = v }); const fl = el(fab, 'label', 'ชนิดผ้า เขียนเองได้'); fl.append(fi); Object.assign(fi, {id: 'f-fabric', maxLength: 150, value: P.fabric, placeholder: 'เช่น คอตตอนยืด 32 หนา 180 แกรม'}); fi.oninput = () => { P.fabric = fi.value; fab.querySelectorAll('.chips')[0].querySelectorAll('input').forEach(i => i.checked = i.value === P.fabric); change() }
  const extra = el(fab, 'div', null, 'sub'); extra.only = 'make'; input(extra, 'สี', 'color', {maxLength: 100, placeholder: 'เช่น ครีม มิ้นต์ หรือรหัสสี'}); chips(extra, ['ลูกค้าส่งผ้าให้', 'ให้ช่างจัดหาผ้า'], () => P.supply, v => { P.supply = v })
  const sew = row('แพตเทิร์นและงานประกอบ', 'เลือกได้หลายข้อ', 'make'); chips(sew, ['มีแพตเทิร์นแล้ว', 'ให้ช่างทำแพตเทิร์น', 'มีตัวอย่างเสื้อให้ดู'], () => P.pattern, v => { P.pattern = v }); chips(sew, PARTS, () => P.parts, (v, on) => { P.parts = on ? [...P.parts, v] : P.parts.filter(x => x !== v) }, true)

  const up = row('ไฟล์แบบ'), drop = el(up, 'label', null, 'dropzone'), fp = el(drop, 'input'), dt = el(drop, 'b'), ds = el(drop, 'span'), names = el(up, 'div'); names.setAttribute('aria-live', 'polite'); Object.assign(fp, {type: 'file', multiple: true, accept: 'application/pdf,image/jpeg,image/png', id: 'techpack'})
  const max = () => P.path === 'make' ? 2 : 3
  async function take(files) { const all = [...files], ok = all.filter(x => ['application/pdf', 'image/jpeg', 'image/png'].includes(x.type) && x.size <= 3145728 && x.size >= 64), n = list.length; list = [...list, ...ok].slice(0, max()); await shown(all.length > list.length - n ? 'บางไฟล์ใช้ไม่ได้ ใช้ PDF, JPG หรือ PNG ไฟล์ละไม่เกิน 3 MB และไม่เกิน ' + max() + ' ไฟล์' : '') }
  async function shown(msg) {
   names.replaceChildren(); if (list.length) { const u = el(names, 'ul', null, 'files'); list.forEach((x, i) => { const li = el(u, 'li'); el(li, 'span', x.name); btn(li, 'เอาออก', () => { list.splice(i, 1); shown('') }, 'link') }) } if (msg) el(names, 'p', msg, 'bad')
   const im = list.find(x => x.type !== 'application/pdf'); try { photo = im ? await createImageBitmap(im) : null } catch { photo = null } paint()
  }
  fp.onchange = () => { const x = [...fp.files]; fp.value = ''; take(x) }; drop.ondragover = e => { e.preventDefault(); drop.classList.add('over') }; drop.ondragleave = () => drop.classList.remove('over'); drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); take(e.dataTransfer.files) }

  const when = row('วันส่งและงบ'), g = el(when, 'div', null, 'fields'); input(g, 'ต้องได้ของภายใน', 'delivery', {type: 'date', min: day(1), required: true}); input(g, 'งบต่อตัว (บาท)', 'budget', {type: 'number', min: 1, max: 9999999, step: '.01', inputMode: 'decimal', required: true}); const al = el(g, 'label', 'พื้นที่ช่าง'); al.append(areas); areas.id = 'f-area'; areas.value = P.area; areas.onchange = () => { P.area = areas.value; change() }; el(when, 'small', 'ช่างไม่เห็นงบของคุณ ระบบใช้คัดช่างที่รับราคานี้ได้')
  const more = row('บอกช่างเพิ่ม', 'ไม่บังคับ'); const nm = el(more, 'div', null, 'sub'); nm.only = 'make'; input(nm, 'ชื่อหรือรหัสแบบ', 'name', {maxLength: 60, placeholder: 'เช่น เดรสระบาย SS-01'}); input(more, 'รายละเอียด', 'notes', {rows: 3, maxLength: 900, placeholder: 'เช่น ตะเข็บด้านในต้องโพ้ง ชายพับ 2 ซม.'}, 'textarea')
  const you = row('ติดต่อกลับ'), c = el(you, 'div', null, 'fields'), tel = el(el(c, 'label', 'เบอร์โทรศัพท์'), 'input'), line = el(el(c, 'label', 'LINE ID'), 'input'); Object.assign(tel, {type: 'tel', id: 'f-phone', autocomplete: 'tel', required: true, minLength: 8, maxLength: 24, pattern: '[+0-9 \\(\\)\\-]{8,24}'}); Object.assign(line, {id: 'f-line', required: true, maxLength: 50, autocapitalize: 'off', spellcheck: false})
  el(you, 'small', 'ให้ทีมงานติดต่อกลับเท่านั้น ช่างไม่เห็น'); const k = el(you, 'label', null, 'check'), box = el(k, 'input'), t = el(k, 'span', 'ยินยอมให้ใช้ข้อมูลและไฟล์นี้เพื่อจับคู่ช่าง และส่งให้ช่างที่ฉันเลือก ตาม'); box.type = 'checkbox'; box.required = true; box.id = 'f-ok'; const pv = el(t, 'a', 'นโยบายความเป็นส่วนตัว'); pv.href = '/privacy.html'; pv.target = '_blank'
  const go = el(you, 'button', 'ส่งแบบและเลือกช่าง', 'wide'), status = el(you, 'p'); status.setAttribute('role', 'status')

  function mode() {
   const mk = P.path === 'make'; app.classList.toggle('have', !mk); for (const s of [...f.querySelectorAll('.q,.sub')]) s.hidden = s.only === 'make' && !mk; list = list.slice(0, max())
   dt.textContent = mk ? 'แนบรูปแบบหรือภาพอ้างอิง' : 'วางไฟล์แบบหรือ tech pack ตรงนี้'; ds.textContent = 'ลากไฟล์มาวาง หรือแตะเพื่อเลือก · PDF, JPG, PNG ไม่เกิน ' + max() + ' ไฟล์ ไฟล์ละไม่เกิน 3 MB'; shown('')
  }
  const stopAt = (node, m) => { status.textContent = m; node.closest('.q').scrollIntoView({block: 'center'}); (node.querySelector('input') || node).focus({preventScroll: true}); const b = el(node, 'p', m, 'bad'); setTimeout(() => b.remove(), 6000) }
  f.noValidate = true
  f.onsubmit = async e => {
   e.preventDefault(); if (go.disabled) return; const mk = P.path === 'make'; status.textContent = ''
   if (!P.category) return stopAt(kindRow, 'เลือกหมวดเสื้อผ้าก่อน'); if (mk && !P.garment) return stopAt(shapeRow, 'เลือกทรงก่อน'); if (!P.sizes.length) return stopAt(sizeRow, 'เลือกอย่างน้อย 1 ไซส์'); if (P.sizes.some(s => !s.q) || total(P) > 9999999) return stopAt(sizeRow, 'ใส่จำนวนให้ครบทุกไซส์')
   if (!list.length && (!mk || !shape(P).body)) return stopAt(up, mk ? 'ทรงนี้ต้องแนบรูปแบบ ช่างจึงจะเห็นว่าทำอะไร' : 'แนบไฟล์แบบก่อน')
   if (!f.reportValidity()) return
   go.disabled = true; status.textContent = 'กำลังส่ง…'
   const d = {category: P.category, quantity: String(total(P)), delivery: P.delivery, budget: P.budget, area: P.area, sizes: sizesText(P), fabric: P.fabric.trim(), notes: P.notes.trim()}
   try { const files = [...list]; if (mk) files.unshift(new File([await make()], fileName(), {type: 'application/pdf'})); await submit(d, {phone: tel.value.trim(), line_id: line.value.trim()}, files); try { localStorage.removeItem(DRAFT) } catch {} } catch (x) { go.disabled = false; status.textContent = JobUI.explain(x) }
  }
  shapes(); sizes(); table(); mode(); document.fonts?.load('500 20px Prompt', 'กA').then(paint, () => {})
 }
 return {form}
})()
