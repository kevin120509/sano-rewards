-- 026: Corrección de 025. El ciclo de extras se mide respecto a la tarjeta MÁS RECIENTE del cliente (la que recibe el
-- cupón). Cuenta un cupón automático (no anulado) si está en una tarjeta posterior a la última tarjeta completada que
-- sea ANTERIOR a la más reciente. Así la compra que da el 7.º sello sigue siendo del ciclo viejo (no regala otro extra).
create or replace function private.extra_allowed(p_customer uuid, p_kind public.coupon_kind)
returns boolean language sql stable security definer set search_path to '' as $$
  with pc as (
    select period_month, sequence from public.loyalty_cards
     where customer_id = p_customer order by period_month desc, sequence desc limit 1
  )
  select not exists (
    select 1 from public.coupons c
      join public.loyalty_cards lc on lc.id = c.card_id
      cross join pc
     where c.customer_id = p_customer and c.kind = p_kind and c.status <> 'voided' and c.issued_by is null
       and not exists (select 1 from public.loyalty_cards l2
                        where l2.customer_id = p_customer and l2.completed_at is not null
                          and (l2.period_month, l2.sequence) >= (lc.period_month, lc.sequence)
                          and (l2.period_month, l2.sequence) <  (pc.period_month, pc.sequence)));
$$;
