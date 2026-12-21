-- Pulizia automatica delle stanze: ogni giorno alle 04:17 UTC, si cancellano quelle senza attività da più di 48 ore
-- (giudici e voti seguono a cascata). Richiede l'estensione pg_cron (già attiva nel progetto).
-- Applicato al database come job «psc-pulizia-stanze». Per rimuoverlo: select cron.unschedule('psc-pulizia-stanze');
select cron.schedule('psc-pulizia-stanze', '17 4 * * *', $$delete from psc.rooms where updated_at < now() - interval '48 hours'$$);
