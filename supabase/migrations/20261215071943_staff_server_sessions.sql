-- Only an authenticated server request may read either inbox. Never store the staff password.
create table fashionos_staff.gateway (
  token_hash text primary key check (token_hash ~ '^[a-f0-9]{64}$'),
  expires_at timestamptz
);
create table fashionos_staff.login_windows (
  bucket text primary key,
  failures integer not null,
  until_at timestamptz not null
);
create table fashionos_staff.web_sessions (
  session_hash text primary key,
  expires_at timestamptz not null
);
create index staff_session_expiry on fashionos_staff.web_sessions (expires_at);
create index staff_window_expiry on fashionos_staff.login_windows (until_at);
alter table fashionos_staff.gateway enable row level security;
alter table fashionos_staff.login_windows enable row level security;
alter table fashionos_staff.web_sessions enable row level security;
revoke all on fashionos_staff.gateway, fashionos_staff.login_windows, fashionos_staff.web_sessions
 from public, anon, authenticated, service_role;

-- The old browser RPCs relied on Supabase email login alone.
revoke execute on function public.fashionos_inbox_v1(text,integer,uuid),
 public.fashionos_match_inbox_v1(text,integer,uuid) from public, anon, authenticated;

create function public.fillshion_staff_gateway(p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  credential text := current_setting('request.headers',true)::jsonb->>'x-staff-gateway';
  op text := p->>'op';
  sid text := p->>'sid';
  key_ip text := p->>'ip';
  current_time_utc timestamptz := clock_timestamp();
  blocked_until timestamptz;
  ttl integer;
  ticket uuid;
  term text;
  page_no integer;
begin
  if credential is null or length(credential) <> 64 or not exists (
    select 1 from fashionos_staff.gateway g
    where g.token_hash = encode(sha256(convert_to(credential,'UTF8')),'hex')
      and (g.expires_at is null or g.expires_at > current_time_utc)
  ) then raise insufficient_privilege; end if;
  if sid is null or sid !~ '^[0-9a-f]{64}$' then raise insufficient_privilege; end if;

  if op = 'login' then
    if key_ip is null or key_ip !~ '^[0-9a-f]{64}$' then raise insufficient_privilege; end if;
    -- Serialize the two counters across regions and simultaneous function invocations.
    perform pg_advisory_xact_lock(17821,904);
    current_time_utc := clock_timestamp();
    delete from fashionos_staff.login_windows where until_at <= current_time_utc;
    delete from fashionos_staff.web_sessions where expires_at <= current_time_utc;
    select max(until_at) into blocked_until from fashionos_staff.login_windows
      where (bucket=key_ip and failures>=5) or (bucket='global' and failures>=60);
    if blocked_until is null and p->'valid' = 'true'::jsonb then
      delete from fashionos_staff.login_windows where bucket=key_ip;
      delete from fashionos_staff.web_sessions where session_hash=p->>'previous';
      insert into fashionos_staff.web_sessions values (sid,current_time_utc+interval '30 minutes');
      return '{"ok":true}'::jsonb;
    end if;
    if blocked_until is null then
      insert into fashionos_staff.login_windows as w(bucket,failures,until_at)
      values (key_ip,1,current_time_utc+interval '15 minutes'),('global',1,current_time_utc+interval '15 minutes')
      on conflict(bucket) do update set failures=w.failures+1,
        until_at=case when w.failures+1=case w.bucket when 'global' then 60 else 5 end
                  then current_time_utc+interval '15 minutes' else w.until_at end;
      select max(until_at) into blocked_until from fashionos_staff.login_windows
        where (bucket=key_ip and failures>=5) or (bucket='global' and failures>=60);
    end if;
    return jsonb_build_object('ok',false,'retry',coalesce(ceil(extract(epoch from blocked_until-current_time_utc)),0));
  end if;

  if op='logout' then
    delete from fashionos_staff.web_sessions where session_hash=sid;
    return '{"ok":true}'::jsonb;
  end if;

  select floor(extract(epoch from expires_at-current_time_utc))::int into ttl
  from fashionos_staff.web_sessions where session_hash=sid and expires_at>current_time_utc for share;
  if ttl is null or ttl<1 then return '{"ok":false}'::jsonb; end if;
  if op='session' then return jsonb_build_object('ok',true,'ttl',ttl); end if;
  if op not in ('match','supplier') or op is null then raise insufficient_privilege; end if;
  ticket := (p->>'ticket')::uuid;
  term := lower(trim(left(coalesce(p->>'term',''),120)));
  page_no := least(100000,greatest(0,(p->>'page')::integer));
  if op='match' then
    return jsonb_build_object('ok',true,'rows',(
      select coalesce(jsonb_agg(item),'[]'::jsonb) from (
        select m.id, m.created_at submitted,
          coalesce(m.details->>'category',left(m.details->>'work',100)) business,
          m.details->>'kind' kind,m.details->>'area' province,
          case when ticket is not null then m.details || jsonb_build_object('photos',(
            select coalesce(jsonb_agg(replace(encode(a.jpeg,'base64'),chr(10),'') order by a.position),'[]'::jsonb)
            from fashionos_staff.match_images a where a.ticket=m.id)) end detail
        from public.fashionos_matching_requests m
        where (ticket is null or ticket=m.id)
          and strpos(lower(concat_ws(' ',m.id,m.details->>'work',m.details->>'area')),term)>0
        order by m.created_at desc,m.id limit 21 offset page_no*20
      ) item));
  end if;
  return jsonb_build_object('ok',true,'rows',(
    select coalesce(jsonb_agg(item),'[]'::jsonb) from (
      select m.id,m.acknowledged_at submitted,left(m.payload->>'business',250) business,
        left(m.payload->>'type',120) kind,left(m.payload->>'province',120) province,
        left(m.payload->>'district',120) district,
        case when ticket is not null then jsonb_build_object('skill',m.payload->>'skill',
          'contact',m.payload->>'contact','moq',m.payload->>'moq','photo',m.payload->>'photo') end detail
      from public.fashionos_guest_applications m where m.role='supplier' and (ticket is null or m.id=ticket)
        and strpos(lower(concat_ws(' ',m.id,m.payload->>'business',m.payload->>'district',m.payload->>'province',m.payload->>'type')),term)>0
      order by m.acknowledged_at desc,m.id limit 21 offset page_no*20
    ) item));
end $$;
revoke all on function public.fillshion_staff_gateway(jsonb) from public, anon, authenticated, service_role;
grant execute on function public.fillshion_staff_gateway(jsonb) to anon;
