import test from 'node:test'
import assert from 'node:assert/strict'
import {matchingURL, pageSize, publicCards, results} from '../src/market-data.js'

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
