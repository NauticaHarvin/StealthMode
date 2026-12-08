/**
 * <site-header active="home"></site-header>
 *
 * Shared navigation, plus the light/dark switch. Edit NAV_LINKS once and
 * every page updates.
 * Paths are relative to the site root, which each page declares with
 * <html data-root="../"> so it works on GitHub Pages sub-paths too.
 */
const NAV_LINKS = [
  { id: "home", label: "Home", href: "" },
  { id: "services", label: "Services", href: "services/" },
  { id: "about", label: "About Us", href: "about-us/" },
  { id: "case-studies", label: "Case Studies", href: "case-studies/" },
];

const CTA = { label: "Contact us", href: "contact/" };

class SiteHeader extends HTMLElement {
  connectedCallback() {
    const root = document.documentElement.dataset.root || "./";
    const active = this.getAttribute("active");

    const links = NAV_LINKS.map(
      (l) =>
        `<a href="${root}${l.href}"${l.id === active ? ' aria-current="page"' : ""}>${l.label}</a>`
    ).join("");

    this.innerHTML = `
      <header class="site-header">
        <div class="container">
          <div class="site-header__bar surface">
            <a class="site-header__logo" href="${root}" aria-label="Foreground home">
              <img class="logo-white" src="${root}assets/img/brand/foreground-wordmark.png" alt="Foreground" width="640" height="89">
              <img class="logo-ink" src="${root}assets/img/brand/foreground-wordmark-dark.svg" alt="Foreground" width="640" height="89">
            </a>
            <nav class="site-nav" aria-label="Main">${links}</nav>
            <a class="btn btn--primary" href="${root}${CTA.href}">${CTA.label}</a>
            <button class="site-header__toggle" type="button" aria-expanded="false" aria-controls="mobile-nav" aria-label="Open menu">
              <span></span><span></span>
            </button>
            <div class="site-header__mobile" id="mobile-nav">
              <nav class="site-nav" aria-label="Mobile">${links}</nav>
              <a class="btn btn--primary btn--block" href="${root}${CTA.href}">${CTA.label}</a>
            </div>
          </div>
        </div>
      </header>
      <!-- Light / dark switch: far top left, hides once the page scrolls (main.js: initThemeSwitch) -->
      <div class="theme-switch" data-theme-switch>
        <div class="container">
          <div class="theme-switch__wrap">
            <button class="theme-switch__btn" type="button" aria-haspopup="true" aria-expanded="false" aria-controls="theme-menu" aria-label="Color theme">
              <svg class="theme-switch__moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 14.6A8.5 8.5 0 0 1 9.4 3.5a8.5 8.5 0 1 0 11.1 11.1Z"/></svg>
              <svg class="theme-switch__sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>
            </button>
            <div class="theme-switch__menu surface" id="theme-menu" role="radiogroup" aria-label="Color theme" hidden>
              <button type="button" role="radio" aria-checked="false" data-value="light">Light</button>
              <button type="button" role="radio" aria-checked="false" data-value="dark">Dark</button>
              <button type="button" role="radio" aria-checked="false" data-value="system">Match my device</button>
            </div>
          </div>
        </div>
      </div>`;

    const header = this.querySelector(".site-header");
    const toggle = this.querySelector(".site-header__toggle");
    toggle.addEventListener("click", () => {
      const open = header.toggleAttribute("data-open");
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    });
  }
}

customElements.define("site-header", SiteHeader);
