-- Reuse both existing public visibility checks. Never return dates, UUIDs or payloads.
create function public.fillshion_market_order_v1() returns jsonb
language sql stable security definer set search_path = '' as $$
  with visible as (
    select 'F-' || m.no as code, m.updated_at as updated, g.acknowledged_at as joined
    from jsonb_array_elements(public.fillshion_areas_v1()) x
    join fashionos_staff.makers m on m.no = (x->>'no')::integer
    join public.fashionos_guest_applications g on g.id = m.application
    union all
    -- Member profiles have no timestamp columns. Use only profile events.
    select replace(x->>'code','ช่าง ',''), max(a.logged), min(a.logged) filter (where a.action = 'submit')
    from jsonb_array_elements(public.fos_directory(false)) x
    left join fos_access.audit_log a on a.subject = (x->>'id')::uuid
      and a.action in ('draft','submit','review','pause','feature')
    where x->>'status' = 'verified'
    group by x->>'code'
  ), ranked as (
    select code,
      case when updated is not null then dense_rank() over (order by updated desc nulls last) end as updated_rank,
      case when joined is not null then dense_rank() over (order by joined desc nulls last) end as joined_rank
    from visible
  )
  select coalesce(jsonb_object_agg(code,jsonb_build_object('updated',updated_rank,'joined',joined_rank)),'{}'::jsonb)
  from ranked
$$;
revoke all on function public.fillshion_market_order_v1() from public, anon, authenticated, service_role;
grant execute on function public.fillshion_market_order_v1() to anon;
