import { computed, defineComponent, h, onBeforeUnmount, ref, watch } from "vue";
import { useState } from "vue-smart-state";
import { Raw, useRaw } from "./raw";

const TTL = 15_000;
const KEY = "demo:code";

// the deadline vue-smart-state wrote into the envelope: the countdown reads it
// from storage, so it is the real one, and the same in every tab
const deadlineOf = (raw: string | null): number | null => {
  if (!raw) return null;
  try {
    const envelope = JSON.parse(raw) as { __vss?: number; expires?: number };
    return envelope.__vss === 1 && typeof envelope.expires === "number" ? envelope.expires : null;
  } catch {
    return null;
  }
};

export const Expiring = defineComponent({
  name: "Expiring",
  setup() {
    const [code, setCode] = useState<string | null>(null, {
      persist: true,
      storageKey: KEY,
      ttl: TTL,
      syncTabs: true,
    });
    const raw = useRaw(KEY);
    const now = ref(Date.now());
    // the state went back to null on its own: that is the expiry
    const had = ref(code.value !== null);
    const expired = ref(false);
    watch(code, (c) => {
      if (c !== null) {
        had.value = true;
        expired.value = false;
      } else if (had.value) expired.value = true;
    });

    // a frame clock, running only while there is something to count down
    let frame = 0;
    const tick = () => {
      now.value = Date.now();
      frame = code.value !== null ? requestAnimationFrame(tick) : 0;
    };
    watch(
      code,
      (c) => {
        if (c !== null && !frame) frame = requestAnimationFrame(tick);
      },
      { immediate: true },
    );
    onBeforeUnmount(() => cancelAnimationFrame(frame));

    const left = computed(() => {
      const deadline = deadlineOf(raw.value);
      return code.value !== null && deadline ? Math.max(0, deadline - now.value) : 0;
    });
    const R = 54;
    const C = 2 * Math.PI * R;

    return () => {
      const live = code.value !== null;
      return h("div", { class: "demo-live-in" }, [
        h("div", { class: "ttl" }, [
          h("div", { class: "ttl-ring", "data-state": live ? "live" : expired.value ? "gone" : "idle" }, [
            h("svg", { viewBox: "0 0 128 128", "aria-hidden": "true" }, [
              h("circle", { class: "ttl-track", cx: 64, cy: 64, r: R }),
              h("circle", { class: "ttl-left", cx: 64, cy: 64, r: R, "stroke-dasharray": C, "stroke-dashoffset": C * (1 - left.value / TTL) }),
            ]),
            h("div", { class: "ttl-center" }, [
              h("span", { class: "ttl-code", "aria-live": "polite" }, code.value ?? (expired.value ? "gone" : "——————")),
              h("span", { class: "ttl-left-s" }, live ? `${(left.value / 1000).toFixed(1)} s left` : expired.value ? "expired on time" : "nothing stored"),
            ]),
          ]),
          h("div", { class: "ttl-side" }, [
            h(
              "p",
              { class: "ttl-say" },
              live
                ? "A one-time code, stored with a 15-second ttl. Every write renews it; when the time is up, the state goes back to null, here and in every other tab, without a reload."
                : expired.value
                  ? "Expired: the state fell back to its initial value on time, and the stale entry was deleted from storage."
                  : "Generate a code and watch it expire. Open a second tab: it counts down too, and clears at the same moment.",
            ),
            h("div", { class: "demo-actions" }, [
              h(
                "button",
                { type: "button", class: "btn small primary", onClick: () => setCode(String(Math.floor(100000 + Math.random() * 900000))) },
                live ? "New code (renews the ttl)" : "Generate a code",
              ),
              h("button", { type: "button", class: "btn small ghost", onClick: () => location.reload() }, "Reload"),
            ]),
          ]),
        ]),
        h(Raw, { storageKey: KEY }),
      ]);
    };
  },
});
