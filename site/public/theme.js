// The page's colours, settled before the first paint: the visitor's choice if
// they made one, the system's otherwise. The choice is the vue-smart-state the
// theme toggle writes (vue/theme.ts), a JSON string under
// "vue-smart-state-site:theme".
(function () {
  var root = document.documentElement;
  var KEY = "vue-smart-state-site:theme";

  function saved() {
    try {
      var v = JSON.parse(localStorage.getItem(KEY) || "null");
      return v === "light" || v === "dark" ? v : null;
    } catch (e) {
      return null;
    }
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

  window.vssTheme = { apply: apply };
})();
