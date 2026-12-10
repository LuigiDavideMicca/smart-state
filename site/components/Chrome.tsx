import { href } from "borgo-framework";
import type { ReactNode } from "react";
import { Logo } from "@/components/Logos";
import { Heart } from "@/components/Sponsor";
import { AUTHOR, AUTHOR_SITE, BLOG_POST, BORGO, ISSUES, NPM_ORG, RELEASES, REPO, SOURCE_OF_SITE, SPONSOR } from "@/lib/site";
import { CHILD_IDS, SITES } from "@/sites";
import { FWS, NAMES } from "@/widgets/shared";

// the family's mark: five layers, one per framework's colour, trailing behind
// the one that is lit. The same drawing as the favicon and the cards
export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg className="mark" viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      <rect x="20" y="2" width="38" height="38" rx="11" className="mark-4" />
      <rect x="15" y="7" width="38" height="38" rx="11" className="mark-3" />
      <rect x="10" y="12" width="38" height="38" rx="11" className="mark-2" />
      <rect x="5" y="17" width="40" height="40" rx="12" className="mark-1" />
      <circle cx="25" cy="37" r="7" className="mark-dot" />
    </svg>
  );
}

export const GitHubMark = () => (
  <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true" fill="currentColor">
    <path d="M8 0a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.38v-1.4c-2.23.48-2.7-1.07-2.7-1.07-.36-.93-.89-1.18-.89-1.18-.73-.5.06-.49.06-.49.8.06 1.23.83 1.23.83.71 1.22 1.87.87 2.33.66.07-.52.28-.87.5-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.03 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.28.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 8 0Z" />
  </svg>
);

export function Nav({ version, here, pick, toggle }: { version: string; here: string; pick: ReactNode; toggle: ReactNode }) {
  const at = (path: string) => (here === path || (path !== "/" && here.startsWith(path)) ? "page" : undefined);
  return (
    <header className="nav">
      <a className="skip" href="#content">
        Skip to content
      </a>
      <div className="nav-in">
        <a className="brand" href={href("/")} aria-label="smart-state, home">
          <Mark size={28} />
          <span>smart-state</span>
        </a>
        <a className="ver" href={href("/changelog")} title="What changed in this version">
          v{version}
        </a>
        <nav className="nav-links" id="nav-links" aria-label="Site">
          <a href={href("/docs")} aria-current={at("/docs")}>
            Docs
          </a>
          <a href={href("/", null, { hash: "demos" })}>Demos</a>
          <a href={href("/docs/[slug]", { slug: "api" })} aria-current={here.startsWith("/docs/api") ? "page" : undefined} className="only-wide">
            API
          </a>
          <a href={href("/migrate")} aria-current={at("/migrate")}>
            Migrate
          </a>
          <a href={href("/changelog")} aria-current={at("/changelog")}>
            Changelog
          </a>
          <a href={href("/", null, { hash: "sponsor" })} className="nav-sponsor">
            <Heart size={14} />
            Sponsor
          </a>
          <a href={REPO} className="icon-link" aria-label="smart-state on GitHub" rel="noopener">
            <GitHubMark />
            <span className="only-menu">GitHub</span>
          </a>
        </nav>
        {pick}
        {toggle}
        <button type="button" className="burger" data-menu-toggle aria-expanded="false" aria-controls="nav-links" aria-label="Menu">
          <span />
          <span />
        </button>
      </div>
    </header>
  );
}

export function Footer({ version }: { version: string }) {
  return (
    <footer className="foot">
      <div className="foot-in" style={{ ["--cols" as string]: 4 }}>
        <div className="foot-brand">
          <a className="brand" href={href("/")} aria-label="smart-state, home">
            <Mark size={26} />
            <span>smart-state</span>
          </a>
          <p>State that remembers, in every framework. MIT licensed, version {version}.</p>
          <p className="foot-by">
            Made by{" "}
            <a href={AUTHOR_SITE} rel="noopener">
              {AUTHOR}
            </a>
            .
          </p>
        </div>
        <nav aria-label="Frameworks">
          <p className="foot-h">Frameworks</p>
          {FWS.map((fw) => (
            <a key={fw} href={href("/[fw]", { fw })} className="foot-fw" data-fw={fw}>
              <Logo fw={fw} size={14} />
              {NAMES[fw]}
            </a>
          ))}
        </nav>
        <nav aria-label="Framework sites">
          <p className="foot-h">Framework sites</p>
          {CHILD_IDS.map((id) => (
            <a key={id} href={`${SITES[id].origin}/`} className="foot-fw" data-fw={id}>
              <Logo fw={id} size={14} />
              {SITES[id].brand}
            </a>
          ))}
        </nav>
        <nav aria-label="Learn">
          <p className="foot-h">Learn</p>
          <a href={href("/docs/[slug]", { slug: "getting-started" })}>Getting started</a>
          <a href={href("/docs/[slug]", { slug: "one-memory" })}>One memory</a>
          <a href={href("/docs/[slug]", { slug: "api" })}>API reference</a>
          <a href={href("/migrate")}>Migrate from 0.4</a>
          <a href={href("/changelog")}>Changelog</a>
          <a href="/changelog/feed.xml">Releases feed</a>
        </nav>
        <nav aria-label="Elsewhere">
          <p className="foot-h">Elsewhere</p>
          <a href={REPO} rel="noopener">
            GitHub
          </a>
          <a href={NPM_ORG} rel="noopener">
            npm
          </a>
          <a href={RELEASES} rel="noopener">
            Releases
          </a>
          <a href={ISSUES} rel="noopener">
            Issues
          </a>
          <a href={BLOG_POST} rel="noopener">
            Why it exists
          </a>
          <a href={SPONSOR} rel="noopener" className="foot-sponsor">
            <Heart size={13} />
            Sponsor
          </a>
        </nav>
      </div>
      <p className="foot-note">
        This site is a{" "}
        <a href={BORGO} rel="noopener">
          borgo
        </a>{" "}
        app, and its demos run the packages built from the same repository.{" "}
        <a href={SOURCE_OF_SITE} rel="noopener">
          Its source
        </a>{" "}
        is there too. Visits are counted by Umami on the same server, with no cookie and no IP address stored. Each page also reports how fast it loaded (its path, the timings, phone or desktop), with no cookie and no identifier. The one cookie this site sets is the theme you choose.
      </p>
    </footer>
  );
}
