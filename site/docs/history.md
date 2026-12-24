---
title: Undo and redo
description: withHistory records the changes of a state in memory and steps back and forth through them.
group: Features
order: 97
---

`withHistory()`, from `@smart-state/core/history`, records the changes of a state and steps through them.

```ts check
import { createSmartState } from '@smart-state/core'
import { withHistory } from '@smart-state/core/history'

const doc = createSmartState('', { persist: true, storageKey: 'doc' })
export const history = withHistory(doc, { limit: 50, groupWithin: 500 })

doc.set('Hello')
history.undo() // ''
history.redo() // 'Hello'
```

| Option | Default | |
| --- | --- | --- |
| `limit` | `100` | Steps kept. |
| `groupWithin` | `0` | Changes closer together than this many milliseconds are one step. Use it for typing. |

| Member | |
| --- | --- |
| `undo()`, `redo()` | One step back or forward. The value is set like any other: it is persisted and reaches other tabs. |
| `canUndo()`, `canRedo()` | Whether there is a step to take. |
| `subscribe(listener)` | Called when a step is added, undone or forgotten: update the buttons there. |
| `clear()` | Forgets every step. The value stays. |
| `stop()` | Stops recording. |

## With a framework

A state held by a component is reached by its key. `keyedState(key)` turns a key into what `withHistory` needs:

```ts check
import { declareSmartState } from '@smart-state/core'
import { keyedState, withHistory } from '@smart-state/core/history'

// in a module loaded in the browser
declareSmartState('', { persist: true, storageKey: 'doc' })
export const history = withHistory(keyedState<string>('doc'))
```

`declareSmartState` gives the key its initial value and options before any component uses it. Without it the first step would start from `undefined`.

## Good to know

- Steps live in memory: a reload keeps the value and forgets the history.
- A change made in another tab is a step too, so undo can take back what another tab did.
- `keyedState(key, from)` picks the storage when one key is used in two. See [by key](/docs/outside-react#one-key-in-two-storages).
