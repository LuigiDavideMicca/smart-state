import type { HeadContext } from "borgo-framework";
import { themeColor, themeOf } from "@/lib/site";

export const head = (_props: unknown, context: HeadContext) => ({
  title: "Not found · nuxt-smart-state",
  meta: [{ name: "robots", content: "noindex" }, ...themeColor(themeOf(context))],
});
export const hydrate = false;

export default function NotFound() {
  return (
    <main className="lost">
      <p className="lost-code" aria-hidden="true">
        <span>4</span>
        <span>0</span>
        <span>4</span>
      </p>
      <p className="eyebrow">Not found</p>
      <h1>
        Nothing in the <em>payload</em> for this one.
      </h1>
      <p className="lede">
        <code>useSmartState</code> looked under this address and found only its initial value. The page may have moved, or may never have existed.
      </p>
      <p className="actions center">
        <a className="btn primary" href="/">
          Back home
        </a>
        <a className="btn" href="/docs">
          Read the docs
        </a>
      </p>
    </main>
  );
}
