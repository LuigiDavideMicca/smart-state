import { watch } from "vue";
import { useState } from "vue-smart-state";

type Theme = "light" | "dark";
export const THEME_KEY = "vue-smart-state-site:theme";

// The site's own colours are a vue-smart-state, made at module level, outside
// any component: a global store, which lives for the session. Chosen with the
// button in the header, kept in localStorage, followed by every open tab.
// public/theme.js reads the same entry before the first paint, so a dark page
// never flashes light; the button's icon is drawn by CSS from the document.
export function startTheme() {
  const [theme, setTheme] = useState<Theme | null>(null, {
    persist: true,
    storageKey: THEME_KEY,
    syncTabs: true,
    parse: (v) => (v === "light" || v === "dark" ? v : null),
  });

  const w = window as unknown as { vssTheme?: { apply: (t: Theme | null) => void } };
  // null is "no choice yet": the theme the head script applied stays
  watch(theme, (t) => w.vssTheme?.apply(t));

  document.querySelectorAll<HTMLButtonElement>("[data-theme-toggle]").forEach((button) => {
    button.addEventListener("click", () => setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));
  });
}
