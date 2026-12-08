import type { ReactNode } from "react";
import { Heart } from "@/components/Sponsor";
import { AUTHOR, AUTHOR_SITE, BLOG_POST, BORGO, ISSUES, NPM, REACT_SITE, RELEASES, REPO, SOURCE_OF_SITE, SPONSOR, VUE_SITE } from "@/lib/site";

// the mark: a peak, and the two it leaves behind as it settles. The dot is
// the moon the theme is kept by
export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg className="mark" viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      <path d="M34 8 56 44H12Z" className="mark-3" />
      <path d="M30 13 52 49H8Z" className="mark-2" />
      <path d="M26 18 48 54H4Z" className="mark-1" />
      <circle cx="26" cy="42" r="5.5" className="mark-dot" />
    </svg>
  );
}

export const GitHubMark = () => (
  <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true" fill="currentColor">
    <path d="M8 0a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.38v-1.4c-2.23.48-2.7-1.07-2.7-1.07-.36-.93-.89-1.18-.89-1.18-.73-.5.06-.49.06-.49.8.06 1.23.83 1.23.83.71 1.22 1.87.87 2.33.66.07-.52.28-.87.5-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.03 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.28.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 8 0Z" />
  </svg>
);

// the theme toggle arrives from the layout: borgo ships the islands script to
// a page whose own file or layout names an <Island>, not one a component does
export function Nav({ version, here, toggle }: { version: string; here: string; toggle: ReactNode }) {
  const at = (path: string) => (here === path || (path !== "/" && here.startsWith(path)) ? "page" : undefined);
  return (
    <header className="nav">
      <a className="skip" href="#content">
        Skip to content
      </a>
      <div className="nav-in">
        <a className="brand" href="/" aria-label="nuxt-smart-state, home">
          <Mark size={28} />
          <span>nuxt-smart-state</span>
        </a>
        <a className="ver" href="/changelog" title="What changed in this version">
          v{version}
        </a>
        <nav className="nav-links" id="nav-links" aria-label="Site">
          <a href="/docs" aria-current={at("/docs")}>
            Docs
          </a>
          <a href="/#no-flash">No flash</a>
          <a href="/#demos">Demos</a>
          <a href="/docs/api" aria-current={here === "/docs/api" ? "page" : undefined} className="only-wide">
            API
          </a>
          <a href="/changelog" aria-current={at("/changelog")}>
            Changelog
          </a>
          <a href="/#sponsor" className="nav-sponsor">
            <Heart size={14} />
            Sponsor
          </a>
          <a href={NPM} rel="noopener" className="only-menu">
            npm
          </a>
          <a href={REPO} className="icon-link" aria-label="nuxt-smart-state on GitHub" rel="noopener">
            <GitHubMark />
            <span className="only-menu">GitHub</span>
          </a>
        </nav>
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
      <div className="foot-in">
        <div className="foot-brand">
          <a className="brand" href="/" aria-label="nuxt-smart-state, home">
            <Mark size={26} />
            <span>nuxt-smart-state</span>
          </a>
          <p>
            <code>useSmartState</code> for Nuxt 3 and 4, from the first byte. MIT licensed, version {version}.
          </p>
          <p className="foot-by">
            Made by{" "}
            <a href={AUTHOR_SITE} rel="noopener">
              {AUTHOR}
            </a>
            .
          </p>
        </div>
        <nav aria-label="The module">
          <p className="foot-h">Module</p>
          <a href="/docs/getting-started">Getting started</a>
          <a href="/docs/no-flash-theme">The no-flash theme</a>
          <a href="/docs/api">API reference</a>
          <a href="/changelog">Changelog</a>
          <a href="/changelog/feed.xml">Atom feed</a>
        </nav>
        <nav aria-label="Elsewhere">
          <p className="foot-h">Elsewhere</p>
          <a href={REPO} rel="noopener">
            GitHub
          </a>
          <a href={NPM} rel="noopener">
            npm
          </a>
          <a href={RELEASES} rel="noopener">
            Releases
          </a>
          <a href={ISSUES} rel="noopener">
            Issues
          </a>
          <a href={SPONSOR} rel="noopener" className="foot-sponsor">
            <Heart size={13} />
            Sponsor
          </a>
        </nav>
        <nav aria-label="The family">
          <p className="foot-h">Family</p>
          <a href={VUE_SITE} rel="noopener">
            vue-smart-state
          </a>
          <a href={REACT_SITE} rel="noopener">
            smart-state, for React
          </a>
          <a href={BLOG_POST} rel="noopener">
            Why it exists
          </a>
        </nav>
      </div>
      <p className="foot-note">
        This site is a{" "}
        <a href={BORGO} rel="noopener">
          borgo
        </a>{" "}
        app: its server reads your theme cookie before it renders, and its demos run the published vue-smart-state.{" "}
        <a href={SOURCE_OF_SITE} rel="noopener">
          Its source
        </a>{" "}
        lives in the repository. Visits are counted by Umami on the same server: no cookie, and no IP address stored.
      </p>
    </footer>
  );
}
