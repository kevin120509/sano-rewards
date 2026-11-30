-- 020 · Encender el registro automático de clientes en Loyverse
-- El trabajo "loyverse-sync" (cada minuto) ya traía los tickets; ahora también crea en Loyverse
-- a los clientes nuevos que se registraron en la app (añade ?clientes=1 a la URL). Así, cuando una
-- persona se registra (por el link/QR de su grupo), en ~1 min aparece sola en Loyverse con su
-- customer_code. Sin duplicados (solo crea a los que aún no tienen loyverse_customer_id) y gratis
-- (clientes ilimitados en Loyverse). cron.schedule con el mismo nombre ACTUALIZA el trabajo existente.
select cron.schedule(
  'loyverse-sync',
  '* * * * *',
  $$
  select net.http_post(
    url := 'https://xddzafjkmtxgwqmrcdwg.supabase.co/functions/v1/loyverse-sync?clientes=1',
    headers := jsonb_build_object('Content-Type','application/json','x-sync-secret',(select decrypted_secret from vault.decrypted_secrets where name='loyverse_sync_secret')),
    body := '{}'::jsonb, timeout_milliseconds := 20000);
  $$
);
