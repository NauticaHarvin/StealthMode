/**
 * Foreground API (Cloudflare Worker), served at foregroundagency.com/api/*
 *
 *   POST /api/audit         The free audit form on /audit/. Adds or updates
 *                           the contact in Brevo and puts them on a list by
 *                           route ("call" or "video").
 *   POST /api/cal-webhook   Cal.com booking webhook. Saves the booking time
 *                           and the five booking answers on the same contact.
 *
 * Secrets (Cloudflare > Workers > foreground-api > Settings > Variables):
 *   BREVO_API_KEY       Brevo > SMTP & API > API keys
 *   CAL_WEBHOOK_SECRET  the "Secret" you type when adding the Cal.com webhook
 * Plain variables (wrangler.toml [vars]): list IDs and allowed origins.
 */

const BREVO = "https://api.brevo.com/v3";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    const allowed = (env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
    const cors = allowed.includes(origin)
      ? { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", Vary: "Origin" }
      : {};

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (request.method !== "POST") return json({ error: "Not found" }, 404, cors);

    try {
      if (url.pathname === "/api/audit") {
        if (origin && !allowed.includes(origin)) return json({ error: "Forbidden" }, 403);
        return await handleAudit(request, env, cors);
      }
      if (url.pathname === "/api/cal-webhook") return await handleCal(request, env);
    } catch (err) {
      console.error(err);
      return json({ error: "Server error" }, 500, cors);
    }
    return json({ error: "Not found" }, 404, cors);
  },
};

/* ---------- Audit form ---------- */
async function handleAudit(request, env, cors) {
  const d = await request.json().catch(() => null);
  if (!d) return json({ error: "Bad request" }, 400, cors);
  if (d.company_url) return json({ ok: true }, 200, cors); // honeypot: pretend it worked

  const email = clean(d.email).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "Invalid email" }, 400, cors);

  // Same rule as the site: under $20K a month, or "just exploring", gets the
  // video audit instead of a call.
  const route = /under/i.test(d.revenue) || /exploring/i.test(d.timeline) ? "video" : "call";
  const phone = usPhone(d.phone);
  const optIn = d.smsOptIn === true;

  const attributes = {
    FIRSTNAME: clean(d.firstName),
    LASTNAME: clean(d.lastName),
    PRACTICE: clean(d.practice),
    WEBSITE: clean(d.website),
    CITY: clean(d.city),
    STATE: clean(d.state),
    ROLE: clean(d.role),
    REVENUE: clean(d.revenue),
    TIMELINE: clean(d.timeline),
    PHONE: phone || clean(d.phone),
    SMS_OPT_IN: optIn ? "Yes" : "No",
    AUDIT_ROUTE: route,
    AUDIT_REQUESTED: today(),
    LEAD_SOURCE: "Website audit form",
  };
  // Brevo's SMS field is what its texts go to, so only fill it for people who
  // ticked the opt-in box.
  if (optIn && phone) attributes.SMS = phone;

  const listIds = [env.LIST_ALL, route === "video" ? env.LIST_VIDEO : env.LIST_CALL]
    .map(Number).filter(Boolean);

  await upsertContact(env, email, attributes, listIds);
  return json({ ok: true, route }, 200, cors);
}

/* ---------- Cal.com webhook ---------- */
async function handleCal(request, env) {
  const raw = await request.text();
  if (env.CAL_WEBHOOK_SECRET) {
    const sig = request.headers.get("X-Cal-Signature-256") || "";
    const expected = await hmacHex(env.CAL_WEBHOOK_SECRET, raw);
    if (!timingSafeEqual(sig, expected)) return json({ error: "Bad signature" }, 401);
  }
  const body = JSON.parse(raw || "{}");
  const event = body.triggerEvent;
  const p = body.payload || {};
  if (!p.attendees?.length) return json({ ok: true, skipped: event }); // e.g. Cal.com's "ping" test

  const attendee = p.attendees[0];
  const email = clean(attendee.email).toLowerCase();
  if (!email) return json({ ok: true, skipped: "no email" });

  const r = p.responses || {};
  const answer = (...keys) => {
    for (const k of keys) {
      const v = r[k];
      if (v == null) continue;
      const val = typeof v === "object" && "value" in v ? v.value : v;
      if (val !== "" && val != null) return Array.isArray(val) ? val.join(", ") : String(val);
    }
    return undefined;
  };

  const status = { BOOKING_CREATED: "Booked", BOOKING_RESCHEDULED: "Rescheduled", BOOKING_CANCELLED: "Cancelled" }[event] || event;
  const attributes = {
    CALL_STATUS: status,
    CALL_AT: p.startTime || undefined,
    BOOKING_BLOCKER: answer("blocker"),
    NEW_CLIENTS_LAST_MONTH: answer("new-clients"),
    EXTRA_CAPACITY: answer("capacity"),
    TARGET_TREATMENT: answer("treatment"),
    YEARS_OPEN: answer("years-open"),
  };
  // People who booked straight from Cal.com (not through the site form)
  // still get a contact, with their name split from the booking.
  const [first, ...rest] = clean(attendee.name).split(" ");
  attributes.FIRSTNAME = first || undefined;
  attributes.LASTNAME = rest.join(" ") || undefined;
  attributes.LEAD_SOURCE = undefined;

  const listIds = event === "BOOKING_CANCELLED" ? [] : [env.LIST_CALL].map(Number).filter(Boolean);
  await upsertContact(env, email, attributes, listIds, { keepNames: true });
  return json({ ok: true });
}

/* ---------- Brevo ---------- */
async function upsertContact(env, email, attributes, listIds, { keepNames = false } = {}) {
  for (const k of Object.keys(attributes)) if (attributes[k] === undefined || attributes[k] === "") delete attributes[k];

  // From the Cal.com webhook, don't overwrite names the form already saved.
  if (keepNames) {
    const existing = await brevo(env, "GET", `/contacts/${encodeURIComponent(email)}`);
    if (existing.ok) {
      const cur = (await existing.json()).attributes || {};
      if (cur.FIRSTNAME) delete attributes.FIRSTNAME;
      if (cur.LASTNAME) delete attributes.LASTNAME;
    } else {
      attributes.LEAD_SOURCE = "Cal.com booking";
    }
  }

  const body = { email, attributes, updateEnabled: true };
  if (listIds.length) body.listIds = listIds;
  let res = await brevo(env, "POST", "/contacts", body);

  // Brevo refuses a phone number that's already on another contact.
  // Save everything else rather than lose the lead.
  if (!res.ok && attributes.SMS) {
    const text = await res.text();
    if (/sms|phone|duplicate/i.test(text)) {
      delete body.attributes.SMS;
      res = await brevo(env, "POST", "/contacts", body);
    } else {
      throw new Error(`Brevo ${res.status}: ${text}`);
    }
  }
  if (!res.ok) throw new Error(`Brevo ${res.status}: ${await res.text()}`);
}

function brevo(env, method, path, body) {
  return fetch(BREVO + path, {
    method,
    headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json", Accept: "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
}

/* ---------- Helpers ---------- */
const clean = (v) => String(v ?? "").trim().slice(0, 500);
const today = () => new Date().toISOString().slice(0, 10);

function usPhone(v) {
  const digits = String(v ?? "").replace(/\D/g, "");
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  return "";
}

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", ...headers } });
}

async function hmacHex(secret, message) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return out === 0;
}
