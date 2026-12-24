import { href, Island, type HeadContext, type LoaderContext } from "borgo-framework";
import { FwCode, FwText } from "@/components/Fw";
import { FwHome, homeGraph } from "@/components/FwHome";
import { Logo } from "@/components/Logos";
import { SponsorBand } from "@/components/Sponsor";
import { pageCard } from "@/lib/card";
import { FRAMEWORKS, type Cell } from "@/lib/frameworks";
import { AUTHOR, LAUNCHED, AUTHOR_GITHUB, AUTHOR_SITE, BLOG_POST, DESCRIPTION, ISSUES, REPO, npm, seo } from "@/lib/site";
import { here, siteOf } from "@/sites";
import { stats } from "@/lib/stats";
import { FWS, NAMES } from "@/widgets/shared";

// not one byte of page JavaScript: what moves on this page is islands
export const hydrate = false;
// the same for every reader for an hour, numbers included
export const revalidate = 3600;

// the family's home, or a framework site's (components/FwHome.tsx)
export async function loader({ site: asked }: LoaderContext) {
  const { id: site } = here(asked);
  const { version, samples, sizes, homes } = await import("@/samples.gen");
  if (site === "family") return { version, family: { samples, sizes, numbers: await stats() }, child: null };
  const { COPY } = await import("@/lib/copies");
  return {
    version,
    family: null,
    child: {
      site,
      copy: COPY[site],
      size: sizes[site === "nuxt" ? "vue" : site],
      code: homes[site],
      demos: { prefs: samples.prefs[site], tabs: samples.tabs[site], otp: samples.otp[site] },
    },
  };
}

type Props = Exclude<Awaited<ReturnType<typeof loader>>, Response>;
type FamilyProps = { version: string } & NonNullable<Props["family"]>;

// what a search engine reads of the family's home: the software, its author and the site
function familyGraph(origin: string, version: string) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareSourceCode",
        "@id": `${origin}/#software`,
        name: "smart-state",
        description: DESCRIPTION,
        url: origin,
        codeRepository: REPO,
        programmingLanguage: "TypeScript",
        runtimePlatform: ["React", "Vue", "Nuxt", "Solid", "Svelte", "JavaScript"],
        license: "https://opensource.org/licenses/MIT",
        version,
        author: { "@id": `${AUTHOR_SITE}/#person` },
      },
      { "@type": "Person", "@id": `${AUTHOR_SITE}/#person`, name: AUTHOR, url: AUTHOR_SITE, sameAs: [AUTHOR_GITHUB] },
      { "@type": "WebSite", "@id": `${origin}/#website`, url: origin, name: "smart-state", description: DESCRIPTION, inLanguage: "en" },
    ],
  };
}

export const head = ({ child, version }: Props, { site }: HeadContext) => {
  const own = here(site);
  return child
    ? seo(own, "/", child.copy.title, child.copy.description, { whole: true, jsonLd: homeGraph(own, child.copy, version) })
    : seo(own, "/", "smart-state", DESCRIPTION, { jsonLd: familyGraph(own.origin, version) });
};

export const card = pageCard<Props>(({ version, child }, site) =>
  child
    ? { kicker: `${site.pkg} ${version}`, title: child.copy.tagline, foot: `${site.name} · persist · sync · expire · migrate` }
    : {
        kicker: `smart-state ${version}`,
        title: "State that remembers. In every framework.",
        foot: "persist · share · sync · expire · migrate",
      },
);

