import { THIS } from "@/lib/site";

export const head = { title: `Something broke · ${THIS.brand}`, meta: [{ name: "robots", content: "noindex" }] };
export const hydrate = false;

export default function ServerError() {
  return (
    <main className="lost">
      <p className="eyebrow">500</p>
      <h1>
        Something broke <em>on our side</em>.
      </h1>
      <p className="lede">The page could not be rendered. Try again in a moment.</p>
      <p className="actions center">
        <a className="btn primary" href="/">
          Back home
        </a>
      </p>
    </main>
  );
}
