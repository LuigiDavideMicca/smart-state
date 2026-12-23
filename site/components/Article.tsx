import type { TocEntry } from "borgo-framework";

// a page of one article with its table of contents beside it: the migration
// guides and a framework site's examples
export function Article({ eyebrow, h1, h1em, lede, html, toc }: { eyebrow: string; h1: string; h1em: string; lede: string; html: string; toc: TocEntry[] }) {
  return (
    <div className="doc single">
      <main className="doc-main">
        <article className="prose">
          <p className="eyebrow">{eyebrow}</p>
          <h1>
            {h1} <em>{h1em}</em>
          </h1>
          <p className="doc-lede">{lede}</p>
          <div dangerouslySetInnerHTML={{ __html: html }} />
        </article>
      </main>
      <aside className="toc" aria-label="On this page">
        <p className="side-h">On this page</p>
        <ul>
          {toc.map((t) => (
            <li key={t.id} data-depth={t.depth}>
              <a href={`#${t.id}`}>{t.text}</a>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
