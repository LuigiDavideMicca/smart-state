import { Heart } from "@/components/Sponsor";
import { AUTHOR, AUTHOR_SITE, BLOG_POST, BORGO, ISSUES, NAME, NPM, NUXT_SITE, REACT_SITE, RELEASES, REPO, SOURCE_OF_SITE, SPONSOR } from "@/lib/site";

// the family's mark, in Vue's shape: three layers of a V, the newest in
// front, the older ones trailing behind it as the React mark's squares do, and the dot that stays
export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg className="mark" viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      <path d="M15 12h42L36 44Z" className="mark-3" />
      <path d="M10 19h42L31 51Z" className="mark-2" />
      <path d="M5 26h42L26 58Z" className="mark-1" />
      <circle cx="26" cy="37" r="5.5" className="mark-dot" />
    </svg>
  );
}

// the theme toggle is drawn here, on the server; vue/theme.ts gives it its
// state, a vue-smart-state synced across tabs, once the Vue bundle runs
function ThemeToggle() {
  return (
    <button type="button" className="theme" aria-label="Toggle dark theme" data-theme-toggle="">
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <circle className="t-sun" cx="12" cy="12" r="4.2" fill="currentColor" />
        <g className="t-rays" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" />
        </g>
        <path className="t-moon" d="M20 14.6A8.2 8.2 0 0 1 9.4 4a8.2 8.2 0 1 0 10.6 10.6Z" fill="currentColor" />
      </svg>
    </button>
  );
}

export const GitHubMark = () => (
  <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true" fill="currentColor">
    <path d="M8 0a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.38v-1.4c-2.23.48-2.7-1.07-2.7-1.07-.36-.93-.89-1.18-.89-1.18-.73-.5.06-.49.06-.49.8.06 1.23.83 1.23.83.71 1.22 1.87.87 2.33.66.07-.52.28-.87.5-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.03 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.28.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 8 0Z" />
  </svg>
);

export function Nav({ version, here }: { version: string; here: string }) {
  const at = (path: string) => (here === path || (path !== "/" && here.startsWith(path)) ? "page" : undefined);
  return (
    <header className="nav">
      <a className="skip" href="#content">
        Skip to content
      </a>
      <div className="nav-in">
        <a className="brand" href="/" aria-label={`${NAME}, home`}>
          <Mark size={28} />
          <span>{NAME}</span>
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
          <a href={REPO} className="icon-link" aria-label={`${NAME} on GitHub`} rel="noopener">
            <GitHubMark />
            <span className="only-menu">GitHub</span>
          </a>
        </nav>
        <ThemeToggle />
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
          <a className="brand" href="/" aria-label={`${NAME}, home`}>
            <Mark size={26} />
            <span>{NAME}</span>
          </a>
          <p>
            <code>useState</code> for Vue, grown up. MIT licensed, version {version}.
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
          <a href={REACT_SITE} rel="noopener">
            smart-state, for React
          </a>
          <a href={NUXT_SITE} rel="noopener">
            nuxt-smart-state, for Nuxt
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
        app. Its pages are rendered on the server, and every demo on them is a small Vue app running the published package.{" "}
        <a href={SOURCE_OF_SITE} rel="noopener">
          Its source
        </a>{" "}
        lives in the repository. Visits are counted by Umami on the same server: no cookie, and no IP address stored.
      </p>
    </footer>
  );
}
