create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
create schema fillshion_alert;
revoke all on schema fillshion_alert from public,anon,authenticated;
create table fillshion_alert.settings(key uuid default gen_random_uuid(),oa text);
insert into fillshion_alert.settings default values;
create table fillshion_alert.links (owner text primary key,uid text,code bytea,until_at timestamptz);
create table fillshion_alert.queue(id uuid primary key default gen_random_uuid(),owner text,kind text,created timestamptz default now(),due timestamptz default now(),attempt int default 0);
create index on fillshion_alert.queue(due);
create function fillshion_alert.push_event() returns trigger language plpgsql security definer set search_path='' as $$
declare dest text='admin'; k text; m uuid; j uuid;
begin
 if not exists(select from fillshion_alert.settings where oa is not null) then return new; end if;
 case tg_table_name
 when 'fashionos_guest_applications' then k=case when new.role='supplier' then 'apply' else 'brief' end;
 when 'fashionos_matching_requests','jobs' then k='brief';
 when 'makers' then dest='m'||new.application; k='approved';
 when 'job_offers' then
  if new.state<>'sent' then return new; end if;
  if tg_op='UPDATE' then if old.state='sent' then return new; end if; end if;
  dest='m'||new.maker; k='offer';
 when 'maker_notes' then
  if new.sender='team' then dest='m'||new.application; elsif new.sender<>'maker' then return new; end if;
  k='chat';
 when 'job_log' then
  select maker,job into m,j from fashionos_staff.job_offers where id=new.offer;
  if new.sender='brand' then dest='m'||m; elsif new.sender='maker' then dest='b'||j; else return new; end if;
  k='chat';
 end case;
 if dest='admin' or exists(select from fillshion_alert.links where owner=dest and uid is not null) then
  if k<>'chat' or not exists(select from fillshion_alert.queue where owner=dest and kind=k and created>now()-interval '1 minute' and attempt=0) then
   insert into fillshion_alert.queue(owner,kind) values(dest,k);
  end if;
 end if;
 return new;
exception when others then raise warning 'LINE event unavailable: %',sqlstate; return new;
end $$;
create trigger fillshion_line_event after insert on public.fashionos_guest_applications for each row execute function fillshion_alert.push_event();
create trigger fillshion_line_event after insert on public.fashionos_matching_requests for each row execute function fillshion_alert.push_event();
create trigger fillshion_line_event after insert on fashionos_staff.jobs for each row execute function fillshion_alert.push_event();
create trigger fillshion_line_event after insert on fashionos_staff.makers for each row execute function fillshion_alert.push_event();
create trigger fillshion_line_event after insert or update of state on fashionos_staff.job_offers for each row execute function fillshion_alert.push_event();
create trigger fillshion_line_event after insert on fashionos_staff.job_log for each row execute function fillshion_alert.push_event();
create trigger fillshion_line_event after insert on fashionos_staff.maker_notes for each row execute function fillshion_alert.push_event();
create function public.fillshion_line_link(scope text,token text,action text) returns jsonb language plpgsql security definer set search_path='' as $$
declare dest text; account text; c text; h bytea=sha256(convert_to(token,'UTF8'));
begin
 select oa into account from fillshion_alert.settings;
 if account is null then return '{}'::jsonb; end if;
 if scope='maker' then select 'm'||application into dest from fashionos_staff.maker_access where token_hash=h;
 elsif scope='brand' then select 'b'||id into dest from fashionos_staff.jobs where token_hash=h;
 end if;
 if dest is null then raise exception 'invalid link'; end if;
 if action='off' then
  delete from fillshion_alert.links where owner=dest;
  delete from fillshion_alert.queue where owner=dest;
 elsif action='pair' then
  c=replace(gen_random_uuid()::text,'-','');
  insert into fillshion_alert.links(owner,code,until_at) values(dest,sha256(convert_to(c,'UTF8')),now()+interval '10 min')
  on conflict(owner) do update set code=excluded.code,until_at=excluded.until_at where fillshion_alert.links.uid is null;
  if not found then c=null; end if;
 end if;
 return jsonb_build_object('oa',account,'code',c,'linked',exists(select from fillshion_alert.links where owner=dest and uid is not null));
end $$;
revoke all on function public.fillshion_line_link from public;
grant execute on function public.fillshion_line_link to anon,authenticated;
create function public.fillshion_line_worker(op text,p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if op='enable' and p->>'oa' ~ '^@[A-Za-z0-9_.-]+$' then update fillshion_alert.settings set oa=p->>'oa';
 elsif op='pair' then
  update fillshion_alert.links set uid=p->>'uid',code=null,until_at=null where code=sha256(convert_to(p->>'code','UTF8')) and until_at>now() and uid is null;
  return to_jsonb(found);
 elsif op='off' then
  delete from fillshion_alert.queue where owner in (select owner from fillshion_alert.links where uid=p->>'uid');
  delete from fillshion_alert.links where uid=p->>'uid';
 elsif op='claim' then
  if not exists(select from fillshion_alert.settings where key::text=p->>'key') then raise exception 'denied'; end if;
  with batch as (select id from fillshion_alert.queue where due<=now() and attempt<8 and created>now()-interval '23 hours' order by due limit 10 for update skip locked),
  leased as (update fillshion_alert.queue q set due=now()+interval '2 minutes'*(2^attempt),attempt=attempt+1 from batch b where q.id=b.id returning q.*)
  select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'kind',a.kind,'uid',case when a.owner='admin' then 'admin' else l.uid end)),'[]'::jsonb) into result from leased a left join fillshion_alert.links l on a.owner=l.owner;
  return result;
 elsif op='ack' then delete from fillshion_alert.queue where id in (select jsonb_array_elements_text(p->'ids')::uuid);
 end if;
 return 'true'::jsonb;
end $$;
revoke all on function public.fillshion_line_worker from public,anon,authenticated;
grant execute on function public.fillshion_line_worker to service_role;
create function fillshion_alert.tick() returns void language plpgsql security definer set search_path='' as $$
begin
 delete from fillshion_alert.links where uid is null and until_at<=now();
 delete from fillshion_alert.queue where created<now()-interval '23 hours';
 if exists(select from fillshion_alert.queue where due<=now() and attempt<8) then
 perform net.http_post(url:='https://wcnspljnkmwjkazgwpmq.supabase.co/functions/v1/fillshion-line/send',headers:=jsonb_build_object('Content-Type','application/json','x-worker-key',(select key from fillshion_alert.settings)),body:='{}',timeout_milliseconds:=25000);
 end if;
end $$;
select cron.schedule('fillshion-line','* * * * *','select fillshion_alert.tick()');