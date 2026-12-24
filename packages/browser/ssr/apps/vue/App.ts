import { defineComponent, h, type PropType } from 'vue'
import { useSmartHydrated, useSmartSelector, useSmartState } from '@smart-state/vue'
import { fromOf, INITIAL, KEY, nameOf, optionsOf, seen, text, visit, type PageProps } from '../shared'

export const App = defineComponent({
  props: {
    storage: { type: String as PropType<PageProps['storage']>, required: true },
    mismatch: { type: Boolean, required: true }
  },
  setup(props) {
    const [person, setPerson] = useSmartState(INITIAL, optionsOf(props.storage))
    const name = useSmartSelector(KEY, nameOf, undefined, fromOf(props.storage))
    const hydrated = useSmartHydrated(KEY, fromOf(props.storage))
    return () =>
      h('main', [
        h('p', { 'data-testid': 'value' }, seen('value', text(person.value))),
        h('p', { 'data-testid': 'slice' }, seen('slice', name.value)),
        h('p', { 'data-testid': 'status' }, seen('status', hydrated.value ? 'ready' : 'waiting')),
        h('button', { onClick: () => setPerson(visit) }, 'visit'),
        props.mismatch ? h('em', 'browser') : h('strong', 'server')
      ])
  }
})
