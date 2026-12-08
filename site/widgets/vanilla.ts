// The demos with no framework: @smart-state/core's createSmartState, and the
// DOM by hand. A state lives until its destroy(), called when a demo unmounts.
import { createSmartState, type SmartState } from "@smart-state/core";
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

type Attrs = Record<string, string | number | boolean | undefined | ((e: Event) => void)>;
/** A tiny element helper: attributes, listeners (on*), children. */
function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: Array<Node | string>): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) {
    if (typeof value === "function") node.addEventListener(name.slice(2), value);
    else if (value !== undefined && value !== false) node.setAttribute(name, value === true ? "" : String(value));
  }
  node.append(...children);
  return node;
}
const SVG = "http://www.w3.org/2000/svg";
function svg(tag: string, attrs: Record<string, string | number>): SVGElement {
  const node = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

/** Render on every change, until unmounted. */
function live<T>(state: SmartState<T>, root: HTMLElement, paint: (value: T) => void): () => void {
  paint(state.get());
  const stop = state.subscribe(paint);
  return () => {
    stop();
    state.destroy();
    root.textContent = "";
  };
}

function memory(root: HTMLElement): () => void {
  const state = createSmartState<Memory>(memoryInitial, memoryOptions);
  const n = el("output", { class: "mnode-n" });
  root.append(n, el("button", { type: "button", class: "mnode-plus", "aria-label": "Add one, from vanilla JS", onclick: () => state.set(bump("vanilla")) }, "+1"));
  return live(state, root, (m) => (n.textContent = String(m.n)));
}

function prefs(root: HTMLElement): () => void {
  const state = createSmartState<Prefs>(prefsInitial, prefsOptions);
  const swatches = ACCENTS.map((accent) =>
    el("button", { type: "button", class: "swatch", "data-accent": accent, "aria-label": accent, onclick: () => state.set((p) => ({ ...p, accent })) }),
  );
  const input = el("input", {
    class: "input",
    maxlength: 40,
    placeholder: "Type it, then reload",
    oninput: (e) => state.set((p) => ({ ...p, name: (e.target as HTMLInputElement).value })),
  });
  const hi = el("p", { class: "pcard-hi" });
  const card = el("div", { class: "pcard" }, hi, el("p", { class: "pcard-say" }, "Kept in this browser, and the same in every framework on this page."));
  root.append(
    el("div", { class: "prefs" }, el("div", { class: "swatches", role: "group", "aria-label": "Accent" }, ...swatches), el("label", { class: "field" }, el("span", { class: "lbl" }, "Your name"), input), card),
  );
  return live(state, root, (p) => {
    swatches.forEach((s) => s.setAttribute("aria-pressed", String(s.dataset.accent === p.accent)));
    if (input.value !== p.name) input.value = p.name;
    card.dataset.accent = p.accent;
    hi.textContent = greet(p.name);
  });
}

function tabs(root: HTMLElement): () => void {
  const state = createSmartState(0, tabsOptions);
  const n = el("output", { class: "tabs-n", "aria-live": "polite" });
  root.append(
    el(
      "div",
      { class: "tabs" },
      n,
      el(
        "div",
        { class: "tabs-btns" },
        el("button", { type: "button", class: "btn", "aria-label": "Minus one", onclick: () => state.set((x) => x - 1) }, "−1"),
        el("button", { type: "button", class: "btn primary", "aria-label": "Plus one", onclick: () => state.set((x) => x + 1) }, "+1"),
        el("button", { type: "button", class: "btn ghost", onclick: () => state.reset() }, "Reset"),
      ),
    ),
  );
  return live(state, root, (value) => {
    n.textContent = String(value);
    // the number lights up where it lands: restart the animation
    n.classList.remove("lit");
    void n.offsetWidth;
    n.classList.add("lit");
  });
}

function otp(root: HTMLElement): () => void {
  const state = createSmartState<Otp>(null, otpOptions);
  const leftArc = svg("circle", { class: "otp-left", cx: 50, cy: 50, r: 44 });
  const figure = svg("svg", { viewBox: "0 0 100 100", "aria-hidden": "true" });
  figure.append(svg("circle", { class: "otp-track", cx: 50, cy: 50, r: 44 }), leftArc);
  const code = el("code", { class: "otp-code" });
  const seconds = el("span", { class: "otp-s" });
  const say = el("p", { class: "otp-say", "aria-live": "polite" });
  const send = el("button", { type: "button", class: "btn primary", onclick: () => state.set(newCode()) });
  const clear = el("button", { type: "button", class: "btn ghost", onclick: () => state.clear() }, "Clear");
  const box = el(
    "div",
    { class: "otp" },
    el("div", { class: "otp-ring" }, figure, el("div", { class: "otp-center" }, code, seconds)),
    el("div", { class: "otp-side" }, say, el("div", { class: "otp-btns" }, send, clear)),
  );
  root.append(box);
  const paint = (value: Otp = state.get()) => {
    const { share, seconds: s } = value ? left(Date.now()) : { share: 0, seconds: 0 };
    const { c, offset } = ring(share);
    leftArc.setAttribute("stroke-dasharray", String(c));
    leftArc.setAttribute("stroke-dashoffset", String(offset));
    code.textContent = value ? value.code : "––––––";
    seconds.textContent = value ? `${s}s left` : "no code";
    say.textContent = value ? "Valid for every tab until the ring runs out. Then it is gone, from memory and from storage." : `Codes last ${OTP_TTL / 1000} seconds.`;
    send.textContent = value ? "New code" : "Send me a code";
    clear.toggleAttribute("disabled", !value);
    if (value) box.dataset.live = "";
    else delete box.dataset.live;
  };
  const timer = setInterval(() => paint(), 250);
  const stop = live(state, root, paint);
  return () => {
    clearInterval(timer);
    stop();
  };
}

const MOUNTS: Record<Kind, (root: HTMLElement) => () => void> = { memory, prefs, tabs, otp };

export function mount(kind: Kind, root: HTMLElement): () => void {
  root.textContent = "";
  return MOUNTS[kind](root);
}
