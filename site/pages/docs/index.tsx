import { SponsorNote } from "@/components/Sponsor";
import { pageCard } from "@/lib/card";
import { seo } from "@/lib/site";

const WORDS = "The vue-smart-state guide: persistence, TTL, validation and migrations, cookies and SSR, cross-tab sync, debounced writes, a key that changes, the Options API plugin, TypeScript and the API.";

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

export const card = pageCard<Props>(() => ({ kicker: "docs", title: "The guide to vue-smart-state" }));

export default function DocsIndex({ version, groups }: Props) {
  let n = 0;
  return (
    <main className="docs-index">
      <header className="page-head">
        <p className="eyebrow">Docs · vue-smart-state {version}</p>
        <h1>
          One composable, <em>every page of it</em>.
        </h1>
        <p className="lede">
          Start with the first two pages; each of the rest covers one feature, so read it when you need it. Every behaviour described here is the published
          package's, checked against its source.
        </p>
      </header>
      {groups.map((g) => (
        <section key={g.name} className="docs-group" aria-labelledby={`g-${g.name}`}>
          <h2 id={`g-${g.name}`} className="side-h">
            {g.name}
          </h2>
          <ul className="doc-cards">
            {g.pages.map((p) => (
              <li key={p.slug}>
                <a href={`/docs/${p.slug}`}>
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
      <SponsorNote name="vue-smart-state" />
    </main>
  );
}
