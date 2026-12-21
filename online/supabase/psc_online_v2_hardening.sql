-- Pizza Surgelata Championship — online, v2 "affidabilita'": identita' con codice di recupero, blocchi di riga
-- contro le corse, token scelti dal client (operazioni ripetibili senza duplicati), validazione completa,
-- rimozione di un giudice sparito. Da applicare dopo psc_online.sql.

alter table psc.judges add column if not exists recovery text;
alter table psc.judges add column if not exists fail_n int not null default 0;
alter table psc.judges add column if not exists fail_at timestamptz;
create unique index if not exists judges_nome_uq on psc.judges (code, lower(nome));
create index if not exists judges_token_ix on psc.judges (token);

create or replace function psc._rcode() returns text
language plpgsql volatile set search_path = '' as $$
declare alfa text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; r text := ''; i int;
begin for i in 1..6 loop r := r || substr(alfa, 1 + floor(random()*32)::int, 1); end loop; return r; end $$;

update psc.judges set recovery = psc._rcode() where recovery is null;

-- Validazione completa: mai errori di cast, tutto ricondotto a valori ammessi.
create or replace function psc._clean_setup(p jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare np int := 5; marche jsonb := '[]'::jsonb; i int; tipo text; gusto text; q jsonb := case when jsonb_typeof(p) = 'object' then p else '{}'::jsonb end;
begin
  tipo := case when jsonb_typeof(q->'tipo') = 'string' then q->>'tipo' else 'prosciutto' end;
  if tipo not in ('prosciutto','margherita','funghi','salame','custom') then tipo := 'prosciutto'; end if;
  gusto := case when jsonb_typeof(q->'gusto') = 'string' then left(regexp_replace(btrim(q->>'gusto'), '\s+', ' ', 'g'), 32) else '' end;
  if jsonb_typeof(q->'np') = 'number' then np := least(10, greatest(2, floor((q->>'np')::numeric)::int)); end if;
  for i in 0..np-1 loop
    marche := marche || to_jsonb(left(case when jsonb_typeof(q->'marche'->i) = 'string' then q->'marche'->>i else '' end, 40));
  end loop;
  return jsonb_build_object('tipo', tipo, 'gusto', gusto, 'np', np, 'marche', marche);
end $$;

-- Blocca la riga della stanza: serializza le operazioni concorrenti sulla stessa partita.
create or replace function psc._lock(p_code text) returns text
language plpgsql security definer set search_path = '' as $$
declare f text;
begin
  select fase into f from psc.rooms where code = p_code for update;
  if f is null then raise exception 'stanza_inesistente'; end if;
  return f;
end $$;

drop function if exists public.psc_create(jsonb, text);
drop function if exists public.psc_join(text, text, uuid);

-- Il token lo sceglie il client (uuid casuale): se la richiesta viene ripetuta dopo un timeout si ottiene la stessa
-- stanza, mai una seconda.
create or replace function public.psc_create(p_setup jsonb, p_nome text, p_token uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c text; tok uuid := coalesce(p_token, gen_random_uuid()); n text := left(btrim(coalesce(p_nome,'')), 24); alfa text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; k int := 0;
begin
  select code into c from psc.judges where token = tok and slot = 0;
  if found then return jsonb_build_object('code', c, 'token', tok, 'slot', 0); end if;
  if n = '' then raise exception 'nome_mancante'; end if;
  delete from psc.rooms where updated_at < now() - interval '72 hours';
  if (select count(*) from psc.rooms) > 2000 then raise exception 'server_pieno'; end if;
  loop
    c := ''; for i in 1..5 loop c := c || substr(alfa, 1 + floor(random()*32)::int, 1); end loop;
    exit when not exists (select 1 from psc.rooms where code = c);
    k := k + 1; if k > 20 then raise exception 'riprova'; end if;
  end loop;
  insert into psc.rooms(code, setup) values (c, psc._clean_setup(p_setup));
  insert into psc.judges(code, slot, nome, token, recovery) values (c, 0, n, tok, psc._rcode());
  return jsonb_build_object('code', c, 'token', tok, 'slot', 0);
end $$;

-- Ingresso. Mai piu' "basta il nome": per rientrare da un altro telefono serve il codice di recupero personale.
-- Gli errori legati al recupero tornano come {error:...} (e non come eccezioni) cosi' il conteggio dei tentativi
-- fallisce-e-resta salvato: dopo 5 errori in 15 minuti il posto si blocca.
create or replace function public.psc_join(p_code text, p_nome text, p_token uuid default null, p_recovery text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c text := upper(btrim(coalesce(p_code,''))); n text := left(btrim(coalesce(p_nome,'')), 24); f text; j psc.judges; s int; tok uuid := coalesce(p_token, gen_random_uuid()); rec text := upper(btrim(coalesce(p_recovery,'')));
begin
  f := psc._lock(c);
  if p_token is not null then
    select * into j from psc.judges where code = c and token = p_token;
    if found then return jsonb_build_object('code', c, 'token', j.token, 'slot', j.slot); end if;
  end if;
  if n = '' then raise exception 'nome_mancante'; end if;
  select * into j from psc.judges where code = c and lower(nome) = lower(n);
  if found then
    if rec = '' then return jsonb_build_object('error', 'nome_gia_usato'); end if;
    if j.fail_n >= 5 and j.fail_at > now() - interval '15 minutes' then return jsonb_build_object('error', 'troppi_tentativi'); end if;
    if rec <> j.recovery then
      update psc.judges set fail_n = case when fail_at is null or fail_at < now() - interval '15 minutes' then 1 else fail_n + 1 end, fail_at = now()
        where code = c and slot = j.slot;
      return jsonb_build_object('error', 'recupero_errato');
    end if;
    update psc.judges set token = tok, fail_n = 0, fail_at = null where code = c and slot = j.slot;
    perform psc._bump(c);
    return jsonb_build_object('code', c, 'token', tok, 'slot', j.slot);
  end if;
  if f <> 'lobby' then raise exception 'partita_iniziata'; end if;
  select min(g) into s from generate_series(0,7) g where not exists (select 1 from psc.judges where code = c and slot = g);
  if s is null then raise exception 'stanza_piena'; end if;
  insert into psc.judges(code, slot, nome, token, recovery) values (c, s, n, tok, psc._rcode());
  perform psc._bump(c);
  return jsonb_build_object('code', c, 'token', tok, 'slot', s);
end $$;

create or replace function public.psc_state(p_code text, p_token uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c text := upper(btrim(coalesce(p_code,''))); me int; r psc.rooms; out jsonb;
begin
  me := psc._me(c, p_token);
  select * into r from psc.rooms where code = c;
  out := jsonb_build_object(
    'proto', 2, 'code', c, 'fase', r.fase, 'setup', r.setup, 'spareggio', r.spareggio, 'rev', r.rev, 'me', me,
    'recovery', (select recovery from psc.judges where code = c and slot = me),
    'recoveries', case when me = 0 then (select coalesce(jsonb_agg(jsonb_build_object('slot', slot, 'nome', nome, 'recovery', recovery) order by slot), '[]') from psc.judges where code = c) else null end,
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
  f := psc._lock(c);
  if psc._me(c, p_token) <> 0 then raise exception 'solo_organizzatore'; end if;
  if f <> 'lobby' then raise exception 'partita_iniziata'; end if;
  update psc.rooms set setup = psc._clean_setup(p_setup) where code = c;
  perform psc._bump(c);
end $$;

create or replace function public.psc_start(p_code text, p_token uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare c text := upper(btrim(coalesce(p_code,''))); f text;
begin
  f := psc._lock(c);
  if psc._me(c, p_token) <> 0 then raise exception 'solo_organizzatore'; end if;
  if f = 'gara' then return; end if; -- ripetizione dopo un timeout: gia' avviata
  if f <> 'lobby' then raise exception 'partita_iniziata'; end if;
  if (select count(*) from psc.judges where code = c) < 2 then raise exception 'servono_due_giudici'; end if;
  update psc.rooms set fase = 'gara' where code = c;
  perform psc._bump(c);
end $$;

create or replace function public.psc_vote(p_code text, p_token uuid, p_pizza int, p_v int[])
returns void language plpgsql security definer set search_path = '' as $$
declare c text := upper(btrim(coalesce(p_code,''))); me int; r psc.rooms; x int;
begin
  perform psc._lock(c);
  me := psc._me(c, p_token);
  select * into r from psc.rooms where code = c;
  if r.fase <> 'gara' then raise exception 'voto_non_consentito'; end if;
  if p_pizza is null or p_pizza < 0 or p_pizza >= (r.setup->>'np')::int then raise exception 'pizza_non_valida'; end if;
  if p_v is null or array_length(p_v,1) is distinct from 9 or array_ndims(p_v) <> 1 then raise exception 'voti_non_validi'; end if;
  foreach x in array p_v loop
    if x is null or x < 1 or x > 10 then raise exception 'voti_non_validi'; end if;
  end loop;
  insert into psc.votes(code, pizza, slot, v) values (c, p_pizza, me, p_v)
    on conflict (code, pizza, slot) do update set v = excluded.v;
  perform psc._bump(c);
end $$;

create or replace function public.psc_reveal(p_code text, p_token uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare c text := upper(btrim(coalesce(p_code,''))); r psc.rooms; nj int; nv int;
begin
  perform psc._lock(c);
  if psc._me(c, p_token) <> 0 then raise exception 'solo_organizzatore'; end if;
  select * into r from psc.rooms where code = c;
  if r.fase not in ('gara','reveal','risultati') then raise exception 'partita_non_iniziata'; end if;
  select count(*) into nj from psc.judges where code = c;
  select count(*) into nv from psc.votes v join psc.judges j on j.code = v.code and j.slot = v.slot where v.code = c;
  if nj < 2 then raise exception 'servono_due_giudici'; end if;
  if nv < nj * (r.setup->>'np')::int then raise exception 'mancano_voti'; end if;
  update psc.rooms set fase = 'reveal' where code = c;
  perform psc._bump(c);
end $$;

create or replace function public.psc_finish(p_code text, p_token uuid, p_spareggio int default null, p_solo_spareggio boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
declare c text := upper(btrim(coalesce(p_code,''))); r psc.rooms;
begin
  perform psc._lock(c);
  if psc._me(c, p_token) <> 0 then raise exception 'solo_organizzatore'; end if;
  select * into r from psc.rooms where code = c;
  if r.fase not in ('reveal','risultati') then raise exception 'partita_non_pronta'; end if;
  if p_solo_spareggio then
    if p_spareggio is not null and (p_spareggio < 0 or p_spareggio >= (r.setup->>'np')::int) then raise exception 'pizza_non_valida'; end if;
    update psc.rooms set spareggio = p_spareggio where code = c;
  else
    if r.fase = 'risultati' then return; end if;
    update psc.rooms set fase = 'risultati' where code = c;
  end if;
  perform psc._bump(c);
end $$;

create or replace function public.psc_reset(p_code text, p_token uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare c text := upper(btrim(coalesce(p_code,'')));
begin
  perform psc._lock(c);
  if psc._me(c, p_token) <> 0 then raise exception 'solo_organizzatore'; end if;
  delete from psc.votes where code = c;
  update psc.rooms set fase = 'lobby', spareggio = null where code = c;
  perform psc._bump(c);
end $$;

-- L'organizzatore toglie un giudice sparito (solo prima della rivelazione): senza, la gara resterebbe bloccata.
create or replace function public.psc_remove(p_code text, p_token uuid, p_slot int)
returns void language plpgsql security definer set search_path = '' as $$
declare c text := upper(btrim(coalesce(p_code,''))); f text;
begin
  f := psc._lock(c);
  if psc._me(c, p_token) <> 0 then raise exception 'solo_organizzatore'; end if;
  if p_slot is null or p_slot = 0 then raise exception 'slot_non_valido'; end if;
  if f not in ('lobby','gara') then raise exception 'partita_non_modificabile'; end if;
  delete from psc.votes where code = c and slot = p_slot;
  delete from psc.judges where code = c and slot = p_slot;
  perform psc._bump(c);
end $$;

revoke all on function public.psc_create(jsonb,text,uuid), public.psc_join(text,text,uuid,text), public.psc_state(text,uuid),
  public.psc_set_setup(text,uuid,jsonb), public.psc_start(text,uuid), public.psc_vote(text,uuid,int,int[]),
  public.psc_reveal(text,uuid), public.psc_finish(text,uuid,int,boolean), public.psc_reset(text,uuid), public.psc_remove(text,uuid,int) from public;
grant execute on function public.psc_create(jsonb,text,uuid), public.psc_join(text,text,uuid,text), public.psc_state(text,uuid),
  public.psc_set_setup(text,uuid,jsonb), public.psc_start(text,uuid), public.psc_vote(text,uuid,int,int[]),
  public.psc_reveal(text,uuid), public.psc_finish(text,uuid,int,boolean), public.psc_reset(text,uuid), public.psc_remove(text,uuid,int) to anon, authenticated;
revoke all on function psc._clean_setup(jsonb), psc._rcode(), psc._lock(text) from public, anon, authenticated;
