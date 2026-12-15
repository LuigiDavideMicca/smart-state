import { href, Island } from "borgo-framework";
import { Logo } from "@/components/Logos";
import { SponsorBand } from "@/components/Sponsor";
import type { SiteCopy } from "@/lib/copy";
import { BY_ID, type Cell } from "@/lib/frameworks";
import { AUTHOR, AUTHOR_GITHUB, AUTHOR_SITE, REPO, npm } from "@/lib/site";
import { CHILD_IDS, SITES, type ChildId, type Here } from "@/sites";

// The home page of a framework's own site: the same design as the family's,
// in that framework's colour, every word its own (sites/<framework>/copy.ts),
// every demo and sample in that framework only.

export type FwHomeProps = {
  site: ChildId;
  copy: SiteCopy;
  version: string;
  size: number;
  code: { hero: string; ssr: string };
  demos: Record<"prefs" | "tabs" | "otp", string>;
};

const SIGN: Record<Cell, string> = { yes: "✓", no: "✕", partial: "◐" };
const SAY: Record<Cell, string> = { yes: "Yes", no: "No", partial: "Partly" };

const NUXT_CONFIG = `export default defineNuxtConfig({
  modules: ['@smart-state/nuxt'],
})`;

// the illustration the old Nuxt site opened with: one load, four moments,
// with the theme in localStorage and with it in a cookie
type Frame = { at: string; what: string; paint: "none" | "light" | "dark"; flash?: boolean };
const WITHOUT: Frame[] = [
  { at: "request", what: "HTML on its way", paint: "none" },
  { at: "first paint", what: "the server's default", paint: "light" },
  { at: "hydration", what: "still the default", paint: "light" },
  { at: "after mount", what: "localStorage read: dark", paint: "dark", flash: true },
];
const WITH: Frame[] = [
  { at: "request", what: "the cookie goes with it", paint: "none" },
  { at: "first paint", what: "dark, from the HTML", paint: "dark" },
  { at: "hydration", what: "dark, same as the HTML", paint: "dark" },
  { at: "after mount", what: "nothing left to change", paint: "dark" },
];

