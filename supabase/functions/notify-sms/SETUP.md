# Twilio SMS / Call setup for Bharat HIE

The portal (BPO dashboard) sends red-alert **SMS** and **voice calls** through the
Supabase edge function `notify-sms`, which keeps your Twilio secrets server-side.
You never put Twilio credentials in the portal — only in Supabase secrets.

Project ref: `hphkkxfjsyujffkibkiu`

---

## 1. Create a Twilio account (you do this)
1. Sign up at https://www.twilio.com/try-twilio
2. From the Twilio Console copy:
   - **Account SID** (starts with `AC...`)
   - **Auth Token** (click to reveal — keep it secret)
3. Get a phone number that can send **SMS** (and, for calls, **Voice**):
   - Console → Phone Numbers → Buy a number (a US number works for testing).
   - Note it in E.164 form, e.g. `+12025550123`.

> Trial accounts can only send to **verified** numbers and SMS carries a trial prefix.
> To send to any Indian number you upgrade the account and (for India) complete
> the regulatory/sender registration Twilio asks for.

## 2. Install the Supabase CLI (one time)
```
brew install supabase/tap/supabase
supabase login
```

## 3. Deploy the function
From the `bharat-hie-app` folder (where `supabase/functions/notify-sms/` lives):
```
supabase functions deploy notify-sms --project-ref hphkkxfjsyujffkibkiu
```

## 4. Set your Twilio secrets (these never leave Supabase)
```
supabase secrets set \
  TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx \
  TWILIO_AUTH_TOKEN=your_auth_token_here \
  TWILIO_FROM=+12025550123 \
  --project-ref hphkkxfjsyujffkibkiu
```
(You can also set these in the Dashboard: Project → Edge Functions → notify-sms → Secrets.)

## 5. Done
Open the portal → log in as **BPO / KPO** → a red-alert referral card now has
**📩 Send SMS** and **📞 Call** buttons. They call `notify-sms`, which uses your
Twilio secrets to reach the patient. Before step 4 the buttons return a clear
"Twilio is not configured yet" message instead of failing silently.

---

## Dashboard-only alternative (no CLI)
Supabase Dashboard → **Edge Functions** → **Deploy a new function** → name it
`notify-sms` → paste the contents of `index.ts` → Deploy. Then add the three
secrets under that function's **Secrets** tab.

## Optional: auto-send on every red alert
Instead of (or in addition to) the manual buttons, you can fire the SMS
automatically whenever a red-alert `referrals` row is created:
Dashboard → **Database → Webhooks → Create** → table `referrals`, event `INSERT`,
type **Supabase Edge Function**, pick `notify-sms`. (You'd then extend the function
to read the row and look up the patient's phone — tell me and I'll wire that.)

## Cost / safety notes
- Each SMS/call costs Twilio money per message/minute — the manual buttons keep you
  in control of when something is sent.
- `verify_jwt` stays on, so only signed-in portal users can trigger the function.
- The `service_role` key and DB password are never used here.
