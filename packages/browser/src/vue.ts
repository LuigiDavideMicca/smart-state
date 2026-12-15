import { createApp, defineComponent, h, nextTick, toRaw } from 'vue'
import { useState } from '@smart-state/vue'
import { optionsFromQuery, type Harness } from './options'

const errors: Harness['errors'] = []
const { initial, options } = optionsFromQuery(errors)
createApp(
  defineComponent({
    setup() {
      const [state, set, controls] = useState(initial, options as never)
      window.harness = {
        get: () => toRaw(state.value),
        set: (next) => {
          set(next as never)
          void nextTick()
        },
        flush: async () => {
          await nextTick()
          await controls.flush()
        },
        hydrated: controls.hydrated,
        errors
      }
      return () => h('p', JSON.stringify(state.value))
    }
  })
).mount('#app')
