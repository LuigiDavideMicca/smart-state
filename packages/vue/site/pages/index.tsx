import { SponsorBand } from "@/components/Sponsor";
import { pageCard } from "@/lib/card";
import { AUTHOR, AUTHOR_GITHUB, AUTHOR_SITE, BLOG_POST, DESCRIPTION, INSTALL, NAME, NPM, NUXT_SITE, ORIGIN, REACT_SITE, REPO, ld, seo } from "@/lib/site";

export const head = () => seo("/", NAME);
// not one byte of page JavaScript from React: what moves on this page is
// Vue, mounted by public/vue/app.js into the elements marked data-vue
export const hydrate = false;
// the same for every reader until the next deploy
export const revalidate = 3600;

export async function loader() {
  const { version, snippets } = await import("@/content.gen");
  return { version, snippets };
}

type Props = Exclude<Awaited<ReturnType<typeof loader>>, Response>;

export const card = pageCard<Props>(({ version }) => ({ kicker: `vue-smart-state ${version}`, title: "useState for Vue, grown up.", foot: "persist · sync · expire · migrate" }));

const FEATURES: Array<{ tag: string; title: string; say: string; href: string }> = [
  { tag: "persist", title: "Persistence", say: "localStorage, sessionStorage, a cookie or any synchronous backend. Restored on load, written on change.", href: "/docs/persistence" },
  { tag: "storageKey", title: "One state per key", say: "Every instance of a key in a tab sees every change, with or without syncTabs. No store to create.", href: "/docs/persistence#one-key-one-state-in-a-tab" },
  { tag: "syncTabs", title: "Cross-tab sync", say: "Over the storage event or a BroadcastChannel, sessionStorage included.", href: "/docs/cross-tab-sync" },
  { tag: "ttl", title: "TTL", say: "Counted from the last write. Open tabs go back to the initial value on time, and the expired entry leaves storage.", href: "/docs/ttl" },
  { tag: "version · migrate", title: "Versioned migrations", say: "Upgrade shapes stored by older releases, and write them back once. Values from a newer release are left alone.", href: "/docs/validation-and-migrations#versioned-migrations" },
  { tag: "schema", title: "Standard Schema", say: "Zod 4, Valibot, ArkType or a parse function. Invalid data falls back to the initial value, and onError hears why.", href: "/docs/validation-and-migrations" },
  { tag: "writeDebounce", title: "Debounced writes", say: "One write when the typing pauses, flushed on unmount, when the page is hidden, and with flush().", href: "/docs/debounce-and-flush" },
  { tag: "cookieStorage", title: "No-flash SSR", say: "A cookie the server reads with readSmartCookie: the stored value from the first byte.", href: "/docs/cookies-and-ssr" },
  { tag: "hydrate: 'mounted'", title: "SSR-safe", say: "Nothing touches storage on the server, and a server-rendered page hydrates without a mismatch.", href: "/docs/cookies-and-ssr#hydration" },
  { tag: "storageKey: () => …", title: "A key that changes", say: "A ref, a computed or a getter: state per user or per document, following the key.", href: "/docs/reactive-key" },
  { tag: "mergeDefaults", title: "Defaults for new fields", say: "Added a field to a stored object? Old data gets the new default, shallowly or your way.", href: "/docs/persistence#defaults-for-new-fields" },
  { tag: "SmartStatePlugin", title: "Options API", say: "One app.use(), and this.$useSmartState in components that do not use setup.", href: "/docs/options-api" },
];

type Cell = "yes" | "no" | "partial" | "info";
const COMPARE: Array<{ what: string; cells: Array<[Cell, string]> }> = [
  { what: "Bundle size (min+gzip)", cells: [["info", "~3.8 kB, 0 dependencies"], ["info", "tree-shakeable, part of a large suite"], ["info", "small, requires Pinia"]] },
  { what: "React-style tuple + functional updater", cells: [["yes", ""], ["no", "a single ref"], ["no", "a store plugin"]] },
  { what: "TTL / expiry of persisted values", cells: [["yes", ""], ["no", ""], ["no", ""]] },
  { what: "Versioned migrations", cells: [["yes", ""], ["no", ""], ["no", ""]] },
  { what: "Schema validation (Standard Schema)", cells: [["yes", ""], ["no", ""], ["no", ""]] },
  { what: "Integrated debounced writes", cells: [["yes", "flushed on unmount"], ["partial", "via an extra composable"], ["no", ""]] },
  { what: "Cross-tab sync", cells: [["yes", "storage + BroadcastChannel"], ["yes", "storage events"], ["no", ""]] },
  { what: "Custom storage backend", cells: [["yes", ""], ["yes", ""], ["yes", ""]] },
  { what: "Custom serializers", cells: [["yes", ""], ["yes", ""], ["yes", ""]] },
  { what: "Cookie storage / SSR no-flash recipe", cells: [["yes", "cookieStorage()"], ["no", "not in core; Nuxt has useCookie"], ["yes", "via its Nuxt module"]] },
  { what: "mergeDefaults", cells: [["yes", ""], ["yes", ""], ["no", "hydration hooks instead"]] },
];
const SIGN: Record<Cell, string> = { yes: "✓", no: "✕", partial: "◐", info: "" };
const SAY: Record<Cell, string> = { yes: "Yes", no: "No", partial: "Partly", info: "" };

