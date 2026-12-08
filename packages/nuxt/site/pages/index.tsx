import type { HeadContext, LoaderContext } from "borgo-framework";
import { Island } from "borgo-framework";
import { SponsorBand } from "@/components/Sponsor";
import { pageCard } from "@/lib/card";
import {
  AUTHOR,
  AUTHOR_GITHUB,
  AUTHOR_SITE,
  BLOG_POST,
  BORGO,
  DESCRIPTION,
  INSTALL,
  NPM,
  ORIGIN,
  REACT_SITE,
  REPO,
  VUE_SITE,
  ld,
  seo,
} from "@/lib/site";
import { rawCookie, readTheme } from "@/lib/theme-server";

export const head = (_props: unknown, context: HeadContext) => seo("/", "nuxt-smart-state", undefined, context);
// no page JavaScript: what moves here is islands, and the two Vue demos.
// No `revalidate` either: the hero shows what the server read from this
// visitor's own request, so the page is rendered for each one
export const hydrate = false;

export async function loader({ request }: LoaderContext) {
  const { version, snippets } = await import("@/content.gen");
  const { VUE_DEMO } = await import("@/vue-demo.gen");
  const cookie = request.headers.get("cookie");
  const at = new Date().toISOString().slice(11, 19);
  return { version, snippets, vueDemo: VUE_DEMO, read: { theme: readTheme(cookie), raw: rawCookie(cookie), at } };
}

type Props = Exclude<Awaited<ReturnType<typeof loader>>, Response>;

export const card = pageCard<Props>(({ version }) => ({
  kicker: `nuxt-smart-state ${version}`,
  title: "Persistent state for Nuxt, right from the first byte.",
  foot: "cookies · payload · sync · ttl",
}));

const FEATURES: Array<{ tag: string; title: string; say: string; href: string }> = [
  { tag: "useCookieStorage()", title: "No flash", say: "A cookie the server reads from the request: the stored value is in the HTML, not swapped in after mount.", href: "/docs/no-flash-theme" },
  { tag: "payloadKey", title: "Payload transfer", say: "A value set during SSR reaches the client in the Nuxt payload, and keeps working there as usual.", href: "/docs/payload-and-hydration#the-payload" },
  { tag: "hydrate", title: "No hydration mismatch", say: "Storage the server could not read is applied after mount, so the first client render matches the HTML.", href: "/docs/payload-and-hydration#hydration" },
  { tag: "Set-Cookie", title: "Server writes", say: "setState during SSR answers with Set-Cookie, in the format the browser writes. No timers, no channels.", href: "/docs/server-writes" },
  { tag: "storageKey", title: "One state per key", say: "Every component using a key shares one state, on the server and in the browser, and lets it go when done.", href: "/docs/payload-and-hydration#one-state-per-key" },
  { tag: "smartState", title: "App-wide defaults", say: "Set persist, syncTabs, writeDebounce and cookie options once in nuxt.config; override them per deploy with environment variables.", href: "/docs/module-options" },
  { tag: "syncTabs", title: "Cross-tab sync", say: "Over the storage event or a BroadcastChannel, which works with cookies too.", href: "/docs/options#tabs" },
  { tag: "ttl", title: "TTL", say: "Values that expire, counted from the last write, in every open tab and in storage at once.", href: "/docs/options#time" },
  { tag: "schema · parse", title: "Validation", say: "Standard Schema or a plain guard, on stored values, on values from other tabs, and on the payload.", href: "/docs/options#trusting-what-was-stored" },
  { tag: "version · migrate", title: "Versioned migrations", say: "Upgrade shapes stored by older releases; a newer release's data is left alone.", href: "/docs/options#trusting-what-was-stored" },
  { tag: "writeDebounce", title: "Debounced writes", say: "One write once typing pauses; flushed when the page is hidden, on unmount, or by flush().", href: "/docs/options#time" },
  { tag: "Nitro 2 · 3", title: "Both Nitros", say: "h3 v1's Node events and h3 v2's web Request and Headers, with no h3 dependency of its own.", href: "/docs/cookies#on-the-server" },
];

