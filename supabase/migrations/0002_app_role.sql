-- Ilova uchun alohida Postgres roli (parol migratsiyada emas, alohida o'rnatiladi):
--   create role kitobhouse_app login password '...';
grant usage on schema public to kitobhouse_app;
grant select, insert, update, delete on all tables in schema public to kitobhouse_app;
grant usage, select on all sequences in schema public to kitobhouse_app;
alter default privileges in schema public grant select, insert, update, delete on tables to kitobhouse_app;
alter default privileges in schema public grant usage, select on sequences to kitobhouse_app;

create policy app_all on public.sections       for all to kitobhouse_app using (true) with check (true);
create policy app_all on public.items          for all to kitobhouse_app using (true) with check (true);
create policy app_all on public.telegram_chats for all to kitobhouse_app using (true) with check (true);
create policy app_all on public.settings       for all to kitobhouse_app using (true) with check (true);
