import { notFound, type HeadContext, type LoaderContext } from "borgo-framework";
import { Article } from "@/components/Article";
import { pageCard } from "@/lib/card";
import { seo } from "@/lib/site";
import { here } from "@/sites";

const WORDS = "smart-state, vue-smart-state and nuxt-smart-state are now @smart-state/react, @smart-state/vue and @smart-state/nuxt. What to uninstall, what to install, and the lines that change.";

// the family's guide covers the three old names; a framework's site, its own
// (and a framework that had no other name has no such page)
export const hydrate = false;
export const revalidate = 3600;

export async function loader({ site }: LoaderContext) {
  const { id } = here(site);
  const { migrate, version, sites } = await import("@/content.gen");
  if (id === "family") return { version, page: { ...migrate, title: "Migrating to @smart-state/*", description: WORDS, h1: "New names,", h1em: "same state." } };
  const own = sites[id].migrate;
  const words = (await import("@/lib/copies")).COPY[id].migrate;
  if (!own || !words) return notFound();
  return { version, page: { ...own, ...words } };
}

type Props = Exclude<Awaited<ReturnType<typeof loader>>, Response>;

export const head = ({ page }: Props, { site }: HeadContext) => seo(here(site), "/migrate", page.title, page.description);
export const card = pageCard<Props>(({ page }, site) => ({ kicker: "migrate", title: site.id === "family" ? "From smart-state 0.4 to @smart-state/*" : page.title }));

export default function Migrate({ page }: Props) {
  return <Article eyebrow="Migration guide" h1={page.h1} h1em={page.h1em} lede={page.description} html={page.html} toc={page.toc} />;
}
