import { pageCard } from "@/lib/card";
import { seo } from "@/lib/site";

const WORDS = "smart-state, vue-smart-state and nuxt-smart-state are now @smart-state/react, @smart-state/vue and @smart-state/nuxt. What to uninstall, what to install, and the lines that change.";

export const head = () => seo("/migrate", "Migrating to @smart-state/*", WORDS);
export const hydrate = false;
export const revalidate = 3600;

export async function loader() {
  const { migrate, version } = await import("@/content.gen");
  return { migrate, version };
}

type Props = Exclude<Awaited<ReturnType<typeof loader>>, Response>;

export const card = pageCard<Props>(() => ({ kicker: "migrate", title: "From smart-state 0.4 to @smart-state/*" }));

export default function Migrate({ migrate }: Props) {
  return (
    <div className="doc single">
      <main className="doc-main">
        <article className="prose">
          <p className="eyebrow">Migration guide</p>
          <h1>
            New names, <em>same state</em>.
          </h1>
          <p className="doc-lede">{WORDS}</p>
          <div dangerouslySetInnerHTML={{ __html: migrate.html }} />
        </article>
      </main>
      <aside className="toc" aria-label="On this page">
        <p className="side-h">On this page</p>
        <ul>
          {migrate.toc.map((t) => (
            <li key={t.id} data-depth={t.depth}>
              <a href={`#${t.id}`}>{t.text}</a>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
