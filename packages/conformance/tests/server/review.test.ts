import { expect, it } from 'vitest'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { cookieStorage, fallbackStorage, memoryStorage, useState } from '@smart-state/vue'
// module level, as documented
const storage = fallbackStorage(() => localStorage, () => cookieStorage(), memoryStorage)
it('AA: fallbackStorage does not carry one request to the next on the server', async () => {
  const page = (user?: string) => renderToString(createSSRApp({ setup() {
    const [name, set] = useState('guest', { persist: true, storageKey: 'user', storage })
    if (user) set(user)
    return () => h('p', name.value)
  } }))
  expect(await page('alice')).toBe('<p>alice</p>')
  expect(await page()).toBe('<p>guest</p>')
})
