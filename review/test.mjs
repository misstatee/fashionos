import {PGlite} from '@electric-sql/pglite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite()
try{
await db.exec(`create role anon;create role authenticated;create role service_role;
create schema fashionos_staff;set search_path=fashionos_staff,public;
create table public.fashionos_guest_applications(role text);
create table public.fashionos_matching_requests(id int);
create table jobs(id uuid,token_hash bytea);
create table makers(application uuid);
create table maker_access(application uuid,token_hash bytea);
create table job_offers(id uuid,maker uuid,job uuid,state text);
create table job_log(offer uuid,sender text);
create table maker_notes(application uuid,sender text);
reset search_path;`)
await db.exec(fs.readFileSync('line.sql','utf8').split('create schema fillshion_alert;').pop().replace(/^/,'create schema fillshion_alert;').split('select cron.schedule')[0])
const q=async sql=>(await db.query(sql)).rows[0]
await db.exec(`insert into public.fashionos_guest_applications values('supplier');
set search_path=fashionos_staff,public;
select fillshion_line_worker('enable','{"oa":"@demo"}');
insert into maker_access values(gen_random_uuid(),sha256(convert_to('test','UTF8')));
insert into jobs values(gen_random_uuid(),sha256(convert_to('brand','UTF8')));`)
for(const [scope,token] of [['maker','test'],['brand','brand']]){
 const {c}=await q("select fillshion_line_link('"+scope+"','"+token+"','pair')->>'code' c")
 const bind="select fillshion_line_worker('pair','{\"code\":\""+c+"\",\"uid\":\""+scope+"\"}') ok"
 assert.equal((await q(bind)).ok,true)
 assert.equal((await q(bind)).ok,false)
}
await db.exec(`insert into public.fashionos_guest_applications values('supplier');
insert into public.fashionos_matching_requests values(1);
insert into makers select application from maker_access;
insert into job_offers select gen_random_uuid(),application,id,'proposed' from maker_access,jobs;
update job_offers set state='sent';
insert into maker_notes select application,'maker' from maker_access;
insert into job_log select id,'maker' from job_offers;
insert into job_log select id,'brand' from job_offers;`)
const claim="select fillshion_line_worker('claim',jsonb_build_object('key',key)) data from fillshion_alert.settings"
const batch=(await q(claim)).data
console.log(batch.map(x=>x.uid+'/'+x.kind))
assert.equal(batch.length,8)
assert.equal((await q(claim)).data.length,0)
await db.exec("select fillshion_line_link('maker','test','off')")
assert.equal((await q("select count(*)::int n from fillshion_alert.queue")).n,5)
}catch(e){console.error(e.message,e.position,e.where);process.exitCode=1}finally{await db.close()}