import { useEffect, useState } from "react";
import { useSmartState } from "smart-state";
import { Raw, useRaw } from "@/components/Raw";

const TTL = 15_000;
const KEY = "demo:code";

// the deadline smart-state wrote into the envelope: the countdown reads it
// from storage, so it is the real one, and the same in every tab
const deadlineOf = (raw: string | null | undefined): number | null => {
  if (!raw) return null;
  try {
    const envelope = JSON.parse(raw) as { __vss?: number; expires?: number };
    return envelope.__vss === 1 && typeof envelope.expires === "number" ? envelope.expires : null;
  } catch {
    return null;
  }
};

export default function Expiring() {
  const [code, setCode] = useSmartState<string | null>(null, {
    persist: true,
    storageKey: KEY,
    ttl: TTL,
    syncTabs: true,
  });
  const raw = useRaw(KEY);
  const [now, setNow] = useState(0);
  const [expired, setExpired] = useState(false);
  const [had, setHad] = useState(false);

  useEffect(() => {
    let frame = 0;
    const tick = () => {
      setNow(Date.now());
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  // the state went back to null on its own: that is the expiry
  useEffect(() => {
    if (code !== null) {
      setHad(true);
      setExpired(false);
    } else if (had) setExpired(true);
  }, [code, had]);

  const deadline = deadlineOf(raw);
  const left = code !== null && deadline && now ? Math.max(0, deadline - now) : 0;
  const share = left / TTL;
  const R = 54;
  const C = 2 * Math.PI * R;

  return (
    <div className="demo-live-in">
      <div className="ttl">
        <div className="ttl-ring" data-state={code !== null ? "live" : expired ? "gone" : "idle"}>
          <svg viewBox="0 0 128 128" aria-hidden="true">
            <circle className="ttl-track" cx="64" cy="64" r={R} />
            <circle className="ttl-left" cx="64" cy="64" r={R} strokeDasharray={C} strokeDashoffset={C * (1 - share)} />
          </svg>
          <div className="ttl-center">
            <span className="ttl-code" aria-live="polite">
              {code ?? (expired ? "gone" : "——————")}
            </span>
            <span className="ttl-left-s">{code !== null ? `${(left / 1000).toFixed(1)} s left` : expired ? "expired on time" : "nothing stored"}</span>
          </div>
        </div>
        <div className="ttl-side">
          <p className="ttl-say">
            {code !== null
              ? "A one-time code, stored with a 15-second ttl. Every write renews it; when the time is up, the state goes back to null, here and in every other tab, without a reload."
              : expired
                ? "Expired: the state fell back to its initial value on time. The stale entry is deleted from storage the next time it is read."
                : "Generate a code and watch it expire. Open a second tab: it counts down too, and clears at the same moment."}
          </p>
          <div className="demo-actions">
            <button type="button" className="btn small primary" onClick={() => setCode(String(Math.floor(100000 + Math.random() * 900000)))}>
              {code !== null ? "New code (renews the ttl)" : "Generate a code"}
            </button>
            <button type="button" className="btn small ghost" onClick={() => location.reload()}>
              Reload
            </button>
          </div>
        </div>
      </div>
      <Raw storageKey={KEY} />
    </div>
  );
}
