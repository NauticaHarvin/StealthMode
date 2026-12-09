/**
 * Page behaviour. Each init* function is self-contained and only runs
 * if its markup exists, so this one file is safe to load on every page.
 * When you move to a framework, each of these becomes a component.
 */
import "./components/site-header.js";
import "./components/site-footer.js";
import "./components/cta-section.js";
import { initBooking } from "./booking.js";

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Marquees: clone the track so the loop is seamless ---------- */
function initMarquees() {
  document.querySelectorAll(".marquee").forEach((marquee) => {
    const track = marquee.querySelector(".marquee__track");
    if (!track || marquee.dataset.ready) return;
    // Repeat the items until one track is at least as wide as the viewport,
    // so short lists (e.g. 4 tags) still loop without a gap.
    const originals = [...track.children];
    const target = Math.max(marquee.clientWidth, window.innerWidth);
    let guard = 0;
    while (track.scrollWidth < target && guard++ < 10) {
      originals.forEach((child) => {
        const copy = child.cloneNode(true);
        copy.setAttribute("aria-hidden", "true");
        copy.querySelectorAll?.("a, button").forEach((el) => el.setAttribute("tabindex", "-1"));
        if (copy.matches("a, button")) copy.setAttribute("tabindex", "-1");
        track.appendChild(copy);
      });
    }
    const clone = track.cloneNode(true);
    clone.setAttribute("aria-hidden", "true");
    clone.querySelectorAll("a, button").forEach((el) => el.setAttribute("tabindex", "-1"));
    marquee.appendChild(clone);
    marquee.dataset.ready = "true";
  });
}

/* ---------- Scroll reveal ---------- */
function initReveal() {
  const els = document.querySelectorAll("[data-reveal]");
  if (reduceMotion || !("IntersectionObserver" in window)) {
    els.forEach((el) => el.classList.add("is-visible"));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.15, rootMargin: "0px 0px -40px 0px" }
  );
  els.forEach((el) => io.observe(el));
}

/* ---------- Word-by-word heading fade (like the Framer text effect) ---------- */
function initWordReveal() {
  const targets = document.querySelectorAll("[data-words]");
  if (!targets.length) return;

  targets.forEach((el) => {
    // Wrap each word in a span, preserving <br> and inline elements' text.
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const textNodes = [];
    while (walker.nextNode()) textNodes.push(walker.currentNode);
    textNodes.forEach((node) => {
      const frag = document.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) frag.appendChild(document.createTextNode(part));
        else {
          const span = document.createElement("span");
          span.className = "word";
          span.textContent = part;
          frag.appendChild(span);
        }
      });
      node.replaceWith(frag);
    });
  });

  if (reduceMotion) {
    document.querySelectorAll(".word").forEach((w) => w.classList.add("is-lit"));
    return;
  }

  const update = () => {
    const vh = window.innerHeight;
    targets.forEach((el) => {
      const words = el.querySelectorAll(".word");
      const rect = el.getBoundingClientRect();
      // 0 when heading enters the bottom 85% of the viewport, 1 when it reaches 45%
      const progress = Math.min(1, Math.max(0, (vh * 0.85 - rect.top) / (vh * 0.4)));
      const lit = Math.round(progress * words.length);
      words.forEach((w, i) => w.classList.toggle("is-lit", i < lit));
    });
  };
  update();
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
}

/* ---------- Testimonials carousel ---------- */
function initTestimonials() {
  document.querySelectorAll("[data-carousel]").forEach((root) => {
    const slides = [...root.querySelectorAll(".testimonial")];
    const dots = root.querySelector(".testimonials__dots");
    if (slides.length < 2) return;
    let index = 0;
    let timer;

    const dotButtons = slides.map((_, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("role", "tab");
      b.setAttribute("aria-label", `Show testimonial ${i + 1}`);
      b.addEventListener("click", () => go(i, true));
      dots?.appendChild(b);
      return b;
    });

    function go(i, user = false) {
      index = (i + slides.length) % slides.length;
      slides.forEach((s, n) => s.classList.toggle("is-active", n === index));
      dotButtons.forEach((d, n) => d.setAttribute("aria-selected", String(n === index)));
      if (user) restart();
    }
    function restart() {
      clearInterval(timer);
      if (!reduceMotion) timer = setInterval(() => go(index + 1), 6000);
    }

    root.querySelector("[data-prev]")?.addEventListener("click", () => go(index - 1, true));
    root.querySelector("[data-next]")?.addEventListener("click", () => go(index + 1, true));
    go(0);
    restart();
  });
}

