-- Existing requests remain in the legacy inbox. Attachments never get a public URL.
create table fashionos_staff.match_images (
  ticket uuid not null references public.fashionos_matching_requests(id) on delete cascade,
  position smallint not null check (position between 1 and 5),
  jpeg bytea not null check (octet_length(jpeg) between 64 and 245760),
  primary key (ticket, position)
);
alter table fashionos_staff.match_images enable row level security;
revoke all on fashionos_staff.match_images from public, anon, authenticated;

create function public.fashionos_request_match_v2(p jsonb, photos jsonb default '[]'::jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  receipt uuid;
  image text;
  i smallint := 0;
  bytes bytea;
begin
  if p is null or jsonb_typeof(p) <> 'object' or octet_length(p::text)>8500
     or not p @> '{"kind":"brand","confirm":true,"share":false}'::jsonb
     or exists (
       select from unnest(array['category','fabric','sizes','quantity','sample','unit_budget',
         'total_budget','delivery','area','phone','line_id','notes']) k
       where jsonb_typeof(p->k) is distinct from 'string'
         or (k <> 'notes' and trim(p->>k) = '')
         or length(p->>k) > case when k='notes' then 900 else 150 end)
     or p->>'category' not in ('เสื้อผ้าผู้ใหญ่','เสื้อผ้าเด็ก','เสื้อผ้าสัตว์เลี้ยง','ชุดออกกำลังกาย','ชุดว่ายน้ำ','อื่นๆ')
     or p->>'quantity' !~ '^[1-9][0-9]{0,6}$'
     or p->>'sample' not in ('ต้องการ','ไม่ต้องการ','ขอคำแนะนำ')
     or p->>'unit_budget' !~ '^[0-9]{1,10}([.][0-9]{1,2})?$'
     or p->>'total_budget' !~ '^[0-9]{1,12}([.][0-9]{1,2})?$'
     or p->>'phone' !~ '^[+0-9 ()-]{8,24}$'
     or regexp_replace(p->>'phone','[^0-9]','','g') !~ '^[0-9]{8,15}$'
     or length(p->>'line_id') > 50
     or p->>'delivery' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
     or photos is null or jsonb_typeof(photos) <> 'array' or jsonb_array_length(photos)>5
  then raise exception 'invalid request' using errcode='22023'; end if;
  if (p->>'unit_budget')::numeric <= 0 or (p->>'total_budget')::numeric <= 0 or
     (p->>'delivery')::date < (now() at time zone 'Asia/Bangkok')::date then
     raise exception 'invalid budget or delivery' using errcode='22023';
  end if;
  insert into public.fashionos_matching_requests(details)
    values (jsonb_build_object('kind','brand','work',p->>'category','category',p->>'category',
      'fabric',p->>'fabric','sizes',p->>'sizes','quantity',p->>'quantity','sample',p->>'sample',
      'unit_budget',p->>'unit_budget','total_budget',p->>'total_budget','delivery',p->>'delivery',
      'area',p->>'area','notes',p->>'notes','phone',p->>'phone','line_id',p->>'line_id',
      'confirm',true,'share',false,'consent_at',now(),'policy','/privacy.html','version',2))
    returning id into receipt;
  for image in select jsonb_array_elements_text(photos) loop
    if image is null or length(image)>327680 or left(image,4)<>'/9j/' then
      raise exception 'invalid attachment' using errcode='22023';
    end if;
    bytes := decode(image,'base64');
    if substring(bytes from octet_length(bytes)-1) <> decode('ffd9','hex') then
      raise exception 'invalid JPEG' using errcode='22023';
    end if;
    i := i+1;
    insert into fashionos_staff.match_images values (receipt,i,bytes);
  end loop;
  return receipt;
end $$;
revoke all on function public.fashionos_request_match_v2(jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.fashionos_request_match_v2(jsonb,jsonb) to anon, authenticated;

create function public.fashionos_match_inbox_v1(term text default '', page_no integer default 0, ticket uuid default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (
    select from fashionos_staff.reviewers r join auth.users u on u.id=r.uid
    where r.uid=auth.uid() and u.email_confirmed_at is not null and u.deleted_at is null
      and (u.banned_until is null or u.banned_until < now())
  ) then raise insufficient_privilege; end if;
  return (select coalesce(jsonb_agg(row_data),'[]'::jsonb) from (
    select m.id,m.created_at submitted,
      coalesce(m.details->>'category',left(m.details->>'work',100)) business,
      m.details->>'kind' kind,m.details->>'area' province,
      case when ticket is not null then m.details || jsonb_build_object('photos',(
        select coalesce(jsonb_agg(replace(encode(a.jpeg,'base64'),chr(10),'') order by a.position),'[]'::jsonb)
        from fashionos_staff.match_images a where a.ticket=m.id)) end detail
    from public.fashionos_matching_requests m
    where (ticket is null or ticket=m.id)
      and strpos(lower(concat_ws(' ',m.id,m.details->>'work',m.details->>'area')),lower(trim(coalesce(term,''))))>0
    order by m.created_at desc,m.id limit 21 offset greatest(page_no,0)::bigint*20
  ) row_data);
end $$;
revoke all on function public.fashionos_match_inbox_v1(text,integer,uuid) from public, anon, authenticated;
grant execute on function public.fashionos_match_inbox_v1(text,integer,uuid) to authenticated;

-- Apply the same publication rule for guests and logged-in directory searches.
create or replace function public.fos_directory(home boolean default false)
returns jsonb language sql stable security definer set search_path = '' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'code','ช่าง #'||upper(left(id::text,8)),
   'status',status,'featured',featured and fos_access.consent(id,'featured'),
   'profile',jsonb_build_object('type',body->'type','district',body->'district','province',body->'province',
     'products',body->'products','services',body->'services','moq_band',body->'moq_band',
     'summary',body->'summary')) order by id),'[]'::jsonb)
 from fos_access.supplier_profiles s
 where status='verified' and not coalesce(paused,false) and fos_access.visible(s,false)
$$;
