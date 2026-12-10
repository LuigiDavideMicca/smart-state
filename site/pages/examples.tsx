import { notFound, useSite, type HeadContext, type LoaderContext } from "borgo-framework";
import { Article } from "@/components/Article";
import { pageCard } from "@/lib/card";
import { seo } from "@/lib/site";
import { here, type SiteData } from "@/sites";

// a framework's site: complete examples, server rendering included, in that
// framework only. The family's site shows its samples in every framework on
// its pages instead, and has no such page
export const hydrate = false;
export const revalidate = 3600;

export async function loader({ site }: LoaderContext) {
  const { id } = here(site);
  if (id === "family") return notFound();
  const { sites, version } = await import("@/content.gen");
  const words = (await import("@/lib/copies")).COPY[id].examples;
  return { version, page: { ...sites[id].examples, ...words } };
}

type Props = Exclude<Awaited<ReturnType<typeof loader>>, Response>;

export const head = ({ page }: Props, { site }: HeadContext) => seo(here(site), "/examples", page.title, page.description);
export const card = pageCard<Props>(({ page }) => ({ kicker: "examples", title: page.title }));

export default function Examples({ page }: Props) {
  const site = useSite<SiteData>();
  return <Article eyebrow={`Examples · ${site.data.pkg}`} h1={page.h1} h1em={page.h1em} lede={page.description} html={page.html} toc={page.toc} />;
}
