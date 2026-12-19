-- 023: al crear el cliente en Loyverse también se mandan su TELÉFONO y CORREO (además de nombre, código y grupo),
-- para que el cajero lo encuentre en el POS escaneando su QR (código) o buscando por teléfono/correo.
-- Solo agrega las claves 'phone' y 'email' a loyverse_customers_pending (misma firma).
create or replace function public.loyverse_customers_pending(p_secret text, p_limit integer default 20)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to ''
as $function$
begin
  if not private.loyverse_sync_ok(p_secret) then raise exception 'invalid_key' using errcode = '28000'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id',    sub.id,
      'code',  g.prefix || '-' || sub.code_number,
      'name',  coalesce(p.full_name, g.prefix || '-' || sub.code_number),
      'group', g.name,
      'phone', nullif(trim(p.phone), ''),
      'email', nullif(trim(p.email), '')
    ))
    from (
      select cc.id, cc.group_id, cc.profile_id, cc.code_number
        from public.customers cc
       where cc.loyverse_customer_id is null
       order by cc.created_at
       limit greatest(1, least(p_limit, 100))
    ) sub
    join public.groups g on g.id = sub.group_id
    left join public.profiles p on p.id = sub.profile_id
  ), '[]'::jsonb);
end $function$;
