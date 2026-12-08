import { useEffect, useState } from "react";
import { useSmartState } from "smart-state";
import { Raw } from "@/components/Raw";

type Name = { first: string; last: string };

const KEY = "demo:name";
const EMPTY: Name = { first: "", last: "" };

// what onError hears, kept outside the render: the hook calls it while it
// reads storage, during a render, and the log is drawn after it
const log: string[] = [];
const listeners = new Set<() => void>();
const report = (error: unknown, context: string) => {
  log.unshift(`${context}: ${error instanceof Error ? error.message : String(error)}`);
  log.length = Math.min(log.length, 4);
  queueMicrotask(() => listeners.forEach((fn) => fn()));
};

function Person({ onRead }: { onRead: (name: Name) => void }) {
  const [name, setName, { clear }] = useSmartState<Name>(EMPTY, {
    persist: true,
    storageKey: KEY,
    version: 2,
    migrate: (old, from) => {
      if (from !== 1 || typeof old !== "string") return undefined;
      const [first = "", ...rest] = old.split(" ");
      return { first, last: rest.join(" ") };
    },
    parse: (v) => {
      const n = v as Name;
      if (typeof n?.first !== "string" || typeof n?.last !== "string") throw new Error("not a Name: rejected, initial value used");
      return n;
    },
    onError: report,
  });
  useEffect(() => onRead(name), [name, onRead]);
  return (
    <div className="person">
      <label>
        <span>first</span>
        <input value={name.first} onChange={(e) => setName({ ...name, first: e.target.value })} />
      </label>
      <label>
        <span>last</span>
        <input value={name.last} onChange={(e) => setName({ ...name, last: e.target.value })} />
      </label>
      <button type="button" className="btn small ghost" onClick={clear}>
        clear()
      </button>
    </div>
  );
}

// three kinds of stored data a new release meets: an old shape, garbage, and
// a value from a newer release. Each is planted in storage while no component
// holds the key, then the component mounts again and reads it, as a page
// load would.
const PLANTS = {
  v1: { label: "An old v1 value", raw: JSON.stringify({ __vss: 1, value: JSON.stringify("Ada Lovelace"), v: 1 }) },
  bad: { label: "Tampered data", raw: JSON.stringify({ __vss: 1, value: JSON.stringify({ first: 42 }), v: 2 }) },
  v3: { label: "A value from v3", raw: JSON.stringify({ __vss: 1, value: JSON.stringify({ given: "Grace", family: "Hopper" }), v: 3 }) },
} as const;
type Plant = keyof typeof PLANTS;

export default function Migrate() {
  const [mounted, setMounted] = useState(true);
  const [planting, setPlanting] = useState<Plant | null>(null);
  const [planted, setPlanted] = useState<{ what: Plant; raw: string } | null>(null);
  const [read, setRead] = useState<Name | null>(null);
  const [, setTick] = useState(0);

  useEffect(() => {
    const fn = () => setTick((t) => t + 1);
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }, []);

  // the component is gone, and its store freed: plant, and mount it again
  useEffect(() => {
    if (mounted || !planting) return;
    const raw = PLANTS[planting].raw;
    localStorage.setItem(KEY, raw);
    setPlanted({ what: planting, raw });
    setPlanting(null);
    setMounted(true);
  }, [mounted, planting]);

  const plant = (what: Plant) => {
    log.length = 0;
    setPlanting(what);
    setMounted(false);
  };

  return (
    <div className="demo-live-in">
      <div className="migrate">
        <div className="plants" role="group" aria-label="Plant data in storage, then read it">
          {(Object.keys(PLANTS) as Plant[]).map((p) => (
            <button key={p} type="button" className="plant" data-kind={p} aria-pressed={planted?.what === p} onClick={() => plant(p)}>
              <span className="plant-k">{p === "v1" ? "v1 → v2" : p === "bad" ? "invalid" : "v3 > v2"}</span>
              <span className="plant-l">{PLANTS[p].label}</span>
            </button>
          ))}
        </div>
        {planted && (
          <div className="raw before">
            <span className="raw-where">planted</span>
            <code className="raw-value">{planted.raw}</code>
          </div>
        )}
        <div className="migrate-out">{mounted ? <Person onRead={setRead} /> : <div className="person placeholder" />}</div>
        <p className="migrate-verdict" aria-live="polite">
          {!planted
            ? "Plant one of the three, and the component reads it as a fresh page load would."
            : planted.what === "v1"
              ? read && read.first
                ? `migrate() split "Ada Lovelace" into { first, last }, and the v2 shape was written back once, so the next load does not migrate again.`
                : "…"
              : planted.what === "bad"
                ? "parse() threw: the state fell back to the initial value, and onError heard why."
                : "Written by a newer release: never passed to migrate. The initial value is used, onError hears it, and storage keeps the v3 value until the next write."}
        </p>
        {log.length > 0 && (
          <ul className="errors" aria-label="onError">
            {log.map((line, i) => (
              <li key={`${i}-${line}`}>
                <span>onError</span> {line}
              </li>
            ))}
          </ul>
        )}
      </div>
      <Raw storageKey={KEY} label="now in localStorage" />
    </div>
  );
}
