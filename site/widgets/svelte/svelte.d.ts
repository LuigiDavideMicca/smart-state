// a .svelte file, as the svelte plugin of client.config.ts compiles it
declare module "*.svelte" {
  import type { Component } from "svelte";
  const component: Component;
  export default component;
}