type Demo = { id: string; vue: string; n: string; title: string; say: string; snippet: "prefs" | "sync" | "ttl" | "draft" | "migrate" | "key"; file: string; note?: string; vueOnly?: boolean };
const DEMOS: Demo[] = [
  {
    id: "demo-prefs",
    vue: "prefs",
    n: "01",
    title: "It survives a reload. And it is shared.",
    say: "Pick an accent and a radius, then reload: the choice is restored. The preview is a second component that calls useState with the same key, and nothing is provided or injected between them.",
    snippet: "prefs",
    file: "Controls.vue",
  },
  {
    id: "demo-sync",
    vue: "sync",
    n: "02",
    title: "Every tab, the same number.",
    say: "Open this page in a second tab and press the buttons in either. The change crosses over a BroadcastChannel, and the number lights up where it lands.",
    snippet: "sync",
    file: "Counter.vue",
  },
  {
    id: "demo-ttl",
    vue: "ttl",
    n: "03",
    title: "Values that let go on time.",
    say: "A code with a 15-second ttl. The ring reads the deadline vue-smart-state wrote into storage. At zero the state goes back to its initial value in this tab and every other, without a reload, and the entry leaves storage.",
    snippet: "ttl",
    file: "OneTimeCode.vue",
  },
  {
    id: "demo-draft",
    vue: "draft",
    n: "04",
    title: "Type freely. Write once.",
    say: "Every keystroke updates the ref at once; storage is written when the typing pauses. Count the changes against the writes, then reload: nothing is lost.",
    snippet: "draft",
    file: "Draft.vue",
    note: "To count the writes, the demo passes a storage backend that wraps localStorage and counts each setItem. Otherwise, the call is the one in the sample.",
  },
  {
    id: "demo-migrate",
    vue: "migrate",
    n: "05",
    title: "Old shapes, bad data, the future.",
    say: "Plant something in storage the way an older release, a curious user or a newer release would have left it, and watch the component read it: migrated, rejected, or left alone.",
    snippet: "migrate",
    file: "Person.vue",
  },
  {
    id: "demo-key",
    vue: "key",
    n: "06",
    title: "A key that changes, a state that follows.",
    say: "The storage key is a getter over the open document. Switch documents and the state reads the new key; switch while a debounced write is pending, and it lands under the old key first.",
    snippet: "key",
    file: "Notes.vue",
    note: "To tell you when a switch flushed a pending write, the demo passes a storage backend that wraps localStorage and notes which key was written last.",
    vueOnly: true,
  },
];

