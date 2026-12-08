import { useEffect, useState } from "react";
import { type StorageLike, useSmartState } from "smart-state";
import { Raw } from "@/components/Raw";

// localStorage, counted: a custom StorageLike that passes every call through
// and tells the demo when a write really happened. The demo's hook is the
// one in the sample, with this backend passed as `storage`.
let writes = 0;
let lastWrite = 0;
const heard = new Set<() => void>();
const counted: StorageLike = {
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => {
    localStorage.setItem(key, value);
    writes += 1;
    lastWrite = Date.now();
    heard.forEach((fn) => fn());
  },
  removeItem: (key) => {
    localStorage.removeItem(key);
    heard.forEach((fn) => fn());
  },
};

const time = (t: number) => new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });

export default function Draft() {
  const [draft, setDraft, { flush, clear }] = useSmartState("", {
    persist: true,
    storageKey: "demo:draft",
    writeDebounce: 700,
    storage: counted,
  });
  const [keys, setKeys] = useState(0);
  const [lastKey, setLastKey] = useState(0);
  const [, setSeen] = useState(0);

  useEffect(() => {
    const fn = () => setSeen((n) => n + 1);
    heard.add(fn);
    return () => {
      heard.delete(fn);
    };
  }, []);

  const pending = lastKey > lastWrite;
  return (
    <div className="demo-live-in">
      <div className="draft">
        <label className="sr-only" htmlFor="draft-text">
          A draft that survives a reload
        </label>
        <textarea
          id="draft-text"
          value={draft}
          placeholder="Type a few words, then reload the page…"
          rows={5}
          onChange={(e) => {
            setDraft(e.target.value);
            setKeys((k) => k + 1);
            setLastKey(Date.now());
          }}
        />
        <div className="draft-meter">
          <div className="stat">
            <span className="stat-n">{keys}</span>
            <span className="stat-l">changes</span>
          </div>
          <div className="stat accent">
            <span className="stat-n">{writes}</span>
            <span className="stat-l">storage writes</span>
          </div>
          <p className="draft-status" data-state={pending ? "pending" : lastWrite ? "saved" : "idle"} aria-live="polite">
            <span className="dot" aria-hidden="true" />
            {pending ? "Waiting for a pause…" : lastWrite ? `Saved at ${time(lastWrite)}` : "Nothing written yet"}
          </p>
        </div>
        <div className="demo-actions">
          <button type="button" className="btn small primary" onClick={flush} disabled={!pending}>
            flush()
          </button>
          <button type="button" className="btn small" onClick={() => location.reload()}>
            Reload
          </button>
          <button
            type="button"
            className="btn small ghost"
            onClick={() => {
              clear();
              setLastKey(0);
            }}
          >
            clear()
          </button>
        </div>
      </div>
      <Raw storageKey="demo:draft" />
    </div>
  );
}