/* ---------- FAQ: only one open at a time ---------- */
function initFaq() {
  document.querySelectorAll("[data-accordion]").forEach((group) => {
    const items = group.querySelectorAll("details");
    items.forEach((item) =>
      item.addEventListener("toggle", () => {
        if (item.open) items.forEach((other) => other !== item && (other.open = false));
      })
    );
  });
}

/* ---------- Services page (stages): pinned rail ----------
   Highlights the stage you're reading and fills its progress bar as you
   scroll through it. Markup: [data-stages] with [data-stage-link] anchors
   pointing at each stage section's id. */
function initStages() {
  const root = document.querySelector("[data-stages]");
  if (!root) return;
  const links = [...root.querySelectorAll("[data-stage-link]")];
  const panels = links.map((l) => document.querySelector(l.getAttribute("href")));
  let ticking = false;
  const update = () => {
    ticking = false;
    const line = window.innerHeight * 0.4;
    let active = 0;
    panels.forEach((panel, i) => {
      if (!panel) return;
      const r = panel.getBoundingClientRect();
      if (r.top <= line) active = i;
      const p = Math.min(1, Math.max(0, (line - r.top) / r.height));
      links[i].style.setProperty("--p", p.toFixed(3));
    });
    links.forEach((l, i) => {
      l.classList.toggle("is-active", i === active);
      if (i === active) l.setAttribute("aria-current", "step");
      else l.removeAttribute("aria-current");
    });
  };
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  update();

  /* Service links under each stage (1.1, 1.2…): open that accordion item
     (initFaq closes the others in its group), then scroll to it. */
  const subLinks = [...root.querySelectorAll("[data-acc-link]")];
  const markOpen = () =>
    subLinks.forEach((a) => {
      const item = document.querySelector(a.getAttribute("href"));
      a.classList.toggle("is-open", !!item?.open);
    });
  const openItem = (item, scroll) => {
    item.open = true;
    if (!scroll) return;
    // Wait a frame so the item that just closed doesn't shift the target.
    requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        item.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" })
      )
    );
  };
  subLinks.forEach((a) =>
    a.addEventListener("click", (e) => {
      const item = document.querySelector(a.getAttribute("href"));
      if (!item) return;
      e.preventDefault();
      history.replaceState(null, "", a.getAttribute("href"));
      openItem(item, true);
    })
  );
  // One shared state for the whole page: opening any service closes every
  // other one, across all three stages, so only one is ever open.
  const allItems = [...root.querySelectorAll("details")];
  allItems.forEach((d) =>
    d.addEventListener("toggle", () => {
      if (d.open) allItems.forEach((other) => other !== d && (other.open = false));
      markOpen();
    })
  );
  // Deep link, e.g. /services/#photo-video opens that service.
  const fromHash = location.hash ? document.getElementById(location.hash.slice(1)) : null;
  if (fromHash?.matches("details") && root.contains(fromHash)) openItem(fromHash, true);
  markOpen();
}

/* ---------- Contact form ----------
 * Set data-endpoint on the <form> to any service that accepts a POST
 * (Formspree, Basin, Getform, your own API…). Until then it shows a notice.
 */
const CONTACT_EMAIL = "hello@foregroundagency.com";

function initForms() {
  document.querySelectorAll("form[data-contact]").forEach((form) => {
    const status = form.querySelector(".form__status");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (form.querySelector(".hp input")?.value) return; // bot trap

      const endpoint = form.dataset.endpoint;
      const setStatus = (msg, state) => {
        status.textContent = msg;
        status.dataset.state = state;
      };

      // No form service connected yet: open the visitor's email app instead,
      // pre-filled with what they typed, addressed to CONTACT_EMAIL.
      if (!endpoint) {
        const data = new FormData(form);
        const subject = `Website inquiry from ${data.get("name") || "a visitor"}`;
        const body = `${data.get("message") || ""}\n\n${data.get("name") || ""}\n${data.get("email") || ""}`;
        window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
        setStatus("Opening your email app…", "success");
        return;
      }

      const button = form.querySelector('button[type="submit"]');
      button.disabled = true;
      setStatus("Sending…", "");
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { Accept: "application/json" },
          body: new FormData(form),
        });
        if (!res.ok) throw new Error(res.statusText);
        form.reset();
        setStatus("Thanks! We'll get back to you shortly.", "success");
      } catch {
        status.innerHTML = `Something went wrong. Please try again or email us at <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>.`;
        status.dataset.state = "error";
      } finally {
        button.disabled = false;
      }
    });
  });
}

