/* Case study site viewer (FA-12).
   [data-preview="live"]   opens the live site in an in-page viewer, Desktop or Phone
   [data-preview="before"] opens the old site's full-page screenshot, scrollable
   [data-preview-frame]    the whole browser frame opens the same view on click
   The links work as plain links without JS. The viewer adds #preview / #before
   to the URL, so Back closes it and the link can be shared. */

const dlg = document.getElementById("pv");

if (dlg && typeof dlg.showModal === "function") {
  const root = document.documentElement;
  const sub = dlg.querySelector("[data-pv-sub]");
  const title = dlg.querySelector(".pv__title");
  const state = dlg.querySelector("[data-pv-state]");
  const live = dlg.querySelector('[data-pv-pane="live"]');
  const before = dlg.querySelector('[data-pv-pane="before"]'); // optional
  const frame = live.querySelector("iframe");
  const loading = live.querySelector(".pv__loading");
  const shot = before ? before.querySelector("img") : null;
  const liveOnly = dlg.querySelectorAll("[data-pv-live-only]");
  const deviceBtns = dlg.querySelectorAll("[data-pv-device]");
  const HASH = { live: "#preview", before: "#before" };
  const phoneOnly = window.matchMedia("(max-width: 809px)");
  let opener = null;
  let loadedAt = 0;
  let lastKey = "";
  let mode = null;

  // Captions come from the dialog's data attributes, so each case study sets its own
  const copy = {
    live: { state: "Live", sub: dlg.dataset.liveSub || "" },
    before: { state: "Before", sub: dlg.dataset.beforeSub || "" },
  };

  function setDevice(device) {
    if (phoneOnly.matches) device = "phone";
    live.dataset.device = device;
    deviceBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.pvDevice === device)));
  }

  function open(which, push = true) {
    if (which === "before" && !before) return;
    mode = which;
    const isLive = which === "live";
    live.hidden = !isLive;
    if (before) before.hidden = isLive;
    liveOnly.forEach((el) => (el.hidden = !isLive));
    state.textContent = copy[which].state;
    state.dataset.kind = which;
    sub.textContent = copy[which].sub;

    if (isLive && !frame.src) {
      frame.addEventListener("load", () => {
        loading.classList.add("is-done");
        loadedAt = Date.now();
        reclaim();
      }, { once: true });
      frame.src = frame.dataset.src;
    }
    if (!isLive && shot && !shot.src) shot.src = shot.dataset.src;
    if (isLive) setDevice(live.dataset.device || "desktop");
    else before.querySelector(".pv__scroll").scrollTop = 0;

    if (!dlg.open) {
      dlg.showModal();
      root.classList.add("pv-lock");
    }
    if (push && location.hash !== HASH[which]) history.pushState({ pv: which }, "", HASH[which]);
  }

  function close(fromHistory = false) {
    if (!dlg.open) return;
    dlg.close();
    root.classList.remove("pv-lock");
    mode = null;
    if (!fromHistory && history.state && history.state.pv) history.back();
    else if (!fromHistory && (location.hash === HASH.live || location.hash === HASH.before)) {
      history.replaceState(null, "", location.pathname + location.search);
    }
    if (opener) opener.focus({ preventScroll: true });
  }

  // Triggers
  document.querySelectorAll("[data-preview]").forEach((a) => {
    a.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return; // let "open in new tab" through
      e.preventDefault();
      e.stopPropagation();
      opener = a;
      open(a.dataset.preview);
    });
  });
  document.querySelectorAll("[data-preview-frame]").forEach((f) => {
    f.addEventListener("click", (e) => {
      if (e.target.closest("a")) return;
      opener = f.querySelector("[data-preview]");
      open(f.dataset.previewFrame);
    });
  });

  /* Some sites (Wix) move focus into themselves a few seconds after loading,
     which swallows Esc. For a short while after load, take focus back unless
     the visitor tabbed into the site. A click into the site still works. */
  function reclaim() {
    if (!dlg.open || mode !== "live") return;
    if (document.activeElement !== frame) return;
    if (lastKey === "Tab") return;
    if (Date.now() - loadedAt > 8000) return;
    title.focus({ preventScroll: true });
  }
  window.addEventListener("blur", () => setTimeout(reclaim, 0));
  document.addEventListener("keydown", (e) => { lastKey = e.key; });

  // Controls
  deviceBtns.forEach((b) => b.addEventListener("click", () => setDevice(b.dataset.pvDevice)));
  dlg.querySelector("[data-pv-close]").addEventListener("click", () => close());
  dlg.addEventListener("cancel", (e) => { e.preventDefault(); close(); }); // Esc
  phoneOnly.addEventListener("change", () => { if (mode === "live") setDevice(live.dataset.device); });

  // Back / forward and shared links
  window.addEventListener("popstate", () => {
    const which = location.hash === HASH.live ? "live" : location.hash === HASH.before ? "before" : null;
    if (which) open(which, false);
    else close(true);
  });
  if (location.hash === HASH.live) open("live", false);
  if (location.hash === HASH.before) open("before", false);
}
