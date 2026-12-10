import { href, useSite, type HeadContext, type LoaderContext } from "borgo-framework";
import { pageCard } from "@/lib/card";
import { RELEASES, seo } from "@/lib/site";
import { here, type SiteData } from "@/sites";

const WORDS = "What changed in each release of the smart-state family, newest first, generated from every package's CHANGELOG.md.";

export const head = ({ lede }: Props, { site }: HeadContext) => seo(here(site), "/changelog", "Changelog", lede);
export const hydrate = false;
// the same for every reader until the next deploy
export const revalidate = 3600;

// the family's names every package; a framework's site, its own package's
// releases (with the ones it made under its old name)
export async function loader({ site }: LoaderContext) {
  const own = here(site);
  const { releases, version, released } = await import("@/content.gen");
  if (own.id === "family") return { releases, version, released, lede: WORDS };
  const lede = (await import("@/lib/copies")).COPY[own.id].changelog.lede;
  return { releases: releases.filter((r) => r.pkg === own.pkg), version, released, lede };
}

type Props = Exclude<Awaited<ReturnType<typeof loader>>, Response>;

export const card = pageCard<Props>(({ version }) => ({ kicker: "changelog", title: `What changed, up to ${version}` }));

const nice = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const short = (pkg: string) => pkg.replace("@smart-state/", "");

export default function Changelog({ releases, version, released, lede }: Props) {
  const site = useSite<SiteData>();
  const IS_FAMILY = site.id === "family";
  const THIS = site.data;
  return (
    <main className="changelog">
      <header className="page-head">
        <p className="eyebrow">Changelog</p>
        <h1>
          What changed, <em>release by release</em>.
        </h1>
        {IS_FAMILY ? (
          <p className="lede">
            Newest first, from each package's own CHANGELOG.md. Every package of the family shares one version number from 0.5.0 on. Before 1.0, a minor
            release may include breaking changes.
          </p>
        ) : (
          <p className="lede">{lede}</p>
        )}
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
        {!released && (
          <li id={`v${version}`} className="release-next">
            <div className="release-head">
              <h2>
                <a href={`#v${version}`}>{version}</a>
              </h2>
              <span className="pill">next</span>
              <span className="release-pkg">{IS_FAMILY ? "every package" : THIS.pkg}</span>
            </div>
            {!IS_FAMILY && (
              <div className="prose small">
                <h4>{THIS.old ? `${THIS.old} becomes ${THIS.pkg}` : `The first release of ${THIS.pkg}`}</h4>
                <ul>
                  {THIS.old ? (
                    <li>
                      The package is now <code>{THIS.pkg}</code>, in the family's repository, with the family's version. <code>{THIS.old}</code> gets a
                      last release that re-exports it, so nothing breaks; <a href={href("/migrate")}>moving takes two lines</a>.
                    </li>
                  ) : (
                    <li>
                      <code>{THIS.pkg}</code> joins the family: the same engine, options and storage format as every other package, in {THIS.name}'s own
                      idiom.
                    </li>
                  )}
                  <li>
                    It runs on <code>@smart-state/core</code>, the engine every package of the family shares: a page in another framework reads what this one
                    stores.
                  </li>
                  <li>One behaviour suite runs against every package, and byte-level fixtures lock the format they share.</li>
                </ul>
              </div>
            )}
            {IS_FAMILY && (
            <div className="prose small">
              <h4>One family</h4>
              <ul>
                <li>
                  <code>smart-state</code>, <code>vue-smart-state</code> and <code>nuxt-smart-state</code> become <code>@smart-state/react</code>,{" "}
                  <code>@smart-state/vue</code> and <code>@smart-state/nuxt</code>, in one repository, with one version. The old names get a last release
                  that re-exports the new ones, so nothing breaks; <a href={href("/migrate")}>moving takes two lines</a>.
                </li>
                <li>
                  <code>@smart-state/core</code>: the framework-free engine every binding runs on, with a vanilla <code>createSmartState</code>.
                </li>
                <li>
                  New: <code>@smart-state/solid</code> for Solid 1.8+ and 2, and <code>@smart-state/svelte</code> for Svelte 5.
                </li>
                <li>One behaviour suite runs against every binding, and byte-level fixtures lock the format they share.</li>
              </ul>
            </div>
            )}
          </li>
        )}
        {releases.map((r, i) => (
          <li key={`${r.pkg}@${r.version}`} id={`${short(r.pkg)}-v${r.version}`}>
            <div className="release-head">
              <h2>
                <a href={`#${short(r.pkg)}-v${r.version}`}>{r.version}</a>
              </h2>
              <span className="release-pkg">{r.pkg}</span>
              {i === 0 && released && <span className="pill">latest</span>}
              <time dateTime={r.date}>{nice(r.date)}</time>
              <a href={r.url} rel="noopener" className="release-diff" aria-label={`The diff for ${r.pkg} ${r.version}`}>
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
