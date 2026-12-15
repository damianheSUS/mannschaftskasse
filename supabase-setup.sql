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

-- teamtaler: "Strafe melden"-Link (optional, unabhängig vom Cloud-Sync)
-- Vornamen, Strafen und Meldungen liegen nur verschlüsselt hier. Der Schlüssel steckt im Link hinter dem #,
-- der nie an den Server geht. Mit dem Link kann man nur melden und die Meldungen des Tages sehen,
-- keine Beträge oder Kontostände. Bestätigen kann nur die Kasse (Besitzer-Schlüssel).

create table if not exists public.mk_report_link (
  id          text primary key,
  owner_hash  text not null,
  roster      text not null,
  updated_at  timestamptz not null default now()
);
create table if not exists public.mk_report (
  id          bigint generated always as identity primary key,
  link_id     text not null references public.mk_report_link(id) on delete cascade,
  data        text not null,
  undo_hash   text,
  status      text,
  created_at  timestamptz not null default now()
);
create index if not exists mk_report_link_idx on public.mk_report(link_id, id);
alter table public.mk_report_link enable row level security;
alter table public.mk_report enable row level security;
revoke all on public.mk_report_link from anon, authenticated;
revoke all on public.mk_report from anon, authenticated;

-- Kasse: Link anlegen oder Liste aktualisieren
create or replace function public.mk_rl_set(p_id text, p_owner text, p_roster text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare h text := encode(extensions.digest(p_owner, 'sha256'), 'hex'); r public.mk_report_link;
begin
  if p_id !~ '^[0-9a-f]{32}$' or length(p_owner) < 32 then raise exception 'invalid'; end if;
  if length(p_roster) > 400000 then raise exception 'too_large'; end if;
  select * into r from public.mk_report_link where id = p_id for update;
  if not found then insert into public.mk_report_link(id, owner_hash, roster) values (p_id, h, p_roster); return; end if;
  if r.owner_hash <> h then raise exception 'forbidden'; end if;
  update public.mk_report_link set roster = p_roster, updated_at = now() where id = p_id;
end $$;

-- Meldeseite: verschlüsselte Liste und Meldungen der letzten 20 Stunden
create or replace function public.mk_rl_open(p_id text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('roster', l.roster, 'reports', coalesce((
    select json_agg(json_build_object('id', m.id, 'data', m.data, 'status', m.status, 'at', m.created_at) order by m.id)
    from public.mk_report m where m.link_id = l.id and m.created_at > now() - interval '20 hours'), '[]'::json))
  from public.mk_report_link l where l.id = p_id;
$$;

-- Meldeseite: Meldung abgeben
create or replace function public.mk_rl_send(p_id text, p_data text, p_undo text)
returns bigint language plpgsql security definer set search_path = public, extensions as $$
declare n bigint;
begin
  if length(p_data) > 6000 or length(p_undo) > 100 then raise exception 'too_large'; end if;
  if not exists (select 1 from public.mk_report_link where id = p_id) then raise exception 'not_found'; end if;
  if (select count(*) from public.mk_report where link_id = p_id and created_at > now() - interval '1 hour') >= 60
     or (select count(*) from public.mk_report where link_id = p_id and status is null) >= 300 then raise exception 'too_many'; end if;
  delete from public.mk_report where link_id = p_id and created_at < now() - interval '60 days';
  insert into public.mk_report(link_id, data, undo_hash) values (p_id, p_data, encode(extensions.digest(p_undo, 'sha256'), 'hex')) returning id into n;
  return n;
end $$;

-- Meldeseite: eigene Meldung zurückziehen, solange die Kasse sie noch nicht bearbeitet hat
create or replace function public.mk_rl_undo(p_id text, p_rid bigint, p_undo text)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
begin
  delete from public.mk_report where link_id = p_id and id = p_rid and status is null
    and undo_hash = encode(extensions.digest(p_undo, 'sha256'), 'hex');
  return found;
end $$;

-- Kasse: offene Meldungen lesen
create or replace function public.mk_rl_inbox(p_id text, p_owner text)
returns table(id bigint, data text, created_at timestamptz)
language sql stable security definer set search_path = public, extensions as $$
  select m.id, m.data, m.created_at from public.mk_report m join public.mk_report_link l on l.id = m.link_id
  where l.id = p_id and l.owner_hash = encode(extensions.digest(p_owner, 'sha256'), 'hex') and m.status is null order by m.id;
$$;

-- Kasse: Meldungen als gebucht (b) oder gestrichen (x) markieren.
-- Gibt nur die zurück, die noch offen waren, damit zwei Kassenwarte nie doppelt buchen.
create or replace function public.mk_rl_done(p_id text, p_owner text, p_ids bigint[], p_status text)
returns setof bigint language sql security definer set search_path = public, extensions as $$
  update public.mk_report m set status = case when p_status = 'b' then 'b' else 'x' end
  from public.mk_report_link l
  where l.id = m.link_id and l.id = p_id and l.owner_hash = encode(extensions.digest(p_owner, 'sha256'), 'hex')
    and m.id = any(p_ids) and m.status is null
  returning m.id;
$$;

-- Kasse: Link abschalten (Liste und Meldungen werden gelöscht)
create or replace function public.mk_rl_drop(p_id text, p_owner text)
returns void language sql security definer set search_path = public, extensions as $$
  delete from public.mk_report_link where id = p_id and owner_hash = encode(extensions.digest(p_owner, 'sha256'), 'hex');
$$;

revoke all on function public.mk_rl_set(text, text, text) from public;
revoke all on function public.mk_rl_open(text) from public;
revoke all on function public.mk_rl_send(text, text, text) from public;
revoke all on function public.mk_rl_undo(text, bigint, text) from public;
revoke all on function public.mk_rl_inbox(text, text) from public;
revoke all on function public.mk_rl_done(text, text, bigint[], text) from public;
revoke all on function public.mk_rl_drop(text, text) from public;
grant execute on function public.mk_rl_set(text, text, text) to anon;
grant execute on function public.mk_rl_open(text) to anon;
grant execute on function public.mk_rl_send(text, text, text) to anon;
grant execute on function public.mk_rl_undo(text, bigint, text) to anon;
grant execute on function public.mk_rl_inbox(text, text) to anon;
grant execute on function public.mk_rl_done(text, text, bigint[], text) to anon;
grant execute on function public.mk_rl_drop(text, text) to anon;
