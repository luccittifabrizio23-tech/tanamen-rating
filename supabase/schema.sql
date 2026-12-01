-- ============================================================================
-- TANAMEN RATING — schema database per Supabase (PostgreSQL)
--
-- Come usarlo: Supabase → SQL Editor → New query → incolla TUTTO → Run.
-- Si può rieseguire senza danni (usa "if not exists" / "create or replace").
--
-- Sicurezza (in breve):
--  * Tutte le tabelle hanno Row Level Security: solo utenti loggati possono leggere.
--  * NESSUNO può scrivere direttamente sulle tabelle: ogni modifica passa da funzioni
--    (security definer) che controllano chi sei, i permessi e le regole.
--  * I VOTI (tabella votes) non sono leggibili da nessuno, nemmeno dall'admin:
--    la votazione è davvero anonima. Si vede solo la media, calcolata alla chiusura.
--  * "Un solo voto per partecipante" è garantito dal database (chiave primaria su
--    vote_ballots + voti unici), non solo dall'interfaccia: regge anche a doppi click
--    e a richieste manipolate.
-- ============================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- TABELLE
-- ---------------------------------------------------------------------------
create table if not exists public.players (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 1 and 40),
  active      boolean not null default true,
  is_admin    boolean not null default false,
  user_id     uuid unique references auth.users(id) on delete set null,
  claimed     boolean generated always as (user_id is not null) stored,
  created_at  timestamptz not null default now()
);
create unique index if not exists players_name_uq on public.players (lower(btrim(name)));

-- Codici invito: servono a collegare un account al giocatore giusto.
create table if not exists public.player_invites (
  player_id   uuid primary key references public.players(id) on delete cascade,
  code        text not null unique,
  created_at  timestamptz not null default now()
);

create table if not exists public.matches (
  id          uuid primary key default gen_random_uuid(),
  match_date  date not null,
  place       text,
  team_a      text not null default 'Squadra A',
  team_b      text not null default 'Squadra B',
  score_a     int check (score_a between 0 and 99),
  score_b     int check (score_b between 0 and 99),
  notes       text,
  status      text not null default 'bozza' check (status in ('bozza', 'aperta', 'chiusa')),
  closed_at   timestamptz,
  created_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists matches_date_idx on public.matches (match_date desc);

-- Presenze + statistiche individuali. vote_avg / vote_count si riempiono alla chiusura.
create table if not exists public.match_players (
  match_id    uuid not null references public.matches(id) on delete cascade,
  player_id   uuid not null references public.players(id) on delete restrict,
  team        text not null check (team in ('A', 'B')),
  goals       int not null default 0 check (goals between 0 and 20),
  assists     int not null default 0 check (assists between 0 and 20),
  vote_avg    numeric(5, 3),
  vote_count  int not null default 0,
  primary key (match_id, player_id)
);

-- Chi ha già votato (NON cosa ha votato). La chiave primaria impedisce il doppio voto.
create table if not exists public.vote_ballots (
  match_id    uuid not null,
  voter_id    uuid not null,
  created_at  timestamptz not null default now(),
  primary key (match_id, voter_id),
  foreign key (match_id, voter_id) references public.match_players (match_id, player_id) on delete cascade
);

-- I voti veri: anonimi, illeggibili dai client (nessuna policy di lettura).
create table if not exists public.votes (
  match_id    uuid not null,
  voter_id    uuid not null,
  votee_id    uuid not null,
  score       int not null check (score between 1 and 10),
  primary key (match_id, voter_id, votee_id),
  check (voter_id <> votee_id),                       -- non si vota se stessi
  foreign key (match_id, voter_id) references public.match_players (match_id, player_id) on delete cascade,
  foreign key (match_id, votee_id) references public.match_players (match_id, player_id) on delete cascade
);

-- ---------------------------------------------------------------------------
-- FUNZIONI DI SUPPORTO
-- ---------------------------------------------------------------------------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.players where user_id = auth.uid() and is_admin);
$$;

create or replace function public.new_invite_code() returns text
language sql volatile set search_path = public as $$
  select upper(substr(h, 1, 4) || '-' || substr(h, 5, 4))
  from (select replace(gen_random_uuid()::text, '-', '') as h) s;
$$;

