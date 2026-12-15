-- งานจับคู่ในระบบ: ลูกค้าส่ง techpack เลือกช่าง คุย และตกลงราคา ผ่านลิงก์ส่วนตัวของแต่ละฝ่าย
-- เพิ่มของใหม่อย่างเดียว ไม่แก้หรือลบตารางและข้อมูลเดิม
create table fashionos_staff.makers (
  application uuid primary key references public.fashionos_guest_applications(id) on delete cascade,
  no integer generated always as identity (start with 101) unique,
  level text not null check (level in ('reviewed','proven')),
  products text[] not null check (cardinality(products) between 1 and 6),
  main_product text,
  province text not null,
  moq integer check (moq > 0),
  max_qty integer check (max_qty > 0),
  per_day integer check (per_day > 0),
  start_price numeric(12,2) check (start_price > 0),
  available_from date,
  reference_ok boolean not null default false,
  paused boolean not null default false,
  updated_at timestamptz not null default now(),
  check (main_product is null or main_product = any(products)),
  check (moq is null or max_qty is null or moq <= max_qty)
);
create table fashionos_staff.jobs (
  id uuid primary key default gen_random_uuid(),
  token_hash bytea not null unique,
  details jsonb not null,
  phone text not null,
  line_id text not null,
  state text not null default 'choose' check (state in ('choose','wait','declined','source','notfound','found','chat','agreed')),
  offer uuid,
  source_until date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table fashionos_staff.job_files (
  job uuid not null references fashionos_staff.jobs(id) on delete cascade,
  n smallint not null check (n between 1 and 3),
  name text not null check (length(name) between 1 and 120),
  mime text not null check (mime in ('application/pdf','image/jpeg','image/png')),
  body bytea not null check (octet_length(body) between 64 and 3145728),
  primary key (job, n)
);
create table fashionos_staff.job_offers (
  id uuid primary key default gen_random_uuid(),
  job uuid not null references fashionos_staff.jobs(id) on delete cascade,
  maker uuid not null references fashionos_staff.makers(application) on delete cascade,
  token_hash bytea unique,
  state text not null check (state in ('proposed','sent','accepted','declined','cancelled','expired')),
  ready date,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
create index job_offers_job on fashionos_staff.job_offers(job);
create index job_offers_maker on fashionos_staff.job_offers(maker);
create table fashionos_staff.job_log (
  id bigint generated always as identity primary key,
  offer uuid not null references fashionos_staff.job_offers(id) on delete cascade,
  sender text not null check (sender in ('brand','maker','system')),
  body text check (length(body) between 1 and 1000),
  unit_price numeric(12,2) check (unit_price > 0),
  delivery date,
  quote_state text check (quote_state in ('sent','accepted','revise','replaced')),
  created_at timestamptz not null default now(),
  check ((body is null) = (unit_price is not null and delivery is not null and quote_state is not null))
);
create index job_log_offer on fashionos_staff.job_log(offer, id);
alter table fashionos_staff.makers enable row level security;
alter table fashionos_staff.jobs enable row level security;
alter table fashionos_staff.job_files enable row level security;
alter table fashionos_staff.job_offers enable row level security;
alter table fashionos_staff.job_log enable row level security;
revoke all on fashionos_staff.makers, fashionos_staff.jobs, fashionos_staff.job_files,
  fashionos_staff.job_offers, fashionos_staff.job_log from public, anon, authenticated, service_role;

create function fashionos_staff.today() returns date language sql stable set search_path = '' as
$$ select (now() at time zone 'Asia/Bangkok')::date $$;

create function fashionos_staff.new_token() returns text language sql volatile set search_path = '' as
$$ select replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','') $$;

-- ตรวจข้อกำหนดงาน คืนเฉพาะช่องที่รู้จัก
create function fashionos_staff.job_details(p jsonb) returns jsonb
language plpgsql stable set search_path = '' as $$
declare k text;
begin
  if p is null or jsonb_typeof(p)<>'object' or octet_length(p::text)>12000 then raise exception 'invalid job' using errcode='22023'; end if;
  foreach k in array array['category','quantity','delivery','budget','area','sizes','fabric','notes'] loop
    if jsonb_typeof(p->k) is distinct from 'string' or length(p->>k)>(case k when 'notes' then 900 else 150 end)
      or (k not in ('notes','fabric') and trim(p->>k)='') then raise exception 'invalid job' using errcode='22023'; end if;
  end loop;
  if p->>'category' not in ('เสื้อผ้าผู้ใหญ่','เสื้อผ้าเด็ก','เสื้อผ้าสัตว์เลี้ยง','ชุดออกกำลังกาย','ชุดว่ายน้ำ','อื่นๆ')
    or p->>'quantity' !~ '^[1-9][0-9]{0,6}$' or p->>'budget' !~ '^[0-9]{1,7}([.][0-9]{1,2})?$'
    or p->>'delivery' !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}$' then raise exception 'invalid job' using errcode='22023'; end if;
  if (p->>'budget')::numeric<=0 or (p->>'delivery')::date<=fashionos_staff.today() then raise exception 'invalid job' using errcode='22023'; end if;
  return (select jsonb_object_agg(x,trim(p->>x)) from unnest(array['category','quantity','delivery','budget','area','sizes','fabric','notes']) x);
end $$;

-- ช่างที่รับงานนี้ได้ เรียงตามคะแนน: ถนัด 35 · การตรวจ 25 · เวลา 10
-- วันส่งมอบโดยประมาณ = วันเริ่มรับงาน + วันเย็บ + 10 วันสำหรับตัวอย่าง ตรวจงาน และขนส่ง
create function fashionos_staff.job_fit(d jsonb, for_job uuid)
returns table(maker uuid, no integer, info jsonb, ready date, score integer)
language sql stable set search_path = '' as $$
  select m.application, m.no,
    jsonb_build_object('no',m.no,'province',m.province,'level',m.level,'reference',m.reference_ok,
      'main',coalesce(m.main_product=d->>'category',false),'moq',m.moq,'max',m.max_qty,'price',m.start_price,'ready',r.ready),
    r.ready,
    case when m.main_product=d->>'category' then 35 else 25 end
      + case when m.level='proven' then 25 when m.reference_ok then 15 else 10 end
      + case when r.ready+7<=(d->>'delivery')::date then 10 else 5 end
  from fashionos_staff.makers m
  cross join lateral (select greatest(fashionos_staff.today(),coalesce(m.available_from,fashionos_staff.today()))
    + ceil((d->>'quantity')::numeric/m.per_day)::integer + 10 as ready) r
  where not m.paused and d->>'category'=any(m.products)
    and coalesce(m.moq,1)<=(d->>'quantity')::integer and coalesce(m.max_qty,9999999)>=(d->>'quantity')::integer
    and (r.ready is null or r.ready<=(d->>'delivery')::date)
    and (m.start_price is null or m.start_price<=(d->>'budget')::numeric)
    and (d->>'area'='ทั่วประเทศไทย' or d->>'area'=m.province)
    and not exists (select from fashionos_staff.job_offers o where o.job=for_job and o.maker=m.application and o.state in ('declined','expired'))
$$;

-- ช่างไม่ตอบใน 24 ชั่วโมง ปล่อยให้ลูกค้าเลือกใหม่
create function fashionos_staff.job_tidy(j uuid) returns void language plpgsql set search_path = '' as $$
begin
  update fashionos_staff.job_offers o set state='expired' from fashionos_staff.jobs x
    where x.id=j and x.state='wait' and o.id=x.offer and o.state='sent' and o.expires_at<=now();
  if found then update fashionos_staff.jobs set state='declined',updated_at=now() where id=j; end if;
end $$;

create function fashionos_staff.job_files_list(j uuid) returns jsonb language sql stable set search_path = '' as
$$ select coalesce(jsonb_agg(jsonb_build_object('n',n,'name',name) order by n),'[]'::jsonb) from fashionos_staff.job_files where job=j $$;

create function fashionos_staff.job_log_list(o uuid) returns jsonb language sql stable set search_path = '' as
$$ select coalesce(jsonb_agg(jsonb_build_object('id',id,'from',sender,'body',body,'price',unit_price,'delivery',delivery,'quote',quote_state,'at',created_at) order by id),'[]'::jsonb)
   from fashionos_staff.job_log where offer=o $$;

create function fashionos_staff.job_view(j uuid, skip integer default 0) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('state',x.state,'details',x.details,'files',fashionos_staff.job_files_list(x.id),
    'source_until',x.source_until,
    'offer',(select jsonb_build_object('no',m.no,'province',m.province,'level',m.level,'reference',m.reference_ok,
        'moq',m.moq,'max',m.max_qty,'price',m.start_price,'ready',o.ready,'expires_at',o.expires_at,'state',o.state)
      from fashionos_staff.job_offers o join fashionos_staff.makers m on m.application=o.maker where o.id=x.offer),
    'total',case when x.state in ('chat','agreed') then 0 else (select count(*) from fashionos_staff.job_fit(x.details,x.id)) end,
    'makers',case when x.state in ('chat','agreed') then '[]'::jsonb else (select coalesce(jsonb_agg(f.info order by f.score desc,f.no),'[]'::jsonb)
      from (select * from fashionos_staff.job_fit(x.details,x.id) order by score desc,no limit 3 offset greatest(0,skip)) f) end,
    'log',case when x.state in ('chat','agreed') then fashionos_staff.job_log_list(x.offer) else '[]'::jsonb end)
  from fashionos_staff.jobs x where x.id=j
$$;

create function public.fillshion_job_create_v1(p jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare token text := fashionos_staff.new_token();
begin
  if p->'confirm' is distinct from 'true'::jsonb or coalesce(p->>'phone','') !~ '^[+0-9 ()-]{8,24}$'
    or regexp_replace(p->>'phone','[^0-9]','','g') !~ '^[0-9]{8,15}$'
    or jsonb_typeof(p->'line_id') is distinct from 'string' or length(trim(p->>'line_id')) not between 1 and 50
  then raise exception 'invalid contact' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(17821,905);
  if (select count(*) from fashionos_staff.jobs where created_at>now()-interval '1 hour')>=60 then raise exception 'busy' using errcode='54000'; end if;
  insert into fashionos_staff.jobs(token_hash,details,phone,line_id)
    values (sha256(convert_to(token,'UTF8')),fashionos_staff.job_details(p),trim(p->>'phone'),trim(p->>'line_id'));
  return token;
end $$;

create function public.fillshion_job_v1(token text, op text, p jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  j fashionos_staff.jobs; o uuid; m uuid; r date; b bytea; i smallint;
begin
  if $1 is null or $1 !~ '^[0-9a-f]{64}$' or p is null or jsonb_typeof(p)<>'object' then raise exception 'invalid' using errcode='22023'; end if;
  select * into j from fashionos_staff.jobs where token_hash=sha256(convert_to($1,'UTF8')) for update;
  if not found then raise exception 'not found' using errcode='22023'; end if;
  perform fashionos_staff.job_tidy(j.id);
  select * into j from fashionos_staff.jobs where id=j.id;

  if op='view' then null;
  elsif op='file' then
    return (select jsonb_build_object('name',f.name,'mime',f.mime,'data',translate(encode(f.body,'base64'),E'\n',''))
      from fashionos_staff.job_files f where f.job=j.id and f.n=(p->>'n')::integer);
  elsif op='attach' and j.state in ('choose','declined','notfound') then
    if octet_length(coalesce(p->>'data',''))>4194400 then raise exception 'too large' using errcode='22023'; end if;
    -- เพดานรวม 200 MB กันไฟล์กินพื้นที่ฐานข้อมูลจนเต็ม
    if (select coalesce(sum(octet_length(body)),0) from fashionos_staff.job_files)>209715200 then raise exception 'storage full' using errcode='54000'; end if;
    b := decode(p->>'data','base64');
    if not (case p->>'mime' when 'application/pdf' then substring(b,1,5)='%PDF-'::bytea
      when 'image/jpeg' then substring(b,1,3)='\xffd8ff'::bytea
      when 'image/png' then substring(b,1,8)='\x89504e470d0a1a0a'::bytea else false end)
    then raise exception 'invalid file' using errcode='22023'; end if;
    select coalesce(max(n),0)+1 into i from fashionos_staff.job_files where job=j.id;
    insert into fashionos_staff.job_files values (j.id,i,left(trim(p->>'name'),120),p->>'mime',b);
  elsif op='options' then
    return (select coalesce(jsonb_agg(jsonb_build_object('key',v.key,'value',v.value,'gain',v.n) order by v.n desc),'[]'::jsonb) from (
      select q.key,q.value,(select count(*) from fashionos_staff.job_fit(j.details||jsonb_build_object(q.key,q.value),j.id) f
        where f.maker not in (select maker from fashionos_staff.job_fit(j.details,j.id))) n
      from (values ('delivery',((j.details->>'delivery')::date+14)::text),
        ('budget',ceil((j.details->>'budget')::numeric*1.15)::text),
        ('quantity',least(9999999,greatest(100,(j.details->>'quantity')::integer*2))::text),
        ('area','ทั่วประเทศไทย')) q(key,value)) v where v.n>0);
  elsif op='change' and j.state in ('choose','declined','source','notfound','found') then
    update fashionos_staff.job_offers set state='cancelled' where id=j.offer and state='proposed';
    update fashionos_staff.jobs set details=fashionos_staff.job_details(j.details||coalesce(p->'details','{}'::jsonb)),
      state='choose',offer=null,source_until=null,updated_at=now() where id=j.id;
  elsif op='pick' and j.state in ('choose','declined','notfound','source','found') then
    select f.maker,f.ready into m,r from fashionos_staff.job_fit(j.details,j.id) f where f.no=(p->>'no')::integer;
    if m is null then raise exception 'maker unavailable' using errcode='22023'; end if;
    update fashionos_staff.job_offers set state='cancelled' where id=j.offer and state='proposed';
    insert into fashionos_staff.job_offers(job,maker,state,ready,expires_at) values (j.id,m,'sent',r,now()+interval '24 hours') returning id into o;
    update fashionos_staff.jobs set state='wait',offer=o,source_until=null,updated_at=now() where id=j.id;
  elsif op='take' and j.state='found' then
    update fashionos_staff.job_offers set state='sent',expires_at=now()+interval '24 hours' where id=j.offer and state='proposed';
    update fashionos_staff.jobs set state='wait',updated_at=now() where id=j.id;
  elsif op='source' and j.state in ('choose','declined','notfound') then
    update fashionos_staff.jobs set state='source',offer=null,source_until=fashionos_staff.today()+3,updated_at=now() where id=j.id;
  elsif op='cancel' and j.state in ('wait','source','found','declined','notfound') then
    update fashionos_staff.job_offers set state='cancelled' where id=j.offer and state in ('sent','proposed');
    update fashionos_staff.jobs set state='choose',offer=null,source_until=null,updated_at=now() where id=j.id;
  elsif op='say' and j.state in ('chat','agreed') then
    if (select count(*) from fashionos_staff.job_log where offer=j.offer)>=1000 then raise exception 'full' using errcode='54000'; end if;
    insert into fashionos_staff.job_log(offer,sender,body) values (j.offer,'brand',nullif(trim(p->>'body'),''));
  elsif op in ('agree','revise') and j.state='chat' then
    update fashionos_staff.job_log set quote_state=case op when 'agree' then 'accepted' else 'revise' end
      where offer=j.offer and id=(p->>'id')::bigint and quote_state='sent';
    if not found then raise exception 'quote changed' using errcode='22023'; end if;
    insert into fashionos_staff.job_log(offer,sender,body) values (j.offer,case op when 'agree' then 'system' else 'brand' end,
      case op when 'agree' then 'ตกลงราคาแล้ว ขั้นต่อไปคือทำตัวอย่างให้ลูกค้าอนุมัติก่อนเย็บทั้งล็อต' else 'ขอปรับราคาหรือวันส่งค่ะ' end);
    if op='agree' then update fashionos_staff.jobs set state='agreed',updated_at=now() where id=j.id; end if;
  else raise exception 'not allowed now' using errcode='22023';
  end if;
  return fashionos_staff.job_view(j.id,coalesce((p->>'skip')::integer,0));
end $$;

create function public.fillshion_work_v1(token text, op text, p jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o fashionos_staff.job_offers; j fashionos_staff.jobs;
begin
  if $1 is null or $1 !~ '^[0-9a-f]{64}$' or p is null or jsonb_typeof(p)<>'object' then raise exception 'invalid' using errcode='22023'; end if;
  select * into o from fashionos_staff.job_offers where token_hash=sha256(convert_to($1,'UTF8'));
  if not found then raise exception 'not found' using errcode='22023'; end if;
  select * into j from fashionos_staff.jobs where id=o.job for update;
  perform fashionos_staff.job_tidy(j.id);
  select * into o from fashionos_staff.job_offers where id=o.id;
  select * into j from fashionos_staff.jobs where id=o.job;
  -- งานที่ไม่ได้อยู่กับช่างรายนี้แล้ว ไม่คืนรายละเอียดหรือไฟล์
  if o.state not in ('sent','accepted') or j.offer is distinct from o.id then return jsonb_build_object('state','closed','reason',o.state); end if;

  if op='view' then null;
  elsif op='file' then
    return (select jsonb_build_object('name',f.name,'mime',f.mime,'data',translate(encode(f.body,'base64'),E'\n',''))
      from fashionos_staff.job_files f where f.job=j.id and f.n=(p->>'n')::integer);
  elsif op='accept' and o.state='sent' and j.state='wait' then
    update fashionos_staff.job_offers set state='accepted' where id=o.id;
    update fashionos_staff.jobs set state='chat',updated_at=now() where id=j.id;
    insert into fashionos_staff.job_log(offer,sender,body) values (o.id,'system','ช่างรับงานแล้ว ทั้งสองฝ่ายเห็นไฟล์และรายละเอียดชุดเดียวกัน');
  elsif op='decline' and o.state='sent' and j.state='wait' then
    update fashionos_staff.job_offers set state='declined' where id=o.id;
    update fashionos_staff.jobs set state='declined',updated_at=now() where id=j.id;
    return jsonb_build_object('state','closed','reason','declined');
  elsif op='say' and o.state='accepted' then
    if (select count(*) from fashionos_staff.job_log where offer=o.id)>=1000 then raise exception 'full' using errcode='54000'; end if;
    insert into fashionos_staff.job_log(offer,sender,body) values (o.id,'maker',nullif(trim(p->>'body'),''));
  elsif op='quote' and j.state='chat' and o.state='accepted' then
    if coalesce(p->>'price','') !~ '^[0-9]{1,7}([.][0-9]{1,2})?$' or coalesce(p->>'delivery','') !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}$'
      or (p->>'delivery')::date<=fashionos_staff.today() then raise exception 'invalid quote' using errcode='22023'; end if;
    update fashionos_staff.job_log set quote_state='replaced' where offer=o.id and quote_state='sent';
    insert into fashionos_staff.job_log(offer,sender,unit_price,delivery,quote_state) values (o.id,'maker',(p->>'price')::numeric,(p->>'delivery')::date,'sent');
  else raise exception 'not allowed now' using errcode='22023';
  end if;
  select * into j from fashionos_staff.jobs where id=j.id;
  return jsonb_build_object('state',j.state,'details',j.details-'budget','files',fashionos_staff.job_files_list(j.id),
    'expires_at',o.expires_at,'ready',o.ready,'log',fashionos_staff.job_log_list(o.id));
end $$;

-- ทีมงานเข้าผ่านเซิร์ฟเวอร์เท่านั้น ใช้กุญแจและ session ชุดเดียวกับ fillshion_staff_gateway
create function public.fillshion_match_gateway_v1(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  credential text := current_setting('request.headers',true)::jsonb->>'x-staff-gateway';
  r jsonb; q jsonb := p->'p'; items text[]; token text; x uuid;
begin
  if credential is null or length(credential)<>64 or not exists (
    select from fashionos_staff.gateway g where g.token_hash=encode(sha256(convert_to(credential,'UTF8')),'hex')
      and (g.expires_at is null or g.expires_at>now())
  ) then raise insufficient_privilege; end if;
  if not exists (select from fashionos_staff.web_sessions w where w.session_hash=p->>'sid' and w.expires_at>now())
  then return '{"ok":false}'::jsonb; end if;

  if p->>'op'='maker' then
    r := coalesce((select to_jsonb(m) from fashionos_staff.makers m where m.application=(p->>'app')::uuid),
      (select jsonb_build_object('suggested',coalesce(g.payload->'products','[]'::jsonb))
       from public.fashionos_guest_applications g where g.id=(p->>'app')::uuid and g.role='supplier'));
  elsif p->>'op'='maker_save' then
    if jsonb_typeof(q->'products') is distinct from 'array' or coalesce(trim(q->>'province'),'')='' or length(q->>'province')>60
      or not exists (select from public.fashionos_guest_applications g where g.id=(p->>'app')::uuid and g.role='supplier')
    then raise exception 'invalid maker' using errcode='22023'; end if;
    select array_agg(distinct v) into items from jsonb_array_elements_text(q->'products') v;
    if items is null or not items <@ array['เสื้อผ้าผู้ใหญ่','เสื้อผ้าเด็ก','เสื้อผ้าสัตว์เลี้ยง','ชุดออกกำลังกาย','ชุดว่ายน้ำ','อื่นๆ']
    then raise exception 'invalid maker' using errcode='22023'; end if;
    insert into fashionos_staff.makers as m
      (application,level,products,main_product,province,moq,max_qty,per_day,start_price,available_from,reference_ok,paused)
    values ((p->>'app')::uuid,q->>'level',items,nullif(q->>'main_product',''),trim(q->>'province'),
      nullif(q->>'moq','')::integer,nullif(q->>'max_qty','')::integer,nullif(q->>'per_day','')::integer,
      nullif(q->>'start_price','')::numeric,nullif(q->>'available_from','')::date,
      coalesce((q->>'reference_ok')::boolean,false),coalesce((q->>'paused')::boolean,false))
    on conflict (application) do update set level=excluded.level,products=excluded.products,main_product=excluded.main_product,
      province=excluded.province,moq=excluded.moq,max_qty=excluded.max_qty,per_day=excluded.per_day,start_price=excluded.start_price,
      available_from=excluded.available_from,reference_ok=excluded.reference_ok,paused=excluded.paused,updated_at=now();
    r := (select jsonb_build_object('no',m.no) from fashionos_staff.makers m where m.application=(p->>'app')::uuid);
  elsif p->>'op'='jobs' then
    for x in select id from fashionos_staff.jobs where state='wait' loop perform fashionos_staff.job_tidy(x); end loop;
    r := jsonb_build_object('jobs',(select coalesce(jsonb_agg(v order by v.created_at desc),'[]'::jsonb) from (
        select j.id,j.details,j.phone,j.line_id,j.state,j.source_until,j.created_at,o.id offer,o.expires_at,
          o.token_hash is not null linked,m.no maker_no,g.payload->>'business' maker_name,g.payload->>'contact' maker_contact
        from fashionos_staff.jobs j left join fashionos_staff.job_offers o on o.id=j.offer
          left join fashionos_staff.makers m on m.application=o.maker
          left join public.fashionos_guest_applications g on g.id=o.maker
        order by j.created_at desc limit 100) v),
      'makers',(select coalesce(jsonb_agg(jsonb_build_object('id',m.application,'no',m.no,'name',g.payload->>'business') order by m.no),'[]'::jsonb)
        from fashionos_staff.makers m join public.fashionos_guest_applications g on g.id=m.application where not m.paused));
  elsif p->>'op'='link' then
    -- เก็บเฉพาะค่าแฮช สร้างลิงก์ใหม่แล้วลิงก์เดิมใช้ไม่ได้
    token := fashionos_staff.new_token();
    update fashionos_staff.job_offers o set token_hash=sha256(convert_to(token,'UTF8'))
      from fashionos_staff.jobs j where o.id=(p->>'offer')::uuid and j.offer=o.id and o.state in ('sent','accepted');
    if not found then raise exception 'offer closed' using errcode='22023'; end if;
    r := to_jsonb(token);
  elsif p->>'op'='assign' then
    perform 1 from fashionos_staff.jobs where id=(p->>'job')::uuid and state='source' for update;
    if not found or not exists (select from fashionos_staff.makers m where m.application=(p->>'maker')::uuid and not m.paused)
    then raise exception 'not sourcing' using errcode='22023'; end if;
    insert into fashionos_staff.job_offers(job,maker,state,ready) values ((p->>'job')::uuid,(p->>'maker')::uuid,'proposed',nullif(p->>'ready','')::date) returning id into x;
    update fashionos_staff.jobs set state='found',offer=x,updated_at=now() where id=(p->>'job')::uuid;
    r := 'true';
  elsif p->>'op'='notfound' then
    update fashionos_staff.jobs set state='notfound',updated_at=now() where id=(p->>'job')::uuid and state='source';
    if not found then raise exception 'not sourcing' using errcode='22023'; end if;
    r := 'true';
  else raise insufficient_privilege;
  end if;
  return jsonb_build_object('ok',true,'data',r);
end $$;

revoke all on function fashionos_staff.today(), fashionos_staff.new_token(), fashionos_staff.job_details(jsonb),
  fashionos_staff.job_fit(jsonb,uuid), fashionos_staff.job_tidy(uuid), fashionos_staff.job_files_list(uuid),
  fashionos_staff.job_log_list(uuid), fashionos_staff.job_view(uuid,integer) from public, anon, authenticated, service_role;
revoke all on function public.fillshion_job_create_v1(jsonb), public.fillshion_job_v1(text,text,jsonb),
  public.fillshion_work_v1(text,text,jsonb), public.fillshion_match_gateway_v1(jsonb) from public, anon, authenticated, service_role;
grant execute on function public.fillshion_job_create_v1(jsonb), public.fillshion_job_v1(text,text,jsonb),
  public.fillshion_work_v1(text,text,jsonb), public.fillshion_match_gateway_v1(jsonb) to anon;
