// The demos in Svelte 5, with @smart-state/svelte. The components are
// compiled ahead of time by scripts/svelte.ts into gen/: what the page loads
// is plain JavaScript, with no compiler and nothing a strict CSP refuses.
import { mount as mountSvelte, unmount, type Component } from "svelte";
import Memory from "./gen/Memory.js";
import Otp from "./gen/Otp.js";
import Prefs from "./gen/Prefs.js";
import Tabs from "./gen/Tabs.js";
import type { Kind } from "../mount";

const COMPONENTS: Record<Kind, Component> = { memory: Memory, prefs: Prefs, tabs: Tabs, otp: Otp };

export function mount(kind: Kind, el: HTMLElement): () => void {
  el.textContent = "";
  const app = mountSvelte(COMPONENTS[kind], { target: el });
  return () => void unmount(app);
}
