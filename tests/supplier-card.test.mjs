import test from 'node:test'
import assert from 'node:assert/strict'
import {illustration,coverSource} from '../src/atelier.js'
import {maker} from '../src/makers.js'

test('six garment drawings use static SVG only',()=>{
 const drawings=['เสื้อผ้าผู้ใหญ่','เสื้อผ้าเด็ก','ชุดออกกำลังกาย','ชุดว่ายน้ำ','เสื้อผ้าสัตว์เลี้ยง','อื่นๆ'].map(illustration)
 assert.equal(new Set(drawings).size,6)
 assert.equal(illustration('<img onerror=alert(1)>'),drawings[5])
})

test('public card shows safe queue labels and ignores photo and contact fields',t=>{
 function element(tag){
  return {tag,children:[],classList:{add(){}},dataset:{},append(child){this.children.push(child)}}
 }
 globalThis.document={createElement:element}
 t.after(()=>delete globalThis.document)
 for(const [queue,color,title] of [
  ['open','green','พร้อมรับงานทันที'],['limited','yellow','รับงานได้บางส่วน'],
  ['advance','yellow','รับจองคิวล่วงหน้า'],['full','red','คิวเต็ม'],
  ['stopped','red','หยุดรับงานชั่วคราว'],[null,'gray','ยังไม่ระบุ'],['unknown','gray','ยังไม่ระบุ']
 ]){
  const card=element('article')
  maker(card,{queue,photo:'data:image/jpeg;base64,/9j/private',phone:'private'})
  const rows=card.children[1].children
  assert.equal(rows.length,5)
  const status=rows[1].children[1]
  assert.equal(status.dataset.tone,color)
  assert.equal(status.textContent,title)
  assert.doesNotMatch(JSON.stringify(card),/private|<img/)
 }
})

test('card covers resolve only to the six local workshop illustrations',()=>{
 const kinds=['เสื้อผ้าผู้ใหญ่','เสื้อผ้าเด็ก','ชุดออกกำลังกาย','ชุดว่ายน้ำ','เสื้อผ้าสัตว์เลี้ยง','อื่นๆ']
 assert.deepEqual(kinds.map(coverSource),['shirt-adult','kids','active','swim','pet','studio'].map(id=>'/workshop-card.svg#'+id))
 assert.equal(coverSource('https://example.org/private.jpg'),coverSource('อื่นๆ'))
})
