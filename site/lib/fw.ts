import { useEffect, useRef } from "react";
import { useSmartState } from "@smart-state/react";
import { fwOptions, type Fw } from "@/widgets/shared";

// The reader's framework: one smart-state, shared by every island that uses
// it (the picker in the nav, the switcher on the home page, every demo), kept
// across reloads; each tab keeps its own, so two tabs can run two. The page's samples switch by CSS
// from <html data-fw>, which public/theme.js sets before the first paint.
export function useFramework() {
  const [fw, setFw] = useSmartState<Fw>("react", fwOptions);
  // the first commit is hydration's, with the server's "react": theme.js has
  // already set the stored framework, and writing "react" over it would
  // flash every sample for a frame
  const hydrated = useRef(false);
  useEffect(() => {
    if (!hydrated.current) {
      hydrated.current = true;
      return;
    }
    document.documentElement.dataset.fw = fw;
  }, [fw]);
  // the tabs of the code samples are plain HTML: public/site.js sets the
  // framework through this
  useEffect(() => {
    (window as unknown as { ssFramework?: { set: (fw: Fw) => void } }).ssFramework = { set: setFw };
  }, [setFw]);
  return [fw, setFw] as const;
}
