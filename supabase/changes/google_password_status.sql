-- Exposes only whether the authenticated account has a password, never the hash.
begin;
create or replace function public.my_password_status()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(length(u.encrypted_password) > 0, false)
  from auth.users u where u.id = auth.uid()
$$;
revoke all on function public.my_password_status() from public, anon, authenticated;
grant execute on function public.my_password_status() to authenticated;
commit;