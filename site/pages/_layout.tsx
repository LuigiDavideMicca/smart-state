import type { LayoutProps, LoaderContext } from "borgo-framework";
import { Island } from "borgo-framework";
import { ChildFooter, ChildNav, FamilyBar } from "@/components/ChildChrome";
import { Footer, Nav } from "@/components/Chrome";
import { IS_FAMILY, SITE } from "@/lib/site";
import type { ChildId } from "@/lib/sites";

// the frame of every page: which version this is, and where the reader is.
// The theme toggle and the framework picker are islands named here, in the
// layout, and not inside Chrome.tsx: borgo ships the islands script to a page
// whose own file or layout names an <Island>, so one written inside a
// component would leave them dead on every page with no island of its own.
// A framework's own site has the family bar on top, and wears its colour
// from the first paint (data-page-fw), with no script deciding it
export async function loader({ request }: LoaderContext) {
  const { version } = await import("@/content.gen");
  const here = new URL(request.url).pathname;
  if (IS_FAMILY) return { version, here, child: null };
  const { COPY } = await import("@/lib/copies");
  const copy = COPY[SITE as ChildId];
  return { version, here, child: { site: SITE as ChildId, tagline: copy.tagline, migrate: Boolean(copy.migrate) } };
}

export default function Frame({ children, version, here, child }: LayoutProps<typeof loader>) {
  if (!child) {
    return (
      <>
        <Nav version={version} here={here} pick={<Island name="FwPick" />} toggle={<Island name="ThemeToggle" />} />
        <div id="content">{children}</div>
        <Footer version={version} />
      </>
    );
  }
  return (
    <div className="child-site" data-page-fw={child.site} data-site={child.site}>
      <FamilyBar site={child.site} />
      <ChildNav site={child.site} version={version} here={here} migrate={child.migrate} toggle={<Island name="ThemeToggle" />} />
      <div id="content">{children}</div>
      <ChildFooter site={child.site} version={version} tagline={child.tagline} migrate={child.migrate} />
    </div>
  );
}
