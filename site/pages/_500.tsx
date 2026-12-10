import { href } from "borgo-framework";
import type { Head, HeadContext } from "borgo-framework";
import { here } from "@/sites";

export const head = (_: unknown, { site }: HeadContext): Head => ({ title: `Something broke · ${here(site).brand}`, meta: [{ name: "robots", content: "noindex" }] });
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
        <a className="btn primary" href={href("/")}>
          Back home
        </a>
      </p>
    </main>
  );
}
