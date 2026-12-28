-- PROPUESTA LOCAL. NO APLICAR HASTA QUE KEVIN AUTORICE SUPABASE.
-- Mantener clientes, visitas y cupones; bloquear nuevas operaciones sin cambiar vencimientos.
begin;
CREATE OR REPLACE FUNCTION private.issue_coupon(p_customer uuid, p_card uuid, p_kind coupon_kind, p_issue_date date, p_receipt uuid, p_visit uuid, p_by uuid, p_note text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_id uuid; v_card public.loyalty_cards; v_days integer; v_valid_from date;
begin
  perform 1 from public.customers where id=p_customer and status='active' for update;
  if not found then return null; end if;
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

CREATE OR REPLACE FUNCTION private.redeem_coupon(p_coupon uuid, p_receipt uuid, p_by uuid, p_at timestamp with time zone)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare c public.coupons; v_date date := private.local_date(p_at); v_customer uuid;
begin
  select customer_id into v_customer from public.coupons where id=p_coupon;
  perform 1 from public.customers where id=v_customer and status='active' for update;
  if not found then return 'not_available'; end if;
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

CREATE OR REPLACE FUNCTION public.visits_after_insert()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_card public.loyalty_cards;
begin
  perform 1 from public.customers where id=new.customer_id and status='active' for update;
  if not found then raise exception 'Tarjeta suspendida' using errcode='42501'; end if;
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

CREATE OR REPLACE FUNCTION public.process_receipt(p_receipt_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  r public.loyverse_receipts; v_orig public.loyverse_receipts; s public.program_settings := private.program();
  v_customer uuid; v_date date; v_paid numeric; v_regular numeric; v_excluded numeric; v_dining text;
  v_card public.loyalty_cards; v_card_id uuid; v_visit uuid; v_res text; v_notes text[] := '{}';
  v_redeemed boolean := false; v_kind public.coupon_kind; v_disc text; v_coupon uuid; v_new uuid;
begin
  select * into r from public.loyverse_receipts where id = p_receipt_id for update;
  if not found then return 'not_found'; end if;
  if r.status not in ('pending', 'error') then return r.status::text; end if;
  update public.loyverse_receipts set attempts = attempts + 1 where id = r.id;

  if r.cancelled_at is not null then
    perform private.reverse_receipt(r.id, 'Venta cancelada en Loyverse', null);
    update public.loyverse_receipts set status = 'processed', status_reason = 'cancelled', processed_at = now() where id = r.id;
    return 'cancelled';
  end if;

  if r.receipt_type = 'REFUND' then
    select * into v_orig from public.loyverse_receipts where receipt_number = r.refund_for;
    if found then perform private.reverse_receipt(v_orig.id, 'Devolución ' || r.receipt_number, null); end if;
    update public.loyverse_receipts set status = 'processed', status_reason = 'refund', processed_at = now(), customer_id = v_orig.customer_id
     where id = r.id;
    return 'refund';
  end if;

  insert into public.receipt_discounts (receipt_id, loyverse_discount_id, amount)
  select r.id, d ->> 'id', sum(coalesce((d ->> 'money_amount')::numeric, 0))
    from (select jsonb_array_elements(coalesce(r.raw -> 'total_discounts', '[]'::jsonb)) as d
          union all
          select jsonb_array_elements(coalesce(li -> 'line_discounts', '[]'::jsonb))
            from jsonb_array_elements(coalesce(r.raw -> 'line_items', '[]'::jsonb)) li) x
   where d ->> 'id' is not null
   group by d ->> 'id'
  on conflict do nothing;

  v_dining := r.raw ->> 'dining_option';
  select coalesce(sum((li ->> 'total_money')::numeric), 0) into v_excluded
    from jsonb_array_elements(coalesce(r.raw -> 'line_items', '[]'::jsonb)) li
    join public.loyverse_items it on it.loyverse_id = li ->> 'item_id'
    join public.loyverse_categories cat on cat.loyverse_id = it.category_id
   where cat.name ~* '(env[ií]o|evento|catering)';
  v_paid := coalesce((r.raw ->> 'total_money')::numeric, 0) - coalesce((r.raw ->> 'tip')::numeric, 0) - v_excluded;
  select coalesce(sum((li ->> 'total_money')::numeric), 0) into v_regular
    from jsonb_array_elements(coalesce(r.raw -> 'line_items', '[]'::jsonb)) li
    left join public.loyverse_items it on it.loyverse_id = li ->> 'item_id'
   where coalesce((li ->> 'total_discount')::numeric, 0) = 0
     and jsonb_array_length(coalesce(li -> 'line_discounts', '[]'::jsonb)) = 0
     and (it.category_id is null or not (it.category_id = any (s.promo_category_ids)));
  update public.loyverse_receipts set paid_amount = v_paid, regular_amount = v_regular, dining_option = v_dining where id = r.id;

  v_customer := public.find_customer_in_receipt(r.raw);
  if v_customer is null then
    update public.loyverse_receipts set status = 'ignored', status_reason = 'no_customer_code', processed_at = now() where id = r.id;
    return 'no_customer_code';
  end if;
  perform 1 from public.customers where id=v_customer and status='active' for update;
  if not found then
    update public.loyverse_receipts set status='ignored',status_reason='customer_blocked',customer_id=v_customer,processed_at=now() where id=r.id;
    return 'customer_blocked';
  end if;
  if (s.dining_options_counted is not null and not (coalesce(v_dining, '') = any (s.dining_options_counted)))
     or (s.dining_options_counted is null and coalesce(v_dining, '') ~* '(delivery|domicilio|reparto|rappi|uber|didi|env[ií]o)') then
    update public.loyverse_receipts set status = 'ignored', status_reason = 'Tipo de pedido que no participa: ' || coalesce(v_dining, '—'),
           customer_id = v_customer, processed_at = now() where id = r.id;
    return 'dining_option_excluded';
  end if;

  v_date := private.local_date(r.receipt_at);
  if r.receipt_at < s.journey_policy_started_at then
    update public.loyverse_receipts set status='ignored',status_reason='Ticket anterior al inicio del programa de 15 días',customer_id=v_customer,processed_at=now() where id=r.id;
    return 'before_program_start';
  end if;
  perform private.expire_customer_journey(v_customer);

  if s.drink_discount_id is not null
     and exists (select 1 from public.receipt_discounts where receipt_id = r.id and loyverse_discount_id = s.drink_discount_id) then
    select id into v_coupon from public.coupons where customer_id = v_customer and kind = 'drink' and status = 'available' order by issued_at limit 1;
    if greatest(
      (select coalesce(sum((x->>'money_amount')::numeric),0) from jsonb_array_elements(coalesce(r.raw->'total_discounts','[]'::jsonb)) x where x->>'id'=s.drink_discount_id),
      (select coalesce(sum((x->>'money_amount')::numeric),0) from jsonb_array_elements(coalesce(r.raw->'line_items','[]'::jsonb)) li cross join lateral jsonb_array_elements(coalesce(li->'line_discounts','[]'::jsonb)) x where x->>'id'=s.drink_discount_id)
    ) > 98 then
      v_notes := array_append(v_notes, 'bebida: descuento superior a $98, revisar el ticket');
    elsif v_coupon is null then
      v_notes := array_append(v_notes, 'bebida: no tenía cupón');
    else
      v_res := private.redeem_coupon(v_coupon, r.id, null, r.receipt_at);
      v_notes := array_append(v_notes, 'bebida: ' || v_res);
      v_redeemed := v_res = 'redeemed';
    end if;
  end if;

  if v_paid >= s.stamp_min then
    v_card := public.ensure_open_card(v_customer, public.local_period());
    if v_card.id is null then
      v_notes := array_append(v_notes, 'sin sello: recorrido completo, bebida pendiente');
    else
      insert into public.visits (customer_id, card_id, receipt_id, visit_date, visited_at, source)
      values (v_customer, v_card.id, r.id, v_date, r.receipt_at, 'loyverse')
      on conflict do nothing
      returning id into v_visit;
      if v_visit is null then
        v_notes := array_append(v_notes, 'sin sello: ya tenía sello hoy');
      else
        v_notes := array_append(v_notes, 'sello');
        select * into v_card from public.loyalty_cards where id = v_card.id;
        v_card_id := v_card.id;
        if v_card.visits_count = 1 and v_regular >= s.bakery_min and private.extra_allowed(v_customer, 'bakery') then
          v_new := private.issue_coupon(v_customer, v_card.id, 'bakery', v_date, r.id, v_visit, null, null);
          if v_new is not null then v_notes := array_append(v_notes, 'cupón panadería'); end if;
        end if;
        if v_card.visits_count = 4 and v_regular > s.coldfoam_min and private.extra_allowed(v_customer,'coldfoam') then
          v_new := private.issue_coupon(v_customer,v_card.id,'coldfoam',v_date,r.id,v_visit,null,null);
          if v_new is not null then v_notes := array_append(v_notes,'cupón cold foam'); end if;
        end if;
      end if;
    end if;
  else
    v_notes := array_append(v_notes, 'sin sello: pagó ' || v_paid || ' (mínimo ' || s.stamp_min || ')');
  end if;

  foreach v_kind in array array['bakery', 'coldfoam']::public.coupon_kind[] loop
    v_disc := case v_kind when 'bakery' then s.bakery_discount_id else s.coldfoam_discount_id end;
    continue when v_disc is null
      or not exists (select 1 from public.receipt_discounts where receipt_id = r.id and loyverse_discount_id = v_disc);
    if v_redeemed then
      v_notes := array_append(v_notes, v_kind::text || ': no se canjeó, ya hubo otro cupón en este ticket');
      continue;
    end if;
    v_coupon := null;
    select id into v_coupon from public.coupons where customer_id = v_customer and kind = v_kind and status = 'available' order by expires_at limit 1;
    if v_coupon is null then
      v_notes := array_append(v_notes, v_kind::text || ': no tenía cupón');
    else
      v_res := private.redeem_coupon(v_coupon, r.id, null, r.receipt_at);
      v_notes := array_append(v_notes, v_kind::text || ': ' || v_res);
      v_redeemed := v_res = 'redeemed';
    end if;
  end loop;

  update public.loyverse_receipts
     set status = 'processed', status_reason = array_to_string(v_notes, ' · '), customer_id = v_customer, processed_at = now()
   where id = r.id;
  return case when v_visit is not null then 'visit' else 'processed' end;
exception when others then
  update public.loyverse_receipts set status = 'error', status_reason = left(sqlerrm, 300) where id = p_receipt_id;
  return 'error';
end $function$;

CREATE OR REPLACE FUNCTION public.admin_issue_coupon(p_customer uuid, p_kind text, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_card public.loyalty_cards; v_id uuid;
begin
  perform private.require_role(array['superadmin', 'owner', 'manager']);
  if p_kind not in ('bakery', 'coldfoam') then raise exception 'Solo se pueden dar a mano panadería o cold foam' using errcode = '22023'; end if;
  if length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'Escribe el motivo' using errcode = '22023'; end if;
  perform 1 from public.customers where id=p_customer and status='active' for update;
  if not found then raise exception 'Tarjeta suspendida' using errcode='42501'; end if;
  select * into v_card from private.current_card(p_customer);
  if v_card.id is null then v_card := public.ensure_open_card(p_customer, public.local_period()); end if;
  v_id := private.issue_coupon(p_customer, v_card.id, p_kind::public.coupon_kind, private.today_local(), null, null, auth.uid(),
                               'Dado en el panel: ' || trim(p_reason));
  if v_id is null then raise exception 'Ya tiene ese cupón en este recorrido' using errcode = '23505'; end if;
  insert into public.audit_log (actor_id, action, entity, entity_id, after)
  values (auth.uid(), 'issue_coupon', 'coupons', v_id, jsonb_build_object('customer_id', p_customer, 'kind', p_kind, 'reason', trim(p_reason)));
  return jsonb_build_object('result', 'issued', 'customer', private.customer_summary(p_customer));
end $function$;

CREATE OR REPLACE FUNCTION public.my_card()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'code', case when c.status='blocked' then '' else g.prefix || '-' || c.code_number end,
    'status', c.status,
    'milestone_benefits', jsonb_build_object('bakery', exists(select 1 from public.coupons k where k.card_id=cc.id and k.kind='bakery' and k.status<>'voided'), 'coldfoam', exists(select 1 from public.coupons k where k.card_id=cc.id and k.kind='coldfoam' and k.status<>'voided')),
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

CREATE OR REPLACE FUNCTION public.register_customer(p_token text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid   uuid := auth.uid();
  v_group uuid;
  v_tier  uuid;
  v_id    uuid;
begin
  if v_uid is null then
    raise exception 'Necesitas iniciar sesión' using errcode = '28000';
  end if;

  perform 1 from public.profiles where id=v_uid for update;
  select id into v_id from public.customers where profile_id = v_uid;
  if v_id is not null then
    return v_id;
  end if;

  if not exists (select 1 from public.profiles p
                  where p.id = v_uid
                    and length(regexp_replace(coalesce(p.phone, ''), '\D', '', 'g')) >= 10) then
    raise exception 'Necesitamos tu número de teléfono para crear tu tarjeta' using errcode = '22023';
  end if;

  if p_token is null then
    select id into v_group from public.groups where is_default and active;
  else
    select id into v_group from public.groups where registration_token = p_token and active;
  end if;
  if v_group is null then
    raise exception 'El código QR no es válido' using errcode = 'P0002';
  end if;

  select id into v_tier from public.tiers where is_default;

  insert into public.customers (profile_id, group_id, tier_id, code_number)
  values (v_uid, v_group, v_tier, public.generate_code_number())
  returning id into v_id;

  perform public.ensure_open_card(v_id, public.local_period());
  return v_id;
end $function$;

create or replace function public.admin_set_customer_status(p_customer uuid,p_status text,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $status$
declare v_status text;
begin
 perform private.require_role(array['superadmin','owner']);
 if p_status is null or p_status not in ('active','blocked') or length(trim(coalesce(p_reason,'')))<3 or length(trim(p_reason))>500 then
  raise exception 'Indica un estado válido y un motivo de 3 a 500 caracteres' using errcode='22023';
 end if;
 select status into v_status from public.customers where id=p_customer for update;
 if not found then raise exception 'Cliente no encontrado' using errcode='P0002'; end if;
 if v_status=p_status then return private.customer_summary(p_customer); end if;
 update public.customers set status=p_status where id=p_customer;
 insert into public.audit_log(actor_id,action,entity,entity_id,after)
 values(auth.uid(), 'customer_status', 'customers', p_customer, jsonb_build_object('previous',v_status,'status',p_status,'reason',trim(p_reason)));
 return private.customer_summary(p_customer);
end $status$;
revoke all on function public.admin_set_customer_status(uuid,text,text) from public,anon,authenticated;
grant execute on function public.admin_set_customer_status(uuid,text,text) to authenticated;

commit;
