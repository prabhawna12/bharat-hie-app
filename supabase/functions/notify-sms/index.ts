// Bharat HIE — Twilio SMS / Voice-call Edge Function
// Sends an SMS, or places a voice call that reads the message aloud, via Twilio.
// Secrets (set with `supabase secrets set ...`, NEVER hard-coded):
//   TWILIO_ACCOUNT_SID  — Twilio Account SID (starts "AC...")
//   TWILIO_AUTH_TOKEN   — Twilio Auth Token (secret)
//   TWILIO_FROM         — your SMS/voice-capable Twilio number, E.164 e.g. +12025550123
//
// The function requires a valid Supabase JWT (verify_jwt stays on), so only
// signed-in portal users (BPO / PHC / ASHA / etc.) can trigger it.
//
// Deploy:  supabase functions deploy notify-sms --project-ref hphkkxfjsyujffkibkiu
// Invoke (from the portal):  sb.functions.invoke("notify-sms", { body: { to, message, mode } })
//   to      — recipient phone (10-digit Indian or E.164; normalised to +91 if bare)
//   message — text to send / speak
//   mode    — "sms" (default) or "call"

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const SID = Deno.env.get("TWILIO_ACCOUNT_SID") ?? "";
const TOKEN = Deno.env.get("TWILIO_AUTH_TOKEN") ?? "";
const FROM = Deno.env.get("TWILIO_FROM") ?? "";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });

  if (!SID || !TOKEN || !FROM) {
    return json({ error: "Twilio is not configured yet. Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_FROM secrets." }, 500);
  }

  let payload: { to?: string; message?: string; mode?: string };
  try { payload = await req.json(); } catch { return json({ error: "Invalid JSON body." }, 400); }

  const to = normalise(payload.to ?? "");
  const message = (payload.message ?? "").trim();
  const mode = payload.mode === "call" ? "call" : "sms";
  if (!to) return json({ error: "A valid recipient phone number is required." }, 400);
  if (!message) return json({ error: "A message is required." }, 400);

  const auth = "Basic " + btoa(`${SID}:${TOKEN}`);
  try {
    if (mode === "call") {
      const twiml = `<Response><Say voice="alice" language="en-IN">${escapeXml(message)}</Say></Response>`;
      const r = await twilio("Calls", new URLSearchParams({ To: to, From: FROM, Twiml: twiml }), auth);
      if (r.error) return json({ error: r.error }, 400);
      return json({ ok: true, mode, sid: r.sid });
    }
    const r = await twilio("Messages", new URLSearchParams({ To: to, From: FROM, Body: message }), auth);
    if (r.error) return json({ error: r.error }, 400);
    return json({ ok: true, mode, sid: r.sid });
  } catch (e) {
    return json({ error: String((e as Error)?.message ?? e) }, 500);
  }
});

async function twilio(resource: string, body: URLSearchParams, auth: string) {
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${SID}/${resource}.json`, {
    method: "POST",
    headers: { "Authorization": auth, "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return { error: data?.message ?? `Twilio error ${res.status}` };
  return { sid: data?.sid as string };
}

// Bare 10-digit -> +91; leading 0 -> +91; already-+ kept; else prefix +.
function normalise(raw: string): string {
  let p = String(raw).replace(/[^\d+]/g, "");
  if (!p) return "";
  if (p.startsWith("+")) return p;
  if (p.startsWith("0")) p = p.slice(1);
  if (p.length === 10) return "+91" + p;
  if (p.length === 12 && p.startsWith("91")) return "+" + p;
  return "+" + p;
}

function escapeXml(s: string): string {
  return String(s).replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" }[c]!));
}

function json(obj: unknown, status = 200): Response {
  return new Response(JSON.stringify(obj), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}
