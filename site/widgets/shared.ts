// What every framework's widgets share: the keys, the initial values and the
// options. One object each, so a React island, a Vue app, a Solid root, a
// Svelte component and a vanilla store on the same key agree on everything,
// as they would in one real app.
export const FWS = ["react", "vue", "nuxt", "solid", "svelte", "vanilla"] as const;
export type Fw = (typeof FWS)[number];
/** The frameworks that run in the browser: Nuxt's client is Vue. */
export type Runtime = Exclude<Fw, "nuxt">;
export const runtimeOf = (fw: Fw): Runtime => (fw === "nuxt" ? "vue" : fw);
export const isFw = (v: unknown): v is Fw => typeof v === "string" && (FWS as readonly string[]).includes(v);

export const NAMES: Record<Fw, string> = {
  react: "React",
  vue: "Vue",
  nuxt: "Nuxt",
  solid: "Solid",
  svelte: "Svelte",
  vanilla: "Vanilla JS",
};

/** The site's own setting: which framework the reader picked. */
export const FW_KEY = "smart-state-site:framework";

// ─── the hero: one number, every framework
export type Memory = { n: number; by: Runtime | null; at: number };
export const MEMORY_KEY = "family:memory";
export const memoryInitial: Memory = { n: 0, by: null, at: 0 };
export const memoryOptions = { persist: true, storageKey: MEMORY_KEY, syncTabs: "broadcast", version: 1 } as const;
export const bump = (by: Runtime) => (m: Memory): Memory => ({ n: m.n + 1, by, at: Date.now() });

// ─── 01: preferences that survive a reload, and a name written once typing pauses
export const ACCENTS = ["azure", "green", "lime", "blue", "orange"] as const;
export type Accent = (typeof ACCENTS)[number];
export type Prefs = { accent: Accent; name: string };
export const PREFS_KEY = "family:prefs";
export const prefsInitial: Prefs = { accent: "azure", name: "" };
export const prefsOptions = {
  persist: true,
  storageKey: PREFS_KEY,
  syncTabs: "broadcast",
  writeDebounce: 400,
  version: 1,
  mergeDefaults: true,
  parse: (v: unknown): Prefs => {
    const p = v as Partial<Prefs>;
    if (!p || typeof p !== "object" || !ACCENTS.includes(p.accent as Accent) || typeof p.name !== "string") throw new Error("not preferences");
    return { accent: p.accent as Accent, name: p.name.slice(0, 40) };
  },
} as const;
export const greet = (name: string) => (name.trim() ? `Welcome back, ${name.trim()}.` : "Welcome, stranger.");

// ─── 02: one number in every tab
export const TABS_KEY = "family:tabs";
export const tabsOptions = { persist: true, storageKey: TABS_KEY, syncTabs: "broadcast" } as const;

// ─── 03: a code that lets go on time
export type Otp = { code: string } | null;
export const OTP_KEY = "family:otp";
export const OTP_TTL = 15_000;
export const otpOptions = { persist: true, storageKey: OTP_KEY, syncTabs: "broadcast", ttl: OTP_TTL } as const;
export const newCode = (): Otp => {
  const digits = crypto.getRandomValues(new Uint32Array(1))[0]! % 1_000_000;
  return { code: String(digits).padStart(6, "0") };
};
/** The deadline smart-state wrote into the stored envelope (ms), or null. */
export const deadline = (): number | null => {
  try {
    const raw = localStorage.getItem(OTP_KEY);
    const env = raw ? (JSON.parse(raw) as { expires?: number }) : null;
    return typeof env?.expires === "number" ? env.expires : null;
  } catch {
    return null;
  }
};
/** 0..1 of the ttl left, and whole seconds left. */
export const left = (now: number): { share: number; seconds: number } => {
  const end = deadline();
  if (end === null) return { share: 0, seconds: 0 };
  const ms = Math.max(0, end - now);
  return { share: Math.min(1, ms / OTP_TTL), seconds: Math.ceil(ms / 1000) };
};

/** A ring's stroke-dashoffset for a share left, on a circle of radius r. */
export const ring = (share: number, r = 44) => {
  const c = 2 * Math.PI * r;
  return { c, offset: c * (1 - share) };
};

/**
 * The reader's framework, as every island and theme.js read it. Kept, so
 * the next page opens in it, but not synced across tabs: two tabs in two
 * frameworks, following one state, is the demo.
 */
export const fwOptions = {
  persist: true,
  storageKey: FW_KEY,
  parse: (v: unknown): Fw => {
    if (!isFw(v)) throw new Error("not a framework");
    return v;
  },
} as const;
