// The demos in Solid, with @smart-state/solid. Written with solid-js/h, so
// the site's bundler needs no Solid JSX transform: functions are the
// reactive parts, exactly what the compiled JSX would produce.
import { createSignal, onCleanup, type JSX } from "solid-js";
import h from "solid-js/h";
import { render } from "solid-js/web";
import { createSmartState } from "@smart-state/solid";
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

/** A view: what h() returns, which Solid's render inserts. */
type View = () => unknown;

const MemoryNode: View = () => {
  const [memory, setMemory] = createSmartState<Memory>(memoryInitial, memoryOptions);
  return [
    h("output", { class: "mnode-n" }, () => memory().n),
    h("button", { type: "button", class: "mnode-plus", "aria-label": "Add one, from Solid", onClick: () => setMemory(bump("solid")) }, "+1"),
  ];
};

const PrefsDemo: View = () => {
  const [prefs, setPrefs] = createSmartState<Prefs>(prefsInitial, prefsOptions);
  return h("div", { class: "prefs" }, [
    h(
      "div",
      { class: "swatches", role: "group", "aria-label": "Accent" },
      ACCENTS.map((accent) =>
        h("button", {
          type: "button",
          class: "swatch",
          "data-accent": accent,
          "aria-pressed": () => String(prefs().accent === accent),
          "aria-label": accent,
          onClick: () => setPrefs((p) => ({ ...p, accent })),
        }),
      ),
    ),
    h("label", { class: "field" }, [
      h("span", { class: "lbl" }, "Your name"),
      h("input", {
        class: "input",
        maxLength: 40,
        placeholder: "Type it, then reload",
        value: () => prefs().name,
        onInput: (e: InputEvent) => setPrefs((p) => ({ ...p, name: (e.currentTarget as HTMLInputElement).value })),
      }),
    ]),
    h("div", { class: "pcard", "data-accent": () => prefs().accent }, [
      h("p", { class: "pcard-hi" }, () => greet(prefs().name)),
      h("p", { class: "pcard-say" }, "Kept in this browser, and the same in every framework on this page."),
    ]),
  ]);
};

const TabsDemo: View = () => {
  const [n, setN, { reset }] = createSmartState(0, tabsOptions);
  return h("div", { class: "tabs" }, [
    h("output", { class: "tabs-n", "aria-live": "polite" }, () => n()),
    h("div", { class: "tabs-btns" }, [
      h("button", { type: "button", class: "btn", "aria-label": "Minus one", onClick: () => setN((x) => x - 1) }, "−1"),
      h("button", { type: "button", class: "btn primary", "aria-label": "Plus one", onClick: () => setN((x) => x + 1) }, "+1"),
      h("button", { type: "button", class: "btn ghost", onClick: reset }, "Reset"),
    ]),
  ]);
};

const OtpDemo: View = () => {
  const [otp, setOtp, { clear }] = createSmartState<Otp>(null, otpOptions);
  const [now, setNow] = createSignal(Date.now());
  const timer = setInterval(() => setNow(Date.now()), 250);
  onCleanup(() => clearInterval(timer));
  const state = () => (otp() ? left(now()) : { share: 0, seconds: 0 });
  const geometry = () => ring(state().share);
  return h("div", { class: "otp", "data-live": () => (otp() ? "" : undefined) }, [
    h("div", { class: "otp-ring" }, [
      h("svg", { viewBox: "0 0 100 100", "aria-hidden": "true" }, [
        h("circle", { class: "otp-track", cx: 50, cy: 50, r: 44 }),
        h("circle", {
          class: "otp-left",
          cx: 50,
          cy: 50,
          r: 44,
          "stroke-dasharray": () => geometry().c,
          "stroke-dashoffset": () => geometry().offset,
        }),
      ]),
      h("div", { class: "otp-center" }, [
        h("code", { class: "otp-code" }, () => otp()?.code ?? "––––––"),
        h("span", { class: "otp-s" }, () => (otp() ? `${state().seconds}s left` : "no code")),
      ]),
    ]),
    h("div", { class: "otp-side" }, [
      h("p", { class: "otp-say", "aria-live": "polite" }, () =>
        otp() ? "Valid for every tab until the ring runs out. Then it is gone, from memory and from storage." : `Codes last ${OTP_TTL / 1000} seconds.`,
      ),
      h("div", { class: "otp-btns" }, [
        h("button", { type: "button", class: "btn primary", onClick: () => setOtp(newCode()) }, () => (otp() ? "New code" : "Send me a code")),
        h("button", { type: "button", class: "btn ghost", onClick: clear, disabled: () => !otp() }, "Clear"),
      ]),
    ]),
  ]);
};

const VIEWS: Record<Kind, View> = { memory: MemoryNode, prefs: PrefsDemo, tabs: TabsDemo, otp: OtpDemo };

export function mount(kind: Kind, el: HTMLElement): () => void {
  el.textContent = "";
  return render(() => VIEWS[kind]() as JSX.Element, el);
}
