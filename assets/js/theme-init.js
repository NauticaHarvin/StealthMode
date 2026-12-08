/**
 * Theme, applied before the page paints so it never flashes the wrong one.
 * Load this as a plain (non-module) script in <head>, before the CSS.
 *
 * Visitor's saved choice ("light" | "dark" | "system") lives in localStorage
 * under fg-theme; the switch (initThemeSwitch in main.js) writes it. With no
 * saved choice, each page keeps its own default from <html data-theme="...">
 * (the homepage is light, the other pages are dark).
 */
(function () {
  var html = document.documentElement;
  var fallback = html.dataset.theme || "dark";
  var pref = null;
  try { pref = localStorage.getItem("fg-theme"); } catch (e) {}
  html.dataset.themeDefault = fallback;
  if (!pref) {
    html.dataset.theme = fallback;
    html.dataset.themePref = fallback;
    return;
  }
  var dark = pref === "dark" ||
    (pref === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  html.dataset.theme = dark ? "dark" : "light";
  html.dataset.themePref = pref;
})();
