// ช่าง Directory ในหน้าแรก: จำนวนทีมจริงตามจังหวัดและเขต ไม่มีช่างก็บอกตรง ๆ
(async () => {
 const root = document.getElementById('dirList'), num = v => Number(v).toLocaleString('th-TH'), url = o => '/directory.html?' + new URLSearchParams(o)
 const el = (p, tag, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; p.append(n); return n }
 const group = (list, key) => { const m = new Map(); for (const x of list) m.set(key(x), [...(m.get(key(x)) || []), x]); return [...m.values()].sort((a, b) => b.length - a.length) }
 try {
  const r = await fetch('__SUPABASE_URL__/rest/v1/rpc/fillshion_areas_v1', {method: 'POST', headers: {apikey: '__PUBLIC_KEY__', 'Content-Type': 'application/json'}, body: '{}'}); if (!r.ok) throw Error()
  const all = await r.json()
  if (!all.length) { const n = el(root, 'div', null, 'dir-none'); el(n, 'div', 'กำลังรวมช่างรุ่นแรก เป็นช่างหรือโรงงาน ลงชื่อไว้ได้ฟรี'); el(n, 'a', 'ลงชื่อเป็นช่าง').href = '/apply.html'; return }
  const c = el(root, 'div', null, 'dir-chips'); for (const x of group(all, m => m.province).slice(0, 8)) el(c, 'a', x[0].province + ' ' + num(x.length) + ' ทีม').href = url({province: x[0].province})
  const g = el(root, 'div', null, 'dir-cards')
  for (const x of group(all, m => m.province + '|' + m.district).slice(0, 6)) {
   const a = el(g, 'a'), b = el(a, 'b', x[0].district), kinds = new Map(); a.href = url({province: x[0].province, district: x[0].district}); el(b, 'span', num(x.length) + ' ทีม'); el(a, 'small', x[0].province)
   for (const m of x) for (const p of m.products) kinds.set(p, (kinds.get(p) || 0) + 1); el(a, 'small', [...kinds].sort((p, q) => q[1] - p[1]).slice(0, 3).map(k => k[0]).join(' · '))
  }
  el(root, 'a', 'ดูช่างทั้งหมด ' + num(all.length) + ' ทีม', 'dir-more').href = '/directory.html'
 } catch { el(root, 'p', 'โหลดรายชื่อช่างไม่ได้ กดค้นหาเพื่อลองใหม่') }
})()
