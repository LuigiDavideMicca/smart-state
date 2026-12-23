---
title: The Options API plugin
description: SmartStatePlugin, and this.$useSmartState in components written with the Options API.
group: Guides
order: 100
---

With `<script setup>` or a `setup()` function, import `useState` directly: that is the recommended path. For components written with the Options API, the package has a plugin.

## Install the plugin

```ts title=src/main.ts
import { createApp } from 'vue'
import { SmartStatePlugin } from '@smart-state/vue'
import App from './App.vue'

const app = createApp(App)
app.use(SmartStatePlugin)
app.mount('#app')
```

It adds one global property, `$useSmartState`, which is `useState` itself: the same arguments, the same tuple.

## Use it in a component

Call it in `data()`, and return what the template needs:

```ts
import { defineComponent } from 'vue'

export default defineComponent({
  data() {
    const [count, setCount, { reset }] = this.$useSmartState(0, {
      persist: true,
      storageKey: 'count'
    })
    return { count, setCount, reset }
  },
  methods: {
    increment() {
      this.setCount((c) => c + 1) // or simply: this.count++
    }
  }
})
```

`data()` runs while the component is being set up, so the state belongs to the component: its watchers, listeners and channels go when the component unmounts, and a pending debounced write is flushed then. The ref returned from `data()` is unwrapped as usual, so the template reads `count`, and assigning `this.count` persists the new value.

Every option works here as in `setup()`, a reactive key included: a getter such as ``() => `draft:${this.id}` `` follows the prop.

## Mixing both styles

The plugin and `useState` are the same function. A component written with the Options API and one written with `<script setup>` that use the same key share one state, like any two instances of it in a tab. You can move components to `<script setup>` one at a time.

## Types

The plugin declares `$useSmartState` on Vue's `ComponentCustomProperties`, so `this.$useSmartState` is typed in components as soon as the package is imported anywhere in the app.
