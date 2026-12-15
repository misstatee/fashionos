-- หน้าช่าง: ช่างแก้จำนวน ราคา และคิวของตัวเอง เห็นงานที่เข้ามา และคุยกับทีมงานในเว็บ
-- เพิ่มของใหม่อย่างเดียว ไม่แก้ตารางหรือฟังก์ชันเดิม
create table fashionos_staff.maker_access (
  application uuid primary key references public.fashionos_guest_applications(id) on delete cascade,
  token_hash bytea not null unique,
  created_at timestamptz not null default now(),
  last_seen timestamptz
);
create table fashionos_staff.maker_notes (
  id bigint generated always as identity primary key,
  application uuid not null references public.fashionos_guest_applications(id) on delete cascade,
  sender text not null check (sender in ('maker','team','system')),
  body text not null check (length(body) between 1 and 1000),
  seen boolean not null default false,
  created_at timestamptz not null default now()
);
create index maker_notes_app on fashionos_staff.maker_notes(application, id);
alter table fashionos_staff.maker_access enable row level security;
alter table fashionos_staff.maker_notes enable row level security;
revoke all on fashionos_staff.maker_access, fashionos_staff.maker_notes from public, anon, authenticated, service_role;

create function fashionos_staff.maker_thread(app uuid) returns jsonb language sql stable set search_path = '' as
$$ select coalesce(jsonb_agg(jsonb_build_object('id',n.id,'from',n.sender,'body',n.body,'at',n.created_at) order by n.id),'[]'::jsonb)
   from (select * from fashionos_staff.maker_notes where application=app order by id desc limit 200) n $$;

