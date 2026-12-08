import type { ReactNode } from "react";
import { NAMES, FWS, type Fw } from "@/widgets/shared";

// What the page shows per framework is all in the HTML, once per framework;
// CSS shows the reader's from <html data-fw>, so the page switches without a
// byte of page JavaScript and never flashes the wrong one.

/** A sample, highlighted at build time, in every framework, with tabs to switch. */
export function FwCode({ panes, label, copy = true }: { panes: Record<Fw, string>; label: string; copy?: boolean }) {
  return (
    <div className="code-set fw-sample">
      <div className="code-tabs" role="group" aria-label={`${label}: show the code for`}>
        {FWS.map((fw) => (
          <button key={fw} type="button" className="ct" data-fw-pick={fw} data-fw={fw}>
            {fw === "vanilla" ? "Vanilla" : NAMES[fw]}
          </button>
        ))}
      </div>
      {FWS.map((fw) => (
        <div key={fw} className="fw-pane" data-fw={fw} data-copy-root="">
          {copy && (
            <button type="button" className="copy" data-copy="" aria-label={`Copy the ${NAMES[fw]} code`}>
              <span data-copy-label>Copy</span>
            </button>
          )}
          <div dangerouslySetInnerHTML={{ __html: panes[fw] }} />
        </div>
      ))}
    </div>
  );
}

/** Inline words or nodes that differ per framework. */
export function FwText({ text, as = "span" }: { text: (fw: Fw) => ReactNode; as?: "span" | "div" }) {
  const Tag = as;
  return (
    <>
      {FWS.map((fw) => (
        <Tag key={fw} className="fwx-i" data-fw={fw}>
          {text(fw)}
        </Tag>
      ))}
    </>
  );
}
