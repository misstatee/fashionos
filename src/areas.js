import {directory,marketOrder,readJSON,el,num} from './makers.js'
import {coverSource} from './atelier.js'
import {publicCards,results,statuses,matchingURL,pageSize} from './market-data.js'

const $=id=>document.getElementById(id)
const form=$('filters'), fields=form.elements, sort=$('sort'), grid=$('areas'), modal=$('profile')
const keys=['q','type','service','moq','province','district','queue']
const quick=[...form.querySelectorAll('[data-quick]')]
const icons={
 pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
 type:'M3 21V5h10v16M1 21h22M13 10h8v11M7 9h2M7 13h2M7 17h2M16 14h2M16 17h2',
 work:'M8 3Q12 10 16 3l6 4-3 5-2-1v10H7V11l-2 1-3-5Z',
 box:'M3 7l9-5 9 5v10l-9 5-9-5ZM3 7l9 5 9-5M12 12v10M8 5l9 5',
 calendar:'M3 5h18v16H3ZM7 3v5m10-5v5M3 11h18M7 15h3m4 0h3',
 heart:'M12 21 3 12C-3 5 7-1 12 6 17-1 27 5 21 12Z'
}
let cards=[],ranks={},districts,limit=pageSize,loading=false,initialized=false,opened,previous=''
const filters=()=>Object.fromEntries(keys.map(k=>[k,fields[k].value]))
const addIcon=(parent,key)=>{
 const icon=document.createElementNS('http://www.w3.org/2000/svg','svg')
 icon.setAttribute('viewBox','0 0 24 24')
 icon.setAttribute('aria-hidden','true')
 const path=document.createElementNS(icon.namespaceURI,'path')
 path.setAttribute('d',icons[key])
 icon.append(path)
 parent.prepend(icon)
}
function populateDistricts(){
 const province=fields.province.value
 fields.district.length=1
 const names=province ? districts[province]||[] : [...new Set(Object.values(districts).flat())].sort((a,b)=>a.localeCompare(b,'th'))
 for(const name of names) fields.district.add(new Option((province==='กรุงเทพมหานคร'?'เขต':province?'อำเภอ':'')+name,name))
}
function setOption(field,value) {
 field.value=value||''
 if(field.selectedIndex===-1) field.selectedIndex=0
}
function readQuery(){
 const query=new URLSearchParams(location.search)
 const type=query.get('type')?.replace('ปัก / สกรีน','ปัก/สกรีน').replace('อื่น ๆ','อื่นๆ')
 fields.q.value=(query.get('q')||'').slice(0,100)
 setOption(fields.province,query.get('province'))
 populateDistricts()
 setOption(fields.district,query.get('district'))
 setOption(fields.type,type)
 setOption(fields.service,query.get('service')||(!fields.type.value && type))
 for(const key of ['moq','queue'])setOption(fields[key],query.get(key))
 setOption(sort,query.get('sort'))
 limit=pageSize
}
function change(){
 limit=pageSize
 const url=new URL(location.href)
 for(const [key,val] of Object.entries({...filters(),sort:sort.value})){
  if(val) url.searchParams.set(key,val)
  else url.searchParams.delete(key)
 }
 history.replaceState(null,'',url)
 if(initialized) render()
}
function reset(){
 for(const k of keys) fields[k].value=''
 sort.value=''
 if(districts)populateDistricts()
 change()
}
function interest(parent,m){
 const link=el(parent,'a','สนใจผู้ผลิตรายนี้','primary')
 link.href=matchingURL(filters(),m)
 link.setAttribute('aria-label','สนใจผู้ผลิตรายนี้ '+m.code)
 addIcon(link,'heart')
}
function draw(parent,m,detail=false){
 const cover=el(parent,'figure')
 const img=el(cover,'img')
 img.alt=''
 img.src=coverSource(m.skills[0]||'')
 el(cover,'figcaption','ภาพประกอบ')
 const body=el(parent,'div',null,'content')
 const title=el(body,'div',null,'title')
 const h=el(title,'h2',m.code)
 if(detail) h.id='profile-title'
 if(statuses.has(m.queue)) el(title,'span',statuses.get(m.queue),'badge '+m.queue)
 const area=[m.district,m.province].filter(Boolean).join(' · ')
 if(area) addIcon(el(body,'p',area,'place'),'pin')
 const dl=el(body,'dl')
 function row(key,name,value,cls){
  if(!value) return
  const item=el(dl,'div',null,cls)
  addIcon(el(item,'dt',name),key)
  el(item,'dd',value)
 }
 row('type','ประเภทผู้ผลิต',m.type)
 if(detail){
  row('work','ประเภทเสื้อผ้า',m.products.join(' · '),'skills')
  row('work','บริการ',m.services.join(' · '),'skills')
  row('box','รับสูงสุดต่อแบบ',m.max && num(m.max)+' ตัว')
 } else row('work','งานที่ถนัด',m.skills.join(' · '),'skills')
 if(!dl.childElementCount)dl.remove()
 if(m.private)el(body,'small','ไม่เปิดเผยผลงานลูกค้า')
 const min=m.moq ? num(m.moq) : m.moq_band
 if(min||m.monthly){
  const stats=el(detail?body:parent,'dl',null,'stats')
  function stat(key,name,value){
   const item=el(stats,'div')
   addIcon(el(item,'dt',name),key)
   const d=el(item,'dd')
   el(d,'strong',value)
   d.append('ตัว')
  }
  if(min)stat('box','ขั้นต่ำต่อแบบ',min)
  if(m.monthly)stat('calendar','กำลังผลิตต่อเดือน',num(m.monthly))
 }
 if(detail) {
  el(body,'p','กรอกโจทย์งานผลิตเพื่อให้ทีมงาน Fillshion ประสานกับผู้ผลิตรายนี้')
  interest(body,m)
  return
 }
 const actions=el(parent,'div',null,'actions')
 const button=el(actions,'button','ดูรายละเอียด','outline')
 button.setAttribute('aria-label','ดูรายละเอียด '+m.code)
 button.onclick=()=>{
  opened=m.code
  $('detail').replaceChildren()
  draw($('detail'),m,true)
  modal.showModal()
 }
 interest(actions,m)
}
function render() {
 const f=filters()
 const hits=results(cards,f,sort.value,ranks)
 for(const b of quick){
  const k=b.dataset.quick
  const on=k==='all' ? !Object.values(f).some(Boolean) : k==='small' ? f.moq==='100' : f.queue===k
  b.setAttribute('aria-pressed',String(on))
 }
 $('count').replaceChildren()
 el($('count'),'strong','พบ '+num(hits.length)+' ราย')
 $('count').append('จากผู้ผลิตที่ผ่านการอนุมัติ '+num(cards.length)+' ราย')
 const fragment=document.createDocumentFragment()
 for(const m of hits.slice(0,limit)) draw(el(fragment,'article'),m)
 grid.replaceChildren(fragment)
 $('empty').hidden=hits.length!==0
 $('more').hidden=hits.length<=limit
 $('help').href=$('matchLink').href=matchingURL(f)
 $('matchLink').hidden=!hits.length
}
async function refresh(){
 if(loading||document.hidden)return
 loading=true
 try{
  const [data,locations,order]=await Promise.all([directory(),districts||readJSON('/districts.json'),marketOrder().catch(()=>null)])
  const next=publicCards(data)
  const fingerprint=JSON.stringify([next,order])
  $('problem').hidden=true
  if(initialized&&previous===fingerprint)return
  cards=next
  districts=locations
  $('order-warning').hidden=!!order
  ranks=order||ranks
  const service=fields.service.value
  const types=$('supplier-types')
  types.replaceChildren()
  const services=new Set([...fields.service.options].map(o=>o.value))
  for(const type of new Set(cards.map(m=>m.type).filter(Boolean))){
   if(!services.has(type))types.append(new Option(type,type))
  }
  if(!initialized)readQuery()
  else if(service){
   if(![...fields.service.options].some(o=>o.value===service))types.append(new Option(service,service))
   fields.service.value=service
  }
  if(modal.open){
   const current=cards.find(m=>m.code===opened)
   if(!current)modal.close()
   else { $('detail').replaceChildren();draw($('detail'),current,true) }
  }
  render()
  initialized=true
  previous=fingerprint
 }catch{
  if(!initialized)$('count').textContent=''
  $('problem').hidden=false
 }finally{loading=false}
}
form.oninput=e=>{
 if(e.target===fields.province&&districts)populateDistricts()
 change()
}
form.onsubmit=e=>{e.preventDefault();change()}
form.onreset=e=>{e.preventDefault();reset()}
for(const b of quick)b.onclick=()=>{
 const k=b.dataset.quick
 if(k==='all')return reset()
 const field=k==='small'?fields.moq:fields.queue
 const value=k==='small'?'100':k
 field.value=field.value===value?'':value
 change()
}
sort.onchange=change
$('reset').onclick=reset
$('retry').onclick=refresh
$('more').onclick=()=>{
 const first=limit
 limit+=pageSize
 render()
 grid.children[first]?.querySelector('button')?.focus({preventScroll:true})
 grid.children[first]?.scrollIntoView({block:'nearest'})
}
$('close').onclick=()=>modal.close()
modal.onclick=e=>{if(e.target===modal)modal.close()}
const menu=$('menu-toggle')
menu.onclick=()=>menu.setAttribute('aria-expanded',String($('menu').classList.toggle('open')))
$('menu').querySelector('a[href="/directory.html"]')?.setAttribute('aria-current','page')
window.onpopstate=()=>{if(initialized){readQuery();render()}}
document.addEventListener('visibilitychange',refresh)
refresh()
setInterval(refresh,60000)
