-- Pulizia automatica delle stanze: il 1 e il 15 di ogni mese alle 04:17 UTC si cancellano quelle senza attività da più di 72 ore
-- (giudici e voti seguono a cascata). Richiede l'estensione pg_cron (già attiva nel progetto).
-- In più psc_create, a ogni nuova stanza, elimina quelle ferme da più di 72 ore prima del controllo sul tetto di 2000 stanze.
-- Applicato al database come job «psc-pulizia-quindicinale» (sostituisce «psc-pulizia-stanze» e «psc-pulizia-mensile», rimossi).
-- Per rimuoverlo: select cron.unschedule('psc-pulizia-quindicinale');
select cron.schedule('psc-pulizia-quindicinale', '17 4 1,15 * *', $$delete from psc.rooms where updated_at < now() - interval '72 hours'$$);

-- Chiusura manuale: l'organizzatore elimina la stanza per tutti (giudici e voti a cascata). Gli altri telefoni vengono avvisati.
create or replace function public.psc_close(p_code text, p_token uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare c text := upper(btrim(coalesce(p_code,''))); r int;
begin
  perform psc._lock(c);
  if psc._me(c, p_token) <> 0 then raise exception 'solo_organizzatore'; end if;
  select rev + 1 into r from psc.rooms where code = c;
  delete from psc.rooms where code = c;
  perform psc._notify(c, r);
end $$;
revoke all on function public.psc_close(text, uuid) from public;
grant execute on function public.psc_close(text, uuid) to anon, authenticated;