const FEATURES: Array<{ tag: string; title: string; say: string; href: string }> = [
  { tag: "persist", title: "Persistence", say: "localStorage, sessionStorage, a cookie, IndexedDB, the URL or any storage of your own. Restored on load, written on change.", href: "/docs/persistence" },
  { tag: "storageKey", title: "Shared by key", say: "Everything using a key sees the same value at once: components, islands, frameworks. No provider, no store to wire.", href: "/docs/persistence#shared-by-key" },
  { tag: "syncTabs", title: "Cross-tab sync", say: "Over the storage event or a BroadcastChannel, sessionStorage included.", href: "/docs/cross-tab-sync" },
  { tag: "ttl", title: "TTL", say: "A sliding expiry on writes. Open tabs reset on time; stale entries are deleted.", href: "/docs/ttl" },
  { tag: "version · migrate", title: "Versioned migrations", say: "Upgrade shapes stored by older releases, once. Values from a newer release are left alone.", href: "/docs/validation-and-migrations#versions-and-migrations" },
  { tag: "schema", title: "Standard Schema", say: "Zod, Valibot, ArkType or a parse function. Invalid data falls back to the initial value.", href: "/docs/validation-and-migrations" },
  { tag: "writeDebounce", title: "Debounced writes", say: "One write when the typing pauses, flushed on page hide, when the last user leaves, and with flush().", href: "/docs/debounce-and-flush" },
  { tag: "cookieStorage", title: "No-flash SSR", say: "A cookie the server reads with readSmartCookie: the stored value from the first byte.", href: "/docs/cookies-and-ssr" },
  { tag: "SSR", title: "Server-safe", say: "No state shared between requests, no hydration mismatch, no typeof window in your code.", href: "/docs/cookies-and-ssr#what-happens-on-the-server" },
  { tag: "getSmartState", title: "By key, from anywhere", say: "Get, set, reset, clear and subscribe from an API client, a router guard, anywhere.", href: "/docs/outside-react" },
  { tag: "SmartStateRegistry", title: "Typed keys", say: "Declare your keys once, and every keyed read, write and cookie is typed.", href: "/docs/typescript#typed-keys" },
  { tag: "{\"__vss\":1}", title: "One format", say: "Every package reads what the others write, byte for byte. Move a page from Vue to React and keep your users' data.", href: "/docs/one-memory" },
];

const DEMOS: Array<{ id: string; kind: "prefs" | "tabs" | "otp"; n: string; title: string; say: string }> = [
  {
    id: "demo-prefs",
    kind: "prefs",
    n: "01",
    title: "It survives a reload. And a framework.",
    say: "Pick a colour, type your name, reload: it is all still there. Now switch framework at the top of the page: the same state, in another framework. Storage is written once the typing pauses.",
  },
  {
    id: "demo-tabs",
    kind: "tabs",
    n: "02",
    title: "Every tab, the same number.",
    say: "Open this page in a second tab, pick another framework there, and press the buttons in either. The change crosses over a BroadcastChannel, from one framework to the other.",
  },
  {
    id: "demo-otp",
    kind: "otp",
    n: "03",
    title: "Values that let go on time.",
    say: "A code with a 15-second ttl. The ring reads the deadline smart-state wrote into storage. At zero the state goes back to its initial value, in this tab and every other, without a reload.",
  },
];

const SIGN: Record<Cell, string> = { yes: "✓", no: "✕", partial: "◐" };
const SAY: Record<Cell, string> = { yes: "Yes", no: "No", partial: "Partly" };

const kb = (bytes: number) => (bytes / 1024).toFixed(1);
const fmt = (n: number) => new Intl.NumberFormat("en").format(n);

function Install() {
  return (
    <>
      {FRAMEWORKS.map((f) => (
        <button key={f.id} type="button" className="cmd fwx-i" data-fw={f.id} data-copy={f.install} aria-label={`Copy: ${f.install}`}>
          <span className="cmd-sign" aria-hidden="true">
            $
          </span>
          <code>{f.install}</code>
          <span className="cmd-copy" data-copy-label>
            Copy
          </span>
        </button>
      ))}
    </>
  );
}

export default function Home({ version, family, child }: Props) {
  if (child) return <FwHome {...child} version={version} />;
  return <FamilyHome version={version} {...family!} />;
}

