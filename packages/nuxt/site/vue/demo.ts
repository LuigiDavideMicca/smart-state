// The two Vue demos of the home page, mounted into the places the server
// rendered for them. They run the published vue-smart-state: its useState
// is the composable nuxt-smart-state auto-imports as useSmartState, which on
// the client hands every option straight to it. Render functions only: there
// is no template compiler in this bundle, so nothing needs eval.
import { createApp, defineComponent, h, onMounted, onUnmounted, ref, watch, type PropType } from "vue";
import { useState } from "vue-smart-state";

// what localStorage holds under a key, read a few times a second
function useRaw(key: string) {
  const raw = ref<string | null | undefined>(undefined);
  const read = () => {
    try {
      raw.value = localStorage.getItem(key);
    } catch {
      raw.value = null;
    }
  };
  let timer: ReturnType<typeof setInterval> | undefined;
  onMounted(() => {
    read();
    timer = setInterval(read, 200);
    addEventListener("storage", read);
  });
  onUnmounted(() => {
    clearInterval(timer);
    removeEventListener("storage", read);
  });
  return raw;
}

const Raw = defineComponent({
  props: { storageKey: { type: String as PropType<string>, required: true } },
  setup(props) {
    const raw = useRaw(props.storageKey);
    return () =>
      h("div", { class: "raw", "aria-live": "off" }, [
        h("span", { class: "raw-where" }, ["localStorage", h("b", `["${props.storageKey}"]`)]),
        h(
          "code",
          { class: "raw-value", "data-empty": raw.value == null ? "" : undefined },
          raw.value === undefined ? "…" : raw.value === null ? "null  (nothing stored)" : raw.value,
        ),
      ]);
  },
});

// one counter, every tab: a change that arrives from another tab lights up
const Sync = defineComponent({
  setup() {
    const [count, setCount, { reset }] = useState(0, {
      persist: true,
      storageKey: "demo:count",
      syncTabs: "broadcast",
    });
    let mine = false;
    const heard = ref(0);
    const pulse = ref(0);
    watch(
      count,
      () => {
        if (!mine) {
          heard.value++;
          pulse.value++;
        }
        mine = false;
      },
      { flush: "sync" },
    );
    const bump = (by: number) => {
      mine = true;
      setCount((c) => c + by);
    };
    return () =>
      h("div", { class: "demo-live-in" }, [
        h("div", { class: "sync" }, [
          h("div", { class: "sync-num", key: pulse.value, "data-pulse": pulse.value > 0 ? "" : undefined, "aria-live": "polite" }, String(count.value)),
          h("div", { class: "sync-buttons" }, [
            h("button", { type: "button", class: "btn round", "aria-label": "Minus one", onClick: () => bump(-1) }, "−"),
            h("button", { type: "button", class: "btn round primary", "aria-label": "Plus one", onClick: () => bump(1) }, "+"),
          ]),
          h(
            "p",
            { class: "sync-status" },
            heard.value > 0
              ? [h("span", { class: "dot live", "aria-hidden": "true" }), `${heard.value} change${heard.value === 1 ? "" : "s"} received from another tab`]
              : [h("span", { class: "dot", "aria-hidden": "true" }), "Waiting for another tab"],
          ),
          h("div", { class: "demo-actions" }, [
            h("a", { class: "btn small primary", href: "/#demo-sync", target: "_blank", rel: "noopener" }, ["Open a second tab ", h("span", { "aria-hidden": "true" }, "↗")]),
            h(
              "button",
              {
                type: "button",
                class: "btn small ghost",
                onClick: () => {
                  mine = true;
                  reset();
                },
              },
              "reset()",
            ),
          ]),
        ]),
        h(Raw, { storageKey: "demo:count" }),
      ]);
  },
});

const TTL = 15_000;
const R = 84;
const C = 2 * Math.PI * R;

// a code that lets go on time: the ring reads the deadline vue-smart-state
// wrote into the envelope
const Expiring = defineComponent({
  setup() {
    const [code, setCode, { clear }] = useState<string | null>(null, {
      persist: true,
      storageKey: "demo:code",
      ttl: TTL,
      syncTabs: true,
    });
    const now = ref(Date.now());
    const lost = ref(false);
    // set while clear() runs, so a click is not taken for an expiry
    let clearing = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    onMounted(() => {
      timer = setInterval(() => (now.value = Date.now()), 100);
    });
    onUnmounted(() => clearInterval(timer));
    watch(code, (next, before) => {
      // gone on its own, not cleared by a click
      if (next === null && before !== null && !clearing) lost.value = true;
      if (next !== null) lost.value = false;
      clearing = false;
    });

    const expires = (): number | null => {
      try {
        const raw = localStorage.getItem("demo:code");
        if (!raw) return null;
        const env = JSON.parse(raw) as { expires?: number };
        return typeof env.expires === "number" ? env.expires : null;
      } catch {
        return null;
      }
    };
    const newCode = () => setCode(String(100000 + Math.floor(Math.random() * 900000)));

    return () => {
      const until = code.value === null ? null : expires();
      const left = until === null ? 0 : Math.max(0, until - now.value);
      const state = code.value !== null ? "live" : lost.value ? "gone" : "idle";
      const say =
        state === "live"
          ? `Kept until ${new Date(until ?? now.value).toLocaleTimeString("en-GB")}. Reload, or open another tab: it is the same code, and it expires at the same moment.`
          : state === "gone"
            ? "Expired. The state went back to its initial value, null, in every tab, and the entry was removed from storage."
            : "No code yet. Make one and it is stored with a 15-second deadline.";
      return h("div", { class: "demo-live-in" }, [
        h("div", { class: "ttl" }, [
          h("div", { class: "ttl-ring", "data-state": state }, [
            h("svg", { viewBox: "0 0 188 188", "aria-hidden": "true" }, [
              h("circle", { class: "ttl-track", cx: 94, cy: 94, r: R }),
              state === "live"
                ? h("circle", { class: "ttl-left", cx: 94, cy: 94, r: R, "stroke-dasharray": C, "stroke-dashoffset": C * (1 - left / TTL) })
                : null,
            ]),
            h("div", { class: "ttl-center" }, [
              h("span", { class: "ttl-code", "aria-live": "polite" }, state === "live" ? (code.value ?? "") : state === "gone" ? "gone" : "——————"),
              h("span", { class: "ttl-left-s" }, state === "live" ? `${(left / 1000).toFixed(1)} s left` : "ttl: 15 s"),
            ]),
          ]),
          h("div", { class: "ttl-side" }, [
            h("p", { class: "ttl-say" }, say),
            h("div", { class: "demo-actions" }, [
              h("button", { type: "button", class: "btn small primary", onClick: newCode }, state === "live" ? "New code, new 15 s" : "Make a code"),
              h(
                "button",
                {
                  type: "button",
                  class: "btn small ghost",
                  disabled: state !== "live",
                  onClick: () => {
                    clearing = true;
                    clear();
                  },
                },
                "clear()",
              ),
            ]),
          ]),
        ]),
        h(Raw, { storageKey: "demo:code" }),
      ]);
    };
  },
});

const DEMOS: Record<string, ReturnType<typeof defineComponent>> = { sync: Sync, ttl: Expiring };

for (const el of document.querySelectorAll<HTMLElement>("[data-vue-demo]")) {
  const demo = DEMOS[el.dataset.vueDemo ?? ""];
  if (!demo) continue;
  el.textContent = "";
  createApp(demo).mount(el);
  el.setAttribute("data-mounted", "");
}
