-- Element telegram_status='queued' bo'lganda platformaning yuborish manziliga avtomatik so'rov yuboriladi.
create extension if not exists pg_net with schema extensions;

create or replace function public.kick_telegram_flush() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare
  base text;
begin
  select value into base from public.settings where key = 'app_url';
  if base is not null then
    perform net.http_post(url := base || '/api/telegram/flush', body := '{}'::jsonb);
  end if;
  return new;
end $$;

revoke execute on function public.kick_telegram_flush() from public, anon, authenticated;

drop trigger if exists items_kick_flush on public.items;
create trigger items_kick_flush
  after insert or update of telegram_status on public.items
  for each row when (new.telegram_status = 'queued')
  execute function public.kick_telegram_flush();
