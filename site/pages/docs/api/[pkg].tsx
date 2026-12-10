import type { LoaderContext } from "borgo-framework";
import { redirect } from "borgo-framework";
import { DocView, docCard, docHead, docLoader, type DocProps } from "@/components/DocPage";
import { FAMILY_ORIGIN, here } from "@/sites";

// the API reference, one page per package: /docs/api/react, /docs/api/vue…
// A framework's site has one package, whose API is its /docs/api: its own
// package's address leads there, another package's to the family's page
export const hydrate = false;
export const revalidate = 3600;

export const loader = ({ params, site }: LoaderContext) => {
  const own = here(site);
  const pkg = params.pkg ?? "";
  if (own.id !== "family" && /^[a-z]+$/.test(pkg)) return redirect(pkg === own.id ? "/docs/api" : `${FAMILY_ORIGIN}/docs/api/${pkg}`, 301);
  return docLoader(own, `api/${pkg}`);
};
export const head = docHead;
export const card = docCard;

export default function ApiPage(props: DocProps) {
  return <DocView {...props} />;
}
