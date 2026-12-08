// What moves on this site is Vue, and its state is vue-smart-state, the
// published package. The pages are rendered on the server and ship no page
// JavaScript; this module, built by scripts/vue.ts into public/vue/app.js,
// mounts a small Vue app into every element that names one with data-vue,
// and runs the theme toggle in the header. Render functions only: the
// runtime build of Vue has no template compiler, so nothing here needs eval.
import { createApp, type Component } from "vue";
import { Draft } from "./draft";
import { KeyDemo } from "./key";
import { Migrate } from "./migrate";
import { PrefsDemo } from "./prefs";
import { TabSync } from "./sync";
import { startTheme } from "./theme";
import { Expiring } from "./ttl";
import { Visits } from "./visits";

const APPS: Record<string, Component> = {
  visits: Visits,
  prefs: PrefsDemo,
  sync: TabSync,
  ttl: Expiring,
  draft: Draft,
  migrate: Migrate,
  key: KeyDemo,
};

startTheme();

document.querySelectorAll<HTMLElement>("[data-vue]").forEach((el) => {
  const app = APPS[el.dataset.vue ?? ""];
  if (!app) return;
  // the server's placeholder is replaced by the live component
  createApp(app).mount(el);
  el.setAttribute("data-mounted", "");
});
