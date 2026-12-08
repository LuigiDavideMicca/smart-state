import type { LayoutProps, LoaderContext } from "borgo-framework";
import { Island } from "borgo-framework";
import { Footer, Nav } from "@/components/Chrome";

// the frame of every page: which version this is, and where the reader is.
// The theme toggle and the framework picker are islands named here, in the
// layout, and not inside Chrome.tsx: borgo ships the islands script to a page
// whose own file or layout names an <Island>, so one written inside a
// component would leave them dead on every page with no island of its own
export async function loader({ request }: LoaderContext) {
  const { version } = await import("@/content.gen");
  return { version, here: new URL(request.url).pathname };
}

export default function Frame({ children, version, here }: LayoutProps<typeof loader>) {
  return (
    <>
      <Nav version={version} here={here} pick={<Island name="FwPick" />} toggle={<Island name="ThemeToggle" />} />
      <div id="content">{children}</div>
      <Footer version={version} />
    </>
  );
}
