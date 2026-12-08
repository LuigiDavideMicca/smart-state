import type { ReactNode } from "react";
import { Heart } from "@/components/Sponsor";
import { AUTHOR, AUTHOR_SITE, BLOG_POST, BORGO, ISSUES, NPM, NUXT_REPO, RELEASES, REPO, SOURCE_OF_SITE, SPONSOR, VUE_REPO } from "@/lib/site";

export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg className="mark" viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      <rect x="18" y="4" width="40" height="40" rx="11" className="mark-3" />
      <rect x="12" y="10" width="40" height="40" rx="11" className="mark-2" />
      <rect x="6" y="16" width="40" height="40" rx="11" className="mark-1" />
      <circle cx="26" cy="36" r="7" className="mark-dot" />
    </svg>
  );
}

export const GitHubMark = () => (
  <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true" fill="currentColor">
    <path d="M8 0a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.38v-1.4c-2.23.48-2.7-1.07-2.7-1.07-.36-.93-.89-1.18-.89-1.18-.73-.5.06-.49.06-.49.8.06 1.23.83 1.23.83.71 1.22 1.87.87 2.33.66.07-.52.28-.87.5-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.03 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.28.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 8 0Z" />
  </svg>
);

export function Nav({ version, here, toggle }: { version: string; here: string; toggle: ReactNode }) {
  const at = (path: string) => (here === path || (path !== "/" && here.startsWith(path)) ? "page" : undefined);
  return (
    <header className="nav">
      <a className="skip" href="#content">
        Skip to content
      </a>
      <div className="nav-in">
        <a className="brand" href="/" aria-label="smart-state, home">
          <Mark size={28} />
          <span>smart-state</span>
        </a>
        <a className="ver" href="/changelog" title="What changed in this version">
          v{version}
        </a>
        <nav className="nav-links" id="nav-links" aria-label="Site">
          <a href="/docs" aria-current={at("/docs")}>
            Docs
          </a>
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
          <a href={REPO} className="icon-link" aria-label="smart-state on GitHub" rel="noopener">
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
          <a className="brand" href="/" aria-label="smart-state, home">
            <Mark size={26} />
            <span>smart-state</span>
          </a>
          <p>
            React's <code>useState</code>, grown up. MIT licensed, version {version}.
          </p>
          <p className="foot-by">
            Made by{" "}
            <a href={AUTHOR_SITE} rel="noopener">
              {AUTHOR}
            </a>
            .
          </p>
        </div>
        <nav aria-label="The package">
          <p className="foot-h">Package</p>
          <a href="/docs/getting-started">Getting started</a>
          <a href="/docs/api">API reference</a>
          <a href="/changelog">Changelog</a>
          <a href="/changelog/feed.xml">Releases feed</a>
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
          <a href={VUE_REPO} rel="noopener">
            vue-smart-state
          </a>
          <a href={NUXT_REPO} rel="noopener">
            nuxt-smart-state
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
        app, and its demos run the published package.{" "}
        <a href={SOURCE_OF_SITE} rel="noopener">
          Its source
        </a>{" "}
        lives in the repository. Visits are counted by Umami on the same server: no cookie, and no IP address stored.
      </p>
    </footer>
  );
}
