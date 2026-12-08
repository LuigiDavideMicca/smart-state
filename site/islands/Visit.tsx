import { useEffect } from "react";
import { useFramework } from "@/lib/fw";
import type { Fw } from "@/widgets/shared";

// On a framework's own page, arriving there picks that framework, for the
// demos on the page and for every page after it. Draws nothing.
export default function Visit({ fw }: { fw: Fw }) {
  const [, setFw] = useFramework();
  useEffect(() => setFw(fw), [fw, setFw]);
  return null;
}
