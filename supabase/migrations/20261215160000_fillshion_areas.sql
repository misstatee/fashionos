-- จำนวนช่างตามเขต: แสดงเฉพาะช่างที่ทีมงานเพิ่มเข้ารายชื่อแล้ว และยินยอมให้แสดง
-- คืนเฉพาะรหัส เขต ความถนัด และจำนวนที่รับ ไม่มีชื่อร้าน ช่องทางติดต่อ รูป หรือข้อความที่ช่างพิมพ์เอง
alter table fashionos_staff.makers
  add column district text check (length(district) between 1 and 60),
  add column listed boolean not null default false;

create function public.fillshion_areas_v1() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('no',m.no,'province',m.province,
    'district',coalesce(nullif(regexp_replace(trim(coalesce(m.district,g.payload->>'district','')),'^(เขต|อำเภอ|อ\.)\s*',''),''),'ไม่ระบุเขต'),
    'products',m.products,'main',m.main_product,'level',m.level,'moq',m.moq,'max',m.max_qty,
    'type',(select t from unnest(array['ช่างอิสระ / ช่างเย็บที่บ้าน','ร้านตัดเย็บ','กลุ่มช่าง / วิสาหกิจชุมชน','โรงงาน','โรงงาน OEM','ช่างเย็บตามบ้าน']) t where t=g.payload->>'type'),
    'services',(select coalesce(jsonb_agg(s),'[]'::jsonb) from unnest(array['โรงงาน OEM','ช่างเย็บตามบ้าน','แพตเทิร์น','ปัก/สกรีน','งานผ้า']) s
      where coalesce(g.payload->'services','[]'::jsonb) @> to_jsonb(s))) order by m.no),'[]'::jsonb)
  from fashionos_staff.makers m join public.fashionos_guest_applications g on g.id=m.application
  where m.listed and not m.paused
$$;
revoke all on function public.fillshion_areas_v1() from public, anon, authenticated, service_role;
grant execute on function public.fillshion_areas_v1() to anon;

-- ให้หน้าทีมงานบันทึกเขตและการยินยอมได้ แก้เฉพาะ 5 จุดนี้ของฟังก์ชันเดิม ถ้าหาไม่พบจะหยุดทั้งหมด
do $do$
declare f text := pg_get_functiondef('public.fillshion_match_gateway_v1(jsonb)'::regprocedure); e text[];
begin
  foreach e slice 1 in array array[
    ['jsonb_build_object(''suggested'',coalesce(g.payload->''products'',''[]''::jsonb))',
     'jsonb_build_object(''suggested'',coalesce(g.payload->''products'',''[]''::jsonb),''district'',g.payload->''district'',''listed'',g.payload->''listing'' is not distinct from ''true''::jsonb)'],
    ['or length(q->>''province'')>60', 'or length(q->>''province'')>60 or length(coalesce(q->>''district'',''''))>60'],
    ['start_price,available_from,reference_ok,paused)', 'start_price,available_from,reference_ok,paused,district,listed)'],
    ['coalesce((q->>''paused'')::boolean,false))', 'coalesce((q->>''paused'')::boolean,false),nullif(trim(q->>''district''),''''),coalesce((q->>''listed'')::boolean,false))'],
    ['paused=excluded.paused,updated_at=now()', 'paused=excluded.paused,district=excluded.district,listed=excluded.listed,updated_at=now()']]
  loop
    if (length(f)-length(replace(f,e[1],'')))/length(e[1])<>1 then raise exception 'function changed: %', e[1]; end if;
    f := replace(f,e[1],e[2]);
  end loop;
  execute f;
end $do$;
