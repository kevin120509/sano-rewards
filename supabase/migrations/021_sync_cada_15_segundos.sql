-- 021 · Sincronización más rápida: de cada minuto a cada 15 segundos
-- Para que un cliente recién registrado aparezca en Loyverse en ~15 s (antes hasta 60 s), y los
-- sellos de las ventas también se vean más rápido. pg_cron 1.6 admite intervalos en segundos.
-- Seguro para el límite de Loyverse: ~4 consultas/min, muy por debajo de 300 cada 300 s.
-- cron.schedule con el mismo nombre ACTUALIZA el trabajo (no crea otro).
select cron.schedule(
  'loyverse-sync',
  '15 seconds',
  $$
  select net.http_post(
    url := 'https://xddzafjkmtxgwqmrcdwg.supabase.co/functions/v1/loyverse-sync?clientes=1',
    headers := jsonb_build_object('Content-Type','application/json','x-sync-secret',(select decrypted_secret from vault.decrypted_secrets where name='loyverse_sync_secret')),
    body := '{}'::jsonb, timeout_milliseconds := 12000);
  $$
);
