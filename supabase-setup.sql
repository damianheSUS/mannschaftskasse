-- Mannschaftskasse: Cloud-Synchronisation (einmalig im Supabase "SQL Editor" ausführen)
-- Die Kassendaten werden auf dem Handy verschlüsselt, bevor sie hochgeladen werden.
-- In der Datenbank liegt nur unlesbarer Text. Ohne den Sync-Code kann niemand etwas lesen oder ändern.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.mk_sync (
  id          text primary key,
  token_hash  text not null,
  data        text not null,
  version     bigint not null default 1,
  updated_at  timestamptz not null default now()
);

-- Kein direkter Zugriff auf die Tabelle, nur über die beiden Funktionen unten.
alter table public.mk_sync enable row level security;
revoke all on public.mk_sync from anon, authenticated;

create or replace function public.mk_pull(p_id text, p_token text)
returns table(data text, version bigint)
language sql security definer set search_path = public, extensions as $$
  select s.data, s.version from public.mk_sync s
  where s.id = p_id and s.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');
$$;

create or replace function public.mk_push(p_id text, p_token text, p_data text, p_expected bigint)
returns bigint
language plpgsql security definer set search_path = public, extensions as $$
declare r public.mk_sync; h text := encode(extensions.digest(p_token, 'sha256'), 'hex');
begin
  if length(p_data) > 5000000 then raise exception 'too_large'; end if;
  select * into r from public.mk_sync where id = p_id for update;
  if not found then
    if p_expected <> 0 then raise exception 'not_found'; end if;
    insert into public.mk_sync(id, token_hash, data, version) values (p_id, h, p_data, 1);
    return 1;
  end if;
  if r.token_hash <> h then raise exception 'forbidden'; end if;
  if r.version <> p_expected then raise exception 'conflict:%', r.version; end if;
  update public.mk_sync set data = p_data, version = r.version + 1, updated_at = now() where id = p_id;
  return r.version + 1;
end $$;

revoke all on function public.mk_pull(text, text) from public;
revoke all on function public.mk_push(text, text, text, bigint) from public;
grant execute on function public.mk_pull(text, text) to anon;
grant execute on function public.mk_push(text, text, text, bigint) to anon;
