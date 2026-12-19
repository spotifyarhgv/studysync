-- Optional: enable pg_cron, pg_net and Vault first. Create Vault secrets
-- study_origin (https://your-app.vercel.app without a trailing slash) and
-- study_cron (the same random value as the server-side CRON_SECRET).
select cron.schedule('studysync-reminders','* * * * *',$job$
 select net.http_get(
 url := (select decrypted_secret from vault.decrypted_secrets where name='study_origin') || '/api/cron',
 headers := jsonb_build_object('Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='study_cron')),
 timeout_milliseconds := 15000);
$job$);
