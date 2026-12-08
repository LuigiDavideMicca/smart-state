// Which demos exist, and the framework modules that draw them, loaded only
// when a reader picks that framework: each is its own chunk, sharing one
// @smart-state/core with the React islands, so every framework on the page
// reads and writes the same stores.
import type { Runtime } from "./shared";

export type Kind = "memory" | "prefs" | "tabs" | "otp";
export type Mount = (kind: Kind, el: HTMLElement) => () => void;

export async function load(fw: Exclude<Runtime, "react">): Promise<Mount> {
  switch (fw) {
    case "vue":
      return (await import("./vue")).mount;
    case "solid":
      return (await import("./solid")).mount;
    case "svelte":
      return (await import("./svelte/index")).mount;
    case "vanilla":
      return (await import("./vanilla")).mount;
  }
}