function FamilyHome({ version, samples, sizes, numbers }: FamilyProps) {
  const sizeOf = (fw: (typeof FWS)[number]) => sizes[fw === "nuxt" ? "vue" : fw === "vanilla" ? "core" : fw];

  return (
    <main className="home">
      <section className="hero" aria-labelledby="hero-h">
        <div className="hero-aura" aria-hidden="true" />
        <div className="hero-in">
          <div className="hero-text">
            <p className="eyebrow">
              <span className="eyebrow-dot" aria-hidden="true" />
              v{version}
              {!LAUNCHED && " · coming soon"} · MIT · zero dependencies
            </p>
            <h1 id="hero-h">
              State that <em data-text="remembers.">remembers.</em>
              <span className="h1-2">In every framework.</span>
            </h1>
            <p className="lede">
              Persist it, share it across components, tabs and frameworks, let it expire, migrate it, validate it. One small engine, one storage format, and
              the API your framework already speaks.
            </p>
            <div className="hero-fws" aria-label="Frameworks">
              {FWS.map((fw) => (
                <a key={fw} href={href("/[fw]", { fw })} className="hero-fw" data-fw={fw}>
                  <Logo fw={fw} size={16} />
                  {fw === "vanilla" ? "JS" : NAMES[fw]}
                </a>
              ))}
            </div>
            <div className="actions">
              <a className="btn primary big" href={href("/docs/[slug]", { slug: "getting-started" })}>
                Get started
                <span aria-hidden="true">→</span>
              </a>
              <Install />
            </div>
          </div>
          <div className="hero-side">
            <Island name="Orbit" />
          </div>
        </div>
        <p className="hero-hint">
          <span className="hint-dot" aria-hidden="true" />
          This is live: React, Vue, Svelte, Solid and plain JavaScript on one key. Press +1 on any of them, then reload the page.
        </p>
      </section>

      <section className="band pick-band" id="pick" aria-labelledby="pick-h">
        <div className="wrap pick">
          <div className="pick-text">
            <p className="eyebrow" data-reveal>
              Your framework
            </p>
            <h2 id="pick-h" data-reveal>
              Pick one. <em>The whole site follows.</em>
            </h2>
            <p className="sub" data-reveal>
              Every sample and every demo below switches to it, and the choice is remembered, with smart-state itself: the nav and this switcher are two
              components on one key. Each tab keeps its own, so two tabs can show two frameworks side by side.
            </p>
            <div data-reveal>
              <Island name="Switcher" />
            </div>
          </div>
          <div className="pick-code" data-reveal>
            <FwCode panes={samples.quickstart} label="Quick start" />
          </div>
        </div>
      </section>

      <section className="band demos-band" id="demos" aria-labelledby="demos-h">
        <div className="wrap">
          <p className="eyebrow" data-reveal>
            Live
          </p>
          <h2 id="demos-h" data-reveal>
            Don't take our word for it. <em>Reload.</em>
          </h2>
          <p className="sub" data-reveal>
            Three demos, running the packages in your browser, in the framework you picked. Each shows what is in your storage right now, and the few lines
            that put it there.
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
                    <Island name="Demo" props={{ kind: d.kind }} client="visible" />
                  </div>
                  <div className="demo-code">
                    <FwCode panes={samples[d.kind]} label={`Demo ${d.n}`} />
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="band memory-band" id="one-memory" aria-labelledby="memory-h">
        <div className="wrap memory-in">
          <div>
            <p className="eyebrow" data-reveal>
              One memory
            </p>
            <h2 id="memory-h" data-reveal>
              Six packages. <em>One format</em>, byte for byte.
            </h2>
            <p className="sub" data-reveal>
              Every package writes the same plain value, or the same small envelope once a ttl or a version is set, and talks on the same channel names. A
              React shell and a Vue widget on one page, a Svelte app replacing a Vue one: your users' state comes along. Byte-level fixtures in the
              repository keep it that way.
            </p>
            <p data-reveal>
              <a className="btn ghost" href={href("/docs/[slug]", { slug: "one-memory" })}>
                How the frameworks share it <span aria-hidden="true">→</span>
              </a>
            </p>
          </div>
          <div className="wire" data-reveal aria-label="What every package writes and listens to">
            <div className="wire-row">
              <span className="wire-k">localStorage["theme"]</span>
              <code>"dark"</code>
              <span className="wire-say">no ttl, no version: the plain value</span>
            </div>
            <div className="wire-row">
              <span className="wire-k">localStorage["cart"]</span>
              <code>
                {"{"}
                <b>"__vss":1</b>,"value":"[…]","expires":1767225600000,"v":2{"}"}
              </code>
              <span className="wire-say">with a ttl and a version: the envelope</span>
            </div>
            <div className="wire-row">
              <span className="wire-k">BroadcastChannel</span>
              <code>
                <b>vss:</b>cart · <b>vss:session:</b>cart
              </code>
              <span className="wire-say">one name per key, sessionStorage apart</span>
            </div>
            <div className="wire-fws" aria-hidden="true">
              {(["react", "vue", "solid", "svelte", "vanilla"] as const).map((fw) => (
                <span key={fw} data-fw={fw}>
                  <Logo fw={fw} size={18} />
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="band" id="features" aria-labelledby="features-h">
        <div className="wrap">
          <p className="eyebrow" data-reveal>
            One call
          </p>
          <h2 id="features-h" data-reveal>
            Everything you end up writing around <code>localStorage</code>, already written.
          </h2>
          <p className="sub" data-reveal>
            Each feature is one key of the same options object, with the same name in every framework.
          </p>
          <ul className="features">
            {FEATURES.map((f) => (
              <li key={f.title} data-reveal>
                <a href={f.href}>
                  <code className="f-tag">{f.tag}</code>
                  <h3>{f.title}</h3>
                  <p>{f.say}</p>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="band fws-band" id="frameworks" aria-labelledby="fws-h">
        <div className="wrap">
          <p className="eyebrow" data-reveal>
            The family
          </p>
          <h2 id="fws-h" data-reveal>
            The package for <em>your</em> framework.
          </h2>
          <p className="sub" data-reveal>
            Each one is a thin binding over the same engine. Sizes are each package as an app ships it, the engine included and the framework left out,
            minified and gzipped, measured when this site was built.
          </p>
          <ul className="fws">
            {FRAMEWORKS.map((f) => (
              <li key={f.id} data-reveal>
                <a className="fwcard" href={href("/[fw]", { fw: f.id })} data-fw={f.id}>
                  <span className="fwcard-top">
                    <span className="fwcard-logo">
                      <Logo fw={f.id} size={22} />
                    </span>
                    <span className="fwcard-size">{kb(sizeOf(f.id))} kB</span>
                  </span>
                  <span className="fwcard-name">{f.name}</span>
                  <code className="fwcard-pkg">{f.pkg}</code>
                  <span className="fwcard-pitch">{f.pitch}</span>
                  <span className="fwcard-foot">
                    {f.peer}
                    {f.old && <span className="fwcard-old">was {f.old}</span>}
                  </span>
                </a>
              </li>
            ))}
          </ul>
          <p className="fws-sites" data-reveal>
            <span>Each has a site of its own, written for its framework:</span>
            {FRAMEWORKS.filter((f) => siteOf(f.id)).map((f) => (
              <a key={f.id} href={`${siteOf(f.id)!.origin}/`} data-fw={f.id}>
                <Logo fw={f.id} size={14} />
                {siteOf(f.id)!.host}
              </a>
            ))}
          </p>
        </div>
      </section>

      <section className="band proof-band" aria-labelledby="proof-h">
        <div className="wrap">
          <p className="eyebrow" data-reveal>
            In numbers
          </p>
          <h2 id="proof-h" data-reveal>
            Numbers we can stand behind.
          </h2>
          <ul className="proof" data-reveal>
            <li>
              <b>{kb(Math.max(sizes.react, sizes.vue, sizes.solid, sizes.svelte))} kB</b>
              <span>the largest framework package, engine included, min+gzip</span>
            </li>
            <li>
              <b>0</b>
              <span>dependencies, in every package</span>
            </li>
            <li>
              <b>6</b>
              <span>ways in: React, Vue, Nuxt, Solid, Svelte and plain JavaScript</span>
            </li>
            {numbers.downloads !== null && (
              <li>
                <b>{fmt(numbers.downloads)}</b>
                <span>npm downloads last week, every package of the family together</span>
              </li>
            )}
            {numbers.stars !== null && (
              <li>
                <b>{fmt(numbers.stars)}</b>
                <span>
                  stars on{" "}
                  <a href={REPO} rel="noopener">
                    GitHub
                  </a>
                </span>
              </li>
            )}
            <li className="proof-you">
              <b>You?</b>
              <span>
                Using it in production?{" "}
                <a href={ISSUES} rel="noopener">
                  Tell us
                </a>
                , and your project goes here.
              </span>
            </li>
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
          <p className="sub" data-reveal>
            Against what people use in <FwText text={(fw) => NAMES[fw]} /> today. Pick another framework to see its table.
          </p>
          {FRAMEWORKS.map((f) => (
            <div key={f.id} className="fwx-i compare-set" data-fw={f.id}>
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
          ))}
        </div>
      </section>

      <SponsorBand />

      <section className="band closing" aria-labelledby="closing-h">
        <div className="wrap closing-in">
          <h2 id="closing-h" data-reveal>
            Give your state a <em>memory</em>.
          </h2>
          <div className="actions center" data-reveal>
            <Install />
            <a className="btn primary big" href={href("/docs/[slug]", { slug: "getting-started" })}>
              Read the guide
              <span aria-hidden="true">→</span>
            </a>
          </div>
          <p className="closing-more" data-reveal>
            Coming from <code>smart-state</code>, <code>vue-smart-state</code> or <code>nuxt-smart-state</code>? They keep working, and{" "}
            <a href={href("/migrate")}>moving takes two lines</a>. Why it exists, and what goes wrong with <code>localStorage</code> once server rendering, many tabs
            and stale data show up:{" "}
            <a href={BLOG_POST} rel="noopener">
              Persistent state in React and Next.js
            </a>
            . On{" "}
            <a href={npm("@smart-state/core")} rel="noopener">
              npm
            </a>{" "}
            and{" "}
            <a href={REPO} rel="noopener">
              GitHub
            </a>
            .
          </p>
        </div>
      </section>
    </main>
  );
}
