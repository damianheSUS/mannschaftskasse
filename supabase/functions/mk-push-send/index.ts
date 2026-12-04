// Mannschaftskasse: verschickt fällige Erinnerungen als Web-Push.
// Wird alle 5 Minuten per pg_cron aufgerufen. Mehrfaches Aufrufen schadet nicht:
// Jede Erinnerung wird beim Abholen sofort als versendet markiert.
import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import { buildPushHTTPRequest } from "npm:@pushforge/builder@2.0.5";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const CONTACT = "https://damianhesus.github.io/mannschaftskasse/";

Deno.serve(async () => {
  const { data: jwk, error: e1 } = await sb.rpc("mk_push_vapid");
  if (e1 || !jwk) return Response.json({ error: "vapid_missing" }, { status: 500 });
  const privateJWK = JSON.parse(jwk);
  const { data: due, error: e2 } = await sb.rpc("mk_push_claim", { p_limit: 200 });
  if (e2) return Response.json({ error: e2.message }, { status: 500 });
  let ok = 0, fail = 0;
  const gone = new Set<string>();
  for (const d of due ?? []) {
    try {
      const req = await buildPushHTTPRequest({
        privateJWK,
        subscription: { endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } },
        message: {
          payload: { title: d.title, body: d.body, url: d.url, tag: d.tag },
          adminContact: CONTACT,
          options: { ttl: 86400, urgency: "normal" },
        },
      });
      const r = await fetch(req.endpoint, { method: "POST", headers: req.headers, body: req.body });
      if (r.ok) ok++;
      else { fail++; if (r.status === 404 || r.status === 410) gone.add(d.sub_id); }
    } catch (_) { fail++; }
  }
  if (gone.size) await sb.rpc("mk_push_gone", { p_ids: [...gone] });
  return Response.json({ ok, fail, gone: gone.size });
});
