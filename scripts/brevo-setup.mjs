/**
 * One-time Brevo setup for the audit flow. Safe to run again: it skips
 * anything that already exists.
 *
 *   BREVO_API_KEY=xkeysib-... node scripts/brevo-setup.mjs
 *
 * Creates the contact fields the Worker writes to, plus three lists in a
 * "Foreground" folder, and prints the list IDs for worker/wrangler.toml.
 */
const KEY = process.env.BREVO_API_KEY;
if (!KEY) { console.error("Set BREVO_API_KEY first."); process.exit(1); }
const API = "https://api.brevo.com/v3";
const call = async (method, path, body) => {
  const res = await fetch(API + path, {
    method,
    headers: { "api-key": KEY, "Content-Type": "application/json", Accept: "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { ok: res.ok, status: res.status, data: text ? JSON.parse(text) : {} };
};

const FIELDS = {
  PRACTICE: "text", WEBSITE: "text", CITY: "text", STATE: "text", ROLE: "text",
  REVENUE: "text", TIMELINE: "text", PHONE: "text", SMS_OPT_IN: "boolean",
  AUDIT_ROUTE: "text", AUDIT_REQUESTED: "date", LEAD_SOURCE: "text",
  CALL_STATUS: "text", CALL_AT: "text", BOOKING_BLOCKER: "text",
  NEW_CLIENTS_LAST_MONTH: "text", EXTRA_CAPACITY: "text", TARGET_TREATMENT: "text", YEARS_OPEN: "text",
};
const LISTS = {
  LIST_ALL: "Audit requests (all)",
  LIST_CALL: "Audit: booked a call",
  LIST_VIDEO: "Audit: video audit",
};

const attrs = await call("GET", "/contacts/attributes");
if (!attrs.ok) { console.error("Brevo refused the key:", attrs.status, attrs.data); process.exit(1); }
const have = new Set(attrs.data.attributes.map((a) => a.name));
for (const [name, type] of Object.entries(FIELDS)) {
  if (have.has(name)) { console.log(`field ${name}: already there`); continue; }
  const r = await call("POST", `/contacts/attributes/normal/${name}`, { type });
  console.log(`field ${name}: ${r.ok ? "created" : `FAILED ${r.status} ${JSON.stringify(r.data)}`}`);
}

const folders = await call("GET", "/contacts/folders?limit=50");
let folder = folders.data.folders?.find((f) => f.name === "Foreground");
if (!folder) folder = (await call("POST", "/contacts/folders", { name: "Foreground" })).data;

const lists = await call("GET", "/contacts/lists?limit=50");
const out = {};
for (const [key, name] of Object.entries(LISTS)) {
  let list = lists.data.lists?.find((l) => l.name === name);
  if (!list) list = (await call("POST", "/contacts/lists", { name, folderId: folder.id })).data;
  out[key] = list.id;
  console.log(`list "${name}": id ${list.id}`);
}
console.log("\nPut these in worker/wrangler.toml [vars]:");
for (const [k, v] of Object.entries(out)) console.log(`${k} = "${v}"`);
