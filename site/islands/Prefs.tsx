import type { CSSProperties } from "react";
import { useSmartState } from "smart-state";
import { Raw } from "@/components/Raw";

type Hue = "mint" | "amber" | "violet" | "rose";
type Prefs = { hue: Hue; radius: number; motion: boolean };

const PREFS: Prefs = { hue: "mint", radius: 18, motion: true };
const OPTIONS = { persist: true, storageKey: "demo:prefs", syncTabs: true, mergeDefaults: true } as const;
const HUES: Hue[] = ["mint", "amber", "violet", "rose"];

// Two components that share nothing but a key: the controls write, the
// preview reads, and no provider sits above them
function Controls() {
  const [prefs, setPrefs, { reset }] = useSmartState(PREFS, OPTIONS);
  return (
    <div className="prefs-controls">
      <fieldset>
        <legend>Accent</legend>
        <div className="swatches">
          {HUES.map((hue) => (
            <button
              key={hue}
              type="button"
              className={`swatch hue-${hue}`}
              aria-pressed={prefs.hue === hue}
              aria-label={hue}
              onClick={() => setPrefs({ ...prefs, hue })}
            />
          ))}
        </div>
      </fieldset>
      <label className="range">
        <span>
          Corner radius <output>{prefs.radius}px</output>
        </span>
        <input type="range" min={0} max={32} step={1} value={prefs.radius} onChange={(e) => setPrefs({ ...prefs, radius: Number(e.target.value) })} />
      </label>
      <label className="check">
        <input type="checkbox" checked={prefs.motion} onChange={(e) => setPrefs({ ...prefs, motion: e.target.checked })} />
        <span>Shimmer</span>
      </label>
      <div className="demo-actions">
        <button type="button" className="btn small primary" onClick={() => location.reload()}>
          Reload the page
        </button>
        <button type="button" className="btn small ghost" onClick={reset}>
          reset()
        </button>
      </div>
    </div>
  );
}

function Preview() {
  const [prefs] = useSmartState(PREFS, OPTIONS);
  return (
    <div className={`prefs-preview hue-${prefs.hue}`} data-motion={prefs.motion ? "" : undefined} style={{ "--r": `${prefs.radius}px` } as CSSProperties}>
      <div className="pp-card">
        <span className="pp-badge">Preview</span>
        <p className="pp-title">Same key, same store</p>
        <p className="pp-text">This card is another component. It reads the state the controls write.</p>
        <span className="pp-bar" />
      </div>
    </div>
  );
}

export default function PrefsDemo() {
  return (
    <div className="demo-live-in">
      <div className="prefs">
        <Controls />
        <Preview />
      </div>
      <Raw storageKey="demo:prefs" />
    </div>
  );
}
