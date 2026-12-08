import type { LayoutProps, LoaderContext } from "borgo-framework";
import { Island } from "borgo-framework";
import { Footer, Nav } from "@/components/Chrome";
import { readTheme } from "@/lib/theme-server";

// the frame of every page: which version this is, where the reader is, and
// the theme their cookie asks for. The theme is read here, on the server,
// before a byte is sent, and written into the first element of the body: the
// page is painted in it from the start, with no script in the head and
// nothing to correct after hydration. That is why no page of this site is a
// shared cached copy (`revalidate`): a copy is rendered for nobody, without
// cookies, and would paint everyone the system's theme.
export async function loader({ request }: LoaderContext) {
  const { version } = await import("@/content.gen");
  return { version, here: new URL(request.url).pathname, theme: readTheme(request.headers.get("cookie")) };
}

export default function Frame({ children, version, here, theme }: LayoutProps<typeof loader>) {
  return (
    <div id="shell" data-theme={theme ?? undefined}>
      <Nav version={version} here={here} toggle={<Island name="ThemeToggle" props={{ initial: theme }} />} />
      <div id="content">{children}</div>
      <Footer version={version} />
    </div>
  );
}
