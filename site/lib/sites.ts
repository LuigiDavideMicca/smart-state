// The six sites this one codebase serves: the family's, and one per
// framework. One image runs them all; each container is told which one it is
// by the SITE environment variable (family when unset), and everything that
// names an address (canonical links, the sitemap, robots.txt, the feed, the
// social cards) is written under that site's own origin.
//
// Safe in the browser too: nothing here reads the environment.
export const SITE_IDS = ["family", "react", "vue", "nuxt", "solid", "svelte"] as const;
export type SiteId = (typeof SITE_IDS)[number];
export type ChildId = Exclude<SiteId, "family">;
export const CHILD_IDS = SITE_IDS.filter((s): s is ChildId => s !== "family");

export const isSiteId = (v: unknown): v is SiteId => typeof v === "string" && (SITE_IDS as readonly string[]).includes(v);
export const isChildId = (v: unknown): v is ChildId => isSiteId(v) && v !== "family";

export type SiteInfo = {
  id: SiteId;
  /** the host it is served at, and the origin every address is written under */
  host: string;
  origin: string;
  /** what the site is called, in the brand and the titles */
  brand: string;
  /** the framework's name, or "smart-state" for the family */
  name: string;
  /** the package the site is about */
  pkg: string;
  /** the name the package had before 0.5.0, where it had one */
  old?: string;
  /** Umami's website id: visits are counted per site */
  umami: string;
};

const origin = (host: string) => `https://${host}`;

export const SITES: Record<SiteId, SiteInfo> = {
  family: {
    id: "family",
    host: "smart-state.luigimicca.com",
    origin: origin("smart-state.luigimicca.com"),
    brand: "smart-state",
    name: "smart-state",
    pkg: "@smart-state/core",
    umami: "6751d532-c316-4080-99db-799d518db5f0",
  },
  react: {
    id: "react",
    host: "react-smart-state.luigimicca.com",
    origin: origin("react-smart-state.luigimicca.com"),
    brand: "react-smart-state",
    name: "React",
    pkg: "@smart-state/react",
    old: "smart-state",
    umami: "e7231413-37c7-4fc0-8067-d9c83d998686",
  },
  vue: {
    id: "vue",
    host: "vue-smart-state.luigimicca.com",
    origin: origin("vue-smart-state.luigimicca.com"),
    brand: "vue-smart-state",
    name: "Vue",
    pkg: "@smart-state/vue",
    old: "vue-smart-state",
    umami: "bb7acf30-495c-424e-8cad-85c104478e61",
  },
  nuxt: {
    id: "nuxt",
    host: "nuxt-smart-state.luigimicca.com",
    origin: origin("nuxt-smart-state.luigimicca.com"),
    brand: "nuxt-smart-state",
    name: "Nuxt",
    pkg: "@smart-state/nuxt",
    old: "nuxt-smart-state",
    umami: "037c89cb-da02-423b-8d31-608f6e739ad7",
  },
  solid: {
    id: "solid",
    host: "solid-smart-state.luigimicca.com",
    origin: origin("solid-smart-state.luigimicca.com"),
    brand: "solid-smart-state",
    name: "Solid",
    pkg: "@smart-state/solid",
    umami: "d5c551e2-d12d-4f95-add0-7dfe8e13d002",
  },
  svelte: {
    id: "svelte",
    host: "svelte-smart-state.luigimicca.com",
    origin: origin("svelte-smart-state.luigimicca.com"),
    brand: "svelte-smart-state",
    name: "Svelte",
    pkg: "@smart-state/svelte",
    umami: "04c57130-96c8-459d-a966-5de6345099bb",
  },
};

export const FAMILY_ORIGIN = SITES.family.origin;
/** a framework's own site, for the links from the family site to it */
export const siteOf = (fw: string): SiteInfo | null => (isChildId(fw) ? SITES[fw] : null);
