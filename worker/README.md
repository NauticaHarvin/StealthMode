# Foreground API (Cloudflare Worker)

Saves free-audit requests and Cal.com bookings to Brevo.

| Route | What calls it | What it does |
|---|---|---|
| `POST /api/audit` | The form on `/audit/` | Adds or updates the contact in Brevo, adds them to "Audit requests (all)" plus "Audit: booked a call" or "Audit: video audit" |
| `POST /api/cal-webhook` | Cal.com webhook | Saves booking time, status and the 5 booking answers on the same contact |

Routing rule (same on the site and here): monthly revenue "Under $20K" **or** timeline "Just exploring" goes to the video audit. Everyone else books a call.

Texts: Brevo's `SMS` field is only filled for people who tick the opt-in box. `PHONE` always holds the number. Only send texts to contacts with `SMS_OPT_IN = Yes`.

## One-time setup

### 1. Brevo fields and lists
```bash
BREVO_API_KEY=xkeysib-... node scripts/brevo-setup.mjs
```
Copy the three list IDs it prints into `wrangler.toml` under `[vars]`.

### 2. Deploy the Worker
From this folder:
```bash
npx wrangler login
npx wrangler secret put BREVO_API_KEY        # paste the Brevo key
npx wrangler secret put CAL_WEBHOOK_SECRET   # make up a long random string
npx wrangler deploy
```
The route `foregroundagency.com/api/*` only works when the domain's DNS record has the orange cloud (proxied) on in Cloudflare.

No terminal? In the Cloudflare dashboard: **Workers & Pages > Create > Worker**, name it `foreground-api`, paste `src/index.js`, deploy. Then in the Worker's **Settings**: add the two secrets and the `ALLOWED_ORIGINS`, `LIST_ALL`, `LIST_CALL`, `LIST_VIDEO` variables, and under **Domains & Routes** add `foregroundagency.com/api/*`.

### 3. Cal.com
**Settings > Developer > Webhooks > New**
- Subscriber URL: `https://foregroundagency.com/api/cal-webhook`
- Events: Booking created, Booking rescheduled, Booking cancelled
- Secret: the same string you used for `CAL_WEBHOOK_SECRET`

**Event type > Advanced > Booking questions.** The Worker reads them by identifier, so set these exactly:

| Question | Identifier |
|---|---|
| What's the biggest thing holding back bookings right now? (required) | `blocker` |
| How many more clients a month could you take on? | `capacity` |
| New clients last month (0–10 / 11–25 / 26–50 / 50+) | `new-clients` |
| Which treatment do you want more bookings for? | `treatment` |
| Years in operation (optional) | `years-open` |

### 4. Test
Submit the form on `/audit/` once each way (a call route and a video route) and check that both contacts show up in Brevo on the right lists.
