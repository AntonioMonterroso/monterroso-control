-- Programa los recordatorios de mensualidades. Córrelo en el SQL Editor DESPUÉS de subir la función
-- `recordar-mensualidades` y de poner sus secretos (ver supabase/functions/recordar-mensualidades/LEEME.md).
-- Antes de correrlo cambia PEGA_AQUI_RECORDATORIO_SECRETO por el mismo valor del secreto RECORDATORIO_SECRETO.
-- No guardes este archivo con el secreto puesto. Se puede volver a correr sin dañar nada.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- El secreto queda en el Vault de Supabase, no en el texto del trabajo programado.
delete from vault.secrets where name = 'recordatorio_secreto';
select vault.create_secret('PEGA_AQUI_RECORDATORIO_SECRETO', 'recordatorio_secreto', 'Llave para que pg_cron llame a recordar-mensualidades');

-- Cada hora, al minuto 5. La función decide si hoy toca (los días y la hora que elegiste en Control)
-- y manda una sola vez por día.
select cron.unschedule(jobid) from cron.job where jobname = 'recordar-mensualidades';
select cron.schedule(
  'recordar-mensualidades',
  '5 * * * *',
  $$
  select net.http_post(
    url := 'https://mrujxfkrvzfotvxgfadg.supabase.co/functions/v1/recordar-mensualidades',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-recordatorio-secreto', (select decrypted_secret from vault.decrypted_secrets where name = 'recordatorio_secreto')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
  $$
);

-- Para revisar que corre: select * from cron.job_run_details where jobid = (select jobid from cron.job where jobname = 'recordar-mensualidades') order by start_time desc limit 5;
-- Y la respuesta de la función: select status_code, content from net._http_response order by created desc limit 5;
