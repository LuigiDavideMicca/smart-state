import type { Head, HeadContext, LoaderContext } from "borgo-framework";
import { href, Island, notFound, redirect } from "borgo-framework";
import { Logo } from "@/components/Logos";
import { pageCard } from "@/lib/card";
import { BY_ID, FRAMEWORKS, type Cell } from "@/lib/frameworks";
import { npm, seo } from "@/lib/site";
import { SITES, here, siteOf } from "@/sites";
import { isFw, NAMES, type Fw } from "@/widgets/shared";

// one page per framework, /react to /vanilla: what that package is, its
// install and first state, what only it gets, a live demo in it, and how it
// compares with what that framework's developers use today. The old
// subdomains of the Vue and Nuxt packages are sent here. Each framework also
// has a site of its own, linked from here; on those sites, /vue and the like
// lead to the framework's own site (and /vanilla to the family's page).
export const hydrate = false;
export const revalidate = 3600;

export async function loader({ params, site }: LoaderContext) {
  const fw = params.fw;
  if (!isFw(fw)) return notFound();
  if (here(site).id !== "family") {
    const own = siteOf(fw);
    return redirect(own ? `${own.origin}/` : `${SITES.family.origin}/vanilla`, 301);
  }
  const { version, samples, sizes } = await import("@/samples.gen");
  const size = sizes[fw === "nuxt" ? "vue" : fw === "vanilla" ? "core" : fw];
  return { fw, version, quick: samples.quickstart[fw], memory: samples.memory[fw], size };
}

type Props = Exclude<Awaited<ReturnType<typeof loader>>, Response>;

export const head = ({ fw, version }: Props, { site }: HeadContext): Head => {
  const f = BY_ID[fw];
  const own = here(site);
  const software = {
    "@context": "https://schema.org",
    "@type": "SoftwareSourceCode",
    name: f.pkg,
    description: f.lede,
    url: `${own.origin}/${fw}`,
    codeRepository: `https://github.com/LuigiDavideMicca/smart-state/tree/main/packages/${fw === "vanilla" ? "core" : fw}`,
    programmingLanguage: "TypeScript",
    runtimePlatform: NAMES[fw as Fw],
    license: "https://opensource.org/licenses/MIT",
    version,
    isPartOf: { "@id": `${own.origin}/#software` },
  };
  return seo(own, `/${fw}`, `${f.pkg}: ${f.pitch.replace(/\.$/, "")}`, f.lede, { jsonLd: software });
};
export const card = pageCard<Props>(({ fw }) => ({ kicker: BY_ID[fw].pkg, title: BY_ID[fw].pitch, tint: fw }));

const SIGN: Record<Cell, string> = { yes: "✓", no: "✕", partial: "◐" };
const SAY: Record<Cell, string> = { yes: "Yes", no: "No", partial: "Partly" };

const NUXT_CONFIG = `export default defineNuxtConfig({
  modules: ['@smart-state/nuxt'],
  smartState: {
    // optional: defaults for every useSmartState call
    defaults: { syncTabs: true },
  },
})`;

