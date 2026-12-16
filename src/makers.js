import {illustration} from './atelier.js'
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
const queues = new Map([
 ['open',['green','พร้อมรับงานทันที']],
 ['limited',['yellow','รับงานได้บางส่วน']],
 ['advance',['yellow','รับจองคิวล่วงหน้า']],
 ['full',['red','คิวเต็ม']],
 ['stopped',['red','หยุดรับงานชั่วคราว']]
])
const icons = [
 'M4 10a8 8 0 1 1 16 0q0 5-8 12Q4 15 4 10ZM9 10a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 7v5l4 2',
 'M8 4q4 6 8 0l6 4-3 5-2-1v9H7v-9l-2 1-3-5Z',
 'M3 7l9-5 9 5v10l-9 5-9-5ZM3 7l9 5 9-5M12 12v10M8 5l9 5',
 'M3 3v18h18M8 16v-5m5 5V5m5 11V8'
]
const missing='ยังไม่ระบุ'
export function maker(parent,m) {
 parent.classList.add('supplier-card')
 const work=[...new Set([m.main,m.products,m.services].flat().filter(Boolean).map(label))]
 const art=el(parent,'div',null,'sc-art')
 art.innerHTML=illustration(work[0] || '')
 el(art,'span','ภาพประกอบ')
 const rows=el(parent,'dl')
 function row(i,title,value,extra) {
  const line=el(rows,'div')
  const key=el(line,'dt')
  key.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[i]}"/></svg>`
  key.append(title)
  const data=el(line,'dd',value || missing)
  if(extra) el(data,'small',extra)
  return data
 }
 row(0,'รหัสผู้ผลิต / พื้นที่',m.code,[m.district,m.province].filter(Boolean).join(' · ') || missing)
 const [tone,status]=queues.get(m.queue) || ['gray',missing]
 row(1,'คิวงาน',status).dataset.tone=tone
 row(2,'งานที่ถนัด',work.join(' · '),m.type)
 const min=m.moq ? num(m.moq) : m.moq_band
 row(3,'ขั้นต่ำ (MOQ)',min && min+' ตัวต่อแบบ',m.max && 'สูงสุด '+num(m.max)+' ตัวต่อแบบ')
 row(4,'กำลังผลิตต่อเดือน',m.monthly && num(m.monthly)+' ตัว')
 if (m.member) el(parent,'a','ดูรายละเอียดผ่านระบบสมาชิก').href = '/members.html?supplier=' + encodeURIComponent(m.member) + '#auth'
}
export const recruiting = 'กำลังเปิดรับผู้ผลิตในพื้นที่นี้'
