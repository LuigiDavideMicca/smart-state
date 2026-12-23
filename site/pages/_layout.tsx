import type { LayoutProps, LoaderContext } from "borgo-framework";
import { Island } from "borgo-framework";
import { ChildFooter, ChildNav, FamilyBar } from "@/components/ChildChrome";
import { Footer, Nav } from "@/components/Chrome";
import { articleOf } from "@/lib/content";
import { here as siteHere } from "@/sites";

// what every page needs a browser to do: client/site.js
export const scripts = ["site"];

// the frame of every page: which version this is, and where the reader is.
// The theme toggle and the framework picker are islands, handed to the nav.
// Which of the six sites this is comes from borgo (sites.ts), by the host
// the request asked for. A framework's own site has the family bar on top, and wears its colour
// from the first paint (data-page-fw), with no script deciding it
export async function loader({ request, site }: LoaderContext) {
  const { id } = siteHere(site);
  const { version } = await import("@/samples.gen");
  const here = new URL(request.url).pathname;
  if (id === "family") return { version, here, child: null };
  const { COPY } = await import("@/lib/copies");
  const copy = COPY[id];
  return { version, here, child: { site: id, tagline: copy.tagline, migrate: articleOf(id, "migrate") !== undefined } };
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
