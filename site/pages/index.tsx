import { Island } from "borgo-framework";
import { SponsorBand } from "@/components/Sponsor";
import { pageCard } from "@/lib/card";
import { AUTHOR, AUTHOR_GITHUB, AUTHOR_SITE, BLOG_POST, DESCRIPTION, INSTALL, NPM, NUXT_REPO, ORIGIN, REPO, VUE_REPO, ld, seo } from "@/lib/site";

export const head = () => seo("/", "smart-state");
// not one byte of page JavaScript: what moves on this page is islands, and
// each demo is one, running the published package
export const hydrate = false;
// the same for every reader until the next deploy
export const revalidate = 3600;

export async function loader() {
  const { version, snippets } = await import("@/content.gen");
  return { version, snippets };
}

type Props = Exclude<Awaited<ReturnType<typeof loader>>, Response>;

export const card = pageCard<Props>(({ version }) => ({ kicker: `smart-state ${version}`, title: "React's useState, grown up.", foot: "persist · share · sync · expire · migrate" }));

const FEATURES: Array<{ tag: string; title: string; say: string; href: string }> = [
  { tag: "persist", title: "Persistence", say: "localStorage, sessionStorage, a cookie or any sync backend. Restored on load, written on change.", href: "/docs/persistence" },
  { tag: "storageKey", title: "Shared by key", say: "Every component using a key sees the same value at once. No provider, no store to create.", href: "/docs/persistence#shared-by-key" },
  { tag: "syncTabs", title: "Cross-tab sync", say: "Over the storage event or a BroadcastChannel, sessionStorage included.", href: "/docs/cross-tab-sync" },
  { tag: "ttl", title: "TTL", say: "A sliding expiry on writes. Open tabs reset on time; stale entries are deleted.", href: "/docs/ttl" },
  { tag: "version · migrate", title: "Versioned migrations", say: "Upgrade shapes stored by older releases, and write them back once. Values from a newer release are left alone.", href: "/docs/validation-and-migrations#versions-and-migrations" },
  { tag: "schema", title: "Standard Schema", say: "Zod 4, Valibot, ArkType or a parse function. Invalid data falls back to the initial value.", href: "/docs/validation-and-migrations" },
  { tag: "writeDebounce", title: "Debounced writes", say: "One write when the typing pauses, flushed on page hide, on unmount and with flush().", href: "/docs/debounce-and-flush" },
  { tag: "cookieStorage", title: "No-flash SSR", say: "A cookie the server reads with readSmartCookie: the stored value from the first byte.", href: "/docs/cookies-and-ssr" },
  { tag: "'use client'", title: "Next.js-safe", say: "No state shared between requests, no hydration mismatch, no typeof window in your code.", href: "/docs/cookies-and-ssr#what-happens-on-the-server" },
  { tag: "useSmartSelector", title: "Selectors", say: "Re-render only when the slice you read changes.", href: "/docs/selectors" },
  { tag: "getSmartState", title: "Outside React", say: "Get, set, reset, clear and subscribe from an API client, a router guard, anywhere.", href: "/docs/outside-react" },
  { tag: "SmartStateRegistry", title: "Typed keys", say: "Declare your keys once, and keyed reads, selectors and updaters are typed.", href: "/docs/typescript#typed-keys" },
];

type Cell = "yes" | "no" | "partial" | "you";
const COMPARE: Array<{ what: string; cells: Array<[Cell, string]> }> = [
  { what: "Bundle size", cells: [["partial", "~3.5 kB, zero deps"], ["yes", "~1.3 kB"], ["yes", "~0.7 kB"], ["you", "0 kB — you maintain it"]] },
  { what: "TTL / expiry", cells: [["yes", ""], ["no", ""], ["no", ""], ["you", "you write it"]] },
  { what: "Versioned migrations", cells: [["yes", ""], ["yes", ""], ["no", ""], ["you", "you write it"]] },
  { what: "Validation (Standard Schema / parse)", cells: [["yes", ""], ["no", "bring your own"], ["no", ""], ["you", "you write it"]] },
  { what: "Debounced writes + flush on page hide", cells: [["yes", ""], ["no", ""], ["no", ""], ["you", "you write it"]] },
  { what: "Shared state, no provider", cells: [["yes", ""], ["yes", "store API"], ["yes", ""], ["you", "you write it"]] },
  { what: "Cross-tab sync", cells: [["yes", "storage + broadcast"], ["partial", "third-party middleware"], ["yes", "storage event"], ["you", "you write it"]] },
  { what: "Custom storage", cells: [["yes", "sync"], ["yes", "sync + async"], ["no", ""], ["you", "you write it"]] },
  { what: "Cookie / SSR no-flash recipe", cells: [["yes", "built-in cookieStorage"], ["partial", "possible via custom storage"], ["no", ""], ["you", "you write it"]] },
];
const SIGN: Record<Cell, string> = { yes: "✓", no: "✕", partial: "◐", you: "…" };
const SAY: Record<Cell, string> = { yes: "Yes", no: "No", partial: "Partly", you: "By hand" };

