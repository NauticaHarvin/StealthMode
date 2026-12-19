/**
 * Booking: "Book a free call" buttons open the Cal.com scheduler in a
 * popup over the page instead of sending people to a new tab.
 *
 * Markup: any link with data-book, e.g.
 *   <a class="btn btn--primary" href="https://cal.com/foregroundagency/30min"
 *      target="_blank" rel="noopener" data-book>Book a free call</a>
 *
 * The href stays a real link, so if the Cal.com script is blocked or still
 * loading, the click just opens the booking page in a new tab.
 * To change the event, update BOOKING_URL below (and the hrefs in the HTML).
 */
export const BOOKING_URL = "https://cal.com/foregroundagency/30min";
export const CAL_LINK = "foregroundagency/30min"; // BOOKING_URL without the domain
const EMBED_SRC = "https://app.cal.com/embed/embed.js";
export const NS = "fg";

// Site pink for buttons and the selected date inside the popup.
const BRAND = { light: "#d400d4", dark: "#ff00ff" };

export function siteTheme() {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

/* Cal.com's official loader stub: queues calls until embed.js arrives. */
export function loadCal() {
  (function (C, A, L) {
    const p = (a, ar) => a.q.push(ar);
    const d = C.document;
    C.Cal =
      C.Cal ||
      function () {
        const cal = C.Cal;
        const ar = arguments;
        if (!cal.loaded) {
          cal.ns = {};
          cal.q = cal.q || [];
          d.head.appendChild(d.createElement("script")).src = A;
          cal.loaded = true;
        }
        if (ar[0] === L) {
          const api = function () { p(api, arguments); };
          const namespace = ar[1];
          api.q = api.q || [];
          if (typeof namespace === "string") {
            cal.ns[namespace] = cal.ns[namespace] || api;
            p(cal.ns[namespace], ar);
            p(cal, ["initNamespace", namespace]);
          } else p(cal, ar);
          return;
        }
        p(cal, ar);
      };
  })(window, EMBED_SRC, "init");

  window.Cal("init", NS, { origin: "https://cal.com" });
  window.Cal.ns[NS]("ui", {
    hideEventTypeDetails: false,
    layout: "month_view",
    cssVarsPerTheme: {
      light: { "cal-brand": BRAND.light },
      dark: { "cal-brand": BRAND.dark },
    },
  });
}

export function initBooking() {
  const links = document.querySelectorAll("[data-book]");
  if (!links.length) return;

  let ready = false;
  const start = () => {
    if (window.Cal) return;
    loadCal();
    const script = document.querySelector(`script[src="${EMBED_SRC}"]`);
    script?.addEventListener("load", () => { ready = true; });
  };
  // Load after the page settles so it never slows the first paint.
  if ("requestIdleCallback" in window) requestIdleCallback(start, { timeout: 3000 });
  else setTimeout(start, 1500);
  // Hovering or focusing a button is a strong hint: start loading now.
  links.forEach((a) => {
    a.addEventListener("pointerenter", start, { once: true });
    a.addEventListener("focus", start, { once: true });
  });

  document.addEventListener("click", (e) => {
    const a = e.target.closest("[data-book]");
    if (!a || !ready || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    window.Cal.ns[NS]("modal", {
      calLink: CAL_LINK,
      config: { layout: "month_view", theme: siteTheme() },
    });
  });
}
