import { notFound } from "borgo-framework";
import { Article } from "@/components/Article";
import { pageCard } from "@/lib/card";
import { IS_FAMILY, SITE, THIS, seo } from "@/lib/site";
import type { ChildId } from "@/lib/sites";

// a framework's site: complete examples, server rendering included, in that
// framework only. The family's site shows its samples in every framework on
// its pages instead, and has no such page
export const hydrate = false;
export const revalidate = 3600;

export async function loader() {
  if (IS_FAMILY) return notFound();
  const { sites, version } = await import("@/content.gen");
  const words = (await import("@/lib/copies")).COPY[SITE as ChildId].examples;
  return { version, page: { ...sites[SITE as ChildId].examples, ...words } };
}

type Props = Exclude<Awaited<ReturnType<typeof loader>>, Response>;

export const head = ({ page }: Props) => seo("/examples", page.title, page.description);
export const card = pageCard<Props>(({ page }) => ({ kicker: "examples", title: page.title }));

export default function Examples({ page }: Props) {
  return <Article eyebrow={`Examples · ${THIS.pkg}`} h1={page.h1} h1em={page.h1em} lede={page.description} html={page.html} toc={page.toc} />;
}