/* ---------- Light / dark switch (homepage) ----------
   Choices: "light", "dark" or "system" (follows the device setting and
   updates live when it changes). Saved in localStorage as fg-theme and
   shared by every page; assets/js/theme-init.js applies it before first
   paint. The switch itself is rendered by <site-header>. */
const THEME_KEY = "fg-theme";
const THEME_COLOR = { light: "#f5f5f7", dark: "#000000" };

function initThemeSwitch() {
  const el = document.querySelector("[data-theme-switch]");
  if (!el) return;
  const html = document.documentElement;
  const btn = el.querySelector(".theme-switch__btn");
  const menu = el.querySelector(".theme-switch__menu");
  const options = [...menu.querySelectorAll("[data-value]")];
  const deviceDark = window.matchMedia("(prefers-color-scheme: dark)");
  const meta = document.querySelector('meta[name="theme-color"]');

  const saved = () => {
    // No saved choice: use this page's own default (set by theme-init.js)
    const fallback = html.dataset.themeDefault || "light";
    try { return localStorage.getItem(THEME_KEY) || fallback; } catch { return fallback; }
  };

  const apply = (pref) => {
    const theme = pref === "dark" || (pref === "system" && deviceDark.matches) ? "dark" : "light";
    html.dataset.theme = theme;
    html.dataset.themePref = pref;
    meta?.setAttribute("content", THEME_COLOR[theme]);
    options.forEach((o) => o.setAttribute("aria-checked", String(o.dataset.value === pref)));
    const label = pref === "system" ? "matching your device" : pref;
    btn.setAttribute("aria-label", `Color theme (${label})`);
  };

  const open = (show) => {
    menu.hidden = !show;
    btn.setAttribute("aria-expanded", String(show));
  };

  apply(saved());

  btn.addEventListener("click", () => open(menu.hidden));
  options.forEach((o) =>
    o.addEventListener("click", () => {
      try { localStorage.setItem(THEME_KEY, o.dataset.value); } catch {}
      apply(o.dataset.value);
      open(false);
      btn.focus();
    })
  );
  document.addEventListener("click", (e) => { if (!el.contains(e.target)) open(false); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !menu.hidden) { open(false); btn.focus(); }
  });

  // Follow the device live while "Match my device" is chosen
  deviceDark.addEventListener("change", () => { if (saved() === "system") apply("system"); });

  // Hide once the page scrolls a little; bring it back at the top
  let ticking = false;
  const onScroll = () => {
    const hidden = window.scrollY > 40;
    el.classList.toggle("is-hidden", hidden);
    if (hidden) open(false);
    ticking = false;
  };
  window.addEventListener("scroll", () => {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  onScroll();
}

/* ---------- Homepage: play card animations once they scroll into view ---------- */
function initPlay() {
  const els = document.querySelectorAll("[data-play]");
  if (!els.length) return;
  if (!("IntersectionObserver" in window)) return els.forEach((el) => el.classList.add("is-playing"));
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("is-playing"); io.unobserve(e.target); }
    }),
    { threshold: 0.35 }
  );
  els.forEach((el) => io.observe(el));
}

