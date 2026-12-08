import type { LoaderContext } from "borgo-framework";
import { redirect } from "borgo-framework";
import { DocView, docCard, docHead, docLoader, type DocProps } from "@/components/DocPage";
import { IS_FAMILY, SITE } from "@/lib/site";
import { FAMILY_ORIGIN } from "@/lib/sites";

// the API reference, one page per package: /docs/api/react, /docs/api/vue…
// A framework's site has one package, whose API is its /docs/api: its own
// package's address leads there, another package's to the family's page
export const hydrate = false;
export const revalidate = 3600;

export const loader = ({ params }: LoaderContext) => {
  const pkg = params.pkg ?? "";
  if (!IS_FAMILY && /^[a-z]+$/.test(pkg)) return redirect(pkg === SITE ? "/docs/api" : `${FAMILY_ORIGIN}/docs/api/${pkg}`, 301);
  return docLoader(`api/${pkg}`);
};
export const head = docHead;
export const card = docCard;

export default function ApiPage(props: DocProps) {
  return <DocView {...props} />;
}
