/**
 * Free audit request flow.
 *
 *   /audit/        the form. Saves the lead to Brevo (through the Cloudflare
 *                  Worker at data-endpoint), then routes:
 *                    "Under $20K" revenue or "Just exploring"  -> /audit/video/
 *                    everyone else                             -> /audit/book/
 *   /audit/book/   Cal.com calendar built into the page, name + email prefilled.
 *   /audit/video/  "Your video audit is on the way" thank-you.
 *
 * The answers ride along in sessionStorage so the next page can greet people
 * by name. Nothing sensitive is kept there, and it clears when the tab closes.
 */
import { loadCal, NS, CAL_LINK, siteTheme } from "./booking.js";

const KEY = "fg-audit";
const CONTACT_EMAIL = "hello@foregroundagency.com";

const saved = () => {
  try { return JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch { return {}; }
};

/* ---------- Form ---------- */
function initAuditForm() {
  const form = document.querySelector("form[data-audit-form]");
  if (!form) return;
  const status = form.querySelector(".form__status");
  const button = form.querySelector('button[type="submit"]');
  const root = document.documentElement.dataset.root || "../";

  // The button says where it leads: video audit for Under $20K or Just exploring
  const label = form.querySelector("[data-submit-label]");
  const videoPicked = () => [...form.querySelectorAll("input[data-video]")].some((i) => i.checked);
  const updateLabel = () => {
    if (label) label.textContent = videoPicked() ? "Get my free video audit" : "Continue to pick a time";
  };
  form.addEventListener("change", updateLabel);
  updateLabel();

  const fieldOf = (el) => el.closest(".f");
  const clearError = (f) => {
    f.classList.remove("is-invalid");
    f.querySelector(".f__err")?.remove();
  };
  const showError = (f, msg) => {
    if (f.classList.contains("is-invalid")) return;
    f.classList.add("is-invalid");
    const p = document.createElement("span");
    p.className = "f__err";
    p.textContent = msg;
    f.appendChild(p);
  };
  form.addEventListener("input", (e) => { const f = fieldOf(e.target); if (f) clearError(f); });
  form.addEventListener("change", (e) => { const f = fieldOf(e.target); if (f) clearError(f); });

  function validate() {
    let first = null;
    form.querySelectorAll(".f").forEach(clearError);
    const checked = new Set();
    form.querySelectorAll("[required]").forEach((el) => {
      const f = fieldOf(el);
      if (!f) return;
      let bad = false;
      let msg = "Please fill this in.";
      if (el.type === "radio") {
        if (checked.has(el.name)) return;
        checked.add(el.name);
        bad = !form.querySelector(`input[name="${el.name}"]:checked`);
        msg = "Please pick one.";
      } else if (el.tagName === "SELECT") {
        bad = !el.value;
        msg = "Please pick your state.";
      } else if (el.type === "email") {
        bad = !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.value.trim());
        msg = "Please enter a valid email.";
      } else if (el.type === "tel") {
        bad = el.value.replace(/\D/g, "").length < 10;
        msg = "Please enter a 10-digit phone number.";
      } else {
        bad = !el.value.trim();
      }
      if (bad) {
        showError(f, msg);
        first = first || el;
      }
    });
    if (first) first.focus({ preventScroll: false });
    return !first;
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (form.querySelector(".hp input")?.value) return; // bot trap
    if (!validate()) {
      status.textContent = "A few answers are missing. They're marked above.";
      status.dataset.state = "error";
      return;
    }

    const data = Object.fromEntries(new FormData(form));
    data.smsOptIn = data.smsOptIn === "yes";
    const toVideo = videoPicked();
    data.route = toVideo ? "video" : "call";
    data.page = location.href;

    sessionStorage.setItem(KEY, JSON.stringify({
      firstName: data.firstName.trim(),
      lastName: data.lastName.trim(),
      email: data.email.trim(),
      practice: data.practice.trim(),
      role: data.role,
    }));

    button.disabled = true;
    status.textContent = "Saving your details…";
    status.dataset.state = "";

    let ok = false;
    const endpoint = form.dataset.endpoint;
    if (endpoint) {
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 8000);
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(data),
          signal: ctrl.signal,
          keepalive: true,
        });
        clearTimeout(timer);
        ok = res.ok;
      } catch { ok = false; }
    }

    // People headed to the calendar can still book even if saving failed:
    // Cal.com captures them, and its webhook adds them to Brevo too.
    // The video path has no second chance, so tell them and stop.
    if (!ok && toVideo) {
      button.disabled = false;
      updateLabel();
      status.innerHTML = `Something went wrong saving your request. Please try again, or email us at <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>.`;
      status.dataset.state = "error";
      return;
    }
    location.href = `${root}audit/${toVideo ? "video" : "book"}/`;
  });
}

/* ---------- Personalize the result pages ---------- */
function fillSaved() {
  const s = saved();
  if (s.firstName) {
    document.querySelectorAll("[data-fill-greet]").forEach((el) => { el.textContent = `Thanks, ${s.firstName}.`; });
  }
  document.querySelectorAll("[data-fill]").forEach((el) => {
    const v = s[el.dataset.fill];
    if (v) el.textContent = v;
  });
}

/* ---------- Cal.com calendar on /audit/book/ ---------- */
function initInlineCal() {
  const box = document.getElementById("cal-inline");
  if (!box) return;
  const s = saved();
  loadCal();
  const config = { layout: "month_view", theme: siteTheme() };
  if (s.firstName) config.name = `${s.firstName} ${s.lastName || ""}`.trim();
  if (s.email) config.email = s.email;
  if (config.name || config.email) document.querySelector("[data-prefill-note]")?.removeAttribute("hidden");
  const fallback = box.querySelector(".cal-embed__fallback");
  window.Cal.ns[NS]("inline", { elementOrSelector: "#cal-inline", calLink: CAL_LINK, config });
  window.Cal.ns[NS]("on", { action: "linkReady", callback: () => fallback?.remove() });
}

initAuditForm();
fillSaved();
initInlineCal();
