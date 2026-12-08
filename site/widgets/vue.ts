// The demos in Vue, with @smart-state/vue (Nuxt's client runs the same).
// Render functions, not templates: the runtime-only build of Vue, no
// template compiler in the page, nothing a strict CSP would refuse.
import { createApp, defineComponent, h, onMounted, onUnmounted, ref, type Component } from "vue";
import { useState } from "@smart-state/vue";
import {
  ACCENTS,
  OTP_TTL,
  bump,
  greet,
  left,
  memoryInitial,
  memoryOptions,
  newCode,
  otpOptions,
  prefsInitial,
  prefsOptions,
  ring,
  tabsOptions,
  type Memory,
  type Otp,
  type Prefs,
} from "./shared";
import type { Kind } from "./mount";

const MemoryNode = defineComponent(() => {
  const [memory, setMemory] = useState<Memory>(memoryInitial, memoryOptions);
  return () => [
    h("output", { class: "mnode-n" }, memory.value.n),
    h("button", { type: "button", class: "mnode-plus", "aria-label": "Add one, from Vue", onClick: () => setMemory(bump("vue")) }, "+1"),
  ];
});

const PrefsDemo = defineComponent(() => {
  const [prefs, setPrefs] = useState<Prefs>(prefsInitial, prefsOptions);
  return () =>
    h("div", { class: "prefs" }, [
      h(
        "div",
        { class: "swatches", role: "group", "aria-label": "Accent" },
        ACCENTS.map((accent) =>
          h("button", {
            type: "button",
            class: "swatch",
            "data-accent": accent,
            "aria-pressed": String(prefs.value.accent === accent),
            "aria-label": accent,
            onClick: () => setPrefs((p) => ({ ...p, accent })),
          }),
        ),
      ),
      h("label", { class: "field" }, [
        h("span", { class: "lbl" }, "Your name"),
        h("input", {
          class: "input",
          maxlength: 40,
          placeholder: "Type it, then reload",
          value: prefs.value.name,
          onInput: (e: Event) => setPrefs((p) => ({ ...p, name: (e.target as HTMLInputElement).value })),
        }),
      ]),
      h("div", { class: "pcard", "data-accent": prefs.value.accent }, [
        h("p", { class: "pcard-hi" }, greet(prefs.value.name)),
        h("p", { class: "pcard-say" }, "Kept in this browser, and the same in every framework on this page."),
      ]),
    ]);
});

const TabsDemo = defineComponent(() => {
  const [n, setN, { reset }] = useState(0, tabsOptions);
  return () =>
    h("div", { class: "tabs" }, [
      h("output", { class: "tabs-n", key: n.value, "aria-live": "polite" }, n.value),
      h("div", { class: "tabs-btns" }, [
        h("button", { type: "button", class: "btn", "aria-label": "Minus one", onClick: () => setN((x) => x - 1) }, "−1"),
        h("button", { type: "button", class: "btn primary", "aria-label": "Plus one", onClick: () => setN((x) => x + 1) }, "+1"),
        h("button", { type: "button", class: "btn ghost", onClick: reset }, "Reset"),
      ]),
    ]);
});

const OtpDemo = defineComponent(() => {
  const [otp, setOtp, { clear }] = useState<Otp>(null, otpOptions);
  const now = ref(Date.now());
  let timer: ReturnType<typeof setInterval> | undefined;
  onMounted(() => (timer = setInterval(() => (now.value = Date.now()), 250)));
  onUnmounted(() => clearInterval(timer));
  return () => {
    const code = otp.value;
    const { share, seconds } = code ? left(now.value) : { share: 0, seconds: 0 };
    const { c, offset } = ring(share);
    return h("div", { class: "otp", "data-live": code ? "" : undefined }, [
      h("div", { class: "otp-ring" }, [
        h("svg", { viewBox: "0 0 100 100", "aria-hidden": "true" }, [
          h("circle", { class: "otp-track", cx: 50, cy: 50, r: 44 }),
          h("circle", { class: "otp-left", cx: 50, cy: 50, r: 44, "stroke-dasharray": c, "stroke-dashoffset": offset }),
        ]),
        h("div", { class: "otp-center" }, [
          h("code", { class: "otp-code" }, code ? code.code : "––––––"),
          h("span", { class: "otp-s" }, code ? `${seconds}s left` : "no code"),
        ]),
      ]),
      h("div", { class: "otp-side" }, [
        h(
          "p",
          { class: "otp-say", "aria-live": "polite" },
          code ? "Valid for every tab until the ring runs out. Then it is gone, from memory and from storage." : `Codes last ${OTP_TTL / 1000} seconds.`,
        ),
        h("div", { class: "otp-btns" }, [
          h("button", { type: "button", class: "btn primary", onClick: () => setOtp(newCode()) }, code ? "New code" : "Send me a code"),
          h("button", { type: "button", class: "btn ghost", onClick: clear, disabled: !code }, "Clear"),
        ]),
      ]),
    ]);
  };
});

const COMPONENTS: Record<Kind, Component> = { memory: MemoryNode, prefs: PrefsDemo, tabs: TabsDemo, otp: OtpDemo };

export function mount(kind: Kind, el: HTMLElement): () => void {
  const app = createApp(COMPONENTS[kind]);
  app.mount(el);
  return () => app.unmount();
}
