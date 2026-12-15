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
   (service === 'ช่างเย็บตามบ้าน' && m.type === 'ช่างอิสระ / ช่างเย็บที่บ้าน'))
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
 el(parent,'strong',[m.code, m.district, m.type].filter(Boolean).join(' · '))
 const work = [...new Set([m.main, ...m.products, ...m.services].filter(Boolean))]
 el(parent,'p','ถนัด ' + (work.map(label).join(' · ') || 'ยังไม่ระบุ'))
 const moq = m.moq ? num(m.moq) : m.moq_band
 el(parent,'p','ขั้นต่ำ (MOQ) ' + (moq ? moq + ' ตัวต่อแบบ' : 'ยังไม่ระบุ') + (m.max ? ' · สูงสุด ' + num(m.max) + ' ตัวต่อแบบ' : ''))
 el(parent,'p','กำลังผลิตต่อเดือน ' + (m.monthly ? num(m.monthly) + ' ตัว' : 'ยังไม่ระบุ'))
 el(parent,'p','คิวงาน ' + ({open:'รับงานได้',limited:'คิวใกล้เต็ม',full:'คิวเต็ม'}[m.queue] || 'ยังไม่ระบุ'))
 if (m.member) el(parent,'a','ดูรายละเอียดผ่านระบบสมาชิก').href = '/members.html?supplier=' + encodeURIComponent(m.member) + '#auth'
}
export const recruiting = 'กำลังเปิดรับผู้ผลิตในพื้นที่นี้'
