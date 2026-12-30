-- Run this once in Supabase: SQL Editor, New query, paste everything, Run.
-- It is safe to run again. The last line of the result should read: browser_write_rules_left = 0.
--
-- This is a copy of supabase/migrations/20261230000000_lock_down_direct_writes.sql with a check at the end.

-- Make the server the only writer.
--
-- The site writes everything through its own server, which checks permissions and
-- uses the service role. Browser-side write policies are not used, so they go.
--
-- Reading is unchanged, so realtime updates keep working.
-- Safe to run repeatedly (idempotent).

begin;

drop policy if exists users_insert_self on public.users;
drop policy if exists users_update_self on public.users;
drop policy if exists player_profiles_write_own on public.player_profiles;
drop policy if exists teams_write_owner on public.teams;
drop policy if exists team_members_manage_owner on public.team_members;
drop policy if exists clans_write_owner on public.clans;
drop policy if exists clan_members_manage_owner on public.clan_members;
drop policy if exists clan_teams_manage_owner on public.clan_teams;
drop policy if exists tournaments_write_creator on public.tournaments;
drop policy if exists registrations_write_registered_user on public.tournament_registrations;
drop policy if exists matches_manage_admin on public.matches;
drop policy if exists reports_write_submitter on public.match_reports;
drop policy if exists disputes_write_opener_or_admin on public.disputes;
drop policy if exists notifications_update_own on public.notifications;
drop policy if exists media_write_uploader on public.media_assets;
drop policy if exists clan_followers_manage_own on public.clan_followers;
drop policy if exists media_likes_manage_own on public.media_likes;

-- Second lock: even if a write policy is added by mistake later, the browser roles have no write access.
revoke insert, update, delete, truncate on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke insert, update, delete, truncate on tables from anon, authenticated;

-- Draft tournaments are hidden on the site; hide them from direct reads too.
drop policy if exists tournaments_read_authenticated on public.tournaments;
create policy tournaments_read_authenticated on public.tournaments for select to authenticated
  using (status <> 'draft' or created_by = public.current_user_id() or public.is_admin());

-- One pending invite per player and team. Older duplicates are marked revoked; the newest stays.
update public.team_invites older set status = 'revoked', responded_at = now()
where older.status = 'pending' and exists (
  select 1 from public.team_invites newer
  where newer.status = 'pending' and newer.team_id = older.team_id and newer.id > older.id
    and (newer.invited_user_id = older.invited_user_id or lower(newer.invited_email) = lower(older.invited_email))
);
create unique index if not exists team_invites_one_pending_user_uidx on public.team_invites (team_id, invited_user_id) where status = 'pending' and invited_user_id is not null;
create unique index if not exists team_invites_one_pending_email_uidx on public.team_invites (team_id, lower(invited_email)) where status = 'pending' and invited_email is not null;

update public.clan_invites older set status = 'revoked', responded_at = now()
where older.status = 'pending' and exists (
  select 1 from public.clan_invites newer
  where newer.status = 'pending' and newer.clan_id = older.clan_id and newer.id > older.id
    and (newer.user_id = older.user_id or newer.team_id = older.team_id)
);
create unique index if not exists clan_invites_one_pending_user_uidx on public.clan_invites (clan_id, user_id) where status = 'pending' and user_id is not null;
create unique index if not exists clan_invites_one_pending_team_uidx on public.clan_invites (clan_id, team_id) where status = 'pending' and team_id is not null;

-- These are only added when existing data already follows the rule, so nothing of yours is changed.
do $$
begin
  if exists (select 1 from public.disputes where status in ('open', 'under_review') group by match_id having count(*) > 1) then
    raise notice 'Skipped: some matches have more than one open dispute. Resolve them and run this file again.';
  else
    create unique index if not exists disputes_one_open_per_match_uidx on public.disputes (match_id) where status in ('open', 'under_review');
  end if;

  if exists (select 1 from public.clan_teams group by team_id having count(*) > 1) then
    raise notice 'Skipped: some teams are linked to more than one clan. Unlink them and run this file again.';
  else
    create unique index if not exists clan_teams_one_clan_per_team_uidx on public.clan_teams (team_id);
  end if;

  if exists (select 1 from public.clans group by upper(tag) having count(*) > 1) then
    raise notice 'Skipped: some clans share a tag. Rename them and run this file again.';
  else
    create unique index if not exists clans_tag_upper_uidx on public.clans (upper(tag));
  end if;
end $$;

commit;

-- Check. Expected: 0
select count(*) as browser_write_rules_left
from pg_policies
where schemaname = 'public' and cmd <> 'SELECT';
