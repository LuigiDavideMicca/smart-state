import type { LoaderContext } from "borgo-framework";
import { here } from "@/sites";
import { DocView, docCard, docHead, docLoader, type DocProps } from "@/components/DocPage";

// the guide's pages are written once for every framework: where the code
// differs, it is there in each, and the reader's is shown
export const hydrate = false;
export const revalidate = 3600;

export const loader = ({ params, site }: LoaderContext) => docLoader(here(site), params.slug ?? "");
export const head = docHead;
export const card = docCard;

export default function Doc(props: DocProps) {
  return <DocView {...props} />;
}
