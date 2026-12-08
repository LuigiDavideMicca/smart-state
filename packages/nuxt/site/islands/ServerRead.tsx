import { useState } from "react";
import type { Theme } from "@/lib/theme";
import { useTheme } from "@/lib/theme-client";

type Props = {
  // what the server read from this request, before it rendered
  theme: Theme | null;
  raw: string | null;
  at: string;
};

// The hero's proof: what the server was handed in this very request, what
// it made of it, and buttons that change the cookie and ask for the page
// again, so the next render can be watched coming out right.
export default function ServerRead({ theme, raw, at }: Props) {
  const [, setTheme, { clear }] = useTheme(theme);
  const [leaving, setLeaving] = useState(false);

  // the cookie is written synchronously by the setter: the reload carries it
  const thenReload = (change: () => void) => {
    setLeaving(true);
    change();
    location.reload();
  };

  const shown = theme ?? "system";
  return (
    <div className="served" data-leaving={leaving ? "" : undefined}>
      <span className="served-ghost g1" aria-hidden="true" />
      <span className="served-ghost g2" aria-hidden="true" />
      <div className="served-card">
        <p className="served-kicker">
          <span className="eyebrow-dot" aria-hidden="true" />
          Rendered for you, on the server
        </p>
        <p className="served-theme">
          <span className="served-swatch" data-swatch={shown} aria-hidden="true" />
          <span className="served-word">{shown}</span>
        </p>
        <dl className="served-steps">
          <div>
            <dt>the request carried</dt>
            <dd>
              <code>{raw === null ? "no theme cookie" : `theme=${raw}`}</code>
            </dd>
          </div>
          <div>
            <dt>readSmartCookie() gave</dt>
            <dd>
              <code>{theme === null ? "undefined → follow the system" : JSON.stringify(theme)}</code>
            </dd>
          </div>
          <div>
            <dt>first bytes of the body</dt>
            <dd>
              <code>{theme === null ? '<div id="shell">' : `<div id="shell" data-theme="${theme}">`}</code>
            </dd>
          </div>
        </dl>
        <div className="served-actions" role="group" aria-label="Change the cookie and reload">
          <button type="button" className="btn small" disabled={leaving} onClick={() => thenReload(() => setTheme("dark"))}>
            Dark, reload
          </button>
          <button type="button" className="btn small" disabled={leaving} onClick={() => thenReload(() => setTheme("light"))}>
            Light, reload
          </button>
          <button type="button" className="btn small ghost" disabled={leaving} onClick={() => thenReload(clear)}>
            System, reload
          </button>
        </div>
        <p className="served-foot">
          <span>rendered at {at} UTC</span>
          <span>no script in the head</span>
        </p>
      </div>
    </div>
  );
}
