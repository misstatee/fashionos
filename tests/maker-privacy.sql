-- Transactional integration check. No applicant data or auth credentials leave the transaction.
begin;
do $test$
declare
 key1 text:=fashionos_staff.new_token(); sid text:=fashionos_staff.new_token();
 v text; x jsonb; q jsonb; a uuid; r jsonb; card jsonb; n int; published boolean; k text;
begin
 insert into fashionos_staff.gateway values(encode(sha256(convert_to(key1,'UTF8')),'hex'),now()+interval '1 minute');
 insert into fashionos_staff.web_sessions values(sid,now()+interval '1 minute');
 perform set_config('request.headers',jsonb_build_object('x-staff-gateway',key1)::text,true);
 foreach v in array array['public','none','nda','staff','later'] loop
  k:=case v when 'later' then 'full' when 'nda' then 'advance' else 'open' end;
  published:=v='public';
  x:=jsonb_build_object('business','TEST-PRIVATE','contact','TEST-PRIVATE','skill','TEST-PRIVATE','province','กรุงเทพมหานคร','district','บางแค','type','ทีมช่างรายย่อย','visibility',v,'stored',v in ('staff','public'),'photo_listing',published,'listing',true,'confirm',true,'share',false,'queue_state',k,'machines',jsonb_build_array('จักรลา'),'products',jsonb_build_array('เสื้อผ้าเด็ก'));
  a:=(public.fillshion_maker_join_v1(x)->>'id')::uuid;
  if a is null or not exists(select from public.fashionos_guest_applications where id=a and payload @> x) then raise exception 'save'; end if;
  r:=public.fillshion_staff_gateway(jsonb_build_object('op','supplier','ticket',a,'sid',sid,'page',0,'term',''));
  if r#>>'{rows,0,detail,ready,visibility}' is distinct from v then raise exception 'staff read'; end if;
  q:=x||jsonb_build_object('level','reviewed','listed',false,'per_day',15,'monthly_capacity',300);
  r:=public.fillshion_match_gateway_v1(jsonb_build_object('op','maker_save','sid',sid,'app',a,'p',q));
  n:=(r#>>'{data,no}')::int;
  if n is null or exists(select from jsonb_array_elements(public.fillshion_areas_v1()) z where (z->>'no')::int=n) then raise exception 'pending visible'; end if;
  if v='staff' then
   begin
    perform public.fillshion_match_gateway_v1(jsonb_build_object('op','maker_save','sid',sid,'app',a,'p',q||'{"listed":true,"public_preview":"data:image/jpeg;base64,/9j/AA=="}'));
    raise exception 'private allowed';
   exception when others then if sqlerrm<>'directory permission or location missing' then raise; end if; end;
  end if;
  q:=q||jsonb_build_object('listed',true,'public_preview',case when published then 'data:image/jpeg;base64,/9j/AA==' end);
  perform public.fillshion_match_gateway_v1(jsonb_build_object('op','maker_save','sid',sid,'app',a,'p',q));
  select z into card from jsonb_array_elements(public.fillshion_areas_v1()) z where (z->>'no')::int=n;
  if card is null or card::text like '%TEST-PRIVATE%' or card ?| array['business','contact','email','phone','line','address','payload','stored'] or (card->>'photo' is not null)<>published or card->>'queue' is distinct from k or (card->>'private')::boolean is distinct from (v in ('nda','staff')) then raise exception 'projection %',v; end if;
  if exists(select from fashionos_staff.makers where application=a and checks::text like '%true%') then raise exception 'automatic verification'; end if;
  if k='full' then
   perform public.fillshion_match_gateway_v1(jsonb_build_object('op','maker_save','sid',sid,'app',a,'p',q||'{"queue_state":"advance"}'));
   if not exists(select from jsonb_array_elements(public.fillshion_areas_v1()) z where (z->>'no')::int=n and z->>'queue'='advance') then raise exception 'advance';end if;
  end if;
 end loop;
end $test$;
rollback;
