import { readSmartCookie } from "vue-smart-state";
import { THEME_KEY, THEME_OPTIONS, type Theme } from "@/lib/theme";

// What the server knows of the visitor's theme before it renders a byte: the
// cookie of the request, read with vue-smart-state's own readSmartCookie,
// the function a plain Vue SSR app uses (useCookieStorage() does the same
// read inside a Nuxt app). It understands the envelope, runs the version and
// the parse, and gives null for a cookie that is missing, expired, outdated
// or invalid.
export function readTheme(cookieHeader: string | null | undefined): Theme | null {
  return readSmartCookie<Theme>(cookieHeader, THEME_KEY, THEME_OPTIONS) ?? null;
}

// the cookie as the request carried it, decoded, for the page to show what
// the server was given; long values are cut, since the page only shows it
export function rawCookie(cookieHeader: string | null | undefined, key: string = THEME_KEY): string | null {
  if (!cookieHeader) return null;
  const prefix = `${encodeURIComponent(key)}=`;
  for (const part of cookieHeader.split(";")) {
    const trimmed = part.trim();
    if (!trimmed.startsWith(prefix)) continue;
    let value: string;
    try {
      value = decodeURIComponent(trimmed.slice(prefix.length));
    } catch {
      value = trimmed.slice(prefix.length);
    }
    return value.length > 200 ? `${value.slice(0, 200)}…` : value;
  }
  return null;
}
