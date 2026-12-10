import { useEffect, useState } from "react";
import { useTheme } from "borgo-framework";

// what the site kept the theme in before borgo's theme.ts: a choice made
// then is carried over once, and the entry removed
const LEGACY = "smart-state-site:theme";

// Light or dark, one button. The theme is borgo's (theme.ts): a cookie the
// server reads, so the document leaves already painted in it, and until the
// visitor chooses it is their system's. The icon is drawn by CSS from the
// document's theme, not from this state, so hydration moves nothing.
export default function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  // "system" is the browser's to resolve: unknown on the server
  const [systemDark, setSystemDark] = useState<boolean | null>(null);

  useEffect(() => {
    const q = window.matchMedia("(prefers-color-scheme: dark)");
    const read = () => setSystemDark(q.matches);
    read();
    q.addEventListener("change", read);
    return () => q.removeEventListener("change", read);
  }, []);

  useEffect(() => {
    try {
      const old = JSON.parse(localStorage.getItem(LEGACY) ?? "null") as unknown;
      localStorage.removeItem(LEGACY);
      if (old === "light" || old === "dark") setTheme(old);
    } catch {}
  }, [setTheme]);

  const dark = theme === "system" ? systemDark : theme === "dark";
  return (
    <button
      type="button"
      className="theme"
      aria-label="Dark theme"
      aria-pressed={dark ?? undefined}
      data-theme-toggle=""
      onClick={() => setTheme(dark ? "light" : "dark")}
    >
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <circle className="t-sun" cx="12" cy="12" r="4.2" fill="currentColor" />
        <g className="t-rays" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" />
        </g>
        <path className="t-moon" d="M20 14.6A8.2 8.2 0 0 1 9.4 4a8.2 8.2 0 1 0 10.6 10.6Z" fill="currentColor" />
      </svg>
    </button>
  );
}