export default function FrameworkPage({ fw, version, quick, size }: Props) {
  const f = BY_ID[fw];
  const others = FRAMEWORKS.filter((o) => o.id !== fw);
  return (
    <main className="fwpage" data-page-fw={fw}>
      <Island name="Visit" props={{ fw }} />
      <section className="fw-hero">
        <div className="hero-aura" aria-hidden="true" />
        <div className="wrap fw-hero-in">
          <div>
            <p className="eyebrow">
              <span className="fw-badge">
                <Logo fw={fw} size={16} />
                {f.name}
              </span>
              <code>{f.pkg}</code> · v{version}
            </p>
            <h1>{f.pitch}</h1>
            <p className="lede">{f.lede}</p>
            <div className="actions">
              <button type="button" className="cmd" data-copy={f.install} aria-label={`Copy: ${f.install}`}>
                <span className="cmd-sign" aria-hidden="true">
                  $
                </span>
                <code>{f.install}</code>
                <span className="cmd-copy" data-copy-label>
                  Copy
                </span>
              </button>
              <a className="btn primary big" href={href("/docs/[slug]", { slug: "getting-started" })}>
                Get started <span aria-hidden="true">→</span>
              </a>
            </div>
            <ul className="fw-facts">
              <li>
                <b>{(size / 1024).toFixed(1)} kB</b> min+gzip, engine included
              </li>
              <li>{f.peer}</li>
              <li>
                <a href={href("/docs/api/[pkg]", { pkg: fw === "vanilla" ? "core" : fw })}>API reference</a> ·{" "}
                <a href={npm(f.pkg)} rel="noopener">
                  npm
                </a>
              </li>
            </ul>
            {siteOf(fw) && (
              <p className="fw-own">
                <a href={`${siteOf(fw)!.origin}/`}>
                  The {f.name} site: guide, examples and API, written for {f.name} <span aria-hidden="true">↗</span>
                </a>
              </p>
            )}
            {f.old && (
              <p className="fw-old">
                Formerly <code>{f.old}</code>: its last release still works and re-exports this package, but the name is deprecated and stays at 0.5.{" "}
                <a href={href("/migrate", null, { hash: f.old })}>Moving takes two lines.</a>
              </p>
            )}
          </div>
          <div className="fw-quick" data-copy-root="">
            {fw === "nuxt" && (
              <div className="code-plain">
                <pre className="code" data-lang="ts">
                  <span className="code-title">nuxt.config.ts</span>
                  <code>{NUXT_CONFIG}</code>
                </pre>
              </div>
            )}
            <div className="code-plain" data-copy-root="">
              <button type="button" className="copy" data-copy="" aria-label="Copy the code">
                <span data-copy-label>Copy</span>
              </button>
              <div dangerouslySetInnerHTML={{ __html: quick }} />
            </div>
          </div>
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <p className="eyebrow" data-reveal>
            Only in {f.name}
          </p>
          <h2 data-reveal>What this package adds to the engine.</h2>
          <ul className="own">
            {f.own.map((o) => (
              <li key={o.title} data-reveal>
                {o.code && <code className="f-tag">{o.code}</code>}
                <h3>{o.title}</h3>
                <p>{o.say}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="band demos-band" aria-labelledby="fw-demo-h">
        <div className="wrap">
          <p className="eyebrow" data-reveal>
            Live, in {f.name}
          </p>
          <h2 id="fw-demo-h" data-reveal>
            Type, pick a colour, <em>reload</em>.
          </h2>
          <p className="sub" data-reveal>
            {fw === "nuxt"
              ? "In the browser, a Nuxt app runs @smart-state/vue: this is that, the same code your pages run once hydrated."
              : `This runs ${f.pkg} in your browser. Every other framework's page shows the same state: it is one key.`}
          </p>
          <div className="demo-live solo" data-reveal>
            <Island name="Demo" props={{ kind: "prefs" }} client="visible" />
          </div>
        </div>
      </section>

      <section className="band" aria-labelledby="fw-compare-h">
        <div className="wrap">
          <p className="eyebrow" data-reveal>
            Honestly
          </p>
          <h2 id="fw-compare-h" data-reveal>
            How it compares in {f.name}.
          </h2>
          <div className="compare-wrap" data-reveal>
            <table className="compare">
              <thead>
                <tr>
                  <th scope="col">
                    <span className="sr-only">Feature</span>
                  </th>
                  <th scope="col" className="us">
                    {f.pkg}
                  </th>
                  {f.compare.against.map((a) => (
                    <th scope="col" key={a}>
                      {a}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {f.compare.rows.map((row) => (
                  <tr key={row.what}>
                    <th scope="row">{row.what}</th>
                    {row.cells.map(([kind, note], i) => (
                      <td key={i} className={i === 0 ? "us" : undefined} data-kind={kind}>
                        <span className="sign" aria-hidden="true">
                          {SIGN[kind]}
                        </span>
                        <span className={note ? "note" : "sr-only"}>{note || SAY[kind]}</span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="fair" data-reveal>
            <p className="fair-h">To be fair</p>
            <p>{f.compare.fair}</p>
          </div>
        </div>
      </section>

      <section className="band" aria-labelledby="fw-others-h">
        <div className="wrap">
          <p className="eyebrow" data-reveal>
            The rest of the family
          </p>
          <h2 id="fw-others-h" data-reveal>
            Same engine, same format, <em>other frameworks</em>.
          </h2>
          <ul className="fws small">
            {others.map((o) => (
              <li key={o.id} data-reveal>
                <a className="fwcard" href={href("/[fw]", { fw: o.id })} data-fw={o.id}>
                  <span className="fwcard-top">
                    <span className="fwcard-logo">
                      <Logo fw={o.id} size={20} />
                    </span>
                  </span>
                  <span className="fwcard-name">{o.name}</span>
                  <code className="fwcard-pkg">{o.pkg}</code>
                  <span className="fwcard-pitch">{o.pitch}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </main>
  );
}
