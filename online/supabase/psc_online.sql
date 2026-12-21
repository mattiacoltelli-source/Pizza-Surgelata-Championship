-- Pizza Surgelata Championship — modalita' online (ogni giudice dal proprio telefono).
-- Tabelle in uno schema privato "psc" (non esposto da PostgREST): il client usa solo le funzioni psc_*.
-- Non tocca le tabelle di altre app presenti nello stesso progetto.
create schema if not exists psc;
revoke all on schema psc from public, anon, authenticated;

create table if not exists psc.rooms (
  code text primary key,
  setup jsonb not null,
  fase text not null default 'lobby' check (fase in ('lobby','gara','reveal','risultati')),
  spareggio int,
  rev int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists psc.judges (
  code text not null references psc.rooms(code) on delete cascade,
  slot int not null check (slot between 0 and 7),
  nome text not null,
  token uuid not null default gen_random_uuid(),
  primary key (code, slot)
);
create table if not exists psc.votes (
  code text not null references psc.rooms(code) on delete cascade,
  pizza int not null check (pizza between 0 and 9),
  slot int not null check (slot between 0 and 7),
  v int[] not null check (array_length(v,1) = 9),
  primary key (code, pizza, slot)
);
alter table psc.rooms  enable row level security;
alter table psc.judges enable row level security;
alter table psc.votes  enable row level security;
revoke all on all tables in schema psc from public, anon, authenticated;

-- ---------- helper interni ----------
create or replace function psc._clean_setup(p jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare np int; marche jsonb := '[]'::jsonb; i int; tipo text; gusto text;
begin
  tipo := coalesce(p->>'tipo','prosciutto');
  if tipo not in ('prosciutto','margherita','funghi','salame','custom') then tipo := 'prosciutto'; end if;
  gusto := left(regexp_replace(btrim(coalesce(p->>'gusto','')), '\s+', ' ', 'g'), 32);
  np := least(10, greatest(2, coalesce((p->>'np')::int, 5)));
  for i in 0..np-1 loop
    marche := marche || to_jsonb(left(coalesce(p->'marche'->>i,''), 40));
  end loop;
  return jsonb_build_object('tipo', tipo, 'gusto', gusto, 'np', np, 'marche', marche);
end $$;

create or replace function psc._notify(p_code text, p_rev int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send(jsonb_build_object('rev', p_rev), 'update', 'psc:' || p_code, false);
exception when others then null; -- il client ha comunque il polling di riserva
end $$;

create or replace function psc._bump(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare r int;
begin
  update psc.rooms set rev = rev + 1, updated_at = now() where code = p_code returning rev into r;
  perform psc._notify(p_code, r);
end $$;

-- slot del giudice se il token e' valido, altrimenti errore
create or replace function psc._me(p_code text, p_token uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare s int;
begin
  select slot into s from psc.judges where code = upper(p_code) and token = p_token;
  if s is null then raise exception 'non_autorizzato'; end if;
  return s;
end $$;

-- ---------- API ----------
create or replace function public.psc_create(p_setup jsonb, p_nome text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c text; tok uuid; n text := left(btrim(coalesce(p_nome,'')), 24); alfa text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; k int := 0;
begin
  if n = '' then raise exception 'nome_mancante'; end if;
  delete from psc.rooms where updated_at < now() - interval '14 days';
  loop
    c := ''; for i in 1..5 loop c := c || substr(alfa, 1 + floor(random()*32)::int, 1); end loop;
    exit when not exists (select 1 from psc.rooms where code = c);
    k := k + 1; if k > 20 then raise exception 'riprova'; end if;
  end loop;
  insert into psc.rooms(code, setup) values (c, psc._clean_setup(p_setup));
  insert into psc.judges(code, slot, nome) values (c, 0, n) returning token into tok;
  return jsonb_build_object('code', c, 'token', tok, 'slot', 0);
end $$;

-- Entra in una stanza. Con token valido rientra nel proprio posto; senza token, se il nome coincide con un
-- giudice gia' presente rientra al suo posto (nuovo token); altrimenti prende il primo posto libero (solo in lobby).
create or replace function public.psc_join(p_code text, p_nome text, p_token uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c text := upper(btrim(coalesce(p_code,''))); n text := left(btrim(coalesce(p_nome,'')), 24); f text; j psc.judges; s int; tok uuid;
begin
  select fase into f from psc.rooms where code = c;
  if f is null then raise exception 'stanza_inesistente'; end if;
  if p_token is not null then
    select * into j from psc.judges where code = c and token = p_token;
    if found then return jsonb_build_object('code', c, 'token', j.token, 'slot', j.slot); end if;
  end if;
  if n = '' then raise exception 'nome_mancante'; end if;
  select * into j from psc.judges where code = c and lower(nome) = lower(n);
  if found then
    tok := gen_random_uuid();
    update psc.judges set token = tok where code = c and slot = j.slot;
    return jsonb_build_object('code', c, 'token', tok, 'slot', j.slot);
  end if;
  if f <> 'lobby' then raise exception 'partita_iniziata'; end if;
  select min(g) into s from generate_series(0,7) g where not exists (select 1 from psc.judges where code = c and slot = g);
  if s is null then raise exception 'stanza_piena'; end if;
  insert into psc.judges(code, slot, nome) values (c, s, n) returning token into tok;
  perform psc._bump(c);
  return jsonb_build_object('code', c, 'token', tok, 'slot', s);
end $$;

create or replace function public.psc_state(p_code text, p_token uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c text := upper(btrim(coalesce(p_code,''))); me int; r psc.rooms; np int; out jsonb;
begin
  me := psc._me(c, p_token);
  select * into r from psc.rooms where code = c;
  np := (r.setup->>'np')::int;
  out := jsonb_build_object(
    'code', c, 'fase', r.fase, 'setup', r.setup, 'spareggio', r.spareggio, 'rev', r.rev, 'me', me,
    'judges', (select coalesce(jsonb_agg(jsonb_build_object('slot', slot, 'nome', nome) order by slot), '[]') from psc.judges where code = c),
    'done', (select coalesce(jsonb_agg(jsonb_build_object('pizza', pizza, 'slot', slot)), '[]') from psc.votes where code = c),
    'mine', (select coalesce(jsonb_agg(jsonb_build_object('pizza', pizza, 'v', to_jsonb(v)) order by pizza), '[]') from psc.votes where code = c and slot = me)
  );
  if r.fase in ('reveal','risultati') then
    out := out || jsonb_build_object('votes', (select coalesce(jsonb_agg(jsonb_build_object('pizza', pizza, 'slot', slot, 'v', to_jsonb(v))), '[]') from psc.votes where code = c));
  end if;
  return out;
end $$;

create or replace function public.psc_set_setup(p_code text, p_token uuid, p_setup jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare c text := upper(btrim(coalesce(p_code,''))); f text;
begin
  if psc._me(c, p_token) <> 0 then raise exception 'solo_organizzatore'; end if;
  select fase into f from psc.rooms where code = c;
  if f <> 'lobby' then raise exception 'partita_iniziata'; end if;
  update psc.rooms set setup = psc._clean_setup(p_setup) where code = c;
  perform psc._bump(c);
end $$;

create or replace function public.psc_start(p_code text, p_token uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare c text := upper(btrim(coalesce(p_code,''))); f text;
begin
  if psc._me(c, p_token) <> 0 then raise exception 'solo_organizzatore'; end if;
  select fase into f from psc.rooms where code = c;
  if f <> 'lobby' then raise exception 'partita_iniziata'; end if;
  if (select count(*) from psc.judges where code = c) < 2 then raise exception 'servono_due_giudici'; end if;
  update psc.rooms set fase = 'gara' where code = c;
  perform psc._bump(c);
end $$;

create or replace function public.psc_vote(p_code text, p_token uuid, p_pizza int, p_v int[])
returns void language plpgsql security definer set search_path = '' as $$
declare c text := upper(btrim(coalesce(p_code,''))); me int; r psc.rooms; x int;
begin
  me := psc._me(c, p_token);
  select * into r from psc.rooms where code = c;
  if r.fase <> 'gara' then raise exception 'voto_non_consentito'; end if;
  if p_pizza is null or p_pizza < 0 or p_pizza >= (r.setup->>'np')::int then raise exception 'pizza_non_valida'; end if;
  if p_v is null or array_length(p_v,1) is distinct from 9 then raise exception 'voti_non_validi'; end if;
  foreach x in array p_v loop
    if x is null or x < 1 or x > 10 then raise exception 'voti_non_validi'; end if;
  end loop;
  insert into psc.votes(code, pizza, slot, v) values (c, p_pizza, me, p_v)
    on conflict (code, pizza, slot) do update set v = excluded.v;
  perform psc._bump(c);
end $$;

-- Svela i risultati (solo organizzatore, solo se tutti hanno votato tutte le pizze).
create or replace function public.psc_reveal(p_code text, p_token uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare c text := upper(btrim(coalesce(p_code,''))); r psc.rooms; nj int; nv int;
begin
  if psc._me(c, p_token) <> 0 then raise exception 'solo_organizzatore'; end if;
  select * into r from psc.rooms where code = c;
  if r.fase not in ('gara','reveal','risultati') then raise exception 'partita_non_iniziata'; end if;
  select count(*) into nj from psc.judges where code = c;
  select count(*) into nv from psc.votes where code = c;
  if nv < nj * (r.setup->>'np')::int then raise exception 'mancano_voti'; end if;
  update psc.rooms set fase = 'reveal' where code = c;
  perform psc._bump(c);
end $$;

-- Fine cerimonia (lo chiama l'organizzatore) o spareggio (p_spareggio = pizza vincente, null = annulla).
create or replace function public.psc_finish(p_code text, p_token uuid, p_spareggio int default null, p_solo_spareggio boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
declare c text := upper(btrim(coalesce(p_code,''))); r psc.rooms;
begin
  if psc._me(c, p_token) <> 0 then raise exception 'solo_organizzatore'; end if;
  select * into r from psc.rooms where code = c;
  if r.fase not in ('reveal','risultati') then raise exception 'partita_non_pronta'; end if;
  if p_solo_spareggio then
    if p_spareggio is not null and (p_spareggio < 0 or p_spareggio >= (r.setup->>'np')::int) then raise exception 'pizza_non_valida'; end if;
    update psc.rooms set spareggio = p_spareggio where code = c;
  else
    update psc.rooms set fase = 'risultati' where code = c;
  end if;
  perform psc._bump(c);
end $$;

-- Nuova partita nella stessa stanza (stessi giudici): azzera i voti e torna in lobby.
create or replace function public.psc_reset(p_code text, p_token uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare c text := upper(btrim(coalesce(p_code,'')));
begin
  if psc._me(c, p_token) <> 0 then raise exception 'solo_organizzatore'; end if;
  delete from psc.votes where code = c;
  update psc.rooms set fase = 'lobby', spareggio = null where code = c;
  perform psc._bump(c);
end $$;

revoke all on function public.psc_create(jsonb,text), public.psc_join(text,text,uuid), public.psc_state(text,uuid),
  public.psc_set_setup(text,uuid,jsonb), public.psc_start(text,uuid), public.psc_vote(text,uuid,int,int[]),
  public.psc_reveal(text,uuid), public.psc_finish(text,uuid,int,boolean), public.psc_reset(text,uuid) from public;
grant execute on function public.psc_create(jsonb,text), public.psc_join(text,text,uuid), public.psc_state(text,uuid),
  public.psc_set_setup(text,uuid,jsonb), public.psc_start(text,uuid), public.psc_vote(text,uuid,int,int[]),
  public.psc_reveal(text,uuid), public.psc_finish(text,uuid,int,boolean), public.psc_reset(text,uuid) to anon, authenticated;
revoke all on function psc._clean_setup(jsonb), psc._notify(text,int), psc._bump(text), psc._me(text,uuid) from public, anon, authenticated;
