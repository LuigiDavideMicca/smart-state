import type { Head, HeadContext } from "borgo-framework";
import { href, notFound } from "borgo-framework";
import { pageCard } from "@/lib/card";
import { groupsOf, guideOf } from "@/lib/content";
import { AUTHOR, AUTHOR_SITE, REPO, seo } from "@/lib/site";
import { here, type Here } from "@/sites";

// a page of the guide by its slug: the API reference's pages are api/<package>
export const docHref = (slug: string) => (slug.startsWith("api/") ? href("/docs/api/[pkg]", { pkg: slug.slice(4) }) : href("/docs/[slug]", { slug }));

// a page of the guide, by slug: the guide's pages and the API reference's
export async function docLoader(site: Here, slug: string) {
  const docs = guideOf(site.id);
  const at = docs.findIndex((d) => d.slug === slug);
  const doc = docs[at];
  // a page that is not in the guide is the 404 page, with a 404, and so is
  // its card: a slug echoed into a title would draw a card for any address
  if (!doc) return notFound();
  const link = (d?: (typeof docs)[number]) => (d ? { slug: d.slug, title: d.title } : null);
  const { version } = await import("@/samples.gen");
  return {
    version,
    doc,
    prev: link(docs[at - 1]),
    next: link(docs[at + 1]),
    groups: groupsOf(docs).map((g) => ({ name: g.name, pages: g.pages.map((d) => ({ slug: d.slug, title: d.title })) })),
  };
}

export type DocProps = Exclude<Awaited<ReturnType<typeof docLoader>>, Response>;

// the page's head, with what a search engine reads of it: the article and
// the way to it, under the site's own origin
export const docHead = ({ doc }: DocProps, { site }: HeadContext): Head => {
  const own = here(site);
  const origin = own.origin;
  const article = {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline: doc.title,
    description: doc.description,
    url: `${origin}/docs/${doc.slug}`,
    inLanguage: "en",
    isPartOf: { "@id": `${origin}/#website` },
    about: { "@id": `${origin}/#software` },
    author: { "@type": "Person", name: AUTHOR, url: AUTHOR_SITE },
  };
  const crumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: own.brand, item: `${origin}/` },
      { "@type": "ListItem", position: 2, name: "Docs", item: `${origin}/docs` },
      { "@type": "ListItem", position: 3, name: doc.title, item: `${origin}/docs/${doc.slug}` },
    ],
  };
  return seo(own, `/docs/${doc.slug}`, doc.title, doc.description, { jsonLd: [article, crumbs] });
};
export const docCard = pageCard<DocProps>(({ doc }) => ({ kicker: `docs / ${doc.group.toLowerCase()}`, title: doc.title }));

export function DocView({ version, doc, prev, next, groups }: DocProps) {
  return (
    <div className="doc">
      <aside className="doc-side" aria-label="The guide">
        {/* on a phone the list of pages is folded away, and unfolds without a script */}
        <input type="checkbox" id="doc-menu" className="doc-menu-box" />
        <label htmlFor="doc-menu" className="doc-menu-label">
          <span>
            <small>{doc.group}</small> {doc.title}
          </span>
          <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
            <path d="M2 4.5 6 8.5 10 4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </label>
        <div className="doc-menu">
          {groups.map((g) => (
            <nav key={g.name} aria-label={g.name}>
              <p className="side-h">{g.name}</p>
              <ul>
                {g.pages.map((p) => (
                  <li key={p.slug}>
                    <a href={docHref(p.slug)} aria-current={p.slug === doc.slug ? "page" : undefined} className={p.slug.startsWith("api/") ? "mono" : undefined}>
                      {p.title}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
          <p className="side-ver">For version {version}</p>
        </div>
      </aside>

      <main className="doc-main">
        <nav className="crumbs" aria-label="Breadcrumb">
          <a href={href("/docs")}>Docs</a>
          <span aria-hidden="true">/</span>
          <span>{doc.group}</span>
        </nav>
        <article className="prose">
          <h1>{doc.title}</h1>
          <p className="doc-lede">{doc.description}</p>
          <p className="doc-meta">
            {doc.minutes} min read ·{" "}
            <a href={`${REPO}/edit/main/${doc.source}`} rel="noopener">
              Edit this page on GitHub
            </a>
          </p>
          <div dangerouslySetInnerHTML={{ __html: doc.html }} />
        </article>
        <nav className="doc-next" aria-label="Previous and next page">
          {prev ? (
            <a href={docHref(prev.slug)} rel="prev">
              <small>← Previous</small>
              <span>{prev.title}</span>
            </a>
          ) : (
            <span />
          )}
          {next ? (
            <a href={docHref(next.slug)} rel="next" className="right">
              <small>Next →</small>
              <span>{next.title}</span>
            </a>
          ) : (
            <span />
          )}
        </nav>
      </main>

      <aside className="toc" aria-label="On this page">
        {doc.toc.length > 0 && (
          <>
            <p className="side-h">On this page</p>
            <ul>
              {doc.toc.map((t) => (
                <li key={t.id} data-depth={t.depth}>
                  <a href={`#${t.id}`}>{t.text}</a>
                </li>
              ))}
            </ul>
          </>
        )}
      </aside>
    </div>
  );
}
