// What a framework's own site says, written for that framework's developers:
// one object per site, in sites/<framework>/copy.ts. The pages are the same
// for the five sites; the words, the guide and the examples are each site's
// own. Code is highlighted at build time by scripts/content.ts.

export type Feature = {
  /** a short code tag shown above the title: an option, a function */
  tag: string;
  title: string;
  /** one or two sentences */
  say: string;
  /** a page of this site: /docs/<slug>, /docs/<slug>#<heading>, /examples#… */
  href: string;
};

export type DocEntry = {
  /** the page is sites/<framework>/docs/<slug>.md, served at /docs/<slug> */
  slug: string;
  /** the sidebar group: "Start", "Guides", "Reference"… */
  group: string;
  title: string;
  /** one sentence, also the page's meta description (at most ~155 characters) */
  description: string;
};

export type SiteCopy = {
  /** the home page's <title>, ~50–60 characters, the package and what it is */
  title: string;
  /** the home page's meta description, at most ~155 characters */
  description: string;
  /** one line: the footer, the social cards, llms.txt */
  tagline: string;

  hero: {
    /** the first words of the heading, and the last, set in the serif italic */
    h1: string;
    h1em: string;
    /** two or three sentences under it */
    lede: string;
    /** the hero's code: the first state, in a file of this framework */
    code: { file: string; lang: "tsx" | "ts" | "vue" | "svelte"; source: string };
  };

  /** the band after the hero: why this package, for this framework, 4 cards */
  why: { h2: string; h2em: string; sub: string; cards: Array<{ title: string; say: string; code?: string }> };

  /** what each of the three live demos says, in this framework's words */
  demos: {
    h2: string;
    sub: string;
    prefs: { title: string; say: string };
    tabs: { title: string; say: string };
    otp: { title: string; say: string };
  };

  /** the features grid: 9 to 12 cards, each linking into this site's guide */
  features: { h2: string; sub: string; items: Feature[] };

  /** the band about server rendering in this framework's meta-framework */
  ssr: { eyebrow: string; h2: string; h2em: string; say: string; code: { file: string; lang: "tsx" | "ts" | "vue" | "svelte"; source: string }; cta: string; href?: string };

  /** the honest comparison: the closing paragraph under the table, this site's own words */
  fair: string;

  /** questions people search for, answered in two to four sentences each (4 to 6) */
  faq: Array<{ q: string; a: string }>;

  closing: { h2: string; h2em: string; say: string };

  /** the guide, in reading order */
  docs: DocEntry[];
  docsIndex: { h1: string; h1em: string; lede: string };

  /** sites/<framework>/examples.md */
  examples: { title: string; description: string; h1: string; h1em: string };

  /** sites/<framework>/migrate.md, for the packages that had another name */
  migrate?: { title: string; description: string; h1: string; h1em: string };

  changelog: { lede: string };
};
