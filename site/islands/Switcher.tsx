import { useEffect } from "react";
import { Logo } from "@/components/Logos";
import { useFramework } from "@/lib/fw";
import { FWS, NAMES, type Fw } from "@/widgets/shared";

// The big switcher: six frameworks, one choice, remembered with smart-state
// itself. The picker in the nav holds the same key, so the two move
// together, in this tab and in every other. On a framework's own page
// (`visit`), arriving there picks it.
export default function Switcher({ visit, label = "Your framework" }: { visit?: Fw; label?: string }) {
  const [fw, setFw] = useFramework();
  useEffect(() => {
    if (visit) setFw(visit);
  }, [visit, setFw]);
  return (
    <div className="switcher" role="radiogroup" aria-label={label}>
      {FWS.map((f) => (
        <button
          key={f}
          type="button"
          role="radio"
          aria-checked={fw === f}
          className="sw"
          data-fw={f}
          onClick={() => setFw(f)}
        >
          <Logo fw={f} size={18} />
          <span>{f === "vanilla" ? "Vanilla" : NAMES[f]}</span>
        </button>
      ))}
    </div>
  );
}
