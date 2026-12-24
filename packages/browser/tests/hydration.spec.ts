// Server-rendered HTML hydrated in real browsers, by the development build of
// each framework: the server shows the initial value, hydration agrees with
// it, then the stored value takes over. The pages come from ssr/build.ts.
import { expect, test, type Page } from '@playwright/test'
import { complaintsOf, expectText } from './page'

const bindings = ['react', 'vue', 'solid', 'svelte'] as const
const STORED = { name: 'stored', visits: 7 }

/** Put a value in the storage of the origin, from a page that uses none of it. */
async function store(page: Page, storage: string, key: string, value: unknown): Promise<void> {
  await page.goto('/pages/vanilla.html?key=unrelated')
  await page.evaluate(
    async ([where, k, raw]) => {
      if (where === 'local') return localStorage.setItem(k!, raw!)
      const wait = <T>(request: IDBRequest<T>): Promise<T> =>
        new Promise((resolve, reject) => {
          request.onsuccess = () => resolve(request.result)
          request.onerror = () => reject(request.error)
        })
      const open = indexedDB.open('smart-state')
      open.onupgradeneeded = () => open.result.createObjectStore('kv')
      const db = await wait(open)
      await wait(db.transaction('kv', 'readwrite').objectStore('kv').put(raw, k))
      db.close()
    },
    [storage, key, JSON.stringify(value)]
  )
}

const read = (page: Page, storage: string, key: string): Promise<unknown> =>
  page.evaluate(
    async ([where, k]) => {
      if (where === 'local') return JSON.parse(localStorage.getItem(k!) ?? 'null')
      return new Promise((resolve, reject) => {
        const open = indexedDB.open('smart-state')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const get = open.result.transaction('kv').objectStore('kv').get(k!)
          get.onerror = () => reject(get.error)
          get.onsuccess = () => {
            open.result.close()
            resolve(JSON.parse((get.result as string | undefined) ?? 'null'))
          }
        }
      })
    },
    [storage, key]
  )

/** The first text the browser rendered per field: what it hydrated the server's with. */
const hydratedWith = (page: Page): Promise<Record<string, string>> =>
  page.evaluate(() => Object.fromEntries(Object.entries(window.seen).map(([field, texts]) => [field, texts[0]!])))
/** Whether the elements on screen are still the server's own. */
const keptServerElements = (page: Page): Promise<boolean> =>
  page.evaluate(() => window.serverElements.length > 0 && window.serverElements.every((element) => element.isConnected))

for (const binding of bindings) {
  test.describe(`${binding} hydration`, () => {
    const initial = { value: 'initial:0', slice: 'none', status: 'waiting', ...(binding === 'svelte' && { module: 'initial' }) }

    for (const storage of ['local', 'idb']) {
      const url = `/ssr/pages/${binding}-${storage}.html`

      test(`${storage}: the server's initial value, then the stored one, without a mismatch`, async ({ page, browser, baseURL }) => {
        const plain = await browser.newContext({ javaScriptEnabled: false })
        const server = await plain.newPage()
        await server.goto(new URL(url, baseURL).href)
        await expectText(server, initial)
        await plain.close()

        await store(page, storage, 'person', STORED)
        const complaints = complaintsOf(page)
        await page.goto(url)
        await expectText(page, { value: 'stored:7', slice: 'stored', status: 'ready' })
        expect(await hydratedWith(page)).toEqual(initial)
        expect(await keptServerElements(page)).toBe(true)
        expect(complaints).toEqual([])
      })

      test(`${storage}: a set after hydration is shown, stored and there after a reload`, async ({ page }) => {
        await store(page, storage, 'person', STORED)
        const complaints = complaintsOf(page)
        await page.goto(url)
        await expectText(page, { value: 'stored:7' })
        await page.getByRole('button', { name: 'visit' }).click()
        await expectText(page, { value: 'clicked:8', slice: 'clicked', status: 'ready' })
        await expect.poll(() => read(page, storage, 'person')).toEqual({ name: 'clicked', visits: 8 })
        await page.reload()
        await expectText(page, { value: 'clicked:8', slice: 'clicked', status: 'ready' })
        expect(complaints).toEqual([])
      })

      test(`${storage}: nothing stored, the initial value stays and the status turns ready`, async ({ page }) => {
        const complaints = complaintsOf(page)
        await page.goto(url)
        await expectText(page, { value: 'initial:0', slice: 'initial', status: 'ready' })
        expect(await hydratedWith(page)).toEqual(initial)
        expect(complaints).toEqual([])
      })
    }

    // the control: these tests would see a mismatch if there was one
    test('a real mismatch is reported', async ({ page }) => {
      const complaints = complaintsOf(page)
      await page.goto(`/ssr/pages/${binding}-local.html?mismatch`)
      await expect.poll(() => complaints.join('\n')).toMatch(/hydrat|mismatch/i)
    })
  })
}

test('svelte hydration: a state made when the module loads', async ({ page }) => {
  await store(page, 'local', 'module', 'stored')
  const complaints = complaintsOf(page)
  await page.goto('/ssr/pages/svelte-local.html')
  await expectText(page, { module: 'stored' })
  expect((await hydratedWith(page)).module).toBe('initial')
  expect(await keptServerElements(page)).toBe(true)
  await page.getByRole('button', { name: 'set module' }).click()
  await expectText(page, { module: 'clicked' })
  await expect.poll(() => read(page, 'local', 'module')).toBe('clicked')
  await page.reload()
  await expectText(page, { module: 'clicked' })
  expect(complaints).toEqual([])
})
