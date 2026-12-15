-- Run after the dashboard migration. Temporary tables and copied functions only.
begin;
create temp table fashionos_guest_applications (id uuid, payload jsonb);
do $clone$
declare t text; fn text;
begin
 foreach t in array array['makers','maker_access','maker_notes','jobs','job_offers','job_log','job_files'] loop
  execute format('create temp table %I (like fashionos_staff.%I including all)',t,t);
 end loop;
 foreach fn in array array['fashionos_staff.directory_location(text,text)','fashionos_staff.today()', 'fashionos_staff.job_tidy(uuid)','fashionos_staff.job_files_list(uuid)','fashionos_staff.job_log_list(uuid)','fashionos_staff.maker_thread(uuid)','fashionos_staff.job_fit(jsonb,uuid)','fashionos_staff.job_view(uuid,integer)','fashionos_staff.maker_home(uuid)','public.fillshion_work_v1(text,text,jsonb)','public.fillshion_job_v1(text,text,jsonb)','public.fillshion_maker_v1(text,text,jsonb)'] loop
  execute replace(replace(replace(pg_get_functiondef(fn::regprocedure),'fashionos_staff.','pg_temp.'),'public.','pg_temp.'),'SECURITY DEFINER','SECURITY INVOKER');
 end loop;
end $clone$;
do $test$
declare a uuid:=gen_random_uuid(); j uuid:=gen_random_uuid(); o uuid:=gen_random_uuid(); u text:=repeat('1',64); w text:=repeat('2',64); b text:=repeat('3',64);
 v jsonb; oldid bigint; newid bigint; d jsonb:=jsonb_build_object('category','test','quantity','2','delivery',current_date+30,'budget','90','area','ทั่วประเทศไทย');
begin
 insert into pg_temp.fashionos_guest_applications values(a,'{}');
 insert into pg_temp.maker_access(application,token_hash) values(a,sha256(convert_to(u,'UTF8')));
 insert into pg_temp.makers(application,level,products,province,queue_state) values(a,'reviewed',array['test'],'test','open');
 insert into pg_temp.jobs(id,token_hash,details,phone,line_id,state,offer) values(j,sha256(convert_to(b,'UTF8')),d,'','','chat',o);
 insert into pg_temp.job_offers(id,job,maker,token_hash,state) values(o,j,a,sha256(convert_to(w,'UTF8')),'accepted');
 v:=pg_temp.fillshion_maker_v1(u,'availability','{"queue":"pause"}');
 if not (v#>>'{profile,paused}')::boolean or exists(select from pg_temp.job_fit(d,j)) then raise exception 'pause'; end if;
 v:=pg_temp.fillshion_maker_v1(u,'save','{"listing":false,"moq":"2"}');
 if not (v#>>'{profile,paused}')::boolean then raise exception 'profile'; end if;
 v:=pg_temp.fillshion_maker_v1(u,'availability','{"queue":"open"}');
 if not exists(select from pg_temp.job_fit(d,j)) then raise exception 'resume'; end if;
 perform pg_temp.fillshion_work_v1(w,'quote',jsonb_build_object('price',50,'delivery',current_date+15));
 select id into oldid from pg_temp.job_log where quote_state='sent';
 perform pg_temp.fillshion_job_v1(b,'agree',jsonb_build_object('id',oldid));
 perform pg_temp.fillshion_work_v1(w,'amend',jsonb_build_object('price',52.25,'delivery',current_date+17,'approved',oldid,'previous',oldid));
 v:=pg_temp.maker_home(a)#>'{jobs,0}';
 if (v#>>'{approved,price}')::numeric is distinct from 50 or (v#>>'{proposal,price}')::numeric is distinct from 52.25 then raise exception 'proposal'; end if;
 begin
  perform pg_temp.fillshion_work_v1(w,'amend',jsonb_build_object('price',55,'delivery',current_date+18,'approved',oldid,'previous',oldid));
  raise exception 'stale amendment';
 exception when sqlstate '22023' then null; end;
 newid:=(v#>>'{proposal,id}')::bigint;
 perform pg_temp.fillshion_job_v1(b,'revise',jsonb_build_object('id',newid));
 if (pg_temp.maker_home(a)#>>'{jobs,0,approved,price}')::numeric is distinct from 50 then raise exception 'revise'; end if;
 perform pg_temp.fillshion_work_v1(w,'amend',jsonb_build_object('price',51,'delivery',current_date+16,'approved',oldid,'previous',newid));
 select id into newid from pg_temp.job_log where quote_state='sent';
 perform pg_temp.fillshion_job_v1(b,'agree',jsonb_build_object('id',newid));
 v:=pg_temp.maker_home(a)#>'{jobs,0}';
 if (v#>>'{approved,price}')::numeric is distinct from 51 or (v#>>'{approved,delivery}')::date is distinct from current_date+16 or (v->>'proposal') is not null then raise exception 'final agreement'; end if;
end $test$;
select true as verified;
rollback;