-- ช่างเห็นเฉพาะข้อมูลของตัวเองและงานที่ลูกค้าเลือกตน ไม่มีงบ เบอร์ หรือ LINE ของลูกค้า
create function fashionos_staff.maker_home(app uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('name',g.payload->>'business','status',case when m.application is null then 'review' else 'ready' end,
    'listing',coalesce(m.listed,false) and g.payload @> '{"listing":true}',
    'profile',case when m.application is not null then jsonb_build_object('no',m.no,'level',m.level,'products',m.products,'main',m.main_product,
      'province',m.province,'district',coalesce(m.district,g.payload->>'district'),'moq',m.moq,'max_qty',m.max_qty,'per_day',m.per_day,
      'start_price',m.start_price,'available_from',m.available_from,'monthly_capacity',m.monthly_capacity,'queue_state',m.queue_state,'paused',m.paused) end,
    'jobs',(select coalesce(jsonb_agg(jsonb_build_object('offer',o.id,'state',j.state,'category',j.details->>'category','quantity',j.details->>'quantity',
        'delivery',j.details->>'delivery','expires_at',o.expires_at) order by (j.state='wait') desc,o.created_at desc),'[]'::jsonb)
      from fashionos_staff.job_offers o join fashionos_staff.jobs j on j.id=o.job and j.offer=o.id
      where o.maker=app and o.state in ('sent','accepted')),
    'notes',fashionos_staff.maker_thread(app))
  from public.fashionos_guest_applications g left join fashionos_staff.makers m on m.application=g.id where g.id=app
$$;

-- สมัครแล้วได้หน้าช่างทันที ใช้ตัวตรวจใบสมัครเดิม
create function public.fillshion_maker_join_v1(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare app uuid; token text := fashionos_staff.new_token();
begin
  perform pg_advisory_xact_lock(17821,906);
  if (select count(*) from fashionos_staff.maker_access where created_at>now()-interval '1 hour')>=60 then raise exception 'busy' using errcode='54000'; end if;
  app := public.fashionos_submit_supplier_v1(p);
  insert into fashionos_staff.maker_access(application,token_hash) values (app,sha256(convert_to(token,'UTF8')));
  return jsonb_build_object('id',app,'token',token);
end $$;

create function public.fillshion_maker_v1(token text, op text, p jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid; m fashionos_staff.makers; n fashionos_staff.makers; k text; t text; x uuid; notes text[] := '{}';
begin
  if $1 is null or $1 !~ '^[0-9a-f]{64}$' or p is null or jsonb_typeof(p)<>'object' or octet_length(p::text)>6000 then raise exception 'invalid' using errcode='22023'; end if;
  update fashionos_staff.maker_access set last_seen=now() where token_hash=sha256(convert_to($1,'UTF8')) returning application into a;
  if not found then raise exception 'not found' using errcode='22023'; end if;
  for x in select j.id from fashionos_staff.jobs j join fashionos_staff.job_offers o on o.id=j.offer where o.maker=a and j.state='wait' loop perform fashionos_staff.job_tidy(x); end loop;

  if op='view' then null;
  elsif op='say' then
    if (select count(*) from fashionos_staff.maker_notes where application=a and sender='maker' and created_at>now()-interval '1 hour')>=40 then raise exception 'busy' using errcode='54000'; end if;
    insert into fashionos_staff.maker_notes(application,sender,body) values (a,'maker',trim(coalesce(p->>'body','')));
  elsif op='work' then
    -- ลิงก์งานคำนวณจากลิงก์หน้าช่าง เปิดกี่ครั้งกี่เครื่องก็ได้ลิงก์เดิม
    t := encode(sha256(convert_to($1||':'||(p->>'offer'),'UTF8')),'hex');
    update fashionos_staff.job_offers o set token_hash=sha256(convert_to(t,'UTF8')) from fashionos_staff.jobs j
      where o.id=(p->>'offer')::uuid and o.maker=a and j.offer=o.id and o.state in ('sent','accepted');
    if not found then raise exception 'offer closed' using errcode='22023'; end if;
    return to_jsonb(t);
  elsif op='save' then
    select * into m from fashionos_staff.makers where application=a for update;
    if not found then raise exception 'not approved' using errcode='22023'; end if;
    foreach k in array array['moq','max_qty','per_day','monthly_capacity'] loop
      if coalesce(p->>k,'') !~ '^([1-9][0-9]{0,6})?$' then raise exception 'invalid profile' using errcode='22023'; end if;
    end loop;
    if coalesce(p->>'start_price','') !~ '^([0-9]{1,7}([.][0-9]{1,2})?)?$' or coalesce(p->>'available_from','') !~ '^(20[0-9]{2}-[0-9]{2}-[0-9]{2})?$'
      or coalesce(p->>'queue','') not in ('open','limited','pause') or jsonb_typeof(p->'listing') is distinct from 'boolean'
      or nullif(p->>'moq','')::integer>nullif(p->>'max_qty','')::integer then raise exception 'invalid profile' using errcode='22023'; end if;
    if (p->>'listing')::boolean and fashionos_staff.directory_location(m.province,coalesce(m.district,(select payload->>'district' from public.fashionos_guest_applications where id=a))) is null
    then raise exception 'location missing' using errcode='22023'; end if;
    update fashionos_staff.makers set moq=nullif(p->>'moq','')::integer,max_qty=nullif(p->>'max_qty','')::integer,per_day=nullif(p->>'per_day','')::integer,
      monthly_capacity=nullif(p->>'monthly_capacity','')::integer,start_price=nullif(p->>'start_price','')::numeric,available_from=nullif(p->>'available_from','')::date,
      queue_state=case p->>'queue' when 'pause' then 'full' else p->>'queue' end,paused=p->>'queue'='pause',listed=(p->>'listing')::boolean,updated_at=now()
      where application=a returning * into n;
    -- ความยินยอมเป็นของช่างเอง กดเปิดหรือถอนได้ทุกเมื่อ
    update public.fashionos_guest_applications set payload=payload||jsonb_build_object('listing',(p->>'listing')::boolean)
      where id=a and payload->'listing' is distinct from p->'listing';
    select array_agg(v.label||' '||coalesce(v.old,'ไม่ระบุ')||' → '||coalesce(v.new,'ไม่ระบุ')) into notes from (values
      ('ขั้นต่ำ',m.moq::text,n.moq::text),('รับสูงสุด',m.max_qty::text,n.max_qty::text),('เย็บได้วันละ',m.per_day::text,n.per_day::text),
      ('กำลังผลิตต่อเดือน',m.monthly_capacity::text,n.monthly_capacity::text),('ราคาเริ่มต้น',m.start_price::text,n.start_price::text),
      ('เริ่มรับงาน',m.available_from::text,n.available_from::text),
      ('คิว',case when m.paused then 'หยุดรับงาน' else case m.queue_state when 'open' then 'รับงานได้' when 'limited' then 'คิวใกล้เต็ม' when 'full' then 'คิวเต็ม' end end,
        case when n.paused then 'หยุดรับงาน' else case n.queue_state when 'open' then 'รับงานได้' when 'limited' then 'คิวใกล้เต็ม' end end),
      ('แสดงในหน้าค้นหา',case when m.listed then 'แสดง' else 'ไม่แสดง' end,case when n.listed then 'แสดง' else 'ไม่แสดง' end)) v(label,old,new)
      where v.old is distinct from v.new;
    if notes is not null then insert into fashionos_staff.maker_notes(application,sender,body) values (a,'system',left('ช่างแก้โปรไฟล์: '||array_to_string(notes,' · '),1000)); end if;
  else raise exception 'invalid' using errcode='22023';
  end if;
  return fashionos_staff.maker_home(a);
end $$;

-- หลังบ้าน: กล่องข้อความช่าง ใช้กุญแจและ session ชุดเดียวกับส่วนอื่นของทีมงาน
create function public.fillshion_maker_gateway_v1(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare credential text := current_setting('request.headers',true)::jsonb->>'x-staff-gateway'; r jsonb; token text; a uuid := (p->>'app')::uuid;
begin
  if credential is null or length(credential)<>64 or not exists (
    select from fashionos_staff.gateway g where g.token_hash=encode(sha256(convert_to(credential,'UTF8')),'hex') and (g.expires_at is null or g.expires_at>now())
  ) then raise insufficient_privilege; end if;
  if not exists (select from fashionos_staff.web_sessions w where w.session_hash=p->>'sid' and w.expires_at>now()) then return '{"ok":false}'::jsonb; end if;

  if p->>'op'='inbox' then
    r := (select coalesce(jsonb_agg(v order by v.unread desc,v.at desc),'[]'::jsonb) from (
      select g.id app,g.payload->>'business' name,g.payload->>'contact' contact,m.no,x.application is not null page,x.last_seen,
        (select count(*) from fashionos_staff.maker_notes n where n.application=g.id and n.sender='maker' and not n.seen) unread,
        l.body last,l.sender,coalesce(l.created_at,g.acknowledged_at) at
      from public.fashionos_guest_applications g left join fashionos_staff.makers m on m.application=g.id
        left join fashionos_staff.maker_access x on x.application=g.id
        left join lateral (select * from fashionos_staff.maker_notes n where n.application=g.id order by id desc limit 1) l on true
      where g.role='supplier' order by unread desc,at desc limit 200) v);
  elsif not exists (select from public.fashionos_guest_applications g where g.id=a and g.role='supplier') then raise exception 'not found' using errcode='22023';
  elsif p->>'op'='thread' then
    update fashionos_staff.maker_notes set seen=true where application=a and sender='maker' and not seen;
    r := fashionos_staff.maker_thread(a);
  elsif p->>'op'='note' then
    insert into fashionos_staff.maker_notes(application,sender,body) values (a,'team',trim(coalesce(p->'p'->>'body','')));
    r := fashionos_staff.maker_thread(a);
  elsif p->>'op'='page' then
    -- ออกลิงก์ใหม่แล้วลิงก์เดิมใช้ไม่ได้ทันที
    token := fashionos_staff.new_token();
    insert into fashionos_staff.maker_access(application,token_hash) values (a,sha256(convert_to(token,'UTF8')))
      on conflict (application) do update set token_hash=excluded.token_hash,last_seen=null;
    r := to_jsonb(token);
  else raise insufficient_privilege;
  end if;
  return jsonb_build_object('ok',true,'data',r);
end $$;

revoke all on function fashionos_staff.maker_thread(uuid), fashionos_staff.maker_home(uuid) from public, anon, authenticated, service_role;
revoke all on function public.fillshion_maker_join_v1(jsonb), public.fillshion_maker_v1(text,text,jsonb), public.fillshion_maker_gateway_v1(jsonb) from public, anon, authenticated, service_role;
grant execute on function public.fillshion_maker_join_v1(jsonb), public.fillshion_maker_v1(text,text,jsonb), public.fillshion_maker_gateway_v1(jsonb) to anon;
