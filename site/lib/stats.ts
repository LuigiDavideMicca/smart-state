// Numbers that are true, or none at all: npm's download counts and GitHub's
// stars, asked for when a page is rendered (pages are cached for an hour, so
// at most once an hour), with a short timeout. A number that cannot be
// fetched is left out rather than guessed.
const PACKAGES = [
  "smart-state",
  "vue-smart-state",
  "nuxt-smart-state",
  "@smart-state/core",
  "@smart-state/react",
  "@smart-state/vue",
  "@smart-state/nuxt",
  "@smart-state/solid",
  "@smart-state/svelte",
];

async function json<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(2500), headers: { accept: "application/json", "user-agent": "smart-state-site" } });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

export type Stats = { downloads: number | null; stars: number | null };

export async function stats(): Promise<Stats> {
  if (process.env.SITE_OFFLINE === "1") return { downloads: null, stars: null };
  const [counts, repo] = await Promise.all([
    Promise.all(PACKAGES.map((p) => json<{ downloads?: number }>(`https://api.npmjs.org/downloads/point/last-week/${p}`))),
    json<{ stargazers_count?: number }>("https://api.github.com/repos/LuigiDavideMicca/smart-state"),
  ]);
  // a number still too small to tell a reader anything is left out too
  const enough = (n: number | null, floor: number) => (n !== null && n >= floor ? n : null);
  const known = counts.filter((c): c is { downloads: number } => typeof c?.downloads === "number");
  return {
    // only when the three packages people install today answered
    downloads: enough(counts.slice(0, 3).every((c) => typeof c?.downloads === "number") ? known.reduce((sum, c) => sum + c.downloads, 0) : null, 100),
    stars: enough(typeof repo?.stargazers_count === "number" ? repo.stargazers_count : null, 25),
  };
}