export default function Home({ version, snippets }: Props) {
  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareSourceCode",
        "@id": `${ORIGIN}/#software`,
        name: NAME,
        description: DESCRIPTION,
        url: ORIGIN,
        codeRepository: REPO,
        programmingLanguage: "TypeScript",
        runtimePlatform: "Vue",
        license: "https://opensource.org/licenses/MIT",
        version,
        author: { "@id": `${AUTHOR_SITE}/#person` },
      },
      { "@type": "Person", "@id": `${AUTHOR_SITE}/#person`, name: AUTHOR, url: AUTHOR_SITE, sameAs: [AUTHOR_GITHUB] },
      { "@type": "WebSite", "@id": `${ORIGIN}/#website`, url: ORIGIN, name: NAME, description: DESCRIPTION, inLanguage: "en" },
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
              <code className="h1-code">useState</code> for Vue,
              <br />
              <em data-text="grown up.">grown up.</em>
            </h1>
            <p className="lede">
              One typed call that returns a plain Vue ref, and remembers it: persistent, synced across tabs, with TTL, versioned migrations, schema validation
              and debounced writes. Zero dependencies, about 3.8 kB.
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
                <span className="quick-name">Theme.vue</span>
                <button type="button" className="copy" data-copy="" aria-label="Copy the quick start">
                  <span data-copy-label>Copy</span>
                </button>
              </div>
              <div dangerouslySetInnerHTML={{ __html: snippets.quickstart }} />
            </div>
          </div>
          <div className="hero-side">
            {/* the card's empty shape, drawn by the server; vue/visits.ts replaces it with what localStorage holds */}
            <div className="vue-mount visits-mount" data-vue="visits">
              <div className="memory">
                <div className="memory-ghost g3" aria-hidden="true" />
                <div className="memory-ghost g2" aria-hidden="true" />
                <div className="memory-ghost g1" aria-hidden="true" />
                <div className="memory-card">
                  <p className="memory-kicker">
                    <span className="dot" aria-hidden="true" />
                    This page remembers you
                  </p>
                  <p className="memory-count">
                    <span className="memory-n">—</span>
                    <span className="memory-label">visit</span>
                  </p>
                  <p className="memory-meta">Reading localStorage…</p>
                  <div className="memory-foot">
                    <code>useState(…, {"{"} persist: true {"}"})</code>
                    <button type="button" className="link-btn" disabled>
                      Forget me
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <ul className="facts" aria-label="At a glance">
          <li>
            <b>1</b> composable
          </li>
          <li>
            <b>0</b> dependencies
          </li>
          <li>
            <b>~3.8</b> kB min+gzip
          </li>
          <li>
            Vue <b>3.2+</b>
          </li>
          <li>
            <b>1</b> stored format, <b>3</b> frameworks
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
            React's <code>useState</code> tuple, with a Vue <code>Ref</code> in it: use it in templates, computeds and <code>v-model</code> as usual. Each feature
            below is one key of the same options object.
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
            Six demos, each a small Vue app running the published <code>vue-smart-state@{version}</code> in your browser. Each shows what is in your storage
            right now, and the few lines that put it there.
          </p>
          <div className="demos">
            {DEMOS.map((d) => (
              <article className="demo" id={d.id} key={d.id} aria-labelledby={`${d.id}-h`}>
                <header className="demo-head" data-reveal>
                  <span className="demo-n">{d.n}</span>
                  <div>
                    <h3 id={`${d.id}-h`}>
                      {d.title}
                      {d.vueOnly && <span className="pill vue-only">only in Vue</span>}
                    </h3>
                    <p>{d.say}</p>
                  </div>
                </header>
                <div className="demo-body" data-reveal>
                  <div className="demo-live">
                    <div className={`vue-mount mount-${d.vue}`} data-vue={d.vue}>
                      <p className="mount-wait">
                        <span className="dot" aria-hidden="true" />
                        Starting the demo…
                      </p>
                      <noscript>
                        <p className="mount-wait">This demo is a small Vue app: it needs JavaScript.</p>
                      </noscript>
                    </div>
                  </div>
                  <div className="demo-code" data-copy-root>
                    <div className="quick-bar">
                      <span className="quick-name">{d.file}</span>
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
            How it compares, and when to pick something else.
          </h2>
          <p className="sub" data-reveal>
            The comparison the package's README makes. The size of vue-smart-state is measured: its ESM entry bundled and minified with esbuild, Vue left
            out, is 8.7 kB, and 3.8 kB gzipped.
          </p>
          <div className="compare-wrap" data-reveal>
            <table className="compare">
              <thead>
                <tr>
                  <th scope="col">
                    <span className="sr-only">Capability</span>
                  </th>
                  <th scope="col" className="us">
                    vue-smart-state
                  </th>
                  <th scope="col">
                    @vueuse/core <code>useStorage</code>
                  </th>
                  <th scope="col">pinia-plugin-persistedstate</th>
                </tr>
              </thead>
              <tbody>
                {COMPARE.map((row) => (
                  <tr key={row.what}>
                    <th scope="row">{row.what}</th>
                    {row.cells.map(([kind, note], i) => (
                      <td key={i} className={i === 0 ? "us" : undefined} data-kind={kind}>
                        {kind !== "info" && (
                          <span className="sign" aria-hidden="true">
                            {SIGN[kind]}
                          </span>
                        )}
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
              <code>@vueuse/core</code> is a great toolbelt, and if you already use it, <code>useStorage</code> may be all you need.{" "}
              <strong>If your state already lives in Pinia stores, pinia-plugin-persistedstate is the natural pick.</strong> vue-smart-state's edge is the
              combination: TTL, migrations, validation and debounced writes behind one React-style call, small and typed.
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
            Vue, React and Nuxt, one origin, <em>one memory</em>.
          </h2>
          <p className="sub" data-reveal>
            vue-smart-state stores what its siblings store: plain JSON when no TTL or version is set, and the envelope below otherwise. A React app and a Vue app
            on the same origin, say during an incremental migration, share persisted state, TTLs and versions in both directions. The format is a hard
            invariant, locked by tests that compare the exact strings each side writes.
          </p>
          <div className="family" data-reveal>
            <a className="kin" href={REACT_SITE} rel="noopener">
              <span className="kin-fw">React</span>
              <span className="kin-name">smart-state</span>
              <span className="kin-say">The same format, as a hook.</span>
            </a>
            <a className="kin us" href={REPO} rel="noopener">
              <span className="kin-fw">Vue</span>
              <span className="kin-name">vue-smart-state</span>
              <span className="kin-say">The composable. You are here.</span>
            </a>
            <a className="kin" href={NUXT_SITE} rel="noopener">
              <span className="kin-fw">Nuxt</span>
              <span className="kin-name">nuxt-smart-state</span>
              <span className="kin-say">The same format, for Nuxt.</span>
            </a>
          </div>
          <div className="envelope" data-reveal aria-label="What vue-smart-state writes and listens to">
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

      <SponsorBand name="vue-smart-state" siblings="React and Nuxt" />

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
            Why persistence rarely needs a store, and the plumbing a hand-rolled version has to get right:{" "}
            <a href={BLOG_POST} rel="noopener">
              Persistent state in Vue 3 without Pinia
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
