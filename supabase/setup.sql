-- Run in the Supabase SQL editor AFTER applying both Drizzle migrations.
-- Server uses a privileged pooled connection. Browsers cannot access business tables.
do $$ declare t text; begin
 foreach t in array array['profiles','logins','subjects','schedules','friendships','study_rooms','room_members','room_messages','study_sessions','notifications','push_subscriptions','sync_signals'] loop
   execute format('alter table public.%I enable row level security', t);
   execute format('revoke all on table public.%I from anon, authenticated', t);
 end loop;
end $$;
grant select on public.sync_signals to authenticated;
drop policy if exists study_own_signal on public.sync_signals;
create policy study_own_signal on public.sync_signals for select to authenticated using ((select auth.uid())::text = "user");
do $$ begin
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='sync_signals') then
  alter publication supabase_realtime add table public.sync_signals;
 end if;
end $$;
