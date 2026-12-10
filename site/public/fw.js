// The reader's framework, settled before the first paint: the one they
// picked (a smart-state the islands write, a JSON string under
// "smart-state-site:framework"), or, on a framework's own page (/vue…), that
// framework, at once: the page's samples never flash another one. The theme
// is not this script's: the server writes it on <html> (theme.ts).
(function () {
  var root = document.documentElement;
  var FW_KEY = "smart-state-site:framework";
  var FWS = ["react", "vue", "nuxt", "solid", "svelte", "vanilla"];

  function read(key) {
    try {
      return JSON.parse(localStorage.getItem(key) || "null");
    } catch (e) {
      return null;
    }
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
  // take the colour from their frame, with no script. (An icon is a link a
  // page's head may not write, so it is set here.)
  var own = /^(react|vue|nuxt|solid|svelte)-smart-state\./.exec(location.hostname);
  if (own) {
    var icon = document.querySelector('link[rel="icon"]');
    if (icon) icon.setAttribute("href", "/favicon-" + own[1] + ".svg");
  }

  var page = location.pathname.split("/")[1];
  var fw = FWS.indexOf(page) >= 0 ? page : read(FW_KEY);
  if (FWS.indexOf(fw) >= 0) root.dataset.fw = fw;
})();
