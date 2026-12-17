import {label, matches} from './makers.js'

export const pageSize = 12
export const statuses = new Map([
 ['open','พร้อมรับงาน'], ['advance','รับจองคิว'], ['limited','รับงานได้บางส่วน'],
 ['full','คิวเต็ม'], ['stopped','หยุดรับงานชั่วคราว']
])
const bucket = new Map([['open',0],['advance',1],['limited',1],['full',2],['stopped',2]])
const normalize = text => text.toLowerCase().normalize('NFC').replace(/[\s/\-·#]/g,'')
const unique = values => [...new Set(values.filter(Boolean).map(label))]
const band = {'<50':[1,49],'50–200':[50,200],'>200':[201,Infinity]}

export function publicCards(records) {
 const cards = new Map()
 for (const r of records) {
  const code = r.code?.replace(/^ช่าง\s*/,'')
  if(!/^(F-\d+|#[0-9A-F]{8})$/.test(code) || cards.has(code)) continue
  const products = r.products || [], services = r.services || []
  const skills = unique([r.main,...products,...services])
  const district = r.district === 'ไม่ระบุเขต' ? '' : r.district
  // Only fields returned by the public directory are eligible for display.
  cards.set(code, {code, products, services, skills, district, province:r.province, type:r.type,
   queue:statuses.has(r.queue) ? r.queue : 'unknown', main:r.main, private:r.private === true,
   moq:r.moq, moq_band:r.moq_band, max:r.max, monthly:r.monthly,
   terms:normalize([r.code,...skills,r.type,r.province,district].filter(Boolean).join(' '))})
 }
 return [...cards.values()]
}

function covers(m, value) {
 if (!value) return true
 const range = m.moq ? [m.moq,m.moq] : band[m.moq_band]
 return !!range && (value==='501' ? range[0]>500 : range[1]<=Number(value))
}
export function results(cards, f, order, ranks) {
 const words = (f.q||'').trim().split(/\s+/).map(normalize)
 const selected = cards.filter(m=>matches(m,f) && (!f.queue || m.queue===f.queue)
  && covers(m,f.moq) && words.every(word=>m.terms.includes(word)))
 const rank = (m,key)=>ranks[m.code]?.[key] ?? Infinity
 const min = m=>m.moq || band[m.moq_band]?.[0] || Infinity
 return selected.sort((a,b)=>{
  if(order==='moq') return min(a)-min(b) || recent(a,b)
  if(order==='capacity') return (b.monthly??-1)-(a.monthly??-1) || recent(a,b)
  if(order==='newest') return rank(a,'joined')-rank(b,'joined') || recent(a,b)
  return (bucket.get(a.queue)??3)-(bucket.get(b.queue)??3) || recent(a,b)
 })
 function recent(a,b) {
  return rank(a,'updated')-rank(b,'updated') || a.code.localeCompare(b.code,'en',{numeric:true})
 }
}
export function matchingURL(f, maker) {
 const query=new URLSearchParams()
 const type=maker?.main || maker?.products[0] || f.type
 const area=maker?.province || f.province
 if(type) query.set('type',type)
 if(area) query.set('province',area)
 // The existing brief copies "service" into the editable notes field.
 const note=[maker && 'สนใจผู้ผลิต '+maker.code, f.service, maker?.district || f.district].filter(Boolean).join(' · ')
 if(note) query.set('service',note.slice(0,60))
 return '/brand-post.html?'+query
}
// One row per province that has approved makers. Nothing is shown for empty provinces.
export function provinceSummary(records) {
 const areas = new Map()
 for (const m of publicCards(records)) {
  if (!m.province) continue
  const a = areas.get(m.province) || {province:m.province, makers:0, skills:new Map(), min:Infinity}
  a.makers++
  for (const s of m.skills) a.skills.set(s,(a.skills.get(s)||0)+1)
  a.min = Math.min(a.min, m.moq || band[m.moq_band]?.[0] || Infinity)
  areas.set(m.province,a)
 }
 return [...areas.values()].map(a => {
  const skills = [...a.skills].sort((x,y)=>y[1]-x[1]).map(([s])=>s)
  const named = skills.filter(s=>s!=='อื่น ๆ')
  return {...a, skills:named.length ? named : skills, min:Number.isFinite(a.min) ? a.min : null}
 }).sort((x,y)=>y.makers-x.makers || x.province.localeCompare(y.province,'th'))
}
export const askURL = province => '/brand-post.html?'+new URLSearchParams({province,service:'สอบถามราคาช่างใน'+province})
