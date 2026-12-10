// The demos in Svelte 5, with @smart-state/svelte. The components are
// compiled when the build bundles them (client.config.ts, islands: true):
// what the page loads is plain JavaScript, with no compiler and nothing a
// strict CSP refuses.
import { mount as mountSvelte, unmount, type Component } from "svelte";
import Memory from "./Memory.svelte";
import Otp from "./Otp.svelte";
import Prefs from "./Prefs.svelte";
import Tabs from "./Tabs.svelte";
import type { Kind } from "../mount";

const COMPONENTS: Record<Kind, Component> = { memory: Memory, prefs: Prefs, tabs: Tabs, otp: Otp };

export function mount(kind: Kind, el: HTMLElement): () => void {
  el.textContent = "";
  const app = mountSvelte(COMPONENTS[kind], { target: el });
  return () => void unmount(app);
}