const DEMOS: Array<{ id: string; island: string; n: string; title: string; say: string; snippet: "prefs" | "sync" | "ttl" | "draft" | "migrate"; note?: string }> = [
  {
    id: "demo-prefs",
    island: "Prefs",
    n: "01",
    title: "It survives a reload. And it is shared.",
    say: "Pick an accent and a radius, then reload: the choice is restored. The preview is a second component that reads the same key, with no provider between them.",
    snippet: "prefs",
  },
  {
    id: "demo-sync",
    island: "TabSync",
    n: "02",
    title: "Every tab, the same number.",
    say: "Open this page in a second tab and press the buttons in either. The change crosses over a BroadcastChannel, and the number lights up where it lands.",
    snippet: "sync",
  },
  {
    id: "demo-ttl",
    island: "Expiring",
    n: "03",
    title: "Values that let go on time.",
    say: "A code with a 15-second ttl. The ring reads the deadline smart-state wrote into storage. At zero the state goes back to its initial value, in this tab and every other, without a reload.",
    snippet: "ttl",
  },
  {
    id: "demo-draft",
    island: "Draft",
    n: "04",
    title: "Type freely. Write once.",
    say: "Every keystroke updates the state at once; storage is written when the typing pauses. Count the changes against the writes, then reload: nothing is lost.",
    snippet: "draft",
    note: "To count the writes, the demo passes a storage backend that wraps localStorage and counts each setItem. Otherwise, the hook is the one in the sample.",
  },
  {
    id: "demo-migrate",
    island: "Migrate",
    n: "05",
    title: "Old shapes, bad data, the future.",
    say: "Plant something in storage the way an older release, a curious user or a newer release would have left it, and watch the component read it: migrated, rejected, or left alone.",
    snippet: "migrate",
  },
];

