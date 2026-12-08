import { THIS } from "@/lib/site";

export const head = { title: `Forgotten · ${THIS.brand}`, meta: [{ name: "robots", content: "noindex" }] };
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
        This address was never <em>stored</em>.
      </h1>
      <p className="lede">
        <code>getSmartState(location.pathname)</code> returned <code>undefined</code>. The page may have moved, or it never existed.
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
