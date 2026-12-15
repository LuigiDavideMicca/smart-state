// While hydrating, the state shows what the server rendered; an in-place
// edit of it made before mount is kept and persisted.
import { beforeEach, expect, it } from 'vitest'
import { createSSRApp, defineComponent, h, nextTick } from 'vue'
import { finishHydration, resetNuxtApp, seed } from './nuxt-app'
import { useSmartState } from '../src/runtime/useSmartState'

beforeEach(() => {
  resetNuxtApp({ hydrating: true })
  localStorage.clear()
})

it('a nested edit before mount persists', async () => {
  seed('cart', { items: ['server'] })
  const container = document.createElement('div')
  container.innerHTML = '<p>server</p>'
  let cart!: { value: { items: string[] } }
  createSSRApp(
    defineComponent({
      setup() {
        ;[cart] = useSmartState({ items: [] as string[] }, { persist: true, storageKey: 'cart', deepWatch: true })
        cart.value.items.push('added before mount')
        return () => h('p', cart.value.items.join(','))
      }
    })
  ).mount(container)
  finishHydration()
  await nextTick()
  await nextTick()
  expect(cart.value.items).toEqual(['server', 'added before mount'])
  expect(JSON.parse(localStorage.getItem('cart')!)).toEqual({ items: ['server', 'added before mount'] })
})