type Cell = "yes" | "no";
const COMPARE: Array<{ what: string; nuxt: Cell; us: Cell }> = [
  { what: "Shared server → client through the payload", nuxt: "yes", us: "yes" },
  { what: "One state per key across components", nuxt: "yes", us: "yes" },
  { what: "Persisted across sessions (storage, cookies)", nuxt: "no", us: "yes" },
  { what: "Schema validation, versioned migrations", nuxt: "no", us: "yes" },
  { what: "Cross-tab sync, TTL, debounced writes", nuxt: "no", us: "yes" },
];
const SIGN: Record<Cell, string> = { yes: "✓", no: "✕" };
const SAY: Record<Cell, string> = { yes: "Yes", no: "No" };

// the frames of the illustration: what the reader sees at each moment of a
// load, with the theme in localStorage and with it in a cookie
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

const DEMOS: Array<{ id: string; mount: string; n: string; title: string; say: string; snippet: "sync" | "ttl"; note: string }> = [
  {
    id: "demo-sync",
    mount: "sync",
    n: "02",
    title: "Every tab, the same number.",
    say: "Open this page in a second tab and press the buttons in either. The change crosses over a BroadcastChannel, and the number lights up where it lands.",
    snippet: "sync",
    note: "In a server-rendered Nuxt page, localStorage arrives after mount: the server renders 0, and the stored count follows without a mismatch. Use useCookieStorage() when the server must render it.",
  },
  {
    id: "demo-ttl",
    mount: "ttl",
    n: "03",
    title: "Values that let go on time.",
    say: "A code with a 15-second ttl. The ring reads the deadline written into the stored envelope. At zero the state goes back to its initial value, in this tab and every other, without a reload.",
    snippet: "ttl",
    note: "On the server a ttl is written into the envelope as well, and every write renews it, so a Set-Cookie is sent even when the value has not changed.",
  },
];

