import { Logo } from "@/components/Logos";
import { useFramework } from "@/lib/fw";
import { siteOf } from "@/lib/sites";
import { FWS, NAMES, type Fw } from "@/widgets/shared";

// The framework picker in the nav, on every page: a native select, so it is
// a keyboard and screen-reader control everywhere and the phone's own wheel
// on a phone, with the framework's mark beside it. Beside it, the way to the
// picked framework's own site (the family's is the vanilla one's).
export default function FwPick() {
  const [fw, setFw] = useFramework();
  const own = siteOf(fw);
  return (
    <span className="fwpick-wrap">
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
    {own && (
      <a className="fwpick-site" href={`${own.origin}/`} aria-label={`${own.pkg}'s own site`} title={`${own.pkg}'s own site, ${own.host}`}>
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
          <path d="M6 3.5H3.5v9h9V10M9 3h4v4M13 3 7.5 8.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </a>
    )}
    </span>
  );
}
