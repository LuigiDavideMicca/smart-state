import { Island } from "borgo-framework";
import { SponsorNote } from "@/components/Sponsor";
import { pageCard } from "@/lib/card";
import { seo } from "@/lib/site";

const WORDS = "The smart-state guide, for React, Vue, Nuxt, Solid, Svelte and plain JavaScript: persistence, TTL, validation and migrations, cookies and SSR, cross-tab sync, debounced writes, typed keys and the API of every package.";

export const head = () => seo("/docs", "Docs", WORDS);
export const hydrate = false;
export const revalidate = 3600;

export async function loader() {
  const { docs, docGroups, version } = await import("@/content.gen");
  return {
    version,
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

export const card = pageCard<Props>(() => ({ kicker: "docs", title: "The guide to smart-state, in every framework" }));

export default function DocsIndex({ version, groups }: Props) {
  let n = 0;
  return (
    <main className="docs-index">
      <header className="page-head">
        <p className="eyebrow">Docs · smart-state {version}</p>
        <h1>
          One guide, <em>every framework</em>.
        </h1>
        <p className="lede">
          Written once: where the code differs between frameworks, each page shows it in yours, with a tab to see the others. Start with the first three
          pages; each of the rest covers one option, so read it when you need it.
        </p>
        <Island name="Switcher" />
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
