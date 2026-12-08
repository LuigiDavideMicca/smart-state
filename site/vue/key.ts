import { defineComponent, h, nextTick, ref } from "vue";
import { type StorageLike, useState } from "vue-smart-state";
import { Raw } from "./raw";

type Doc = "notes" | "todo" | "ideas";
const DOCS: Doc[] = ["notes", "todo", "ideas"];
const keyOf = (doc: string) => `demo:note:${doc}`;

// localStorage, watched: every call passes through, and the demo hears which
// key was written last, to tell the reader when a switch flushed a pending
// write to the key it left
const last = { key: "", at: 0 };
const watched: StorageLike = {
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => {
    localStorage.setItem(key, value);
    last.key = key;
    last.at = Date.now();
  },
  removeItem: (key) => localStorage.removeItem(key),
};

export const KeyDemo = defineComponent({
  name: "KeyDemo",
  setup() {
    // which document is open is itself remembered
    const [doc, setDoc] = useState<Doc>("notes", { persist: true, storageKey: "demo:doc" });
    // one draft per document: the key is a getter, and the state follows it
    const [note, , { clear }] = useState("", {
      persist: true,
      storageKey: () => keyOf(doc.value),
      writeDebounce: 500,
      storage: watched,
    });
    const lastKey = ref(0);
    const said = ref("Type in one document, switch to another at once, and come back: each keeps its own draft.");

    const open = async (next: Doc) => {
      if (next === doc.value) return;
      const from = keyOf(doc.value);
      const pending = lastKey.value > last.at;
      setDoc(next);
      await nextTick();
      said.value =
        pending && last.key === from
          ? `The key changed with a write still pending: it was flushed to ${from} first, then ${keyOf(next)} was read.`
          : localStorage.getItem(keyOf(next)) === null
            ? `Nothing stored under ${keyOf(next)} yet: the state starts from the initial value.`
            : `Read ${keyOf(next)}: the state is what that key holds.`;
    };

    return () =>
      h("div", { class: "demo-live-in" }, [
        h("div", { class: "keyed" }, [
          h(
            "div",
            { class: "doc-tabs", role: "group", "aria-label": "Documents" },
            DOCS.map((d) =>
              h("button", { key: d, type: "button", class: "doc-tab", "aria-pressed": String(doc.value === d), onClick: () => open(d) }, [
                h("span", { class: "doc-tab-n" }, d),
                h("span", { class: "doc-tab-k" }, keyOf(d)),
              ]),
            ),
          ),
          h("label", { class: "sr-only", for: "keyed-text" }, `The draft of ${doc.value}`),
          h("textarea", {
            id: "keyed-text",
            value: note.value,
            rows: 4,
            placeholder: `A draft for ${doc.value}…`,
            onInput: (e: Event) => {
              note.value = (e.target as HTMLTextAreaElement).value;
              lastKey.value = Date.now();
            },
          }),
          h("p", { class: "keyed-say", "aria-live": "polite" }, said.value),
          h("div", { class: "demo-actions" }, [
            h("button", { type: "button", class: "btn small", onClick: () => location.reload() }, "Reload"),
            h("button", { type: "button", class: "btn small ghost", onClick: clear }, "clear() this one"),
          ]),
        ]),
        h(
          "div",
          { class: "raws" },
          DOCS.map((d) => h(Raw, { key: d, storageKey: keyOf(d), current: doc.value === d })),
        ),
      ]);
  },
});
