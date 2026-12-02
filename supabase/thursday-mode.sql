-- TANAMEN RATING · Modalità Giovedì condivisa
-- Eseguire una sola volta nel Supabase SQL Editor del progetto.
create table if not exists public.team_settings (
  id text primary key check (id = 'global'),
  thursday_mode boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into public.team_settings (id, thursday_mode)
values ('global', false)
on conflict (id) do nothing;

alter table public.team_settings enable row level security;
drop policy if exists team_settings_read on public.team_settings;
create policy team_settings_read on public.team_settings
  for select to authenticated using (true);
revoke all on public.team_settings from anon, authenticated;
grant select on public.team_settings to authenticated;

create or replace function public.get_thursday_mode() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select thursday_mode from public.team_settings where id = 'global'), false);
$$;

create or replace function public.admin_set_thursday_mode(p_enabled boolean) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Solo l''amministratore può cambiare la modalità';
  end if;
  insert into public.team_settings (id, thursday_mode, updated_at)
  values ('global', coalesce(p_enabled, false), now())
  on conflict (id) do update
    set thursday_mode = excluded.thursday_mode, updated_at = now();
  return coalesce(p_enabled, false);
end $$;

revoke execute on function public.get_thursday_mode() from public, anon;
revoke execute on function public.admin_set_thursday_mode(boolean) from public, anon;
grant execute on function public.get_thursday_mode() to authenticated;
grant execute on function public.admin_set_thursday_mode(boolean) to authenticated;
