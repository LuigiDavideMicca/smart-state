import { notFound, type HeadContext, type LoaderContext } from "borgo-framework";
import { Article } from "@/components/Article";
import { pageCard } from "@/lib/card";
import { articleOf } from "@/lib/content";
import { seo } from "@/lib/site";
import { here } from "@/sites";

// the family's guide covers the three old names; a framework's site, its own
// (and a framework that had no other name has no such page)
export const hydrate = false;
export const revalidate = 3600;

export async function loader({ site }: LoaderContext) {
  const { id } = here(site);
  const page = articleOf(id, "migrate");
  return page ? { page } : notFound();
}

type Props = Exclude<Awaited<ReturnType<typeof loader>>, Response>;

export const head = ({ page }: Props, { site }: HeadContext) => seo(here(site), "/migrate", page.title, page.description);
export const card = pageCard<Props>(({ page }, site) => ({ kicker: "migrate", title: site.id === "family" ? "From smart-state 0.4 to @smart-state/*" : page.title }));

export default function Migrate({ page }: Props) {
  return <Article eyebrow="Migration guide" h1={page.h1} h1em={page.h1em} lede={page.description} html={page.html} toc={page.toc} />;
}
