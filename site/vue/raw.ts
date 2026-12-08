import { defineComponent, h, onBeforeUnmount, ref, toValue, type MaybeRefOrGetter } from "vue";

// What storage holds under a key, as the browser has it, read again a few
// times a second: the demos show their state and, beside it, the bytes that
// make it survive. The demos mount in the browser only, so the first read
// happens at once.
export function useRaw(key: MaybeRefOrGetter<string>, area: "local" | "session" = "local") {
  const raw = ref<string | null>(null);
  const read = () => {
    try {
      raw.value = (area === "local" ? localStorage : sessionStorage).getItem(toValue(key));
    } catch {
      raw.value = null;
    }
  };
  read();
  const timer = setInterval(read, 200);
  window.addEventListener("storage", read);
  onBeforeUnmount(() => {
    clearInterval(timer);
    window.removeEventListener("storage", read);
  });
  return raw;
}

export const Raw = defineComponent({
  name: "Raw",
  props: {
    storageKey: { type: String, required: true },
    label: { type: String, default: "localStorage" },
    current: { type: Boolean, default: false },
  },
  setup(props) {
    const raw = useRaw(() => props.storageKey);
    return () =>
      h("div", { class: "raw", "aria-live": "off", "data-current": props.current ? "" : undefined }, [
        h("span", { class: "raw-where" }, [props.label, h("b", `["${props.storageKey}"]`)]),
        h("code", { class: "raw-value", "data-empty": raw.value === null ? "" : undefined }, raw.value === null ? "null  (nothing stored)" : raw.value),
      ]);
  },
});
