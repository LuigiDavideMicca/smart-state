import { defineComponent, h, ref } from "vue";
import { type StorageLike, useState } from "vue-smart-state";
import { Raw } from "./raw";

// localStorage, counted: a custom StorageLike that passes every call through
// and tells the demo when a write really happened. The demo's composable is
// the one in the sample, with this backend passed as `storage`.
const writes = ref(0);
const lastWrite = ref(0);
const counted: StorageLike = {
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => {
    localStorage.setItem(key, value);
    writes.value += 1;
    lastWrite.value = Date.now();
  },
  removeItem: (key) => {
    localStorage.removeItem(key);
    lastWrite.value = Date.now();
  },
};

const time = (t: number) => new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });

export const Draft = defineComponent({
  name: "Draft",
  setup() {
    const [draft, , { flush, clear }] = useState("", {
      persist: true,
      storageKey: "demo:draft",
      writeDebounce: 700,
      storage: counted,
    });
    const keys = ref(0);
    const lastKey = ref(0);
    const saved = ref(false);

    return () => {
      const pending = lastKey.value > lastWrite.value;
      return h("div", { class: "demo-live-in" }, [
        h("div", { class: "draft" }, [
          h("label", { class: "sr-only", for: "draft-text" }, "A draft that survives a reload"),
          h("textarea", {
            id: "draft-text",
            value: draft.value,
            placeholder: "Type a few words, then reload the page…",
            rows: 5,
            onInput: (e: Event) => {
              // what v-model does: the state is a ref, and assigning it persists
              draft.value = (e.target as HTMLTextAreaElement).value;
              keys.value += 1;
              lastKey.value = Date.now();
              saved.value = true;
            },
          }),
          h("div", { class: "draft-meter" }, [
            h("div", { class: "stat" }, [h("span", { class: "stat-n" }, String(keys.value)), h("span", { class: "stat-l" }, "changes")]),
            h("div", { class: "stat accent" }, [h("span", { class: "stat-n" }, String(writes.value)), h("span", { class: "stat-l" }, "storage writes")]),
            h("p", { class: "draft-status", "data-state": pending ? "pending" : saved.value && writes.value ? "saved" : "idle", "aria-live": "polite" }, [
              h("span", { class: "dot", "aria-hidden": "true" }),
              pending ? "Waiting for a pause…" : saved.value && writes.value ? `Saved at ${time(lastWrite.value)}` : "Nothing written yet",
            ]),
          ]),
          h("div", { class: "demo-actions" }, [
            h("button", { type: "button", class: "btn small primary", onClick: flush, disabled: !pending }, "flush()"),
            h("button", { type: "button", class: "btn small", onClick: () => location.reload() }, "Reload"),
            h(
              "button",
              {
                type: "button",
                class: "btn small ghost",
                onClick: () => {
                  clear();
                  saved.value = false;
                },
              },
              "clear()",
            ),
          ]),
        ]),
        h(Raw, { storageKey: "demo:draft" }),
      ]);
    };
  },
});
