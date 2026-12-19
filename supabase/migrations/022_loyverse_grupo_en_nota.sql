-- 022: los clientes que se crean en Loyverse llevan su GRUPO (Cliente Consentido, Estudiantes, GYM, OZON)
-- en la nota del cliente, para que el cajero vea la categoría en el POS. Solo agrega la clave 'group'
-- a la respuesta de loyverse_customers_pending (misma firma; la Edge Function la usa si existe).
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
      'group', g.name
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