-- Chi sono io? (vuota se l'account non è ancora collegato a un giocatore)
create or replace function public.me()
returns table (player_id uuid, name text, is_admin boolean)
language sql stable security definer set search_path = public as $$
  select p.id, p.name, p.is_admin from public.players p where p.user_id = auth.uid();
$$;

-- Collega l'account al giocatore con il codice invito.
create or replace function public.claim_player(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_player uuid;
begin
  if auth.uid() is null then raise exception 'Devi accedere'; end if;
  if exists (select 1 from public.players where user_id = auth.uid()) then
    raise exception 'Il tuo account è già collegato a un giocatore';
  end if;
  select i.player_id into v_player
    from public.player_invites i join public.players p on p.id = i.player_id
   where i.code = upper(btrim(p_code)) and p.user_id is null
   for update of i;
  if v_player is null then raise exception 'Codice invito non valido o già usato'; end if;
  update public.players set user_id = auth.uid() where id = v_player;
  delete from public.player_invites where player_id = v_player;
  return v_player;
end $$;

-- ---------------------------------------------------------------------------
-- VOTAZIONE (giocatori)
-- p_votes = [{"player_id": "...", "score": 7}, ...]  → deve coprire TUTTI gli altri presenti
-- ---------------------------------------------------------------------------
create or replace function public.submit_votes(p_match uuid, p_votes jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_me uuid; v_status text; v_expected int; v_got int; v_distinct int; e jsonb;
begin
  if auth.uid() is null then raise exception 'Devi accedere'; end if;
  select id into v_me from public.players where user_id = auth.uid();
  if v_me is null then raise exception 'Il tuo account non è collegato a un giocatore'; end if;

  select status into v_status from public.matches where id = p_match for share;
  if v_status is null then raise exception 'Partita non trovata'; end if;
  if v_status <> 'aperta' then raise exception 'Le votazioni non sono aperte'; end if;

  if not exists (select 1 from public.match_players where match_id = p_match and player_id = v_me) then
    raise exception 'Solo chi ha giocato può votare';
  end if;
  if jsonb_typeof(p_votes) <> 'array' then raise exception 'Formato voti non valido'; end if;

  for e in select * from jsonb_array_elements(p_votes) loop
    if (e->>'player_id') is null or (e->>'score') is null then raise exception 'Voto non valido'; end if;
    if (e->>'score') !~ '^[0-9]+$' or (e->>'score')::int not between 1 and 10 then
      raise exception 'I voti vanno da 1 a 10';
    end if;
    if (e->>'player_id')::uuid = v_me then raise exception 'Non puoi votare te stesso'; end if;
  end loop;

  select count(*) into v_expected from public.match_players where match_id = p_match and player_id <> v_me;
  select count(*), count(distinct (x->>'player_id')) into v_got, v_distinct from jsonb_array_elements(p_votes) x;
  if v_got <> v_distinct then raise exception 'Voto duplicato'; end if;
  if v_got <> v_expected then raise exception 'Devi votare tutti i giocatori'; end if;
  if exists (
    select 1 from jsonb_array_elements(p_votes) x
     where not exists (select 1 from public.match_players mp
                        where mp.match_id = p_match and mp.player_id = (x->>'player_id')::uuid)
  ) then raise exception 'Giocatore non valido'; end if;

  -- La scheda (chiave primaria) è il lucchetto anti-doppio-voto: se esiste già → errore.
  begin
    insert into public.vote_ballots (match_id, voter_id) values (p_match, v_me);
  exception when unique_violation then
    raise exception 'Hai già votato per questa partita';
  end;

  insert into public.votes (match_id, voter_id, votee_id, score)
  select p_match, v_me, (x->>'player_id')::uuid, (x->>'score')::int from jsonb_array_elements(p_votes) x;
end $$;

-- ---------------------------------------------------------------------------
-- AMMINISTRATORE
-- ---------------------------------------------------------------------------
create or replace function public.admin_save_match(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid := nullif(p->>'id', '')::uuid; v_old text; v_new text;
begin
  if not public.is_admin() then raise exception 'Solo l''amministratore può farlo'; end if;
  if nullif(p->>'match_date', '') is null then raise exception 'Inserisci la data della partita'; end if;
  if jsonb_typeof(p->'participants') is distinct from 'array' then raise exception 'Mancano i partecipanti'; end if;

  if v_id is null then
    insert into public.matches (match_date, place, team_a, team_b, score_a, score_b, notes, status, created_by)
    values ((p->>'match_date')::date, nullif(btrim(p->>'place'), ''),
            coalesce(nullif(btrim(p->>'team_a'), ''), 'Squadra A'), coalesce(nullif(btrim(p->>'team_b'), ''), 'Squadra B'),
            (p->>'score_a')::int, (p->>'score_b')::int, nullif(btrim(p->>'notes'), ''),
            coalesce(nullif(p->>'status', ''), 'bozza'), auth.uid())
    returning id into v_id;
  else
    if not exists (select 1 from public.matches where id = v_id) then raise exception 'Partita non trovata'; end if;
    update public.matches set
      match_date = (p->>'match_date')::date, place = nullif(btrim(p->>'place'), ''),
      team_a = coalesce(nullif(btrim(p->>'team_a'), ''), 'Squadra A'), team_b = coalesce(nullif(btrim(p->>'team_b'), ''), 'Squadra B'),
      score_a = (p->>'score_a')::int, score_b = (p->>'score_b')::int, notes = nullif(btrim(p->>'notes'), '')
    where id = v_id;
  end if;

  -- Se qualcuno ha già votato, la lista dei presenti non si può cambiare.
  if exists (select 1 from public.vote_ballots where match_id = v_id) then
    if (select array_agg(player_id order by player_id) from public.match_players where match_id = v_id)
       is distinct from
       (select array_agg((e->>'player_id')::uuid order by (e->>'player_id')::uuid) from jsonb_array_elements(p->'participants') e)
    then raise exception 'Roster bloccato: ci sono già voti registrati'; end if;
  end if;

  delete from public.match_players
   where match_id = v_id
     and player_id not in (select (e->>'player_id')::uuid from jsonb_array_elements(p->'participants') e);

  insert into public.match_players (match_id, player_id, team, goals, assists)
  select v_id, (e->>'player_id')::uuid, e->>'team', coalesce((e->>'goals')::int, 0), coalesce((e->>'assists')::int, 0)
    from jsonb_array_elements(p->'participants') e
  on conflict (match_id, player_id) do update
    set team = excluded.team, goals = excluded.goals, assists = excluded.assists;

  return v_id;
end $$;

-- Cambia stato. Alla chiusura calcola media e numero voti di ogni giocatore.
create or replace function public.admin_set_status(p_match uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Solo l''amministratore può farlo'; end if;
  if p_status not in ('bozza', 'aperta', 'chiusa') then raise exception 'Stato non valido'; end if;
  if not exists (select 1 from public.matches where id = p_match) then raise exception 'Partita non trovata'; end if;

  if p_status = 'chiusa' then
    update public.match_players mp
       set vote_avg = s.avg_score, vote_count = coalesce(s.n, 0)
      from (select mp2.player_id, v.avg_score, v.n
              from public.match_players mp2
              left join (select votee_id, round(avg(score)::numeric, 3) as avg_score, count(*)::int as n
                           from public.votes where match_id = p_match group by votee_id) v
                     on v.votee_id = mp2.player_id
             where mp2.match_id = p_match) s
     where mp.match_id = p_match and mp.player_id = s.player_id;
    update public.matches set status = 'chiusa', closed_at = now() where id = p_match;
  else
    update public.match_players set vote_avg = null, vote_count = 0 where match_id = p_match;
    update public.matches set status = p_status, closed_at = null where id = p_match;
  end if;
end $$;

create or replace function public.admin_delete_match(p_match uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Solo l''amministratore può farlo'; end if;
  delete from public.matches where id = p_match;
  if not found then raise exception 'Partita non trovata'; end if;
end $$;

create or replace function public.admin_create_player(p_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not public.is_admin() then raise exception 'Solo l''amministratore può farlo'; end if;
  if btrim(coalesce(p_name, '')) = '' then raise exception 'Inserisci un nome'; end if;
  if exists (select 1 from public.players where lower(btrim(name)) = lower(btrim(p_name))) then
    raise exception 'Esiste già un giocatore con questo nome';
  end if;
  insert into public.players (name) values (btrim(p_name)) returning id into v_id;
  insert into public.player_invites (player_id, code) values (v_id, public.new_invite_code());
  return v_id;
end $$;

-- Valori null = "non cambiare"
create or replace function public.admin_update_player(p_id uuid, p_name text, p_active boolean, p_is_admin boolean) returns void
language plpgsql security definer set search_path = public as $$
declare v_was_admin boolean;
begin
  if not public.is_admin() then raise exception 'Solo l''amministratore può farlo'; end if;
  select is_admin into v_was_admin from public.players where id = p_id for update;
  if not found then raise exception 'Giocatore non trovato'; end if;
  if p_name is not null and btrim(p_name) = '' then raise exception 'Nome vuoto'; end if;
  if p_name is not null and exists (select 1 from public.players where id <> p_id and lower(btrim(name)) = lower(btrim(p_name))) then
    raise exception 'Esiste già un giocatore con questo nome';
  end if;
  if p_is_admin is false and v_was_admin
     and (select count(*) from public.players where is_admin and id <> p_id) = 0 then
    raise exception 'Deve esserci almeno un amministratore';
  end if;
  update public.players
     set name = coalesce(btrim(p_name), name), active = coalesce(p_active, active), is_admin = coalesce(p_is_admin, is_admin)
   where id = p_id;
end $$;

create or replace function public.admin_list_invites() returns table (player_id uuid, code text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Solo l''amministratore può farlo'; end if;
  return query select i.player_id, i.code from public.player_invites i;
end $$;

create or replace function public.admin_regen_invite(p_player uuid) returns text
language plpgsql security definer set search_path = public as $$
declare v_code text := public.new_invite_code();
begin
  if not public.is_admin() then raise exception 'Solo l''amministratore può farlo'; end if;
  if not exists (select 1 from public.players where id = p_player and user_id is null) then
    raise exception 'Giocatore non trovato o già collegato a un account';
  end if;
  insert into public.player_invites (player_id, code) values (p_player, v_code)
  on conflict (player_id) do update set code = excluded.code, created_at = now();
  return v_code;
end $$;

-- Scollega l'account (es. si è registrato con l'email sbagliata) e crea un nuovo invito.
create or replace function public.admin_unlink_player(p_player uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Solo l''amministratore può farlo'; end if;
  if (select is_admin from public.players where id = p_player)
     and (select count(*) from public.players where is_admin and user_id is not null and id <> p_player) = 0 then
    raise exception 'Non puoi scollegare l''unico amministratore';
  end if;
  update public.players set user_id = null where id = p_player;
  if not found then raise exception 'Giocatore non trovato'; end if;
  insert into public.player_invites (player_id, code) values (p_player, public.new_invite_code())
  on conflict (player_id) do update set code = excluded.code, created_at = now();
end $$;

-- ---------------------------------------------------------------------------
-- SICUREZZA: RLS + permessi
-- ---------------------------------------------------------------------------
alter table public.players        enable row level security;
alter table public.player_invites enable row level security;   -- nessuna policy → illeggibile
alter table public.matches        enable row level security;
alter table public.match_players  enable row level security;
alter table public.vote_ballots   enable row level security;
alter table public.votes          enable row level security;      -- nessuna policy → illeggibile

drop policy if exists players_read on public.players;
create policy players_read on public.players for select to authenticated using (true);

drop policy if exists matches_read on public.matches;
create policy matches_read on public.matches for select to authenticated
  using (status <> 'bozza' or public.is_admin());

drop policy if exists match_players_read on public.match_players;
create policy match_players_read on public.match_players for select to authenticated
  using (exists (select 1 from public.matches m where m.id = match_id));   -- eredita la visibilità della partita

drop policy if exists ballots_read on public.vote_ballots;
create policy ballots_read on public.vote_ballots for select to authenticated
  using (exists (select 1 from public.matches m where m.id = match_id));

-- Nessuna scrittura diretta per nessuno; ai non loggati non si concede nulla.
revoke all on public.players, public.player_invites, public.matches, public.match_players, public.vote_ballots, public.votes from anon, authenticated;
grant select (id, name, active, is_admin, claimed, created_at) on public.players to authenticated;   -- user_id resta privato
grant select on public.matches, public.match_players, public.vote_ballots to authenticated;

-- Funzioni: solo utenti loggati (le funzioni admin_* ricontrollano comunque is_admin()).
revoke execute on all functions in schema public from public, anon;
grant execute on function
  public.me(), public.claim_player(text), public.submit_votes(uuid, jsonb),
  public.admin_save_match(jsonb), public.admin_set_status(uuid, text), public.admin_delete_match(uuid),
  public.admin_create_player(text), public.admin_update_player(uuid, text, boolean, boolean),
  public.admin_list_invites(), public.admin_regen_invite(uuid), public.admin_unlink_player(uuid)
to authenticated;
-- is_admin() serve alle policy di lettura (valutate con i permessi dell'utente): deve essere eseguibile.
-- Restituisce solo "sei admin sì/no" per l'utente stesso, quindi non rivela nulla.
grant execute on function public.is_admin() to authenticated;
revoke execute on function public.new_invite_code() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- DATI INIZIALI: i giocatori + un codice invito ciascuno. Condor è il primo amministratore.
-- ---------------------------------------------------------------------------
insert into public.players (name, is_admin)
select n, (n = 'Condor')
  from unnest(array['Condor', 'Jon', 'Supino', 'Mike', 'Gatto', 'Tapiro', 'Elia', 'Kevin']) as n
on conflict (lower(btrim(name))) do nothing;

insert into public.player_invites (player_id, code)
select p.id, public.new_invite_code() from public.players p
 where p.user_id is null and not exists (select 1 from public.player_invites i where i.player_id = p.id);

-- Per vedere i codici invito (da girare ai ragazzi), esegui questa query nel SQL Editor:
--   select p.name, i.code from public.player_invites i join public.players p on p.id = i.player_id order by p.name;
