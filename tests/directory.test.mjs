import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {catalogue} from '../catalogue.mjs'
import {matches} from '../src/makers.js'

const names = JSON.parse(readFileSync('src/districts.json'))
const shapes = JSON.parse(readFileSync('src/thailand.json'))
test('map, approved geographic names and shared catalogue agree', () => {
 const provinces = [...catalogue('<!--catalogue:provinces-->').matchAll(/<option>([^<]+)<\/option>/g)].map(m=>m[1])
 assert.equal(shapes.length,77)
 assert.deepEqual(shapes.map(s=>s.name).sort(),provinces.sort())
 assert.deepEqual(Object.keys(names).sort(),provinces)
 assert.equal(Object.values(names).flat().length,928)
 assert.equal(names['กรุงเทพมหานคร'].length,50)
 for (const {name,x,y,path} of shapes) {
  assert.ok(names[name].length && x>0 && x<560 && y>0 && y<640)
  assert.match(path,/^M[0-9,. MZ]+Z$/)
 }
 const sql = readFileSync('supabase/migrations/20261215160001_maker_directory.sql','utf8')
 assert.deepEqual(JSON.parse(sql.split('$areas$')[1]),names)
})
test('filter by province and district together, including district names shared across provinces', () => {
 for (const [province,ds] of Object.entries(names)) {
  for (const district of ds) {
   const area = {province,district}
   assert.ok(matches(area,area))
   assert.ok(!matches(area,{province,district:'-'}))
   assert.ok(!matches(area,{province:'-',district}))
  }
 }
})
