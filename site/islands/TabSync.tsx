import { useEffect, useRef, useState } from "react";
import { useSmartState } from "smart-state";
import { Raw } from "@/components/Raw";

// One counter, every tab. A change made here is broadcast; a change that
// arrives from elsewhere makes the number glow, so the second tab is seen
// doing its work.
export default function TabSync() {
  const [count, setCount, { reset }] = useSmartState(0, {
    persist: true,
    storageKey: "demo:count",
    syncTabs: "broadcast",
  });
  const mine = useRef(true);
  const first = useRef(true);
  const [pulse, setPulse] = useState(0);
  const [heard, setHeard] = useState(0);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (!mine.current) {
      setHeard((h) => h + 1);
      setPulse((p) => p + 1);
    }
    mine.current = false;
  }, [count]);

  // the hydration switch from the server's 0 to the stored value is not a
  // message from another tab: it happens before the next frame
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      mine.current = false;
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const bump = (by: number) => {
    mine.current = true;
    setCount((c) => c + by);
  };

  return (
    <div className="demo-live-in">
      <div className="sync">
        <div className="sync-num" key={pulse} data-pulse={pulse > 0 ? "" : undefined} aria-live="polite">
          {count}
        </div>
        <div className="sync-buttons">
          <button type="button" className="btn round" aria-label="Minus one" onClick={() => bump(-1)}>
            −
          </button>
          <button type="button" className="btn round primary" aria-label="Plus one" onClick={() => bump(1)}>
            +
          </button>
        </div>
        <p className="sync-status">
          {heard > 0 ? (
            <>
              <span className="dot live" aria-hidden="true" />
              {heard} change{heard === 1 ? "" : "s"} received from another tab
            </>
          ) : (
            <>
              <span className="dot" aria-hidden="true" />
              Waiting for another tab
            </>
          )}
        </p>
        <div className="demo-actions">
          <a className="btn small primary" href="/#demo-sync" target="_blank" rel="noopener">
            Open a second tab
            <span aria-hidden="true">↗</span>
          </a>
          <button
            type="button"
            className="btn small ghost"
            onClick={() => {
              mine.current = true;
              reset();
            }}
          >
            reset()
          </button>
        </div>
      </div>
      <Raw storageKey="demo:count" />
    </div>
  );
}
