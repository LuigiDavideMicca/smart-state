import { defineComponent, h, nextTick, ref, shallowRef, watch, type PropType } from "vue";
import { useState } from "vue-smart-state";
import { Raw } from "./raw";

type Name = { first: string; last: string };

const KEY = "demo:name";
const EMPTY: Name = { first: "", last: "" };

// what onError hears, newest first
const log = shallowRef<string[]>([]);
const report = (error: unknown, context: string) => {
  log.value = [`${context}: ${error instanceof Error ? error.message : String(error)}`, ...log.value].slice(0, 4);
};

const Person = defineComponent({
  name: "Person",
  props: { onRead: { type: Function as PropType<(name: Name) => void>, required: true } },
  setup(props) {
    const [name, setName, { clear }] = useState<Name>(EMPTY, {
      persist: true,
      storageKey: KEY,
      version: 2,
      // v1 stored one string: split it
      migrate: (old, from) => {
        if (from !== 1 || typeof old !== "string") return undefined;
        const [first = "", ...rest] = old.split(" ");
        return { first, last: rest.join(" ") };
      },
      // and never trust what storage holds
      parse: (v) => {
        const n = v as Name;
        if (typeof n?.first !== "string" || typeof n?.last !== "string") throw new Error("not a Name: rejected, initial value used");
        return n;
      },
      onError: report,
    });
    watch(name, (n) => props.onRead(n), { immediate: true, deep: true });
    const field = (part: keyof Name) =>
      h("label", [
        h("span", part),
        h("input", {
          value: name.value[part],
          onInput: (e: Event) => setName({ ...name.value, [part]: (e.target as HTMLInputElement).value }),
        }),
      ]);
    return () => h("div", { class: "person" }, [field("first"), field("last"), h("button", { type: "button", class: "btn small ghost", onClick: clear }, "clear()")]);
  },
});

// three kinds of stored data a new release meets: an old shape, garbage, and
// a value from a newer release. Each is planted in storage while no component
// holds the key, then the component mounts again and reads it, as a page
// load would.
const PLANTS = {
  v1: { label: "An old v1 value", raw: JSON.stringify({ __vss: 1, value: JSON.stringify("Ada Lovelace"), v: 1 }) },
  bad: { label: "Tampered data", raw: JSON.stringify({ __vss: 1, value: JSON.stringify({ first: 42 }), v: 2 }) },
  v3: { label: "A value from v3", raw: JSON.stringify({ __vss: 1, value: JSON.stringify({ given: "Grace", family: "Hopper" }), v: 3 }) },
} as const;
type Plant = keyof typeof PLANTS;

export const Migrate = defineComponent({
  name: "Migrate",
  setup() {
    const mounted = ref(true);
    const planted = ref<{ what: Plant; raw: string } | null>(null);
    const read = ref<Name | null>(null);

    // the component is unmounted, and the key let go: plant, and mount it again
    const plant = async (what: Plant) => {
      log.value = [];
      mounted.value = false;
      await nextTick();
      const raw = PLANTS[what].raw;
      localStorage.setItem(KEY, raw);
      planted.value = { what, raw };
      mounted.value = true;
    };

    const verdict = () => {
      const p = planted.value;
      if (!p) return "Plant one of the three, and the component reads it as a fresh page load would.";
      if (p.what === "v1")
        return read.value?.first
          ? `migrate() split "Ada Lovelace" into { first, last }, and the v2 shape was written back once, so the next load does not migrate again.`
          : "…";
      if (p.what === "bad") return "parse() threw: the state fell back to the initial value, and onError heard why.";
      return "Written by a newer release: never passed to migrate. The initial value is used, onError hears why, and storage keeps the v3 value until the next write.";
    };

    return () =>
      h("div", { class: "demo-live-in" }, [
        h("div", { class: "migrate" }, [
          h(
            "div",
            { class: "plants", role: "group", "aria-label": "Plant data in storage, then read it" },
            (Object.keys(PLANTS) as Plant[]).map((p) =>
              h("button", { key: p, type: "button", class: "plant", "data-kind": p, "aria-pressed": String(planted.value?.what === p), onClick: () => plant(p) }, [
                h("span", { class: "plant-k" }, p === "v1" ? "v1 → v2" : p === "bad" ? "invalid" : "v3 > v2"),
                h("span", { class: "plant-l" }, PLANTS[p].label),
              ]),
            ),
          ),
          planted.value && h("div", { class: "raw before" }, [h("span", { class: "raw-where" }, "planted"), h("code", { class: "raw-value" }, planted.value.raw)]),
          h("div", { class: "migrate-out" }, [mounted.value ? h(Person, { onRead: (n: Name) => (read.value = { ...n }) }) : h("div", { class: "person placeholder" })]),
          h("p", { class: "migrate-verdict", "aria-live": "polite" }, verdict()),
          log.value.length > 0 &&
            h(
              "ul",
              { class: "errors", "aria-label": "onError" },
              log.value.map((line, i) => h("li", { key: `${i}-${line}` }, [h("span", "onError"), ` ${line}`])),
            ),
        ]),
        h(Raw, { storageKey: KEY, label: "now in localStorage" }),
      ]);
  },
});
