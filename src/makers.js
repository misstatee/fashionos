// Public projections only. Never load application payloads or staff records here.
export async function readJSON(path, options = {}) {
 const response = await fetch(path, {signal: AbortSignal.timeout(14000), ...options})
 if (!response.ok) throw Error('Directory unavailable')
 return response.json()
}
const rpc = (name, args) => readJSON('__SUPABASE_URL__/rest/v1/rpc/' + name, {
 method:'POST', headers:{apikey:'__PUBLIC_KEY__','Content-Type':'application/json'},
 body:JSON.stringify(args), cache:'no-store'
})
export async function directory() {
 const [staff, members] = await Promise.all([rpc('fillshion_areas_v1', {}), rpc('fos_directory', {})])
 return [
  ...staff.map(m => ({...m, code:'ช่าง F-' + m.no})),
  ...members.filter(m => m.status === 'verified').map(m => ({
   ...m.profile, code:m.code, member:m.id, featured:m.featured, level:'proven'
  }))
 ]
}
export const label = s => s === 'อื่นๆ' ? 'อื่น ๆ' : s
export const num = value => value.toLocaleString('th-TH')
export function matches(m, {province, district, type, service}) {
 return (!province || m.province === province) && (!district || district === m.district) &&
  (!type || m.products.includes(type)) &&
  (!service || m.services.includes(service) || m.type === service ||
   (service === 'ช่างเย็บตามบ้าน' && ['ช่างอิสระ / ช่างเย็บที่บ้าน','ช่างอิสระ / รับงานที่บ้าน'].includes(m.type)))
}
export function el(parent, tag, text, cls) {
 const node = document.createElement(tag)
 if (text != null) node.textContent = text
 if (cls) node.className = cls
 parent.append(node)
 return node
}
export function maker(parent, m) {
 if (m.photo?.startsWith('data:image/jpeg;base64,/9j/')) {
  const img = el(parent,'img')
  Object.assign(img,{src:m.photo, alt:'ตัวอย่างผลงาน ' + m.code, loading:'lazy', width:80, height:80})
 }
 else {
  const icon=document.createElementNS('http://www.w3.org/2000/svg','svg')
  icon.setAttribute('viewBox','0 0 64 64');icon.setAttribute('width','62');icon.setAttribute('aria-hidden','true')
  const path=document.createElementNS(icon.namespaceURI,'path')
  const kind=m.main||m.products[0]||m.services[0]||''
  path.setAttribute('d',/เด็ก/.test(kind)?'M22 10Q32 21 42 10L55 20 49 30 44 27V44L37 54H27L20 44V27L15 30 9 20Z':/ออกกำลัง|ว่าย/.test(kind)?'M20 9H26Q32 31 38 9H44L42 27 49 54H15L22 27Z':/ผ้า|เสื้อ/.test(kind)?'M22 10Q32 24 42 10L58 20 51 32 45 29V54H19V29L13 32 6 20Z':'M11 11H53V53H11ZM19 19H45V45H19Z')
  path.setAttribute('fill','#ed93ad');path.setAttribute('stroke','#07543f');path.setAttribute('stroke-width','2')
  icon.append(path);parent.append(icon);el(parent,'small','ภาพประกอบ · '+kind).style.display='block'
 }
 if(m.private)el(parent,'p','ไม่เปิดเผยผลงานลูกค้า')
 el(parent,'strong',[m.code, m.district, m.type].filter(Boolean).join(' · '))
 const work = [...new Set([m.main, ...m.products, ...m.services].filter(Boolean))]
 el(parent,'p','ถนัด ' + (work.map(label).join(' · ') || 'ยังไม่ระบุ'))
 const moq = m.moq ? num(m.moq) : m.moq_band
 el(parent,'p','ขั้นต่ำ (MOQ) ' + (moq ? moq + ' ตัวต่อแบบ' : 'ยังไม่ระบุ') + (m.max ? ' · สูงสุด ' + num(m.max) + ' ตัวต่อแบบ' : ''))
 el(parent,'p','กำลังผลิตต่อเดือน ' + (m.monthly ? num(m.monthly) + ' ตัว' : 'ยังไม่ระบุ'))
 el(parent,'p','คิวงาน ' + ({open:'พร้อมรับงานทันที',limited:'รับงานได้บางส่วน',advance:'รับจองคิวล่วงหน้า',stopped:'หยุดรับงานชั่วคราว',full:'คิวเต็ม'}[m.queue] || 'ยังไม่ระบุ'))
 if (m.member) el(parent,'a','ดูรายละเอียดผ่านระบบสมาชิก').href = '/members.html?supplier=' + encodeURIComponent(m.member) + '#auth'
}
export const recruiting = 'กำลังเปิดรับผู้ผลิตในพื้นที่นี้'