function Strip({ label, code, frames, kind }: { label: string; code: string; frames: Frame[]; kind: "without" | "with" }) {
  return (
    <div className="strip" data-kind={kind}>
      <p className="strip-label">
        <span>{label}</span>
        <code>{code}</code>
      </p>
      <ol className="frames">
        {frames.map((f, i) => (
          <li key={f.at} className="frame" data-paint={f.paint} data-flash={f.flash ? "" : undefined} style={{ ["--i" as string]: i }}>
            <div className="screen" aria-hidden="true">
              <span className="screen-bar" />
              <span className="screen-line w1" />
              <span className="screen-line w2" />
              <span className="screen-line w3" />
              {f.flash && <span className="screen-flash">flash</span>}
            </div>
            <p className="frame-at">{f.at}</p>
            <p className="frame-what">{f.what}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Install({ site }: { site: ChildId }) {
  const f = BY_ID[site];
  return (
    <button type="button" className="cmd" data-copy={f.install} aria-label={`Copy: ${f.install}`}>
      <span className="cmd-sign" aria-hidden="true">
        $
      </span>
      <code>{f.install}</code>
      <span className="cmd-copy" data-copy-label>
        Copy
      </span>
    </button>
  );
}

function Code({ html, label, className = "code-plain" }: { html: string; label: string; className?: string }) {
  return (
    <div className={className} data-copy-root="">
      <button type="button" className="copy" data-copy="" aria-label={`Copy ${label}`}>
        <span data-copy-label>Copy</span>
      </button>
      <div dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}

// what a search engine reads of a framework's home: the package, its author,
// the site and the questions it answers, under the site's own origin
export function homeGraph(s: Here, copy: SiteCopy, version: string) {
  const site = s.id;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareSourceCode",
        "@id": `${s.origin}/#software`,
        name: s.pkg,
        description: copy.description,
        url: s.origin,
        codeRepository: `${REPO}/tree/main/packages/${site}`,
        programmingLanguage: "TypeScript",
        runtimePlatform: s.name,
        license: "https://opensource.org/licenses/MIT",
        version,
        author: { "@id": `${AUTHOR_SITE}/#person` },
        isPartOf: { "@id": `${SITES.family.origin}/#software` },
      },
      { "@type": "Person", "@id": `${AUTHOR_SITE}/#person`, name: AUTHOR, url: AUTHOR_SITE, sameAs: [AUTHOR_GITHUB] },
      { "@type": "WebSite", "@id": `${s.origin}/#website`, url: s.origin, name: s.brand, description: copy.description, inLanguage: "en" },
      {
        "@type": "FAQPage",
        mainEntity: copy.faq.map((q) => ({ "@type": "Question", name: q.q, acceptedAnswer: { "@type": "Answer", text: q.a } })),
      },
    ],
  };
}

export function FwHome({ site, copy, version, size, code, demos }: FwHomeProps) {
  const s = SITES[site];
  const f = BY_ID[site];
  const DEMOS = (["prefs", "tabs", "otp"] as const).map((kind, i) => ({ kind, id: `demo-${kind}`, n: String(i + 1).padStart(2, "0"), ...copy.demos[kind] }));
  const others = CHILD_IDS.filter((id) => id !== site);

  return (
    <main className="home fwhome" data-page-fw={site}>
      <section className="fw-hero" aria-labelledby="hero-h">
        <div className="hero-aura" aria-hidden="true" />
        <div className="wrap fw-hero-in">
          <div>
            <p className="eyebrow">
              <span className="fw-badge">
                <Logo fw={site} size={16} />
                {s.name}
              </span>
              <code>{s.pkg}</code> · v{version} · MIT
            </p>
            <h1 id="hero-h">
              {copy.hero.h1} <em>{copy.hero.h1em}</em>
            </h1>
            <p className="lede">{copy.hero.lede}</p>
            <div className="actions">
              <Install site={site} />
              <a className="btn primary big" href={href("/docs/[slug]", { slug: "getting-started" })}>
                Get started <span aria-hidden="true">→</span>
              </a>
            </div>
            <ul className="fw-facts">
              <li>
                <b>{(size / 1024).toFixed(1)} kB</b> min+gzip, engine included
              </li>
              <li>{f.peer}</li>
              <li>0 dependencies</li>
            </ul>
            {s.old && (
              <p className="fw-old">
                Formerly <code>{s.old}</code>: its last release still works and re-exports this package, but the name is deprecated and stays at 0.5. <a href={href("/migrate")}>Moving takes two lines.</a>
              </p>
            )}
          </div>
          <div className="fw-quick">
            {site === "nuxt" && (
              <div className="code-plain">
                <pre className="code" data-lang="ts">
                  <span className="code-title">nuxt.config.ts</span>
                  <code>{NUXT_CONFIG}</code>
                </pre>
              </div>
            )}
            <Code html={code.hero} label="the code" />
          </div>
        </div>
      </section>

      <section className="band" id="why" aria-labelledby="why-h">
        <div className="wrap">
          <p className="eyebrow" data-reveal>
            Why {s.pkg}
          </p>
          <h2 id="why-h" data-reveal>
            {copy.why.h2} <em>{copy.why.h2em}</em>
          </h2>
          <p className="sub" data-reveal>
            {copy.why.sub}
          </p>
          <ul className="own">
            {copy.why.cards.map((c) => (
              <li key={c.title} data-reveal>
                {c.code && <code className="f-tag">{c.code}</code>}
                <h3>{c.title}</h3>
                <p>{c.say}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="band demos-band" id="demos" aria-labelledby="demos-h">
        <div className="wrap">
          <p className="eyebrow" data-reveal>
            Live, in {s.name}
          </p>
          <h2 id="demos-h" data-reveal>
            {copy.demos.h2}
          </h2>
          <p className="sub" data-reveal>
            {copy.demos.sub}
          </p>
          <div className="demos">
            {DEMOS.map((d) => (
              <article className="demo" id={d.id} key={d.id} aria-labelledby={`${d.id}-h`}>
                <header className="demo-head" data-reveal>
                  <span className="demo-n">{d.n}</span>
                  <div>
                    <h3 id={`${d.id}-h`}>{d.title}</h3>
                    <p>{d.say}</p>
                  </div>
                </header>
                <div className="demo-body" data-reveal>
                  <div className="demo-live">
                    <Island name="Demo" props={{ kind: d.kind, fw: site }} client="visible" />
                  </div>
                  <Code html={demos[d.kind]} label={`the code of demo ${d.n}`} className="code-plain demo-code" />
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="band ssr-band" id="ssr" aria-labelledby="ssr-h">
        {/* the old Nuxt site's address for this band */}
        {site === "nuxt" && <span id="no-flash" />}
        <div className="wrap">
          <p className="eyebrow" data-reveal>
            {copy.ssr.eyebrow}
          </p>
          <h2 id="ssr-h" data-reveal>
            {copy.ssr.h2} <em>{copy.ssr.h2em}</em>
          </h2>
          <p className="sub" data-reveal>
            {copy.ssr.say}
          </p>
          {site === "nuxt" && (
            <div className="film" data-reveal>
              <Strip label="Without the cookie" code="localStorage" frames={WITHOUT} kind="without" />
              <Strip label="With it" code="storage: useCookieStorage()" frames={WITH} kind="with" />
            </div>
          )}
          <div className="ssr-code" data-reveal>
            <Code html={code.ssr} label="the server rendering example" />
          </div>
          <p className="ssr-cta" data-reveal>
            <a className="btn primary" href={copy.ssr.href ?? "/examples"}>
              {copy.ssr.cta} <span aria-hidden="true">→</span>
            </a>
          </p>
        </div>
      </section>

      <section className="band" id="features" aria-labelledby="features-h">
        <div className="wrap">
          <p className="eyebrow" data-reveal>
            One call
          </p>
          <h2 id="features-h" data-reveal>
            {copy.features.h2}
          </h2>
          <p className="sub" data-reveal>
            {copy.features.sub}
          </p>
          <ul className="features">
            {copy.features.items.map((it) => (
              <li key={it.title} data-reveal>
                <a href={it.href}>
                  <code className="f-tag">{it.tag}</code>
                  <h3>{it.title}</h3>
                  <p>{it.say}</p>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="band" id="compare" aria-labelledby="compare-h">
        <div className="wrap">
          <p className="eyebrow" data-reveal>
            Honestly
          </p>
          <h2 id="compare-h" data-reveal>
            How it compares, <em>including where it doesn't win.</em>
          </h2>
          <div className="compare-wrap" data-reveal>
            <table className="compare">
              <thead>
                <tr>
                  <th scope="col">
                    <span className="sr-only">Feature</span>
                  </th>
                  <th scope="col" className="us">
                    {s.pkg}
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
            <p>{copy.fair}</p>
          </div>
        </div>
      </section>

      <section className="band" id="faq" aria-labelledby="faq-h">
        <div className="wrap faq-in">
          <div>
            <p className="eyebrow" data-reveal>
              Questions
            </p>
            <h2 id="faq-h" data-reveal>
              Asked <em>often</em>.
            </h2>
          </div>
          <div className="faq" data-reveal>
            {copy.faq.map((q) => (
              <details key={q.q}>
                <summary>{q.q}</summary>
                <p>{q.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="band fws-band" id="family" aria-labelledby="family-h">
        <div className="wrap">
          <p className="eyebrow" data-reveal>
            The family
          </p>
          <h2 id="family-h" data-reveal>
            One engine, one format, <em>every framework</em>.
          </h2>
          <p className="sub" data-reveal>
            {s.pkg} is one of six packages on the same engine. They write the same bytes and talk on the same channels, so a page in another framework
            reads what this one stored.{" "}
            <a href={`${SITES.family.origin}/`}>See them all together</a>, or the site of each one:
          </p>
          <ul className="fws small">
            {others.map((o) => (
              <li key={o} data-reveal>
                <a className="fwcard" href={`${SITES[o].origin}/`} data-fw={o}>
                  <span className="fwcard-top">
                    <span className="fwcard-logo">
                      <Logo fw={o} size={20} />
                    </span>
                  </span>
                  <span className="fwcard-name">{SITES[o].name}</span>
                  <code className="fwcard-pkg">{SITES[o].pkg}</code>
                  <span className="fwcard-pitch">{BY_ID[o].pitch}</span>
                </a>
              </li>
            ))}
            <li data-reveal>
              <a className="fwcard" href={`${SITES.family.origin}/vanilla`} data-fw="vanilla">
                <span className="fwcard-top">
                  <span className="fwcard-logo">
                    <Logo fw="vanilla" size={20} />
                  </span>
                </span>
                <span className="fwcard-name">Vanilla JS</span>
                <code className="fwcard-pkg">@smart-state/core</code>
                <span className="fwcard-pitch">{BY_ID.vanilla.pitch}</span>
              </a>
            </li>
          </ul>
        </div>
      </section>

      <SponsorBand />

      <section className="band closing" aria-labelledby="closing-h">
        <div className="wrap closing-in">
          <h2 id="closing-h" data-reveal>
            {copy.closing.h2} <em>{copy.closing.h2em}</em>
          </h2>
          <div className="actions center" data-reveal>
            <Install site={site} />
            <a className="btn primary big" href={href("/docs/[slug]", { slug: "getting-started" })}>
              Read the guide
              <span aria-hidden="true">→</span>
            </a>
          </div>
          <p className="closing-more" data-reveal>
            {copy.closing.say} On{" "}
            <a href={npm(s.pkg)} rel="noopener">
              npm
            </a>{" "}
            and{" "}
            <a href={`${REPO}/tree/main/packages/${site}`} rel="noopener">
              GitHub
            </a>
            .
          </p>
        </div>
      </section>
    </main>
  );
}
