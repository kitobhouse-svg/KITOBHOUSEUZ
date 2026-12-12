-- Ilova kaliti: so'rov sarlavhasidagi x-kh-key ning sha256 xeshi saqlangan xeshga teng bo'lsagina jadvallarga ruxsat.
-- Kalit APP_PASSWORD'dan serverda hosil qilinadi, birinchi kirishda kh_init_key orqali bog'lanadi.
-- Parolni o'zgartirsangiz: delete from private.app_key; (keyin qayta kiring)
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.app_key (
  id int primary key default 1 check (id = 1),
  key_hash text not null,
  created_at timestamptz not null default now()
);

create or replace function public.kh_key_ok() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from private.app_key
    where key_hash = encode(extensions.digest(
      coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'x-kh-key', ''), 'sha256'), 'hex')
  );
$$;

create or replace function public.kh_init_key(key_hash text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if length(key_hash) <> 64 then return false; end if;
  insert into private.app_key (id, key_hash) values (1, kh_init_key.key_hash) on conflict (id) do nothing;
  return exists (select 1 from private.app_key where private.app_key.key_hash = kh_init_key.key_hash);
end $$;

revoke execute on function public.kh_key_ok() from public;
revoke execute on function public.kh_init_key(text) from public;
grant execute on function public.kh_key_ok() to anon;
grant execute on function public.kh_init_key(text) to anon;

create policy kh_app on public.sections       for all to anon using (public.kh_key_ok()) with check (public.kh_key_ok());
create policy kh_app on public.items          for all to anon using (public.kh_key_ok()) with check (public.kh_key_ok());
create policy kh_app on public.telegram_chats for all to anon using (public.kh_key_ok()) with check (public.kh_key_ok());
create policy kh_app on public.settings       for all to anon using (public.kh_key_ok()) with check (public.kh_key_ok());

grant select, insert, update, delete on public.sections, public.items, public.telegram_chats, public.settings to anon;
revoke all on public.sections, public.items, public.telegram_chats, public.settings from authenticated;
