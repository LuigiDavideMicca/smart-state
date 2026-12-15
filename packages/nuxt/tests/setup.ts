// Each test is a fresh page: the stores a previous test left alive (module
// level states never end) are dropped along with storage.
import { resetStores } from '@smart-state/core/internal'
import { beforeEach } from 'vitest'

beforeEach(() => {
  resetStores()
})
