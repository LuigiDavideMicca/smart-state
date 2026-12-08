import { defineComponent, h } from "vue";
import { useState } from "vue-smart-state";
import { Raw } from "./raw";

type Hue = "teal" | "amber" | "indigo" | "rose";
type Prefs = { hue: Hue; radius: number; motion: boolean };

const PREFS: Prefs = { hue: "teal", radius: 18, motion: true };
const OPTIONS = { persist: true, storageKey: "demo:prefs", syncTabs: true, mergeDefaults: true } as const;
const HUES: Hue[] = ["teal", "amber", "indigo", "rose"];

// Two components that share nothing but a key: the controls write, the
// preview reads, and nothing is provided or injected between them
const Controls = defineComponent({
  name: "Controls",
  setup() {
    const [prefs, setPrefs, { reset }] = useState(PREFS, OPTIONS);
    return () =>
      h("div", { class: "prefs-controls" }, [
        h("fieldset", [
          h("legend", "Accent"),
          h(
            "div",
            { class: "swatches" },
            HUES.map((hue) =>
              h("button", {
                key: hue,
                type: "button",
                class: `swatch hue-${hue}`,
                "aria-pressed": String(prefs.value.hue === hue),
                "aria-label": hue,
                onClick: () => setPrefs({ ...prefs.value, hue }),
              }),
            ),
          ),
        ]),
        h("label", { class: "range" }, [
          h("span", ["Corner radius ", h("output", `${prefs.value.radius}px`)]),
          h("input", {
            type: "range",
            min: 0,
            max: 32,
            step: 1,
            value: prefs.value.radius,
            onInput: (e: Event) => setPrefs({ ...prefs.value, radius: Number((e.target as HTMLInputElement).value) }),
          }),
        ]),
        h("label", { class: "check" }, [
          h("input", {
            type: "checkbox",
            checked: prefs.value.motion,
            onChange: (e: Event) => setPrefs({ ...prefs.value, motion: (e.target as HTMLInputElement).checked }),
          }),
          h("span", "Shimmer"),
        ]),
        h("div", { class: "demo-actions" }, [
          h("button", { type: "button", class: "btn small primary", onClick: () => location.reload() }, "Reload the page"),
          h("button", { type: "button", class: "btn small ghost", onClick: reset }, "reset()"),
        ]),
      ]);
  },
});

const Preview = defineComponent({
  name: "Preview",
  setup() {
    const [prefs] = useState(PREFS, OPTIONS);
    return () =>
      h("div", { class: `prefs-preview hue-${prefs.value.hue}`, "data-motion": prefs.value.motion ? "" : undefined, style: { "--r": `${prefs.value.radius}px` } }, [
        h("div", { class: "pp-card" }, [
          h("span", { class: "pp-badge" }, "Preview"),
          h("p", { class: "pp-title" }, "Same key, same state"),
          h("p", { class: "pp-text" }, "This card is another component. It reads the state the controls write."),
          h("span", { class: "pp-bar" }),
        ]),
      ]);
  },
});

export const PrefsDemo = defineComponent({
  name: "PrefsDemo",
  setup() {
    return () => h("div", { class: "demo-live-in" }, [h("div", { class: "prefs" }, [h(Controls), h(Preview)]), h(Raw, { storageKey: "demo:prefs" })]);
  },
});
