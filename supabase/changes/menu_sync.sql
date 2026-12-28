-- Propuesta revisable, NO ejecutada. Aplicar mediante migración nueva después de verificar historial remoto.
create table if not exists public.menu_snapshot (id smallint primary key check (id=1), content jsonb not null check(jsonb_typeof(content)='array'), content_hash text not null, updated_at timestamptz not null default now());
alter table public.menu_snapshot enable row level security;
revoke all on public.menu_snapshot from anon, authenticated;
grant select on public.menu_snapshot to authenticated;
grant select,insert,update on public.menu_snapshot to service_role;
create policy menu_read_authenticated on public.menu_snapshot for select to authenticated using (true);
alter publication supabase_realtime add table public.menu_snapshot;
-- Cron separado: programar */5 * * * * en dashboard, invocar menu-sync con x-menu-sync-token almacenado en Vault. No guardar secretos en SQL ni frontend.
