// The code the home page shows next to each live demo: the lines that power
// it, as the island in islands/ writes them, less the markup around them.
// scripts/content.ts highlights them at build time.
export const SNIPPETS = {
  quickstart: {
    lang: "tsx",
    code: `
import { useSmartState } from 'smart-state'

const [theme, setTheme] = useSmartState('light', {
  persist: true,
  storageKey: 'theme'
})
`,
  },
  install: { lang: "bash", code: "npm install smart-state" },
  visits: {
    lang: "tsx",
    code: `
const START = { count: 0, first: 0, last: 0 }

const [visits, setVisits, { clear }] = useSmartState(START, {
  persist: true,
  storageKey: 'smart-state-site:visits'
})

useEffect(() => {
  setVisits((v) => ({ count: v.count + 1, first: v.first || Date.now(), last: Date.now() }))
}, [])
`,
  },
  prefs: {
    lang: "tsx",
    code: `
const PREFS = { hue: 'mint', radius: 18, motion: true }

// two components, no provider: same key, same store
function Controls() {
  const [prefs, setPrefs] = useSmartState(PREFS, {
    persist: true,
    storageKey: 'demo:prefs',
    syncTabs: true,
    mergeDefaults: true
  })
  // …buttons that call setPrefs({ ...prefs, hue })
}

function Preview() {
  const [prefs] = useSmartState(PREFS, {
    persist: true,
    storageKey: 'demo:prefs',
    syncTabs: true,
    mergeDefaults: true
  })
  // …a card painted with prefs.hue and prefs.radius
}
`,
  },
  sync: {
    lang: "tsx",
    code: `
const [count, setCount, { reset }] = useSmartState(0, {
  persist: true,
  storageKey: 'demo:count',
  // a BroadcastChannel named vss:demo:count
  syncTabs: 'broadcast'
})

<button onClick={() => setCount((c) => c + 1)}>{count}</button>
`,
  },
  ttl: {
    lang: "tsx",
    code: `
const [code, setCode] = useSmartState<string | null>(null, {
  persist: true,
  storageKey: 'demo:code',
  ttl: 15_000, // gone 15 s after the last write
  syncTabs: true
})

const newCode = () => String(100000 + Math.floor(Math.random() * 900000))
setCode(newCode())
`,
  },
  draft: {
    lang: "tsx",
    code: `
const [draft, setDraft, { flush }] = useSmartState('', {
  persist: true,
  storageKey: 'demo:draft',
  writeDebounce: 700 // one write when the typing pauses
})

<textarea
  value={draft}
  onChange={(e) => setDraft(e.target.value)}
/>
<button onClick={flush}>Save now</button>
`,
  },
  migrate: {
    lang: "tsx",
    code: `
type Name = { first: string; last: string }

const EMPTY: Name = { first: '', last: '' }

const [name, setName] = useSmartState(EMPTY, {
  persist: true,
  storageKey: 'demo:name',
  version: 2,
  // v1 stored one string: split it
  migrate: (old, from) => {
    if (from !== 1 || typeof old !== 'string') return undefined
    const [first = '', ...rest] = old.split(' ')
    return { first, last: rest.join(' ') }
  },
  // and never trust what storage holds
  parse: (v) => {
    const n = v as Name
    if (typeof n?.first !== 'string') throw new Error('not a Name')
    if (typeof n?.last !== 'string') throw new Error('not a Name')
    return n
  },
  onError: (error) => log(error)
})
`,
  },
} as const;
