import { useEffect, useState } from "react";
import { useSmartState } from "smart-state";

type Visits = { count: number; first: number; last: number };

const ago = (then: number, now: number) => {
  const s = Math.max(0, Math.round((now - then) / 1000));
  if (s < 5) return "just now";
  if (s < 60) return `${s} seconds ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} minute${m === 1 ? "" : "s"} ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hour${h === 1 ? "" : "s"} ago`;
  const d = Math.round(h / 24);
  return `${d} day${d === 1 ? "" : "s"} ago`;
};

const ordinal = (n: number) => {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
};

// The page remembers whoever reads it: one persisted state, counted once per
// load. What it shows before hydration is the initial value, as the server
// rendered it; the stored one comes in right after.
export default function VisitsCard() {
  const [visits, setVisits, { clear }] = useSmartState<Visits>(
    { count: 0, first: 0, last: 0 },
    { persist: true, storageKey: "smart-state-site:visits" },
  );
  // the visit before this one: the card says when that was
  const [previous, setPrevious] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [forgot, setForgot] = useState(false);

  useEffect(() => {
    setVisits((v) => {
      setPrevious(v.last || null);
      return { count: v.count + 1, first: v.first || Date.now(), last: Date.now() };
    });
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, [setVisits]);

  const ready = visits.count > 0 || forgot;
  return (
    <div className="memory" data-ready={ready ? "" : undefined}>
      <div className="memory-ghost g3" aria-hidden="true" />
      <div className="memory-ghost g2" aria-hidden="true" />
      <div className="memory-ghost g1" aria-hidden="true" />
      <div className="memory-card">
        <p className="memory-kicker">
          <span className="dot" aria-hidden="true" />
          This page remembers you
        </p>
        <p className="memory-count" aria-live="polite">
          <span className="memory-n">{visits.count > 0 ? ordinal(visits.count) : "—"}</span>
          <span className="memory-label">visit</span>
        </p>
        <p className="memory-meta">
          {forgot
            ? "Forgotten: the entry is gone from localStorage. Reload, and you are a first-time visitor again."
            : !ready
            ? "Reading localStorage…"
            : previous && now
              ? `Last time you were here: ${ago(previous, now)}. Reload, close the tab, come back tomorrow: the count goes on.`
              : "First time here. Reload the page and watch the count go up."}
        </p>
        <div className="memory-foot">
          <code>useSmartState(…, {"{"} persist: true {"}"})</code>
          <button type="button" className="link-btn" onClick={() => {
              clear();
              setForgot(true);
            }}
            disabled={forgot || !ready}
          >
            Forget me
          </button>
        </div>
      </div>
    </div>
  );
}
