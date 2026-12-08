import { useEffect } from "react";
import { useSmartState } from "@smart-state/react";

type Theme = "light" | "dark";

// The site's own colours are a smart-state: chosen here, kept in
// localStorage, followed by every open tab. public/theme.js reads the same
// entry before the first paint, so a dark page never flashes light. The
// icon is drawn by CSS from the document's theme, not from this state, so
// the hydration switch from the server's null moves nothing.
export default function ThemeToggle() {
  const [theme, setTheme] = useSmartState<Theme | null>(null, {
    persist: true,
    storageKey: "smart-state-site:theme",
    syncTabs: true,
    parse: (v) => (v === "light" || v === "dark" ? v : null),
  });

  useEffect(() => {
    const w = window as unknown as { ssTheme?: { apply: (t: Theme | null) => void } };
    // null is the server's value and the hydration's: the theme the head
    // script already applied stays until a choice arrives
    if (theme) w.ssTheme?.apply(theme);
  }, [theme]);

  return (
    <button
      type="button"
      className="theme"
      aria-label="Dark theme"
      data-theme-toggle=""
      // theme.js sets aria-pressed before hydration, from the stored theme
      suppressHydrationWarning
      onClick={() => setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark")}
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
