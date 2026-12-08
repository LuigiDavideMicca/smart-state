With `<script setup>` or a `setup()` function, import `useState` directly: that is the recommended path. For components written with the Options API, the package has a plugin.

## Install the plugin

```ts
import { createApp } from 'vue'
import { SmartStatePlugin } from 'vue-smart-state'
import App from './App.vue'

const app = createApp(App)
app.use(SmartStatePlugin)
app.mount('#app')
```

It adds one global property, `$useSmartState`, which is `useState` itself: same arguments, same tuple.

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

## Types

The plugin declares the property on Vue's `ComponentCustomProperties`, so `this.$useSmartState` is typed in components and templates as soon as the package is imported somewhere in the app.
