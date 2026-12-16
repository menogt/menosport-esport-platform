-- Additive migration: add disputes to Supabase Realtime publication and
-- enforce case-insensitive uniqueness on player_profiles.handle.
-- Safe to run repeatedly (idempotent).

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'disputes'
  ) then
    alter publication supabase_realtime add table public.disputes;
  end if;
end $$;

create unique index if not exists player_profiles_handle_lower_uidx
  on public.player_profiles (lower(handle));
