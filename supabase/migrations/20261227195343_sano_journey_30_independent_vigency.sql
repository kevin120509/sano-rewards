-- PROPUESTA LOCAL (no aplicada). Base verificada 27 dic 2026: programa 15/15/15/15.
-- Revisar y probar antes de ejecutar en producción. Conservar histórico y beneficios emitidos.
begin;
do $backup$ begin
 if (select journey_days from public.program_settings where id=1)<>15 or md5(pg_get_functiondef('public.my_card()'::regprocedure)) <> '825589ceb379c2a74dfd7f87643f5727' or md5(pg_get_functiondef('private.issue_coupon(uuid,uuid,public.coupon_kind,date,uuid,uuid,uuid,text)'::regprocedure)) <> 'ad87f6d5649601536fb50c5f977803c7' or md5(pg_get_functiondef('private.monthly_reset()'::regprocedure)) <> '113fae349e0dbae6f56170fb4f215750' or md5(pg_get_functiondef('private.redeem_coupon(uuid,uuid,uuid,timestamptz)'::regprocedure)) <> '125d757b402e7023a95987605f95c0fe' or md5(pg_get_functiondef('public.visits_after_insert()'::regprocedure)) <> '2d1abb9356211ce364976fbe35e6c276' or md5(pg_get_functiondef('private.expire_customer_journey(uuid)'::regprocedure)) <> '9d69166695641e4023791f165bc058d8' then raise exception 'unexpected production definition'; end if;
end $backup$;
create table private.sano_journey_rollback_20261227 as
select now() as captured_at,(select journey_days from public.program_settings where id=1) as previous_journey_days,
(select jsonb_agg(jsonb_build_object('id',id,'journey_expires_at',journey_expires_at)) from public.loyalty_cards where status in('open','reward_ready') and journey_expires_at>now() and journey_started_at is not null) as affected_cards,
jsonb_build_array(jsonb_build_object('name','public.my_card','definition',pg_get_functiondef('public.my_card()'::regprocedure)),jsonb_build_object('name','private.issue_coupon','definition',pg_get_functiondef('private.issue_coupon(uuid,uuid,public.coupon_kind,date,uuid,uuid,uuid,text)'::regprocedure)),jsonb_build_object('name','private.monthly_reset','definition',pg_get_functiondef('private.monthly_reset()'::regprocedure)),jsonb_build_object('name','private.redeem_coupon','definition',pg_get_functiondef('private.redeem_coupon(uuid,uuid,uuid,timestamptz)'::regprocedure)),jsonb_build_object('name','public.visits_after_insert','definition',pg_get_functiondef('public.visits_after_insert()'::regprocedure)),jsonb_build_object('name','private.expire_customer_journey','definition',pg_get_functiondef('private.expire_customer_journey(uuid)'::regprocedure))) as functions,
(select jsonb_agg(jsonb_build_object('table',conrelid::regclass::text,'name',conname,'definition',pg_get_constraintdef(oid))) from pg_constraint where conname in('journey_15_day_window','program_settings_journey_days_check')) as constraints,
(select md5(coalesce(string_agg(id::text||expires_at::text,',' order by id),'')) from public.coupons) as coupon_expiry_fingerprint;
revoke all on private.sano_journey_rollback_20261227 from public,anon,authenticated,service_role;
alter table public.program_settings drop constraint program_settings_journey_days_check;
alter table public.program_settings alter column journey_days set default 30;
update public.program_settings set journey_days=30 where id=1 and journey_days=15;
alter table public.program_settings add constraint program_settings_journey_days_check check(journey_days=30);
alter table public.loyalty_cards drop constraint journey_15_day_window;
alter table public.loyalty_cards add constraint journey_window_check check (
 (journey_started_at is null and journey_expires_at is null) or
 (journey_started_at is not null and journey_expires_at in (journey_started_at+interval '360 hours',journey_started_at+interval '720 hours'))
);
-- Extender recorridos todavía activos; no reactivar vencidos, ni alterar cupones existentes.
update public.loyalty_cards set journey_expires_at=journey_started_at+interval '720 hours'
 where status in ('open','reward_ready') and journey_expires_at>now() and journey_started_at is not null;
