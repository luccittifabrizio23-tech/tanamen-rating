-- TANAMEN RATING: registra se una partita è stata creata in modalità Giovedì.
-- Eseguire una sola volta nel SQL Editor del progetto Supabase collegato all'app.

alter table public.matches
  add column if not exists thursday_mode_at_creation boolean not null default false;

create or replace function public.capture_match_thursday_mode()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.thursday_mode_at_creation := coalesce(
      (select thursday_mode from public.team_settings where id = 'global'),
      false
    );
  end if;
  return new;
end;
$$;

drop trigger if exists matches_capture_thursday_mode on public.matches;
create trigger matches_capture_thursday_mode
before insert on public.matches
for each row execute function public.capture_match_thursday_mode();
