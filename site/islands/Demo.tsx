import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/Logos";
import { Raw } from "@/components/Raw";
import { useFramework } from "@/lib/fw";
import { load, type Kind } from "@/widgets/mount";
import { OtpDemo, PrefsDemo, TabsDemo } from "@/widgets/react";
import { NAMES, OTP_KEY, PREFS_KEY, TABS_KEY, runtimeOf, type Fw, type Runtime } from "@/widgets/shared";

type DemoKind = Exclude<Kind, "memory">;
const REACT: Record<DemoKind, () => React.ReactNode> = { prefs: PrefsDemo, tabs: TabsDemo, otp: OtpDemo };
const KEY: Record<DemoKind, string> = { prefs: PREFS_KEY, tabs: TABS_KEY, otp: OTP_KEY };
const PKG: Record<Runtime, string> = {
  react: "@smart-state/react",
  vue: "@smart-state/vue",
  solid: "@smart-state/solid",
  svelte: "@smart-state/svelte",
  vanilla: "@smart-state/core",
};

// A live demo in the reader's framework: React renders it here; Vue, Solid,
// Svelte and vanilla are loaded on demand and mounted into a node of their
// own. Every one reads and writes the same key, so switching framework keeps
// what was typed: the state outlives the framework that made it. On a
// framework's own site the demo is that framework's, whatever was picked.
export default function Demo({ kind, fw: own }: { kind: DemoKind; fw?: Fw }) {
  const [picked] = useFramework();
  const fw = own ?? picked;
  const runtime = runtimeOf(fw);
  const [mounted, setMounted] = useState(false);
  const [ready, setReady] = useState(false);
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!mounted) return;
    if (runtime === "react") {
      setReady(true);
      return;
    }
    setReady(false);
    let stop: (() => void) | undefined;
    let gone = false;
    load(runtime).then((mount) => {
      if (gone || !host.current) return;
      stop = mount(kind, host.current);
      setReady(true);
    });
    return () => {
      gone = true;
      stop?.();
    };
  }, [mounted, runtime, kind]);

  const Own = REACT[kind];
  return (
    <div className="run" data-runtime={mounted ? runtime : undefined} data-ready={ready ? "" : undefined}>
      <p className="run-head">
        <span className="run-live" aria-hidden="true" />
        {mounted ? (
          <>
            <Logo fw={fw} size={15} />
            <span>
              Live in {NAMES[fw]}, with <code>{PKG[runtime]}</code>
              {fw === "nuxt" && <span className="run-note"> (Nuxt's client)</span>}
            </span>
          </>
        ) : (
          <span>Loading the demo…</span>
        )}
      </p>
      <div className="run-stage">
        {!mounted ? <div className="run-skel" aria-hidden="true" /> : runtime === "react" ? <Own /> : <div className="run-host" key={runtime} ref={host} />}
      </div>
      <Raw storageKey={KEY[kind]} />
    </div>
  );
}
