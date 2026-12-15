// Every binding, in real browsers: what happy-dom cannot prove (storage
// events between tabs, BroadcastChannel, IndexedDB, cookies, pagehide,
// quota errors).
import { expect, test, type Page } from '@playwright/test'

const adapters = ['react', 'vue', 'solid', 'svelte', 'vanilla'] as const
let counter = 0
const freshKey = (): string => `pw-${Date.now()}-${++counter}`

async function open(page: Page, adapter: string, query: Record<string, string>): Promise<void> {
  await page.goto(`/pages/${adapter}.html?${new URLSearchParams(query)}`)
  await page.waitForFunction(() => window.harness !== undefined)
}
const get = (page: Page): Promise<unknown> => page.evaluate(() => window.harness.get())
const set = (page: Page, value: unknown): Promise<void> => page.evaluate((v) => window.harness.set(v), value)
const flush = (page: Page): Promise<void> => page.evaluate(() => window.harness.flush())

for (const adapter of adapters) {
  test.describe(adapter, () => {
    test('persists across reload', async ({ page }) => {
      const key = freshKey()
      await open(page, adapter, { key })
      await set(page, 'saved')
      await flush(page)
      await page.reload()
      await page.waitForFunction(() => window.harness !== undefined)
      await expect.poll(() => get(page)).toBe('saved')
    })

    test('syncs to a second tab via storage event', async ({ page, context }) => {
      const key = freshKey()
      await open(page, adapter, { key, syncTabs: 'storage' })
      const other = await context.newPage()
      await open(other, adapter, { key, syncTabs: 'storage' })
      await set(page, 'from tab 1')
      await flush(page)
      await expect.poll(() => get(other)).toBe('from tab 1')
    })

    test('syncs to a second tab via broadcast', async ({ page, context }) => {
      const key = freshKey()
      await open(page, adapter, { key, syncTabs: 'broadcast' })
      const other = await context.newPage()
      await open(other, adapter, { key, syncTabs: 'broadcast' })
      await set(page, 'broadcast')
      await flush(page)
      await expect.poll(() => get(other)).toBe('broadcast')
    })

    test('idb syncs across tabs through broadcast', async ({ page, context }) => {
      const key = freshKey()
      await open(page, adapter, { key, storage: 'idb', syncTabs: 'true' })
      const other = await context.newPage()
      await open(other, adapter, { key, storage: 'idb', syncTabs: 'true' })
      await set(page, 'in idb')
      await flush(page)
      await expect.poll(() => get(other)).toBe('in idb')
      await other.reload()
      await other.waitForFunction(() => window.harness !== undefined)
      await expect.poll(() => get(other)).toBe('in idb')
    })

    test('sessionStorage stays per tab', async ({ page, context }) => {
      const key = freshKey()
      await open(page, adapter, { key, storageType: 'session' })
      await set(page, 'mine')
      await flush(page)
      const other = await context.newPage()
      await open(other, adapter, { key, storageType: 'session' })
      await expect.poll(() => get(other)).toBe('initial')
    })

    test('cookie readable after reload', async ({ page, context }) => {
      const key = freshKey()
      await open(page, adapter, { key, storage: 'cookie' })
      await set(page, 'in a cookie')
      await flush(page)
      const cookies = await context.cookies()
      expect(cookies.find((cookie) => cookie.name === key)?.value).toBe(encodeURIComponent('"in a cookie"'))
      await page.reload()
      await page.waitForFunction(() => window.harness !== undefined)
      await expect.poll(() => get(page)).toBe('in a cookie')
    })

    test('debounced write flushes on pagehide', async ({ page }) => {
      const key = freshKey()
      await open(page, adapter, { key, writeDebounce: '60000' })
      await set(page, 'typed')
      expect(await page.evaluate((k) => localStorage.getItem(k), key)).toBeNull()
      await page.goto('/pages/vanilla.html?key=unrelated')
      expect(await page.evaluate((k) => localStorage.getItem(k), key)).toBe('"typed"')
    })

    test('ttl expires in the open tab', async ({ page }) => {
      const key = freshKey()
      await open(page, adapter, { key, ttl: '300' })
      await set(page, 'short-lived')
      await flush(page)
      await expect.poll(() => get(page), { timeout: 5000 }).toBe('initial')
      expect(await page.evaluate((k) => localStorage.getItem(k), key)).toBeNull()
    })

    test('quota exceeded reports write', async ({ page }) => {
      const key = freshKey()
      await open(page, adapter, { key })
      // fill what is left of localStorage
      await page.evaluate(() => {
        let chunk = 'x'.repeat(1 << 20)
        for (let i = 0; ; i++) {
          try {
            localStorage.setItem(`filler-${i}`, chunk)
          } catch {
            if (chunk.length < 16) break
            chunk = chunk.slice(0, chunk.length >> 1)
          }
        }
      })
      await set(page, 'y'.repeat(4096))
      await flush(page)
      const errors = await page.evaluate(() => window.harness.errors)
      expect(errors.some(([, context]) => context === 'write')).toBe(true)
      await page.evaluate(() => localStorage.clear())
    })
  })
}