export default function Home({ version, snippets, vueDemo, read }: Props) {
  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareSourceCode",
        "@id": `${ORIGIN}/#software`,
        name: "nuxt-smart-state",
        description: DESCRIPTION,
        url: ORIGIN,
        codeRepository: REPO,
        programmingLanguage: "TypeScript",
        runtimePlatform: "Nuxt",
        license: "https://opensource.org/licenses/MIT",
        version,
        author: { "@id": `${AUTHOR_SITE}/#person` },
      },
      { "@type": "Person", "@id": `${AUTHOR_SITE}/#person`, name: AUTHOR, url: AUTHOR_SITE, sameAs: [AUTHOR_GITHUB] },
      { "@type": "WebSite", "@id": `${ORIGIN}/#website`, url: ORIGIN, name: "nuxt-smart-state", description: DESCRIPTION, inLanguage: "en" },
    ],
  };

  return (
    <main className="home">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld(graph) }} />

      <section className="hero" id="top">
        <div className="hero-glow" aria-hidden="true" />
        <div className="hero-in">
          <div className="hero-text">
            <p className="eyebrow">
              <span className="eyebrow-dot" aria-hidden="true" />v{version} · Nuxt 3 &amp; 4 · Nitro 2 &amp; 3
            </p>
            <h1>
              Nuxt state that remembers,
              <br />
              <em data-text="from the first byte.">from the first byte.</em>
            </h1>
            <p className="lede">
              An auto-imported <code>useSmartState</code> with cookies the server can read, so a stored theme is already right on the first paint. Persistent,
              shared through the payload, synced across tabs, with TTL, validation and migrations.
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
                <span className="quick-name">ThemeToggle.vue</span>
                <button type="button" className="copy" data-copy="" aria-label="Copy the quick start">
                  <span data-copy-label>Copy</span>
                </button>
              </div>
              <div dangerouslySetInnerHTML={{ __html: snippets.quickstart }} />
            </div>
          </div>
          <div className="hero-side">
            <Island name="ServerRead" props={read} />
          </div>
        </div>
        <ul className="facts" aria-label="At a glance">
          <li>
            <b>0</b> imports to write
          </li>
          <li>
            <b>0</b> config needed
          </li>
          <li>
            Nuxt <b>3.15+</b> &amp; <b>4</b>
          </li>
          <li>
            Nitro <b>2</b> &amp; <b>3</b>
          </li>
          <li>
            <b>1</b> state per key
          </li>
        </ul>
      </section>

      <section className="band noflash-band" id="no-flash" aria-labelledby="no-flash-h">
        <div className="wrap">
          <p className="eyebrow" data-reveal>
            The flagship
          </p>
          <h2 id="no-flash-h" data-reveal>
            No flash of the <em>wrong theme</em>.
          </h2>
          <p className="sub" data-reveal>
            <code>localStorage</code> is invisible to the server, so a stored theme normally flashes from the default to the real one as the page comes to life.
            A cookie travels with the request: the server renders the right value, and there is nothing left to change.
          </p>

          <article className="demo" aria-labelledby="demo-flash-h">
            <header className="demo-head" data-reveal>
              <span className="demo-n">01</span>
              <div>
                <h3 id="demo-flash-h">One page load, slowed down.</h3>
                <p>
                  Four moments of the same load, for a visitor whose stored theme is dark. An illustration, not a recording: the real moments are milliseconds
                  apart, and how long the flash lasts depends on the network and the device.
                </p>
              </div>
            </header>
            <div className="film" data-reveal>
              <Strip label="Without the cookie" code="storageType: 'local'" frames={WITHOUT} kind="without" />
              <Strip label="With it" code="storage: useCookieStorage()" frames={WITH} kind="with" />
            </div>
            <div className="demo-body" data-reveal>
              <div className="demo-live proof">
                <h4 className="proof-h">This site does it. Look at the top of the page.</h4>
                <p>
                  The card in the hero shows what the server read from <em>your</em> request before it rendered. Press <b>Dark, reload</b>: the page comes back
                  dark from its first byte, with no script in the head deciding anything. The moon in the bar does the same, and every open tab follows.
                </p>
                <p className="proof-how">
                  This site is not a Nuxt app. It is built with{" "}
                  <a href={BORGO} rel="noopener">
                    borgo
                  </a>
                  , a React framework, so the cookie is written by <code>smart-state</code>, the React sibling, and read in a loader with vue-smart-state's{" "}
                  <code>readSmartCookie</code>. They are the same bytes the Nuxt recipe in this section writes with <code>version: 1</code>:
                </p>
                <p className="proof-cookie">
                  <code>{'theme={"__vss":1,"value":"\\"dark\\"","v":1}'}</code>
                </p>
                <ol className="proof-try">
                  <li>
                    <b>Press the moon</b> in the bar with a second tab open: both switch, and the cookie is written.
                  </li>
                  <li>
                    <b>Reload.</b> The document arrives already in your theme; the card says what the server read.
                  </li>
                  <li>
                    <b>Turn JavaScript off</b> and reload again. Nothing changes: the HTML alone did it.
                  </li>
                </ol>
                <p className="actions">
                  <a className="btn small primary" href="/docs/no-flash-theme">
                    Read the recipe
                    <span aria-hidden="true">→</span>
                  </a>
                  <a className="btn small ghost" href="#top">
                    Back to the card
                  </a>
                </p>
              </div>
              <div className="demo-code" data-copy-root>
                <div className="quick-bar">
                  <span className="quick-name">app.vue, in a Nuxt app</span>
                  <button type="button" className="copy" data-copy="" aria-label="Copy the no-flash recipe">
                    <span data-copy-label>Copy</span>
                  </button>
                </div>
                <div dangerouslySetInnerHTML={{ __html: snippets.theme }} />
              </div>
            </div>
          </article>
        </div>
      </section>

      <section className="band" id="features" aria-labelledby="features-h">
        <div className="wrap">
          <p className="eyebrow" data-reveal>
            One module
          </p>
          <h2 id="features-h" data-reveal>
            Everything server rendering asks of <code>localStorage</code>, answered.
          </h2>
          <p className="sub" data-reveal>
            Add one line to <code>nuxt.config</code>. Each feature below is one key of the same options object, or something the module does for you.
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
            Live, in Vue
          </p>
          <h2 id="demos-h" data-reveal>
            Don't take our word for it. <em>Open a second tab.</em>
          </h2>
          <p className="sub" data-reveal>
            Two demos running the published <code>vue-smart-state</code> in your browser: the library <code>useSmartState</code> passes its options to. Each
            shows what is in your storage right now, and the Nuxt code that does the same.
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
                    <div className="vue-mount" data-vue-demo={d.mount}>
                      <p className="vue-wait">
                        <span className="dot" aria-hidden="true" />
                        Starting Vue…
                      </p>
                    </div>
                  </div>
                  <div className="demo-code" data-copy-root>
                    <div className="quick-bar">
                      <span className="quick-name">the Nuxt code</span>
                      <button type="button" className="copy" data-copy="" aria-label={`Copy the code of demo ${d.n}`}>
                        <span data-copy-label>Copy</span>
                      </button>
                    </div>
                    <div dangerouslySetInnerHTML={{ __html: snippets[d.snippet] }} />
                    <p className="demo-note">{d.note}</p>
                  </div>
                </div>
              </article>
            ))}
          </div>
          <p className="demos-foot" data-reveal>
            This page is not a Nuxt app, so the demos call vue-smart-state's <code>useState</code> directly (the composable Nuxt auto-imports as{" "}
            <code>useSmartState</code>). They are written with render functions, so nothing in your browser compiles a template.
          </p>
        </div>
        <script type="module" src={vueDemo} />
      </section>

      <section className="band" id="compare" aria-labelledby="compare-h">
        <div className="wrap">
          <p className="eyebrow" data-reveal>
            Why the alias
          </p>
          <h2 id="compare-h" data-reveal>
            Nuxt has a <code>useState</code>. This is a different one.
          </h2>
          <p className="sub" data-reveal>
            Nuxt's own <code>useState</code> is state created on the server and shared through the payload. The module auto-imports vue-smart-state's as{" "}
            <code>useSmartState</code>, so the two never collide.
          </p>
          <div className="compare-wrap" data-reveal>
            <table className="compare">
              <thead>
                <tr>
                  <th scope="col">
                    <span className="sr-only">Feature</span>
                  </th>
                  <th scope="col">
                    Nuxt <code>useState</code>
                  </th>
                  <th scope="col" className="us">
                    <code>useSmartState</code>
                  </th>
                </tr>
              </thead>
              <tbody>
                {COMPARE.map((row) => (
                  <tr key={row.what}>
                    <th scope="row">{row.what}</th>
                    {([row.nuxt, row.us] as const).map((kind, i) => (
                      <td key={i} className={i === 1 ? "us" : undefined} data-kind={kind}>
                        <span className="sign" aria-hidden="true">
                          {SIGN[kind]}
                        </span>
                        <span className="sr-only">{SAY[kind]}</span>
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
              <strong>Reach for Nuxt's <code>useState</code> for state that belongs to one request and one visit</strong>: a value the server computed that the
              page needs in the browser too, and that should be forgotten next time. Reach for <code>useSmartState</code> when the value also belongs to the browser.
            </p>
            <p>
              <a href="/docs/why-the-alias">When to use which</a>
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
            React, Vue and Nuxt, one origin, <em>one memory</em>.
          </h2>
          <p className="sub" data-reveal>
            The module writes the exact storage envelope its siblings write, TTL and version included, and syncs over the same channel names. A React island
            and a Nuxt app on the same host read each other's state, cookies included: this site's theme is the proof. The format is locked by byte-level
            fixture tests.
          </p>
          <div className="family" data-reveal>
            <a className="kin" href={REACT_SITE} rel="noopener">
              <span className="kin-fw">React</span>
              <span className="kin-name">smart-state</span>
              <span className="kin-say">The hook. It writes this site's theme cookie.</span>
            </a>
            <a className="kin" href={VUE_SITE} rel="noopener">
              <span className="kin-fw">Vue</span>
              <span className="kin-name">vue-smart-state</span>
              <span className="kin-say">The composable inside this module.</span>
            </a>
            <a className="kin us" href={REPO} rel="noopener">
              <span className="kin-fw">Nuxt</span>
              <span className="kin-name">nuxt-smart-state</span>
              <span className="kin-say">The module. You are here.</span>
            </a>
          </div>
          <div className="envelope" data-reveal aria-label="What the three write and listen to">
            <div>
              <span className="env-k">document.cookie, theme</span>
              <code>
                {"{"}
                <b>"__vss":1</b>,"value":"\"dark\"","v":1{"}"}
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

      <SponsorBand name="nuxt-smart-state" siblings="Vue and React" />

      <section className="band closing" aria-labelledby="closing-h">
        <div className="wrap closing-in">
          <h2 id="closing-h" data-reveal>
            Render it right <em>the first time</em>.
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
            The composable inside, and the trade-offs behind it:{" "}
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
