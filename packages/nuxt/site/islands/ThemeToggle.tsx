import { useEffect, useRef } from "react";
import type { Theme } from "@/lib/theme";
import { applyTheme, effectiveTheme, useTheme } from "@/lib/theme-client";

// The site's theme switch. The server already painted the page in the theme
// of the visitor's cookie, and hands it here as the initial value, so the
// island hydrates into what is on screen. A click writes the cookie the next
// request will carry; the icon is drawn by CSS from the page's theme.
export default function ThemeToggle({ initial }: { initial: Theme | null }) {
  const [theme, setTheme] = useTheme(initial);
  const button = useRef<HTMLButtonElement>(null);
  const first = useRef(true);

  useEffect(() => {
    // the first value is the server's, already on the page
    if (!first.current || theme !== initial) applyTheme(theme);
    first.current = false;
    button.current?.setAttribute("aria-pressed", String(effectiveTheme() === "dark"));
  }, [theme, initial]);

  // with no choice made, the page follows the system, and so does the button
  useEffect(() => {
    const q = matchMedia("(prefers-color-scheme: dark)");
    const follow = () => button.current?.setAttribute("aria-pressed", String(effectiveTheme() === "dark"));
    q.addEventListener("change", follow);
    return () => q.removeEventListener("change", follow);
  }, []);

  return (
    <button
      ref={button}
      type="button"
      className="theme"
      aria-label="Dark theme"
      data-theme-toggle=""
      onClick={() => setTheme(effectiveTheme() === "dark" ? "light" : "dark")}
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
