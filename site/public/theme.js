// The page's colours and framework, settled before the first paint: the
// visitor's choices if they made them, the system's theme otherwise. Both are
// smart-states the islands write, JSON strings under "smart-state-site:theme"
// and "smart-state-site:framework". On a framework's own page (/vue…), that
// framework, at once: the page's samples never flash another one.
(function () {
  var root = document.documentElement;
  var KEY = "smart-state-site:theme";
  var FW_KEY = "smart-state-site:framework";
  var FWS = ["react", "vue", "nuxt", "solid", "svelte", "vanilla"];

  function read(key) {
    try {
      return JSON.parse(localStorage.getItem(key) || "null");
    } catch (e) {
      return null;
    }
  }

  function saved() {
    var v = read(KEY);
    return v === "light" || v === "dark" ? v : null;
  }

  function system() {
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  function apply(theme) {
    var t = theme || saved() || system();
    root.dataset.theme = t;
    var btn = document.querySelector("[data-theme-toggle]");
    if (btn) btn.setAttribute("aria-pressed", String(t === "dark"));
  }

  // ?fw=vue, as the old sites' redirects send it: picked, and remembered
  var asked = /[?&]fw=([a-z]+)/.exec(location.search);
  if (asked && FWS.indexOf(asked[1]) >= 0) {
    try {
      localStorage.setItem(FW_KEY, JSON.stringify(asked[1]));
    } catch (e) {}
  }
  // a framework's own site (react-smart-state.luigimicca.com…) wears its
  // colour in the tab too: its favicon, in place of the family's. Its pages
  // take the colour from their frame, with no script
  var own = /^(react|vue|nuxt|solid|svelte)-smart-state\./.exec(location.hostname);
  if (own) {
    var icon = document.querySelector('link[rel="icon"]');
    if (icon) icon.setAttribute("href", "/favicon-" + own[1] + ".svg");
  }

  var page = location.pathname.split("/")[1];
  var fw = FWS.indexOf(page) >= 0 ? page : read(FW_KEY);
  if (FWS.indexOf(fw) >= 0) root.dataset.fw = fw;

  apply(null);
  if (window.matchMedia) {
    var q = window.matchMedia("(prefers-color-scheme: dark)");
    if (q.addEventListener)
      q.addEventListener("change", function () {
        apply(null);
      });
  }
  document.addEventListener("DOMContentLoaded", function () {
    apply(null);
  });

  window.ssTheme = { apply: apply };
})();
