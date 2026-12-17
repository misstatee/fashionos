import {directory, matches, maker, el, num, label, readJSON, recruiting} from './makers.js'
import {thaiMap} from './thai-map.js'
import {provinceSummary, askURL} from './market-data.js'
import {provinceArt, animate, theme} from './province-art.js'

const $ = id => document.getElementById(id)
const input = $('md-input'), list = $('md-options'), detail = $('md-detail'), play = $('md-play')
const chips = [...document.querySelectorAll('[data-skill]')]
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const filters = {province:'', district:'', type:'', service:''}
let all = null, active = '', districts, draw, timer, loading = false, playing = !reduced.matches
let outlines = new Map()
const syncArt = animate($('pv-list'),$('pv-motion'))
let options = [], suggestions = [], index = -1, selectedText = '', available = []
const resultURL = f => '/directory.html?' + new URLSearchParams(Object.entries(f).filter(([,v]) => v))
const prefix = p => p === 'กรุงเทพมหานคร' ? 'เขต' : 'อำเภอ'
const normalize = v => v.trim().toLowerCase().replace(/^(จังหวัด|อำเภอ|เขต|อ\.|จ\.)\s*/, '').replace(/\s/g,'').replace(/^กทม\.?$/, 'กรุงเทพมหานคร')

function stop() {
 playing = false
 clearInterval(timer)
 $('md-svg').classList.add('paused')
 play.textContent = '▶ เล่นต่อ'
 detail.setAttribute('aria-live','polite')
}
function render() {
 clearInterval(timer)
 for (const b of chips) b.setAttribute('aria-pressed',b.dataset.skill === filters.type)
 const summary = $('md-filters')
 summary.replaceChildren()
 for (const [key,value] of [['province',filters.district || filters.province],['service',filters.service]]) {
  if (!value || selectedText.includes(value)) continue
  const remove = el(summary,'button',value+' ×')
  remove.type = 'button'
  remove.setAttribute('aria-label','ล้างตัวกรอง'+value)
  remove.onclick = () => { filters[key] = ''; if (key === 'province') filters.district = ''; render() }
 }
 $('md-clear').hidden = !(input.value || Object.values(filters).some(Boolean))
 const hits = (all || []).filter(m => matches(m,filters))
 available = [...new Set(hits.map(m=>m.province))]
 if (playing || !filters.province) {
  if (!available.includes(active)) active = available[0] || ''
 } else active = filters.province
 const pinned = new Set((all || []).filter(m => matches(m,{type:filters.type,service:filters.service})).map(m => m.province))
 draw?.(pinned,active,!!(filters.service || filters.type),playing)
 play.hidden = !all?.length
 play.textContent = playing ? 'Ⅱ หยุด' : '▶ เล่นต่อ'
 detail.setAttribute('aria-live', playing ? 'off' : 'polite')
 if (playing && available.length > 1 && !document.hidden) {
  timer = setInterval(() => {
   active = available[(available.indexOf(active)+1)%available.length]
   render()
  },4000)
 }
 if (!all) return
 detail.replaceChildren()
 if (!active) {
  const filtered = filters.type || filters.service
  el(detail,'p', filtered ? 'ยังไม่พบผู้ผลิตที่ตรงกับความถนัดนี้' : 'เลือกจังหวัดบนแผนที่เพื่อดูอำเภอ เขต และผู้ผลิตในพื้นที่')
  return
 }
 const group = hits.filter(m=>m.province === active)
 const head = el(detail,'div',null,'md-summary')
 el(head,'h3',active)
 const choose = el(head,'select')
 choose.setAttribute('aria-label','เลือกอำเภอหรือเขตใน'+active)
 choose.add(new Option('ทุก'+prefix(active),''))
 for (const d of districts[active]) choose.add(new Option(prefix(active)+d,d))
 choose.value = filters.district
 choose.onfocus = stop
 choose.onchange = () => chooseArea(active,choose.value)
 el(head,'span','ผู้ผลิตที่ผ่านการอนุมัติ '+num(group.length)+' ราย')
 el(head,'a','ดูผู้ผลิตในพื้นที่ →').href = resultURL({...filters,province:active})
 if (group.length) {
  const cards = el(detail,'div',null,'md-list')
  for (const m of group) maker(el(cards,'article'),m)
 } else {
  const hasMakers = all.some(m => matches(m,{province:active,district:filters.district}))
  el(detail,'p',hasMakers ? 'ยังไม่พบผู้ผลิตที่ตรงกับความถนัดนี้' : recruiting,'md-empty')
 }
}
function close() {
 input.setCustomValidity('')
 list.hidden = true
 input.setAttribute('aria-expanded','false')
 input.removeAttribute('aria-activedescendant')
 index = -1
}
function chooseArea(province, district = '') {
 stop()
 close()
 active = filters.province = province
 filters.district = district
 input.value = selectedText = district ? prefix(province)+district+' · '+province : province
 render()
}
function apply(option) {
 stop()
 close()
 if (option.province) return chooseArea(option.province,option.district)
 if (option.type) filters.type = option.type
 filters.service = option.service || ''
 input.value = selectedText = option.text
 render()
}
function reset() {
 stop()
 close()
 for (const k in filters) filters[k] = ''
 active = input.value = selectedText = ''
 render()
}
function suggest() {
 const term = normalize(input.value)
 const hits = options.filter(o=>o.keys.some(k=>k.includes(term)))
 suggestions = hits.sort((a,b)=>score(a)-score(b)).slice(0,10)
 function score(o) { return o.keys.includes(term) ? 0 : o.keys.some(k=>k.startsWith(term)) ? 1 : 2 }
 close()
 list.replaceChildren()
 suggestions.forEach((o,i) => {
  const li = el(list,'li',o.text)
  li.id = 'md-option-'+i
  li.setAttribute('role','option')
  li.onmousedown = e => e.preventDefault()
  li.onclick = () => apply(o)
 })
 if (!suggestions.length) el(list,'li','ไม่พบพื้นที่หรือความถนัดนี้')
 list.hidden = false
 input.setAttribute('aria-expanded','true')
}
input.onfocus = () => { stop(); suggest() }
input.oninput = () => {
 stop()
 input.setCustomValidity('')
 if (selectedText) {
  if (selectedText === filters.service) filters.service = ''
  else if (selectedText === label(filters.type)) filters.type = ''
  else filters.province = filters.district = ''
  selectedText = ''
 }
 render()
 suggest()
}
input.onkeydown = e => {
 if (e.key === 'Escape') return close()
 if (e.key === 'Enter' && !e.isComposing && index >= 0) {
  e.preventDefault()
  return apply(suggestions[index])
 }
 if (!['ArrowDown','ArrowUp'].includes(e.key)) return
 e.preventDefault()
 if (list.hidden) suggest()
 if (!suggestions.length) return
 if (index === -1 && e.key === 'ArrowUp') index = 0
 index = (index + (e.key === 'ArrowDown' ? 1 : -1) + suggestions.length) % suggestions.length
 for (const [i,li] of [...list.children].entries()) li.setAttribute('aria-selected',i === index)
 const selected = list.children[index]
 input.setAttribute('aria-activedescendant',selected.id)
 selected.scrollIntoView({block:'nearest'})
}
document.addEventListener('click',e => { if (!e.target.closest('.md-search')) close() })
input.onblur = () => { if (!list.matches(':hover')) close() }
input.onclick = () => { if (list.hidden) suggest() }
$('md-clear').onclick = reset
$('md-form').onsubmit = e => {
 e.preventDefault()
 if (input.value.trim() && input.value !== selectedText) {
  const choice = suggestions[Math.max(index,0)]
  if (choice) { apply(choice); if (e.submitter && !input.matches(':focus')) location.assign(resultURL(filters)) }
  else { input.setCustomValidity('เลือกจังหวัด อำเภอ เขต หรือความถนัดจากรายการ'); input.reportValidity() }
  return
 }
 if (index >= 0) return apply(suggestions[index])
 location.assign(resultURL(filters))
}
for (const b of chips) b.onclick = () => {
 stop()
 close()
 filters.type = filters.type === b.dataset.skill ? '' : b.dataset.skill
 if (!filters.service && (!filters.province || selectedText !== filters.province && !filters.district)) {
  input.value = selectedText = filters.province
 }
 render()
}
play.onclick = () => {
 if (playing) return stop()
 reset()
 playing = true
 render()
}
reduced.onchange = () => { if (reduced.matches) stop() }
detail.onfocusin = stop
detail.onpointerdown = stop
function provinces() {
 const box = $('pv-list'), more = $('pv-more'), areas = provinceSummary(all || []), first = 6
 box.replaceChildren()
 areas.forEach((a,i) => {
  const card = el(box,'li')
  card.hidden = i >= first && more.dataset.open !== 'true'
  if (outlines.has(a.province)) el(card,'div',null,'pv-art pv-look'+theme(i)).innerHTML = provinceArt(outlines.get(a.province),a.skills,i)
  const body = el(card,'div',null,'pv-body'), head = el(body,'div',null,'pv-head')
  el(head,'h3',a.province)
  el(head,'span',num(a.makers)+' ราย')
  const tags = el(body,'ul',null,'pv-tags')
  for (const s of a.skills.slice(0,4)) el(tags,'li',s)
  if (a.skills.length > 4) el(tags,'li','+'+num(a.skills.length-4))
  el(body,'p',a.min ? 'ขั้นต่ำเริ่มที่ '+num(a.min)+' ตัวต่อแบบ' : 'ยังไม่ระบุขั้นต่ำ สอบถามได้','pv-min')
  const actions = el(body,'div',null,'pv-actions')
  const ask = el(actions,'a','สอบถามราคา','pv-ask')
  ask.href = askURL(a.province)
  ask.setAttribute('aria-label','สอบถามราคาช่างใน'+a.province)
  const view = el(actions,'a','ดูรายชื่อ →')
  view.href = resultURL({province:a.province})
  view.setAttribute('aria-label','ดูรายชื่อช่างใน'+a.province)
 })
 box.hidden = !areas.length
 more.hidden = areas.length <= first || more.dataset.open === 'true'
 more.textContent = 'ดูครบทั้ง '+num(areas.length)+' จังหวัด'
 syncArt()
}
$('pv-more').onclick = () => {
 $('pv-more').dataset.open = 'true'
 provinces()
 $('pv-list').children[6]?.querySelector('a')?.focus()
}
async function refresh() {
 if (loading || document.hidden) return
 loading = true
 try {
  if (!draw) {
   const [names, shapes] = await Promise.all([readJSON('/districts.json'),readJSON('/thailand.json')])
   districts = names
   outlines = new Map(shapes.map(s=>[s.name,s.path]))
   draw = thaiMap(shapes,chooseArea,stop)
   options = [
    ...Object.keys(names).map(province=>({province,text:province})),
    ...chips.map(b=>({type:b.dataset.skill,text:label(b.dataset.skill)})),
    ...[...$('service').options].filter(o=>o.value).map(o=>({service:o.value,text:o.value})),
    ...Object.entries(names).flatMap(([province,ds])=>ds.map(district=>({province,district,text:prefix(province)+district+' · '+province})))
   ].map(o=>({...o,keys:[o.district || o.text,o.text].map(normalize)}))
   render()
   if (document.activeElement === input) suggest()
  }
  const records = await directory()
  if (JSON.stringify(records) === JSON.stringify(all)) return
  all = records
  provinces()
  const count = $('count'), featured = $('result')
  count.replaceChildren()
  el(count,'a',all.length ? num(all.length)+' ผู้ผลิตที่ผ่านการอนุมัติ' : 'ดูรายชื่อผู้ผลิต').href = '/directory.html'
  featured.replaceChildren()
  const picks = all.filter(m=>m.featured).slice(0,6)
  if (picks.length) el(featured,'h2','ผู้ผลิตแนะนำ')
  for (const m of picks) maker(el(featured,'article',null,'maker'),m)
  render()
 } catch {
  all = null
  provinces()
  render()
  $('result').replaceChildren()
  $('count').replaceChildren()
  detail.replaceChildren()
  el(detail,'p','โหลดข้อมูลพื้นที่ไม่ได้ ')
  el(detail.firstChild,'button','ลองอีกครั้ง').onclick = refresh
 } finally { loading = false }
}
document.addEventListener('visibilitychange',() => {
 clearInterval(timer)
 if (!document.hidden) { render(); refresh() }
})
refresh()
setInterval(refresh,60000)
