import { Island } from "borgo-framework";
import { SponsorNote } from "@/components/Sponsor";
import { pageCard } from "@/lib/card";
import { guideOf } from "@/components/DocPage";
import { IS_FAMILY, SITE, THIS, seo } from "@/lib/site";
import type { ChildId } from "@/lib/sites";

const WORDS = "The smart-state guide, for React, Vue, Nuxt, Solid, Svelte and plain JavaScript: persistence, TTL, validation and migrations, cookies and SSR, cross-tab sync, debounced writes, typed keys and the API of every package.";

export const head = ({ intro }: Props) => seo("/docs", "Docs", intro?.lede ?? WORDS);
export const hydrate = false;
export const revalidate = 3600;

export async function loader() {
  const { docs, docGroups, version } = await guideOf();
  const intro = IS_FAMILY ? null : (await import("@/lib/copies")).COPY[SITE as ChildId].docsIndex;
  return {
    version,
    intro,
    groups: docGroups.map((g) => ({
      name: g.name,
      pages: g.slugs.map((s) => {
        const d = docs.find((x) => x.slug === s)!;
        return { slug: d.slug, title: d.title, description: d.description, minutes: d.minutes };
      }),
    })),
  };
}

type Props = Exclude<Awaited<ReturnType<typeof loader>>, Response>;

export const card = pageCard<Props>(() => ({ kicker: "docs", title: IS_FAMILY ? "The guide to smart-state, in every framework" : `The guide to ${THIS.pkg}` }));

export default function DocsIndex({ version, groups, intro }: Props) {
  let n = 0;
  return (
    <main className="docs-index">
      <header className="page-head">
        <p className="eyebrow">
          Docs · {IS_FAMILY ? "smart-state" : THIS.pkg} {version}
        </p>
        {intro ? (
          <>
            <h1>
              {intro.h1} <em>{intro.h1em}</em>
            </h1>
            <p className="lede">{intro.lede}</p>
          </>
        ) : (
          <>
            <h1>
              One guide, <em>every framework</em>.
            </h1>
            <p className="lede">
              Written once: where the code differs between frameworks, each page shows it in yours, with a tab to see the others. Start with the first
              three pages; each of the rest covers one option, so read it when you need it.
            </p>
            <Island name="Switcher" />
          </>
        )}
      </header>
      {groups.map((g) => (
        <section key={g.name} className="docs-group" aria-labelledby={`g-${g.name}`}>
          <h2 id={`g-${g.name}`} className="side-h">
            {g.name}
          </h2>
          <ul className="doc-cards">
            {g.pages.map((p) => (
              <li key={p.slug}>
                <a href={`/docs/${p.slug}`} className={p.slug.startsWith("api/") ? "is-api" : undefined}>
                  <span className="dc-n">{String(++n).padStart(2, "0")}</span>
                  <span className="dc-title">{p.title}</span>
                  <span className="dc-say">{p.description}</span>
                  <span className="dc-min">{p.minutes} min</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <SponsorNote />
    </main>
  );
}
