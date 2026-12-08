import type { ReactNode } from "react";
import { GitHubMark, Mark } from "@/components/Chrome";
import { Logo } from "@/components/Logos";
import { Heart } from "@/components/Sponsor";
import { AUTHOR, AUTHOR_SITE, BORGO, ISSUES, RELEASES, REPO, SOURCE_OF_SITE, SPONSOR, npm } from "@/lib/site";
import { CHILD_IDS, SITES, type ChildId } from "@/lib/sites";

// The frame of a framework's own site: the family bar on top, linking the
// family's site and every sibling, then the site's nav, then its footer, the
// same links again. Five sites and the family's, all one click apart.

export function FamilyBar({ site }: { site: ChildId }) {
  return (
    <div className="famibar">
      <div className="famibar-in">
        <a className="famibar-home" href={`${SITES.family.origin}/`}>
          <Mark size={16} />
          <span>
            <span className="famibar-wide">Part of </span>the smart-state family
          </span>
        </a>
        <nav className="famibar-fws" aria-label="The family's sites">
          {CHILD_IDS.map((id) => (
            <a
              key={id}
              href={id === site ? "/" : `${SITES[id].origin}/`}
              data-fw={id}
              aria-current={id === site ? "true" : undefined}
              title={`${SITES[id].pkg}, ${SITES[id].host}`}
            >
              <Logo fw={id} size={14} />
              <span className="famibar-name">{SITES[id].name}</span>
            </a>
          ))}
          <a href={`${SITES.family.origin}/vanilla`} data-fw="vanilla" title="@smart-state/core, on the family's site">
            <Logo fw="vanilla" size={14} />
            <span className="famibar-name">JS</span>
          </a>
        </nav>
      </div>
    </div>
  );
}

export function ChildNav({ site, version, here, migrate, toggle }: { site: ChildId; version: string; here: string; migrate: boolean; toggle: ReactNode }) {
  const at = (path: string) => (here === path || (path !== "/" && here.startsWith(path)) ? "page" : undefined);
  const s = SITES[site];
  return (
    <header className="nav">
      <a className="skip" href="#content">
        Skip to content
      </a>
      <div className="nav-in">
        <a className="brand child-brand" href="/" aria-label={`${s.pkg}, home`}>
          <Mark size={28} />
          <span className="child-brand-name">
            <span className="child-brand-fw">
              <Logo fw={site} size={13} />
              {s.name}
            </span>
            <span>smart-state</span>
          </span>
        </a>
        <a className="ver" href="/changelog" title="What changed in this version">
          v{version}
        </a>
        <nav className="nav-links" id="nav-links" aria-label="Site">
          <a href="/docs" aria-current={here.startsWith("/docs") && !here.startsWith("/docs/api") ? "page" : undefined}>
            Docs
          </a>
          <a href="/examples" aria-current={at("/examples")}>
            Examples
          </a>
          <a href="/docs/api" aria-current={here.startsWith("/docs/api") ? "page" : undefined} className="only-wide">
            API
          </a>
          {migrate && (
            <a href="/migrate" aria-current={at("/migrate")}>
              Migrate
            </a>
          )}
          <a href="/changelog" aria-current={at("/changelog")}>
            Changelog
          </a>
          <a href="/#sponsor" className="nav-sponsor">
            <Heart size={14} />
            Sponsor
          </a>
          <a href={`${REPO}/tree/main/packages/${site}`} className="icon-link" aria-label={`${s.pkg} on GitHub`} rel="noopener">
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

export function ChildFooter({ site, version, tagline, migrate }: { site: ChildId; version: string; tagline: string; migrate: boolean }) {
  const s = SITES[site];
  return (
    <footer className="foot">
      <div className="foot-in">
        <div className="foot-brand">
          <a className="brand child-brand" href="/" aria-label={`${s.pkg}, home`}>
            <Mark size={26} />
            <span className="child-brand-name">
              <span className="child-brand-fw">
                <Logo fw={site} size={13} />
                {s.name}
              </span>
              <span>smart-state</span>
            </span>
          </a>
          <p>
            {tagline} <code>{s.pkg}</code>, MIT licensed, version {version}.
          </p>
          <p className="foot-by">
            Made by{" "}
            <a href={AUTHOR_SITE} rel="noopener">
              {AUTHOR}
            </a>
            .
          </p>
        </div>
        <nav aria-label="Learn">
          <p className="foot-h">Learn</p>
          <a href="/docs/getting-started">Getting started</a>
          <a href="/docs">The guide</a>
          <a href="/examples">Examples</a>
          <a href="/docs/api">API reference</a>
          {migrate && <a href="/migrate">Migrate from {s.old}</a>}
          <a href="/changelog">Changelog</a>
          <a href="/changelog/feed.xml">Releases feed</a>
        </nav>
        <nav aria-label="The family">
          <p className="foot-h">The family</p>
          <a href={`${SITES.family.origin}/`}>smart-state, every framework</a>
          {CHILD_IDS.filter((id) => id !== site).map((id) => (
            <a key={id} href={`${SITES[id].origin}/`} className="foot-fw" data-fw={id}>
              <Logo fw={id} size={14} />
              {SITES[id].pkg}
            </a>
          ))}
          <a href={`${SITES.family.origin}/docs/one-memory`}>One memory, every framework</a>
        </nav>
        <nav aria-label="Elsewhere">
          <p className="foot-h">Elsewhere</p>
          <a href={REPO} rel="noopener">
            GitHub
          </a>
          <a href={npm(s.pkg)} rel="noopener">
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
      </div>
      <p className="foot-note">
        This site is a{" "}
        <a href={BORGO} rel="noopener">
          borgo
        </a>{" "}
        app, and its demos run <code>{s.pkg}</code> from npm.{" "}
        <a href={SOURCE_OF_SITE} rel="noopener">
          Its source
        </a>{" "}
        is in the family's repository. Visits are counted by Umami on the same server: no cookie, and no IP address stored.
      </p>
    </footer>
  );
}