CREATE OR REPLACE FUNCTION public.visits_after_insert()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_card public.loyalty_cards;
begin
  update public.loyalty_cards set visits_count = visits_count + 1,
    journey_started_at=coalesce(journey_started_at,new.visited_at),
    journey_expires_at=coalesce(journey_expires_at,new.visited_at + make_interval(hours => (select journey_days * 24 from public.program_settings where id = 1)))
    where id = new.card_id and status='open' and (journey_expires_at is null or new.visited_at<journey_expires_at) returning * into v_card;
  if not found then raise exception 'El recorrido no está vigente' using errcode='22023'; end if;
  if v_card.status = 'open' and v_card.visits_count >= v_card.visits_goal then
    update public.loyalty_cards set status = 'reward_ready', completed_at = new.visited_at where id = v_card.id;
    perform private.issue_coupon(v_card.customer_id, v_card.id, 'drink', new.visit_date, new.receipt_id, new.id, new.added_by, null);
  end if;
  return new;
end $function$;
CREATE OR REPLACE FUNCTION private.issue_coupon(p_customer uuid, p_card uuid, p_kind coupon_kind, p_issue_date date, p_receipt uuid, p_visit uuid, p_by uuid, p_note text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_id uuid; v_card public.loyalty_cards; v_days integer; v_valid_from date;
begin
  perform 1 from public.customers where id=p_customer for update;
  select * into v_card from public.loyalty_cards where id=p_card and customer_id=p_customer for update;
  if not found or v_card.journey_expires_at is null or v_card.journey_expires_at <= now() or v_card.status not in ('open','reward_ready') then return null; end if;
  if p_kind='bakery' and (v_card.visits_count<>1 or not private.extra_allowed(p_customer,p_kind)) then return null; end if;
  if p_kind='coldfoam' and v_card.visits_count<>4 then return null; end if;
  select case p_kind when 'bakery' then bakery_days when 'coldfoam' then coldfoam_days else drink_days end into v_days from public.program_settings where id=1;
  v_valid_from := case when p_kind='drink' then p_issue_date + 1 else p_issue_date end;
  if p_kind='drink' and v_card.completed_at is null then return null; end if;
  insert into public.coupons (customer_id, card_id, kind, valid_from, expires_at, source_receipt_id, source_visit_id, issued_by, note)
  values (p_customer, p_card, p_kind, v_valid_from,
          (case when p_kind='drink' then v_card.completed_at + make_interval(hours => v_days*24) else ((v_valid_from + v_days)::timestamp at time zone public.business_tz()) end), p_receipt, p_visit, p_by, p_note)
  on conflict (card_id, kind) do update
     set status = 'available', issued_at = now(), valid_from = excluded.valid_from, expires_at = excluded.expires_at,
         source_receipt_id = excluded.source_receipt_id, source_visit_id = excluded.source_visit_id,
         issued_by = excluded.issued_by, note = excluded.note,
         redeemed_at = null, redeemed_date = null, redeemed_receipt_id = null, redeemed_by = null
   where public.coupons.status = 'voided'
  returning id into v_id;
  return v_id;
end $function$;
CREATE OR REPLACE FUNCTION private.expire_customer_journey(p_customer uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare n integer;
begin
  perform 1 from public.customers where id=p_customer for update;
  update public.loyalty_cards set status='expired',expired_at=now()
  where customer_id=p_customer and status in ('open','reward_ready') and (journey_expires_at <= now() or (status='reward_ready' and exists(select 1 from public.coupons k where k.card_id=public.loyalty_cards.id and k.kind='drink' and k.status in ('available','expired') and k.expires_at<=now())));
  get diagnostics n=row_count;
  update public.coupons set status='expired' where customer_id=p_customer and status='available' and expires_at <= now();
  return n;
end $function$;
CREATE OR REPLACE FUNCTION private.redeem_coupon(p_coupon uuid, p_receipt uuid, p_by uuid, p_at timestamp with time zone)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare c public.coupons; v_date date := private.local_date(p_at); v_customer uuid;
begin
  select customer_id into v_customer from public.coupons where id=p_coupon;
  perform 1 from public.customers where id=v_customer for update;
  select * into c from public.coupons where id = p_coupon for update;
  if not found or c.status <> 'available' then return 'not_available'; end if;
  if c.expires_at <= p_at or c.expires_at <= now() then return 'expired'; end if;
  if c.valid_from > v_date then return 'not_yet'; end if;
  if exists (select 1 from public.coupons where customer_id = c.customer_id and status = 'redeemed' and redeemed_date = v_date) then
    return 'daily_limit';
  end if;
  update public.coupons set status = 'redeemed', redeemed_at = p_at, redeemed_date = v_date, redeemed_receipt_id = p_receipt, redeemed_by = p_by
   where id = c.id;
  if c.kind = 'drink' then
    update public.loyalty_cards set status = 'redeemed', redeemed_at = p_at, redeemed_receipt_id = p_receipt
     where id = c.card_id and status = 'reward_ready';
    if found then perform private.start_new_card(c.customer_id); end if;
  end if;
  return 'redeemed';
end $function$;
CREATE OR REPLACE FUNCTION private.monthly_reset()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare c record; n integer:=0;
begin
 for c in select distinct lc.customer_id from public.loyalty_cards lc where lc.status in ('open','reward_ready') and (lc.journey_expires_at<=now() or (lc.status='reward_ready' and exists(select 1 from public.coupons k where k.card_id=lc.id and k.kind='drink' and k.status in ('available','expired') and k.expires_at<=now()))) order by lc.customer_id loop
  n:=n+private.expire_customer_journey(c.customer_id);
 end loop;
 return n;
end $function$;
CREATE OR REPLACE FUNCTION public.my_card()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'code', g.prefix || '-' || c.code_number,
    'full_name', p.full_name, 'phone', p.phone, 'email', p.email,
    'group', jsonb_build_object('name', g.name, 'prefix', g.prefix, 'primary_color', g.primary_color, 'accent_color', g.accent_color,
                                'welcome_message', g.welcome_message, 'theme', g.theme),
    'tier', jsonb_build_object('code', t.code, 'name', t.name, 'expires_at', null),
    'visits_count', coalesce(cc.visits_count, 0),
    'visits_goal', coalesce(cc.visits_goal, s.goal),
    'journey_status', case when cc.status = 'reward_ready' then 'complete' else 'open' end,
    'period_ends_at', cc.journey_expires_at,
    'card_visits', coalesce((select jsonb_agg(v.visited_at order by v.visited_at) from public.visits v
                              where v.card_id = cc.id and v.voided_at is null), '[]'::jsonb),
    'recent_visits', coalesce((select jsonb_agg(x.visited_at order by x.visited_at desc)
                                 from (select visited_at from public.visits where customer_id = c.id and voided_at is null
                                        order by visited_at desc limit 60) x), '[]'::jsonb),
    'coupons', coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'kind', k.kind, 'status', case when k.status='available' and k.expires_at<=now() then 'expired'::public.coupon_status else k.status end, 'issued_at', k.issued_at,
                                   'valid_from', k.valid_from, 'expires_at', k.expires_at, 'redeemed_at', k.redeemed_at)
                                 order by (k.status = 'available') desc, k.expires_at)
                           from public.coupons k
                          where k.customer_id = c.id and k.status <> 'voided'
                            and (k.status = 'available' or coalesce(k.redeemed_at, k.expires_at) > now() - interval '30 days')), '[]'::jsonb),
    'coupon_redeemed_today', exists (select 1 from public.coupons k where k.customer_id = c.id and k.status = 'redeemed'
                                       and k.redeemed_date = private.local_date()),
    'rewards_ready', coalesce((select jsonb_agg(jsonb_build_object('card_id', k.card_id, 'completed_at', k.issued_at,
                                   'discount_name', 'Bebida gratis', 'description', null))
                                 from public.coupons k where k.customer_id = c.id and k.kind = 'drink' and k.status = 'available' and k.expires_at>now()), '[]'::jsonb),
    'promotions', coalesce((select jsonb_agg(jsonb_build_object('id', pr.id, 'title', pr.title, 'subtitle', pr.subtitle, 'image_url', pr.image_url)
                                     order by pr.sort, pr.created_at)
                              from public.promotions pr where pr.active), '[]'::jsonb),
    'rules', jsonb_build_object('goal', s.goal, 'stamp_min', s.stamp_min, 'bakery_min', s.bakery_min, 'coldfoam_min', s.coldfoam_min,
                                'journey_days', s.journey_days, 'drink_days', s.drink_days, 'bakery_days', s.bakery_days, 'coldfoam_days', s.coldfoam_days),
    'next_reward', jsonb_build_object('name', 'Bebida gratis', 'description', 'Hasta $98 en tu bebida'))
  from public.customers c
  join public.profiles p on p.id = c.profile_id
  join public.groups g on g.id = c.group_id
  join public.tiers t on t.id = public.effective_tier_id(c.id)
  cross join (select * from public.program_settings where id = 1) s
  left join lateral (select * from private.current_card(c.id)) cc on true
  where c.profile_id = auth.uid() $function$;
commit;

