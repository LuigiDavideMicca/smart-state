import { Logo } from "@/components/Logos";
import { useFramework } from "@/lib/fw";
import { FWS, NAMES, type Fw } from "@/widgets/shared";

// The framework picker in the nav, on every page: a native select, so it is
// a keyboard and screen-reader control everywhere and the phone's own wheel
// on a phone, with the framework's mark beside it.
export default function FwPick() {
  const [fw, setFw] = useFramework();
  return (
    <label className="fwpick">
      <span className="fwpick-logo" aria-hidden="true">
        {FWS.map((f) => (
          <span key={f} className="fwx-i" data-fw={f}>
            <Logo fw={f} size={16} />
          </span>
        ))}
      </span>
      <span className="sr-only">Show code for</span>
      <select value={fw} onChange={(e) => setFw(e.target.value as Fw)}>
        {FWS.map((f) => (
          <option key={f} value={f}>
            {NAMES[f]}
          </option>
        ))}
      </select>
      <svg className="fwpick-caret" viewBox="0 0 12 12" width="10" height="10" aria-hidden="true">
        <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    </label>
  );
}
