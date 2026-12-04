-- Mannschaftskasse: Push-Benachrichtigungen (optional, einmalig im Supabase "SQL Editor" ausführen)
-- Die App legt die nächsten Erinnerungen (Zeitpunkt, Titel, Text) ab, eine Edge Function verschickt sie.
-- Kassendaten werden nicht übertragen. Kein direkter Tabellenzugriff, nur über die Funktionen unten.
-- Danach: Edge Function "mk-push-send" (Ordner supabase/functions) ohne JWT-Prüfung deployen,
-- den privaten VAPID-Schlüssel als Vault-Secret "mk_vapid_private" (JWK als Text) anlegen
-- und den Zeitplan am Ende dieses Skripts mit der eigenen Projekt-URL anpassen.

create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_cron;
create extension if not exists pg_net;

create table if not exists public.mk_push_subs (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.mk_push_queue (
  id bigserial primary key,
  sub_id uuid not null references public.mk_push_subs(id) on delete cascade,
  send_at timestamptz not null,
  title text not null,
  body text not null default '',
  url text not null default './',
  tag text not null default '',
  sent_at timestamptz
);
create index if not exists mk_push_queue_due on public.mk_push_queue (send_at) where sent_at is null;
create index if not exists mk_push_queue_sub on public.mk_push_queue (sub_id);
alter table public.mk_push_subs enable row level security;
alter table public.mk_push_queue enable row level security;
revoke all on public.mk_push_subs, public.mk_push_queue from anon, authenticated;

-- Gerät anmelden und seine kommenden Erinnerungen ersetzen (nur mit dem geheimen Token des Geräts)
create or replace function public.mk_push_sync(p_token text, p_endpoint text, p_p256dh text, p_auth text, p_items jsonb)
returns integer language plpgsql security definer set search_path = public, extensions as $$
declare h text := encode(extensions.digest(p_token, 'sha256'), 'hex'); sid uuid; n integer;
begin
  if length(p_token) < 32 or p_endpoint !~ '^https://' or length(p_endpoint) > 1000 or length(p_p256dh) > 200 or length(p_auth) > 100 then raise exception 'invalid'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 300 then raise exception 'too_many'; end if;
  insert into mk_push_subs(token_hash, endpoint, p256dh, auth) values (h, p_endpoint, p_p256dh, p_auth)
    on conflict (token_hash) do update set endpoint = excluded.endpoint, p256dh = excluded.p256dh, auth = excluded.auth, updated_at = now()
    returning id into sid;
  delete from mk_push_queue where sub_id = sid and sent_at is null;
  insert into mk_push_queue(sub_id, send_at, title, body, url, tag)
    select sid, (i->>'at')::timestamptz, left(coalesce(i->>'title',''),120), left(coalesce(i->>'body',''),400), left(coalesce(i->>'url','./'),200), left(coalesce(i->>'tag',''),60)
    from jsonb_array_elements(p_items) i
    where (i->>'at')::timestamptz between now() - interval '1 hour' and now() + interval '400 days' and coalesce(i->>'title','') <> '';
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function public.mk_push_off(p_token text)
returns void language sql security definer set search_path = public, extensions as $$
  delete from public.mk_push_subs where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');
$$;

-- Nur für die Versand-Funktion (service_role)
create or replace function public.mk_push_claim(p_limit integer default 200)
returns table(id bigint, sub_id uuid, endpoint text, p256dh text, auth text, title text, body text, url text, tag text)
language plpgsql security definer set search_path = public as $$
begin
  delete from mk_push_queue where sent_at < now() - interval '30 days';
  update mk_push_queue set sent_at = now() where sent_at is null and send_at < now() - interval '1 day';
  return query
  with due as (select q.id from mk_push_queue q where q.sent_at is null and q.send_at <= now() order by q.send_at limit p_limit for update skip locked),
  upd as (update mk_push_queue q set sent_at = now() from due where q.id = due.id returning q.*)
  select upd.id, upd.sub_id, s.endpoint, s.p256dh, s.auth, upd.title, upd.body, upd.url, upd.tag from upd join mk_push_subs s on s.id = upd.sub_id;
end $$;

create or replace function public.mk_push_gone(p_ids uuid[])
returns void language sql security definer set search_path = public as $$
  delete from public.mk_push_subs where id = any(p_ids);
$$;

create or replace function public.mk_push_vapid()
returns text language sql security definer set search_path = public, vault as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'mk_vapid_private' limit 1;
$$;

revoke all on function public.mk_push_sync(text, text, text, text, jsonb) from public;
revoke all on function public.mk_push_off(text) from public;
revoke all on function public.mk_push_claim(integer) from public;
revoke all on function public.mk_push_gone(uuid[]) from public;
revoke all on function public.mk_push_vapid() from public;
grant execute on function public.mk_push_sync(text, text, text, text, jsonb) to anon;
grant execute on function public.mk_push_off(text) to anon;
grant execute on function public.mk_push_claim(integer) to service_role;
grant execute on function public.mk_push_gone(uuid[]) to service_role;
grant execute on function public.mk_push_vapid() to service_role;

-- Alle 5 Minuten fällige Erinnerungen verschicken (Projekt-URL anpassen)
select cron.schedule('mk-push-send', '*/5 * * * *', $cron$
  select net.http_post(url := 'https://hhnlnnmwqntmaflanyle.supabase.co/functions/v1/mk-push-send', headers := '{"Content-Type":"application/json"}'::jsonb, body := '{}'::jsonb);
$cron$);
