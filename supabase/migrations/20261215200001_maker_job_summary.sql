-- Keep the private link checks and privileges of the existing RPCs. Apply
-- only known edits and abort the transaction if a function has drifted.
do $migration$
declare
  patch text[];
  f text;
begin
  foreach patch slice 1 in array array[
    ['fashionos_staff.maker_home(uuid)',
     $old$'delivery',j.details->>'delivery','expires_at',o.expires_at$old$,
     $new$'delivery',j.details->>'delivery','expires_at',o.expires_at,
        'approved',(select jsonb_build_object('id',l.id,'price',l.unit_price,'delivery',l.delivery)
          from fashionos_staff.job_log l where l.offer=o.id and l.quote_state='accepted' order by l.id desc limit 1),
        'proposal',(select jsonb_build_object('id',l.id,'price',l.unit_price,'delivery',l.delivery,'quote',l.quote_state)
          from fashionos_staff.job_log l where l.offer=o.id and l.quote_state in ('sent','revise')
          and not exists (select from fashionos_staff.job_log newer where newer.offer=o.id and newer.id>l.id and newer.quote_state is not null)
          order by l.id desc limit 1)$new$],
    ['public.fillshion_maker_v1(text,text,jsonb)',
     $old$elsif op='save' then$old$,
     $new$elsif op='availability' then
    if coalesce(p->>'queue','') not in ('open','limited','pause') then raise exception 'invalid profile' using errcode='22023'; end if;
    select * into m from fashionos_staff.makers where application=a for update;
    if not found then raise exception 'not approved' using errcode='22023'; end if;
    update fashionos_staff.makers set
      paused=p->>'queue'='pause', queue_state=case when p->>'queue'='pause' then 'full' else p->>'queue' end,
      updated_at=now() where application=a returning * into n;
    if (n.paused,n.queue_state) is distinct from (m.paused,m.queue_state) then
      insert into fashionos_staff.maker_notes(application,sender,body)
        values(a,'system',case p->>'queue' when 'pause' then 'ช่างปิดรับงานใหม่' when 'limited' then 'ช่างเปิดรับงานใหม่ · คิวใกล้เต็ม' else 'ช่างเปิดรับงานใหม่' end);
    end if;
  elsif op='save' then$new$],
    -- Older clients still send queue with profile edits. The new form omits
    -- it so editing a price cannot overwrite a concurrent availability change.
    ['public.fillshion_maker_v1(text,text,jsonb)',
     $old$coalesce(p->>'queue','') not in ('open','limited','pause') or jsonb_typeof$old$,
     $new$(p ? 'queue' and coalesce(p->>'queue','') not in ('open','limited','pause')) or jsonb_typeof$new$],
    ['public.fillshion_maker_v1(text,text,jsonb)',
     $old$queue_state=case p->>'queue' when 'pause' then 'full' else p->>'queue' end,paused=p->>'queue'='pause'$old$,
     $new$queue_state=case p->>'queue' when 'pause' then 'full' else coalesce(p->>'queue',m.queue_state) end,
      paused=coalesce(p->>'queue'='pause',m.paused)$new$],
    ['public.fillshion_maker_v1(text,text,jsonb)',
     $old$case n.queue_state when 'open' then 'รับงานได้' when 'limited' then 'คิวใกล้เต็ม' end$old$,
     $new$case n.queue_state when 'open' then 'รับงานได้' when 'limited' then 'คิวใกล้เต็ม' when 'full' then 'คิวเต็ม' end$new$],
    ['fashionos_staff.job_fit(jsonb,uuid)',
     $old$where not m.paused and$old$,
     $new$where not m.paused and m.queue_state is distinct from 'full' and$new$],
    ['public.fillshion_match_gateway_v1(jsonb)',
     $old$where not m.paused))$old$,
     $new$where not m.paused and m.queue_state is distinct from 'full'))$new$],
    ['public.fillshion_match_gateway_v1(jsonb)',
     $old$and not m.paused)$old$,
     $new$and not m.paused and m.queue_state is distinct from 'full' for share)$new$],
    ['public.fillshion_job_v1(text,text,jsonb)',
     $old$if m is null then raise exception 'maker unavailable'$old$,
     $new$if m is null or not exists (select from fashionos_staff.makers mm where mm.application=m and not mm.paused and mm.queue_state is distinct from 'full' for share) then raise exception 'maker unavailable'$new$],
    ['public.fillshion_job_v1(text,text,jsonb)',
     $old$elsif op='take' and j.state='found' then$old$,
     $new$elsif op='take' and j.state='found' then
    if not exists (select from fashionos_staff.job_offers oo join fashionos_staff.makers mm on mm.application=oo.maker
      where oo.id=j.offer and not mm.paused and mm.queue_state is distinct from 'full' for share of mm)
    then raise exception 'maker unavailable' using errcode='22023'; end if;$new$],
    -- A changed offer is pending until the customer explicitly accepts its id.
    -- Preserve all accepted quotes for the order history.
    ['public.fillshion_work_v1(text,text,jsonb)',
     $old$elsif op='quote' and j.state='chat' and o.state='accepted' then$old$,
     $new$elsif ((op='quote' and j.state='chat') or (op='amend' and j.state='agreed')) and o.state='accepted' then
    if op='amend' and ((p->>'approved') is null or (p->>'approved') is distinct from
      (select l.id::text from fashionos_staff.job_log l where l.offer=o.id and l.quote_state='accepted' order by l.id desc limit 1))
    then raise exception 'quote changed' using errcode='22023'; end if;
    if (op='amend' or p ? 'previous') and (p->>'previous') is distinct from
      (select l.id::text from fashionos_staff.job_log l where l.offer=o.id and l.quote_state is not null order by l.id desc limit 1)
    then raise exception 'quote changed' using errcode='22023'; end if;$new$],
    ['public.fillshion_job_v1(text,text,jsonb)',
     $old$elsif op in ('agree','revise') and j.state='chat' then$old$,
     $new$elsif op in ('agree','revise') and j.state in ('chat','agreed') then$new$],
    ['public.fillshion_job_v1(text,text,jsonb)',
     $old$case op when 'agree' then 'ตกลงราคาแล้ว ขั้นต่อไปคือทำตัวอย่างให้ลูกค้าอนุมัติก่อนเย็บทั้งล็อต' else 'ขอปรับราคาหรือวันส่งค่ะ' end$old$,
     $new$case when j.state='agreed' and op='agree' then 'ลูกค้าอนุมัติราคาและวันส่งที่แก้ไขแล้ว'
        when j.state='agreed' then 'ลูกค้าขอให้ปรับข้อเสนออีกครั้ง ข้อตกลงเดิมยังมีผล'
        when op='agree' then 'ตกลงราคาแล้ว ขั้นต่อไปคือทำตัวอย่างให้ลูกค้าอนุมัติก่อนเย็บทั้งล็อต'
        else 'ขอปรับราคาหรือวันส่งค่ะ' end$new$]
  ] loop
    f := pg_get_functiondef(patch[1]::regprocedure);
    if (length(f)-length(replace(f,patch[2],'')))/length(patch[2])<>1 then
      raise exception 'Unexpected definition: % (%)',patch[1],patch[2];
    end if;
    execute replace(f,patch[2],patch[3]);
  end loop;
end $migration$;
