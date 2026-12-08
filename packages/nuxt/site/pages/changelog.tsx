import type { HeadContext } from "borgo-framework";
import { pageCard } from "@/lib/card";
import { RELEASES, seo } from "@/lib/site";

const WORDS = "What changed in each release of nuxt-smart-state, newest first, generated from the package's CHANGELOG.md.";

export const head = (_props: unknown, context: HeadContext) => seo("/changelog", "Changelog", WORDS, context);
export const hydrate = false;
// rendered per request, like every page here: the frame paints the theme of
// the reader's cookie, which a shared copy could not

export async function loader() {
  const { releases } = await import("@/content.gen");
  return { releases };
}

type Props = Exclude<Awaited<ReturnType<typeof loader>>, Response>;

export const card = pageCard<Props>(({ releases }) => ({ kicker: "changelog", title: `What changed, up to ${releases[0]?.version ?? ""}` }));

const nice = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export default function Changelog({ releases }: Props) {
  return (
    <main className="changelog">
      <header className="page-head">
        <p className="eyebrow">Changelog</p>
        <h1>
          What changed, <em>release by release</em>.
        </h1>
        <p className="lede">Newest first, from the package's own CHANGELOG.md. nuxt-smart-state follows semantic versioning; before 1.0, a minor release may include breaking changes.</p>
        <div className="page-tools">
          <a className="btn" href={RELEASES} rel="noopener">
            Releases on GitHub
          </a>
          <a className="btn ghost" href="/changelog/feed.xml">
            Atom feed
          </a>
        </div>
      </header>
      <ol className="releases">
        {releases.map((r, i) => (
          <li key={r.version} id={`v${r.version}`}>
            <div className="release-head">
              <h2>
                <a href={`#v${r.version}`}>{r.version}</a>
              </h2>
              {i === 0 && <span className="pill">latest</span>}
              <time dateTime={r.date}>{nice(r.date)}</time>
              <a href={r.url} rel="noopener" className="release-diff" aria-label={`The diff for ${r.version}`}>
                diff ↗
              </a>
            </div>
            <div className="prose small" dangerouslySetInnerHTML={{ __html: r.html }} />
          </li>
        ))}
      </ol>
    </main>
  );
}
