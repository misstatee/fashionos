-- Keep existing applications and existing publication decisions.
alter table fashionos_staff.makers
 add column checks jsonb not null default '{}'::jsonb,
 add column publication_approved boolean not null default false,
 drop constraint makers_queue_state_check,
 add constraint makers_queue_state_check check(queue_state in ('open','limited','advance','full','stopped'));
update fashionos_staff.makers set publication_approved=true where listed;
do $migration$
declare f text; patch text[];
begin
 foreach patch slice 1 in array array[
['public.fillshion_match_gateway_v1(jsonb)',$old$public_preview=excluded.public_preview,updated_at=now();$old$,$new$public_preview=excluded.public_preview,updated_at=now();
    update fashionos_staff.makers set publication_approved=listed,
     paused=paused or queue_state is not distinct from 'stopped',
     checks=(select jsonb_object_agg(k,coalesce(q->'checks'->k='true'::jsonb,false))
       from unnest(array['identity','site','skill','nda']) k)
     where application=(p->>'app')::uuid;$new$],
['public.fillshion_match_gateway_v1(jsonb)',$old$'photo_allowed',g.payload @> '{"photo_listing":true}'$old$,$new$'photo_allowed',coalesce(g.payload->>'visibility','public')='public' and g.payload @> '{"photo_listing":true}'$new$],
['public.fillshion_match_gateway_v1(jsonb)',$old$or g.payload @> '{"photo_listing":true}'$old$,$new$or coalesce(g.payload->>'visibility','public')='public' and g.payload @> '{"photo_listing":true}'$new$],
['public.fillshion_staff_gateway(jsonb)',$old$'photo',m.payload->>'photo'$old$,$new$'photo',m.payload->>'photo','ready',(select jsonb_object_agg(k,m.payload->k) from unnest(array['years','team','machines','fabrics','samples','materials','urgent','remote','extra','queue_state','per_day','monthly_capacity','available_from','visibility','proof','stored']) k)$new$],
['fashionos_staff.directory_skills(jsonb)',$old$array['ช่างอิสระ$old$,$new$array['ช่างอิสระ / รับงานที่บ้าน','ทีมช่างรายย่อย','ร้านตัดเย็บ','กลุ่มวิสาหกิจชุมชน','โรงงานขนาดเล็ก','โรงงานอุตสาหกรรม','ผู้รับงานและกระจายงานผลิต','ช่างอิสระ$new$],
['public.fillshion_areas_v1()',$old$and m.listed$old$,$new$and m.publication_approved and m.listed$new$],
['public.fillshion_areas_v1()',$old$'photo',case when g.payload$old$,$new$'private',coalesce(g.payload->>'visibility' in ('nda','staff'),false),
    'photo',case when coalesce(g.payload->>'visibility','public')='public' and g.payload$new$],
['public.fillshion_maker_v1(text,text,jsonb)',$old$('open','limited','pause')$old$,$new$('open','limited','pause','advance','full','stopped')$new$],
['public.fillshion_maker_v1(text,text,jsonb)',$old$paused=p->>'queue'='pause'$old$,$new$paused=p->>'queue' in ('pause','stopped')$new$],
['public.fillshion_maker_v1(text,text,jsonb)',$old$when 'pause' then 'ช่างปิดรับงานใหม่'$old$,$new$when 'pause' then 'ช่างปิดรับงานใหม่' when 'stopped' then 'หยุดรับงานชั่วคราว' when 'advance' then 'รับจองคิวล่วงหน้า' when 'full' then 'คิวเต็ม'$new$]
 ] loop
 f:=pg_get_functiondef(patch[1]::regprocedure);
 if strpos(f,patch[2])=0 then raise exception 'Unexpected function % / %',patch[1],patch[2]; end if;
 execute replace(f,patch[2],patch[3]);
 end loop;
end $migration$;
