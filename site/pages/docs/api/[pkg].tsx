import type { LoaderContext } from "borgo-framework";
import { DocView, docCard, docHead, docLoader, type DocProps } from "@/components/DocPage";

// the API reference, one page per package: /docs/api/react, /docs/api/vue…
export const hydrate = false;
export const revalidate = 3600;

export const loader = ({ params }: LoaderContext) => docLoader(`api/${params.pkg ?? ""}`);
export const head = docHead;
export const card = docCard;

export default function ApiPage(props: DocProps) {
  return <DocView {...props} />;
}
