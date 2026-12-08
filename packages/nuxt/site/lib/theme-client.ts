import { cookieStorage, useSmartState } from "smart-state";
import { THEME_KEY, THEME_OPTIONS, type Theme } from "@/lib/theme";

// The browser's half of the theme. This site is React, so the cookie is
// written by smart-state, vue-smart-state's React sibling: the same name,
// the same encoding and the same envelope, held to it by both packages'
// fixture tests, so the bytes are the ones useCookieStorage() writes in a
// Nuxt app. One storage for every island that uses the key.
const storage = cookieStorage({ days: 365 });

export const useTheme = (initial: Theme | null) =>
  useSmartState<Theme | null>(initial, {
    persist: true,
    storageKey: THEME_KEY,
    storage,
    // every open tab repaints when one of them switches
    syncTabs: "broadcast",
    ...THEME_OPTIONS,
  });

const BAR: Record<Theme, string> = { light: "#F4F5F7", dark: "#08090D" };

// the theme in force: the visitor's choice, or the system's
export const effectiveTheme = (): Theme => {
  const chosen = document.getElementById("shell")?.dataset.theme;
  if (chosen === "light" || chosen === "dark") return chosen;
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
};

// paint a choice made in this tab or another one: the attribute the server
// writes, and the colour of the browser's bar
export function applyTheme(theme: Theme | null) {
  const shell = document.getElementById("shell");
  if (!shell) return;
  if (theme) shell.dataset.theme = theme;
  else delete shell.dataset.theme;
  const head = document.head;
  head.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.remove());
  const add = (content: string, media?: string) => {
    const m = document.createElement("meta");
    m.name = "theme-color";
    m.content = content;
    if (media) m.media = media;
    head.appendChild(m);
  };
  if (theme) add(BAR[theme]);
  else {
    add(BAR.light, "(prefers-color-scheme: light)");
    add(BAR.dark, "(prefers-color-scheme: dark)");
  }
}
