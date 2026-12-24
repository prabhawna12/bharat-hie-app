// Bharat HIE — MFine "Online Consultation Deep Integration" proxy.
// Keeps the MFine credentials server-side (NEVER in the public portal). The
// portal calls this with { op, body?, id? }; we add the auth headers and
// forward to MFine, returning the JSON response.
//
// Secrets (set with `supabase secrets set ...`, NEVER hard-coded):
//   MFINE_CLIENT_ID   — MFine client_id header value
//   MFINE_SECRET_KEY  — MFine secret_key header value (secret)
//   MFINE_BASE_URL    — optional; defaults to the QA base URL below
//
// verify_jwt stays ON, so only signed-in portal users can call it.
//
// Deploy:  supabase functions deploy mfine --project-ref hphkkxfjsyujffkibkiu
// Invoke:  sb.functions.invoke("mfine", { body: { op: "specializations" } })
//          sb.functions.invoke("mfine", { body: { op: "createCase", body: {...} } })

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const CLIENT_ID = Deno.env.get("MFINE_CLIENT_ID") ?? "";
const SECRET_KEY = Deno.env.get("MFINE_SECRET_KEY") ?? "";
const BASE = (Deno.env.get("MFINE_BASE_URL") ?? "https://qa.api.mfine.co/api/v1/consult").replace(/\/+$/, "");

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// Allow-list: op -> { method, path }. `path` may use {id} from payload.id.
// Keeping an allow-list (vs. free-form URLs) blocks SSRF / abuse of the proxy.
type Route = { method: "GET" | "POST"; path: string; body?: boolean };
function route(op: string, id: string): Route | null {
  const q = encodeURIComponent(id || "");
  switch (op) {
    case "specializations": return { method: "GET", path: "/specializations" };
    case "symptoms": return { method: "GET", path: "/symptoms" };
    case "doctorFilters": return { method: "GET", path: "/doctors/filters" };
    case "sortOptions": return { method: "GET", path: "/doctors/sortOptions" };
    case "doctors": return { method: "POST", path: "/doctors", body: true };
    case "doctorDetails": return { method: "GET", path: `/doctors/${q}/details` };
    case "createCase": return { method: "POST", path: "/createCase", body: true };
    case "processCart": return { method: "POST", path: "/processCart", body: true };
    case "caseDetails": return { method: "GET", path: `/caseDetails/${q}` };
    case "login": return { method: "POST", path: "/login", body: true };
    case "userCases": return { method: "POST", path: "/userCases", body: true };
    case "slots": return { method: "POST", path: "/slots", body: true };
    case "reschedule": return { method: "POST", path: "/reschedule", body: true };
    case "cancellationReasons": return { method: "GET", path: "/cancellationReasons" };
    case "cancelAppointment": return { method: "POST", path: "/cancelAppointment", body: true };
    default: return null;
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });

  if (!CLIENT_ID || !SECRET_KEY) {
    return json({ error: "MFine is not configured yet. Set MFINE_CLIENT_ID, MFINE_SECRET_KEY (and optionally MFINE_BASE_URL) secrets." }, 500);
  }

  let payload: { op?: string; id?: string; body?: unknown };
  try { payload = await req.json(); } catch { return json({ error: "Invalid JSON body." }, 400); }

  const op = String(payload.op ?? "");
  const r = route(op, String(payload.id ?? ""));
  if (!r) return json({ error: "Unknown or unsupported op: " + op }, 400);

  const init: RequestInit = {
    method: r.method,
    headers: { "Content-Type": "application/json", "client_id": CLIENT_ID, "secret_key": SECRET_KEY },
  };
  if (r.body) init.body = JSON.stringify(payload.body ?? {});

  try {
    const resp = await fetch(BASE + r.path, init);
    const text = await resp.text();
    let data: unknown;
    try { data = JSON.parse(text); } catch { data = { raw: text }; }
    // Always 200 to the portal; the real upstream status is in `status`.
    return json({ ok: resp.ok, status: resp.status, data }, 200);
  } catch (e) {
    return json({ error: "Upstream request failed: " + String((e as Error)?.message ?? e) }, 502);
  }
});

function json(obj: unknown, status = 200): Response {
  return new Response(JSON.stringify(obj), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}
