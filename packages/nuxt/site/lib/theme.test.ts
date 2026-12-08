import { afterEach, describe, expect, it } from "bun:test";
import { cookieStorage } from "smart-state";
import { rawCookie, readTheme } from "@/lib/theme-server";
import { THEME_KEY, THEME_OPTIONS } from "@/lib/theme";

// a Cookie header holding one cookie, encoded the way cookieStorage and
// useCookieStorage() encode it
const header = (value: string, key = THEME_KEY) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`;

describe("readTheme, on vue-smart-state's own fixtures", () => {
  // the envelope strings of vue-smart-state's tests/interop.test.ts, which
  // hold it to what smart-state (React) writes
  it("reads a version-only envelope", () => {
    expect(readTheme(header('{"__vss":1,"value":"\\"dark\\"","v":1}'))).toBe("dark");
    expect(readTheme(header('{"__vss":1,"value":"\\"light\\"","v":1}'))).toBe("light");
  });

  it("reads a ttl+version envelope that has not expired", () => {
    expect(readTheme(header('{"__vss":1,"value":"\\"dark\\"","expires":4102444800000,"v":1}'))).toBe("dark");
  });

  it("drops an expired envelope", () => {
    expect(readTheme(header('{"__vss":1,"value":"\\"dark\\"","expires":1000,"v":1}'))).toBeNull();
  });

  // the cases of vue-smart-state's tests/audit.test.ts, "returns undefined
  // when missing, expired, outdated or invalid"
  it("gives null for a missing, outdated, newer or malformed cookie", () => {
    expect(readTheme(undefined)).toBeNull();
    expect(readTheme(null)).toBeNull();
    expect(readTheme("a=1")).toBeNull();
    expect(readTheme(header('{"__vss":1,"value":"\\"dark\\"","v":0}'))).toBeNull();
    expect(readTheme(header('{"__vss":1,"value":"\\"dark\\"","v":2}'))).toBeNull();
    expect(readTheme(header('"dark"'))).toBeNull(); // plain, so version 0: outdated
    expect(readTheme(header("{oops"))).toBeNull();
    expect(readTheme("theme=%E0%A4%A")).toBeNull();
  });

  it("refuses a value that is not a theme", () => {
    expect(readTheme(header('{"__vss":1,"value":"\\"sepia\\"","v":1}'))).toBeNull();
    expect(readTheme(header('{"__vss":1,"value":"42","v":1}'))).toBeNull();
  });

  it("finds the cookie among others", () => {
    expect(readTheme(`a=1; ${header('{"__vss":1,"value":"\\"dark\\"","v":1}')}; b=2`)).toBe("dark");
  });
});

describe("what the toggle writes is what the server reads", () => {
  const jar = new Map<string, string>();
  const g = globalThis as { document?: unknown };
  afterEach(() => {
    jar.clear();
    delete g.document;
  });

  it("round-trips smart-state's cookieStorage, byte for byte", () => {
    g.document = {
      get cookie() {
        return [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
      },
      set cookie(line: string) {
        const [pair = ""] = line.split(";");
        const at = pair.indexOf("=");
        jar.set(pair.slice(0, at), pair.slice(at + 1));
      },
    };
    const storage = cookieStorage({ days: 365 });
    // the string useSmartState persists for "dark" with version 1, in the
    // shape vue-smart-state's interop fixtures lock: {"__vss":1,"value":…,"v":…}
    storage.setItem(THEME_KEY, JSON.stringify({ __vss: 1, value: JSON.stringify("dark"), v: THEME_OPTIONS.version }));
    const sent = (g.document as { cookie: string }).cookie;
    expect(sent).toBe("theme=%7B%22__vss%22%3A1%2C%22value%22%3A%22%5C%22dark%5C%22%22%2C%22v%22%3A1%7D");
    expect(readTheme(sent)).toBe("dark");
    expect(rawCookie(sent)).toBe('{"__vss":1,"value":"\\"dark\\"","v":1}');
  });
});
