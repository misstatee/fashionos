import test from 'node:test'
import assert from 'node:assert/strict'
import {askURL, matchingURL, pageSize, provinceSummary, publicCards, results} from '../src/market-data.js'

test('the directory starts empty without public results and pages by twelve', () => {
 assert.equal(pageSize,12)
 assert.deepEqual(results(publicCards([]),{},'',{}),[])
})
test('Matching receives location and service, never the raw search text', () => {
 const f={province:'ขอนแก่น',service:'งานผ้า',q:'search',type:'อื่นๆ'}
 const url=new URL(matchingURL(f),'https://fillshion.vercel.app')
 assert.equal(url.pathname,'/brand-post.html')
 assert.deepEqual(Object.fromEntries(url.searchParams),{province:f.province,type:f.type,service:f.service})
})

test('provinces show only real makers, with their skills and lowest minimum', () => {
 const m=(no,province,moq,products,extra={})=>({code:'ช่าง F-'+no,province,moq,products,services:[],...extra})
 assert.deepEqual(provinceSummary([]),[])
 const rows=provinceSummary([m(1,'ขอนแก่น',null,['อื่นๆ']),m(2,'นนทบุรี',120,['เสื้อผ้าเด็ก','อื่นๆ']),
  m(3,'นนทบุรี',1,['เสื้อผ้าเด็ก'],{services:['แพตเทิร์น']}),m(3,'นนทบุรี',1,['เสื้อผ้าเด็ก'])])
 assert.deepEqual(rows.map(r=>[r.province,r.makers,r.skills,r.min]),
  [['นนทบุรี',2,['เสื้อผ้าเด็ก','แพตเทิร์น'],1],['ขอนแก่น',1,['อื่น ๆ'],null]])
 const url=new URL(askURL('ขอนแก่น'),'https://fillshion.vercel.app')
 assert.equal(url.searchParams.get('province'),'ขอนแก่น')
 assert.ok(url.searchParams.get('service').length<=60)
})

// Opt in after building. Use the same public RPCs as the browser, without fixtures.
test('public directory is deduplicated, ranked and searchable', {skip:!process.env.TEST_PUBLIC_DIRECTORY}, async () => {
 const {directory,marketOrder}=await import('../dist/makers.js')
 const [records,ranks]=await Promise.all([directory(),marketOrder()])
 const cards=publicCards(records)
 assert.deepEqual(publicCards([...records,...records]),cards)
 assert.deepEqual(cards.map(m=>m.code).sort(),Object.keys(ranks).sort())
 for(const m of cards){
  assert.ok(results(cards,{q:m.code},'',ranks).includes(m))
  assert.ok(!('photo' in m || 'phone' in m || 'name' in m || 'member' in m))
  const url=new URL(matchingURL({},m),'https://fillshion.vercel.app')
  assert.ok(url.searchParams.get('service').includes(m.code))
 }
 const latest=results(cards,{},'newest',ranks).map(m=>ranks[m.code].joined??Infinity)
 assert.deepEqual(latest,[...latest].sort((a,b)=>a-b))
 const capacities=results(cards,{},'capacity',ranks).map(m=>m.monthly??0)
 assert.deepEqual(capacities,[...capacities].sort((a,b)=>b-a))
})
