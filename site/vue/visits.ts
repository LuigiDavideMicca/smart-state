import { defineComponent, h, onBeforeUnmount, ref } from "vue";
import { useState } from "vue-smart-state";

type Visits = { count: number; first: number; last: number };

const ago = (then: number, now: number) => {
  const s = Math.max(0, Math.round((now - then) / 1000));
  if (s < 5) return "just now";
  if (s < 60) return `${s} seconds ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} minute${m === 1 ? "" : "s"} ago`;
  const hours = Math.round(m / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const d = Math.round(hours / 24);
  return `${d} day${d === 1 ? "" : "s"} ago`;
};

const ordinal = (n: number) => {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
};

// The page remembers whoever reads it: one persisted state, counted once per
// load. The server rendered the card's empty shape (pages/index.tsx); this
// replaces it with what localStorage holds, read during setup.
export const Visits = defineComponent({
  name: "Visits",
  setup() {
    const [visits, setVisits, { clear }] = useState<Visits>({ count: 0, first: 0, last: 0 }, { persist: true, storageKey: "vue-smart-state-site:visits" });
    // the visit before this one: the card says when that was
    const previous = visits.value.last || null;
    setVisits((v) => ({ count: v.count + 1, first: v.first || Date.now(), last: Date.now() }));

    const now = ref(Date.now());
    const timer = setInterval(() => (now.value = Date.now()), 15000);
    onBeforeUnmount(() => clearInterval(timer));
    const forgot = ref(false);

    return () =>
      h("div", { class: "memory", "data-ready": "" }, [
        h("div", { class: "memory-ghost g3", "aria-hidden": "true" }),
        h("div", { class: "memory-ghost g2", "aria-hidden": "true" }),
        h("div", { class: "memory-ghost g1", "aria-hidden": "true" }),
        h("div", { class: "memory-card" }, [
          h("p", { class: "memory-kicker" }, [h("span", { class: "dot", "aria-hidden": "true" }), "This page remembers you"]),
          h("p", { class: "memory-count", "aria-live": "polite" }, [
            h("span", { class: "memory-n" }, visits.value.count > 0 ? ordinal(visits.value.count) : "—"),
            h("span", { class: "memory-label" }, "visit"),
          ]),
          h(
            "p",
            { class: "memory-meta" },
            forgot.value
              ? "Forgotten: the entry is gone from localStorage. Reload, and you are a first-time visitor again."
              : previous
                ? `Last time you were here: ${ago(previous, now.value)}. Reload, close the tab, come back tomorrow: the count goes on.`
                : "First time here. Reload the page and watch the count go up.",
          ),
          h("div", { class: "memory-foot" }, [
            h("code", "useState(…, { persist: true })"),
            h(
              "button",
              {
                type: "button",
                class: "link-btn",
                disabled: forgot.value,
                onClick: () => {
                  clear();
                  forgot.value = true;
                },
              },
              "Forget me",
            ),
          ]),
        ]),
      ]);
  },
});
