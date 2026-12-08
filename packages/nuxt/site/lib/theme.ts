// The site's own theme, as a smart state in a cookie: what the toggle writes
// in the browser and what the server reads before it renders. Shared by both
// sides, so nothing here may import a package the browser would not need.

export type Theme = "light" | "dark";

// the cookie, named as a Nuxt app would name it: useSmartState's storageKey
export const THEME_KEY = "theme";

// a version puts the value in the family's envelope,
// {"__vss":1,"value":"\"dark\"","v":1}: the same bytes useCookieStorage()
// writes in a Nuxt app with `version: 1`, and a later shape can migrate it
export const THEME_VERSION = 1;

// a cookie is input from the visitor's machine: anything but the two themes
// is refused, and the page follows the system
export const parseTheme = (value: unknown): Theme => {
  if (value === "light" || value === "dark") return value;
  throw new Error("not a theme");
};

export const THEME_OPTIONS = { version: THEME_VERSION, parse: parseTheme } as const;
