export const head = { title: "Forgotten · vue-smart-state", meta: [{ name: "robots", content: "noindex" }] };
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
        Nothing is stored under this key, so the state fell back to its initial value: this page. The address may have moved, or it never existed.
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