/* ---------- Cursor spotlight on cards ---------- */
function initSpotlight() {
  if (window.matchMedia("(hover: none)").matches) return;
  document.querySelectorAll(".spot").forEach((card) => {
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - r.left}px`);
      card.style.setProperty("--my", `${e.clientY - r.top}px`);
    });
  });
}

/* ---------- "Before they book you": step tabs drive the phone, auto-advancing ---------- */
/* ---------- Hero glow follows the cursor (light homepage) ---------- */
function initHeroGlow() {
  const hero = document.querySelector(".hero--split");
  if (!hero || reduceMotion || !window.matchMedia("(hover: hover)").matches) return;
  let frame = 0;
  hero.addEventListener("pointermove", (e) => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const r = hero.getBoundingClientRect();
      hero.style.setProperty("--hx", `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
      hero.style.setProperty("--hy", `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
    });
  });
  hero.addEventListener("pointerleave", () => {
    cancelAnimationFrame(frame);
    hero.style.removeProperty("--hx");
    hero.style.removeProperty("--hy");
  });
}

function initJourney() {
  document.querySelectorAll("[data-journey]").forEach((root) => {
    const tabs = [...root.querySelectorAll('[role="tab"]')];
    const screens = tabs.map((t) => document.getElementById(t.getAttribute("aria-controls")));
    const STEP_MS = 5000;
    root.style.setProperty("--step-ms", `${STEP_MS}ms`);
    let index = 0, timer = null, inView = false, userTook = false;

    const show = (i) => {
      index = (i + tabs.length) % tabs.length;
      tabs.forEach((t, n) => {
        t.setAttribute("aria-selected", String(n === index));
        t.tabIndex = n === index ? 0 : -1;
        // restart the progress bar animation
        const bar = t.querySelector(".journey__bar i");
        if (bar) { bar.style.animation = "none"; void bar.offsetWidth; bar.style.animation = ""; }
      });
      screens.forEach((s, n) => s && s.classList.toggle("is-active", n === index));
    };
    const schedule = () => {
      clearTimeout(timer);
      if (reduceMotion || userTook || !inView) { root.classList.remove("is-auto"); return; }
      root.classList.add("is-auto");
      timer = setTimeout(() => { show(index + 1); schedule(); }, STEP_MS);
    };
    tabs.forEach((t, i) => {
      t.addEventListener("click", () => { userTook = true; show(i); schedule(); });
      t.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        e.preventDefault();
        userTook = true;
        show(index + (e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : -1));
        tabs[index].focus();
        schedule();
      });
    });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((entries) => {
        inView = entries[0].isIntersecting;
        if (inView) show(index);
        schedule();
      }, { threshold: 0.4 }).observe(root);
    }
    show(0);
  });
}

/* ---------- "Your part vs. our part" switch ---------- */
function initVersus() {
  document.querySelectorAll("[data-versus]").forEach((root) => {
    const buttons = root.querySelectorAll("[data-side]");
    const set = (side) => {
      root.dataset.show = side;
      buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.side === side)));
    };
    buttons.forEach((b) => b.addEventListener("click", () => set(b.dataset.side)));
    set("us");
  });
}

/* ---------- Process line fills as you scroll ---------- */
function initProcess() {
  const list = document.querySelector("[data-process]");
  if (!list) return;
  const steps = [...list.querySelectorAll(".process__step")];
  const update = () => {
    const r = list.getBoundingClientRect();
    const vh = window.innerHeight;
    const p = reduceMotion ? 1 : Math.min(1, Math.max(0, (vh * 0.75 - r.top) / (r.height + vh * 0.15)));
    list.style.setProperty("--p", p.toFixed(3));
    steps.forEach((s, i) => s.classList.toggle("is-reached", p >= i / (steps.length - 1) - 0.02));
  };
  update();
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
}

/* ---------- Free self-check ---------- */
function initCheck() {
  document.querySelectorAll("[data-check]").forEach((root) => {
    const rows = [...root.querySelectorAll(".check__list li")];
    const fill = root.querySelector(".ring__fill");
    const scoreEl = root.querySelector("[data-score]");
    const answeredEl = root.querySelector("[data-answered]");
    const resultEl = root.querySelector("[data-result]");
    const C = 2 * Math.PI * 52;
    const answers = new Array(rows.length).fill(null);
    const results = {
      high: "You're in good shape. A call can show you where the next few bookings are hiding.",
      mid: "You're good at the work and leaving bookings on the table. Most of these are quick fixes.",
      low: "People nearby are looking for you and finding someone else. This is exactly what we fix.",
    };
    const render = () => {
      const answered = answers.filter((a) => a !== null).length;
      const score = answers.filter((a) => a === 1).length;
      scoreEl.textContent = score;
      answeredEl.textContent = answered;
      fill.style.strokeDashoffset = C * (1 - score / rows.length);
      if (!answered) resultEl.textContent = "Answer the questions to see where you stand.";
      else if (answered < rows.length) resultEl.textContent = `Keep going. ${rows.length - answered} left.`;
      else resultEl.textContent = score >= 7 ? results.high : score >= 4 ? results.mid : results.low;
    };
    rows.forEach((row, i) => {
      row.querySelectorAll("button").forEach((b) => {
        b.setAttribute("aria-pressed", "false");
        b.addEventListener("click", () => {
          answers[i] = Number(b.dataset.v);
          row.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
          render();
        });
      });
    });
    render();
  });
}

initThemeSwitch();
initMarquees();
initReveal();
initWordReveal();
initTestimonials();
initFaq();
initStages();
initBooking();
initForms();
initPlay();
initSpotlight();
initHeroGlow();
initJourney();
initVersus();
initProcess();
initCheck();
