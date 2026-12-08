import { defineComponent, h, ref, watch } from "vue";
import { useState } from "vue-smart-state";
import { Raw } from "./raw";

// One counter, every tab. A change made here is broadcast; a change that
// arrives from elsewhere makes the number glow, so the second tab is seen
// doing its work.
export const TabSync = defineComponent({
  name: "TabSync",
  setup() {
    const [count, setCount, { reset }] = useState(0, {
      persist: true,
      storageKey: "demo:count",
      syncTabs: "broadcast",
    });
    let mine = false;
    const pulse = ref(0);
    const heard = ref(0);

    watch(count, () => {
      if (!mine) {
        heard.value += 1;
        pulse.value += 1;
      }
      mine = false;
    });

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
            h("a", { class: "btn small primary", href: "/#demo-sync", target: "_blank", rel: "noopener" }, ["Open a second tab", h("span", { "aria-hidden": "true" }, "↗")]),
            h(
              "button",
              {
                type: "button",
                class: "btn small ghost",
                onClick: () => {
                  // a reset to the value it already has changes nothing
                  mine = count.value !== 0;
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