export default function Home({ version, snippets }: Props) {
  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareSourceCode",
        "@id": `${ORIGIN}/#software`,
        name: "smart-state",
        description: DESCRIPTION,
        url: ORIGIN,
        codeRepository: REPO,
        programmingLanguage: "TypeScript",
        runtimePlatform: "React",
        license: "https://opensource.org/licenses/MIT",
        version,
        author: { "@id": `${AUTHOR_SITE}/#person` },
      },
      { "@type": "Person", "@id": `${AUTHOR_SITE}/#person`, name: AUTHOR, url: AUTHOR_SITE, sameAs: [AUTHOR_GITHUB] },
      { "@type": "WebSite", "@id": `${ORIGIN}/#website`, url: ORIGIN, name: "smart-state", description: DESCRIPTION, inLanguage: "en" },
    ],
  };

  return (
    <main className="home">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld(graph) }} />

      <section className="hero">
        <div className="hero-glow" aria-hidden="true" />
        <div className="hero-in">
          <div className="hero-text">
            <p className="eyebrow">
              <span className="eyebrow-dot" aria-hidden="true" />
              v{version} · MIT · zero dependencies
            </p>
            <h1>
              React's <code className="h1-code">useState</code>,<br />
              <em data-text="grown up.">grown up.</em>
            </h1>
            <p className="lede">
              Persistent, shared across components and tabs, with TTL, versioned migrations, schema validation and debounced writes. One hook, no provider,
              about 3.5 kB.
            </p>
            <div className="actions">
              <a className="btn primary big" href="/docs/getting-started">
                Get started
                <span aria-hidden="true">→</span>
              </a>
              <button type="button" className="cmd" data-copy={INSTALL} aria-label={`Copy: ${INSTALL}`}>
                <span className="cmd-sign" aria-hidden="true">
                  $
                </span>
                <code>{INSTALL}</code>
                <span className="cmd-copy" data-copy-label>
                  Copy
                </span>
              </button>
            </div>
            <div className="quick" data-copy-root>
              <div className="quick-bar">
                <span className="quick-dots" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                <span className="quick-name">Theme.tsx</span>
                <button type="button" className="copy" data-copy="" aria-label="Copy the quick start">
                  <span data-copy-label>Copy</span>
                </button>
              </div>
              <div dangerouslySetInnerHTML={{ __html: snippets.quickstart }} />
            </div>
          </div>
          <div className="hero-side">
            <Island name="Visits" />
          </div>
        </div>
        <ul className="facts" aria-label="At a glance">
          <li>
            <b>1</b> hook
          </li>
          <li>
            <b>0</b> providers
          </li>
          <li>
            <b>0</b> dependencies
          </li>
          <li>
            <b>~3.5</b> kB min+gzip
          </li>
          <li>
            React <b>18+</b>
          </li>
        </ul>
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
            Drop-in <code>useState</code> semantics, lazy initializer included. Each feature below is one key of the same options object.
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

      <section className="band demos-band" id="demos" aria-labelledby="demos-h">
        <div className="wrap">
          <p className="eyebrow" data-reveal>
            Live
          </p>
          <h2 id="demos-h" data-reveal>
            Don't take our word for it. <em>Reload.</em>
          </h2>
          <p className="sub" data-reveal>
            Five demos, running the published <code>smart-state@{version}</code> in your browser. Each shows what is in your storage right now, and the few lines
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
                    <Island name={d.island} client="visible" />
                  </div>
                  <div className="demo-code" data-copy-root>
                    <div className="quick-bar">
                      <span className="quick-name">the code</span>
                      <button type="button" className="copy" data-copy="" aria-label={`Copy the code of demo ${d.n}`}>
                        <span data-copy-label>Copy</span>
                      </button>
                    </div>
                    <div dangerouslySetInnerHTML={{ __html: snippets[d.snippet] }} />
                    {d.note && <p className="demo-note">{d.note}</p>}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="band" id="compare" aria-labelledby="compare-h">
        <div className="wrap">
          <p className="eyebrow" data-reveal>
            Honestly
          </p>
          <h2 id="compare-h" data-reveal>
            How it compares, including where it doesn't win.
          </h2>
          <p className="sub" data-reveal>
            Sizes are the tree-shaken import, min+gzip, measured with esbuild.
          </p>
          <div className="compare-wrap" data-reveal>
            <table className="compare">
              <thead>
                <tr>
                  <th scope="col">
                    <span className="sr-only">Feature</span>
                  </th>
                  <th scope="col" className="us">
                    smart-state
                  </th>
                  <th scope="col">zustand + persist</th>
                  <th scope="col">use-local-storage-state</th>
                  <th scope="col">hand-rolled hook</th>
                </tr>
              </thead>
              <tbody>
                {COMPARE.map((row) => (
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
            <p>
              zustand's persist middleware is excellent: it has custom and async storage, <code>partialize</code>, and versioned <code>migrate</code>.{" "}
              <strong>If you need async adapters or partial persistence of a large store, use it.</strong> smart-state trades those for a drop-in{" "}
              <code>useState</code> API with TTL, schema validation, debounced writes and a cookie recipe built in.
            </p>
            <p>
              Built on <code>useSyncExternalStore</code>: concurrent-mode correct, tearing-safe, and it re-renders only the components that use the key.
            </p>
          </div>
        </div>
      </section>

      <section className="band family-band" id="family" aria-labelledby="family-h">
        <div className="wrap">
          <p className="eyebrow" data-reveal>
            One family
          </p>
          <h2 id="family-h" data-reveal>
            React and Vue, one origin, <em>one memory</em>.
          </h2>
          <p className="sub" data-reveal>
            smart-state writes the exact same storage envelope as its siblings, TTL and version included, and syncs over the same channel names. A React island
            and a Vue app on the same origin read each other's persisted state out of the box. The format is a hard invariant, locked by byte-level fixture
            tests.
          </p>
          <div className="family" data-reveal>
            <a className="kin us" href={REPO} rel="noopener">
              <span className="kin-fw">React</span>
              <span className="kin-name">smart-state</span>
              <span className="kin-say">The hook. You are here.</span>
            </a>
            <a className="kin" href={VUE_REPO} rel="noopener">
              <span className="kin-fw">Vue</span>
              <span className="kin-name">vue-smart-state</span>
              <span className="kin-say">The same envelope, for Vue.</span>
            </a>
            <a className="kin" href={NUXT_REPO} rel="noopener">
              <span className="kin-fw">Nuxt</span>
              <span className="kin-name">nuxt-smart-state</span>
              <span className="kin-say">The same envelope, for Nuxt.</span>
            </a>
          </div>
          <div className="envelope" data-reveal aria-label="What the three write and listen to">
            <div>
              <span className="env-k">localStorage["theme"]</span>
              <code>
                {"{"}
                <b>"__vss":1</b>,"value":"\"dark\"","expires":1765200000000,"v":2{"}"}
              </code>
            </div>
            <div>
              <span className="env-k">BroadcastChannel</span>
              <code>
                <b>vss:</b>theme
              </code>
            </div>
          </div>
        </div>
      </section>

      <SponsorBand name="smart-state" siblings="Vue and Nuxt" />

      <section className="band closing" aria-labelledby="closing-h">
        <div className="wrap closing-in">
          <h2 id="closing-h" data-reveal>
            Give your state a <em>memory</em>.
          </h2>
          <div className="actions center" data-reveal>
            <button type="button" className="cmd" data-copy={INSTALL} aria-label={`Copy: ${INSTALL}`}>
              <span className="cmd-sign" aria-hidden="true">
                $
              </span>
              <code>{INSTALL}</code>
              <span className="cmd-copy" data-copy-label>
                Copy
              </span>
            </button>
            <a className="btn primary big" href="/docs/getting-started">
              Read the guide
              <span aria-hidden="true">→</span>
            </a>
          </div>
          <p className="closing-more" data-reveal>
            Why it exists, and what goes wrong with <code>localStorage</code> plus <code>useState</code> once server rendering, many tabs and stale data show up:{" "}
            <a href={BLOG_POST} rel="noopener">
              Persistent state in React and Next.js
            </a>
            . Also on{" "}
            <a href={NPM} rel="noopener">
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
