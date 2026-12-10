import { href } from "borgo-framework";
import { useEffect, useRef, useState } from "react";
import { useSmartState } from "@smart-state/react";
import { Logo } from "@/components/Logos";
import { load } from "@/widgets/mount";
import { MemoryNode } from "@/widgets/react";
import { NAMES, memoryInitial, memoryOptions, type Memory, type Runtime } from "@/widgets/shared";

const RING: Runtime[] = ["react", "vue", "svelte", "solid", "vanilla"];
const PKG: Record<Runtime, string> = {
  react: "@smart-state/react",
  vue: "@smart-state/vue",
  solid: "@smart-state/solid",
  svelte: "@smart-state/svelte",
  vanilla: "@smart-state/core",
};

const ago = (then: number, now: number) => {
  const s = Math.max(0, Math.round((now - then) / 1000));
  if (s < 3) return "just now";
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return `${d} day${d === 1 ? "" : "s"} ago`;
};

// One node of the ring: its framework's own widget, mounted into it. React's
// is rendered here; the others are loaded as their own chunks and share
// this page's @smart-state/core, so all five hold one store.
function Node({ fw, slot, at, from }: { fw: Runtime; slot: number; at: number; from: Runtime | null }) {
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(fw === "react");
  useEffect(() => {
    if (fw === "react" || !host.current) return;
    let stop: (() => void) | undefined;
    let gone = false;
    load(fw).then((mount) => {
      if (gone || !host.current) return;
      stop = mount("memory", host.current);
      setReady(true);
    });
    return () => {
      gone = true;
      stop?.();
    };
  }, [fw]);
  return (
    <div className="mnode" data-fw={fw} data-slot={slot} data-ready={ready ? "" : undefined} data-source={from === fw ? "" : undefined}>
      <span className="spoke" aria-hidden="true">
        {at > 0 && from === fw && <span key={at} className="spark" />}
      </span>
      <div className="mnode-card">
        {at > 0 && <span key={at} className="mnode-flash" aria-hidden="true" />}
        <span className="mnode-head">
          <Logo fw={fw} size={18} />
          <span className="mnode-name">{NAMES[fw]}</span>
        </span>
        <div className="mnode-live" ref={host}>
          {fw === "react" ? (
            <MemoryNode />
          ) : (
            <>
              <output className="mnode-n">·</output>
              <button type="button" className="mnode-plus" disabled>
                +1
              </button>
            </>
          )}
        </div>
        <span className="mnode-pkg">
          <span>@smart-state/</span>
          <b>{PKG[fw].slice("@smart-state/".length)}</b>
        </span>
      </div>
    </div>
  );
}

// The hero: one number, five frameworks, one memory. Press +1 anywhere and
// every framework shows it; reload, and it is still there; open a second tab
// and it follows. Nothing here talks to anything else: they share a key.
export default function Orbit() {
  const [memory, , { clear }] = useSmartState<Memory>(memoryInitial, memoryOptions);
  const [mounted, setMounted] = useState(false);
  const [now, setNow] = useState(0);
  const loaded = useRef(0);
  const [remembered, setRemembered] = useState(false);

  useEffect(() => {
    loaded.current = Date.now();
    setMounted(true);
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(timer);
  }, []);

  // stored before this page loaded: it came back from a previous visit
  useEffect(() => {
    if (!mounted) return;
    if (memory.at > 0 && memory.at < loaded.current) setRemembered(true);
    setNow(Date.now());
  }, [mounted, memory.at]);

  // the spark travels only for a change made while the page was open
  const fresh = mounted && memory.at > 0 && memory.at >= loaded.current ? memory.at : 0;

  return (
    <div className="orbit" data-mounted={mounted ? "" : undefined}>
      <div className="orbit-ring" aria-hidden="true" />
      <div className="orbit-core" aria-live="polite">
        {fresh > 0 && <span key={fresh} className="core-wave" aria-hidden="true" />}
        <p className="core-k">
          localStorage<b>["family:memory"]</b>
        </p>
        <p className="core-n" key={memory.n}>
          {mounted ? memory.n : "·"}
        </p>
        <p className="core-by">
          {!mounted
            ? "Reading storage…"
            : memory.by
              ? `last set by ${NAMES[memory.by]}, ${ago(memory.at, now || Date.now())}`
              : "Press +1 in any framework"}
        </p>
        {remembered && (
          <p className="core-badge">
            <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
              <path d="M3 8.5 6.5 12 13 4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Remembered
          </p>
        )}
      </div>
      {RING.map((fw, slot) => (
        <Node key={fw} fw={fw} slot={slot} at={fresh} from={memory.by} />
      ))}
      <div className="orbit-actions">
        <button type="button" className="btn small" onClick={() => location.reload()}>
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
            <path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9M13.5 2.5v3h-3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Reload the page
        </button>
        <a className="btn small ghost" href={href("/")} target="_blank" rel="noopener">
          Open another tab
          <span aria-hidden="true">↗</span>
        </a>
        <button type="button" className="link-btn" onClick={clear} disabled={!mounted || memory.n === 0}>
          Forget
        </button>
      </div>
    </div>
  );
}
