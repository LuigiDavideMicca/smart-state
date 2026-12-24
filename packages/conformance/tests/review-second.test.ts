// Regressions found by the second review of the 1.1 engine.
import { beforeEach, expect, test, vi } from 'vitest'
import * as coreEntry from '@smart-state/core'
import * as liteEntry from '@smart-state/core/lite'
import * as internalEntry from '@smart-state/core/internal'
import * as historyEntry from '@smart-state/core/history'
import { useState } from '@smart-state/vue'
import { effectScope, nextTick } from 'vue'

// loosely typed on purpose: options are mixed freely
/* eslint-disable @typescript-eslint/no-explicit-any */
const core: any = coreEntry, lite: any = liteEntry, int: any = internalEntry, hist: any = historyEntry
const reg = (globalThis as any)[Symbol.for('@smart-state/core@1.1')]
const ls: any = localStorage
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
const fire = (key: string, newValue: string | null) => window.dispatchEvent(new StorageEvent('storage', { key, newValue, storageArea: localStorage }))
const slow = (ms = 20, seed: Record<string, string> = {}) => {
  const map = new Map(Object.entries(seed))
  const later = <T,>(f: () => T): Promise<T> => new Promise((r) => setTimeout(() => r(f()), ms))
  return { map, storage: { getItem: (k: string) => later(() => map.get(k) ?? null), setItem: (k: string, v: string) => later(() => void map.set(k, v)), removeItem: (k: string) => later(() => void map.delete(k)) } }
}
const env = (v: any, ttl: number) => JSON.stringify({ __vss: 1, value: JSON.stringify(v), expires: Date.now() + ttl })
const P = (k: string, o: any = {}) => ({ persist: true, storageKey: k, ...o })
beforeEach(() => { ls.clear(); int.resetStores(); reg.full = false })

test('1 clear removes entry written elsewhere (sync off)',()=>{
  const s=core.createSmartState('i',P('a')); s.get(); ls.setItem('a','"secret"'); s.clear(); expect(ls.getItem('a')).toBe(null)})
test('1b clearSmartStates same',()=>{
  const s=core.createSmartState('i',P('a')); s.get(); ls.setItem('a','"secret"'); core.clearSmartStates(); expect(ls.getItem('a')).toBe(null)})
test('1c lite clear',()=>{
  const s=lite.createSmartState('i',P('a')); s.get(); ls.setItem('a','"secret"'); s.clear(); expect(ls.getItem('a')).toBe(null)})
test('2 updater before read renews ttl',async()=>{
  const {map,storage}=slow(10,{a:env(5,300)}); const s=core.createSmartState(0,P('a',{ttl:60000,storage}));
  s.set((n:number)=>n+1); await s.whenHydrated(); await s.flush(); expect(s.get()).toBe(6)
  expect(JSON.parse(map.get('a')!).expires-Date.now()).toBeGreaterThan(50000)})
test('3 onExpire not called when another tab renewed (async)',async()=>{
  const {map,storage}=slow(5); let n=0; const s=core.createSmartState('i',P('a',{ttl:60,storage,onExpire:()=>n++}))
  await s.whenHydrated(); s.set('x'); await s.flush(); map.set('a',env('x',100000)); await wait(150)
  expect(s.get()).toBe('x'); expect(n).toBe(0)})
test('4 get after late timer tells other subscribers of the renewed value',async()=>{
  const real=Date.now; try{ const s=core.createSmartState('i',P('a',{ttl:60000})); s.set('old'); let seen:any[]=[]; s.subscribe((v:any)=>seen.push(v))
  ls.setItem('a',env('new',200000)); const t=real(); Date.now=()=>t+61000; expect(s.get()).toBe('new'); await Promise.resolve(); await Promise.resolve(); expect(seen).toEqual(['new'])} finally{Date.now=real}})
test('5 paused edit kept through a renewal',()=>{
  const s=core.createSmartState('i',P('a',{ttl:60000,syncTabs:true})); s.set('A'); core.pauseSmartStates(); s.set('B')
  const t=env('A',90000); ls.setItem('a',t); fire('a',t); const mem=s.get(); core.resumeSmartStates()
  expect(JSON.parse(JSON.parse(ls.getItem('a')!).value)).toBe(mem)})
test('6 lite->full takeover keeps paused value',()=>{
  const s=lite.createSmartState('i',P('a')); lite.pauseSmartStates(); s.set('B'); core.createSmartState('i',P('a')); expect(s.get()).toBe('B'); core.resumeSmartStates(); expect(ls.getItem('a')).toBe('"B"')})
test('6b takeover keeps options (serializer) and initial',()=>{
  const ser={read:(r:string)=>new Set(JSON.parse(r)),write:(v:any)=>JSON.stringify([...v])}
  const s=lite.createSmartState(new Set([0]),P('a',{serializer:ser,syncTabs:true})); s.set(new Set([1])); core.createSmartState(new Set(),P('a')); expect(s.get()).toBeInstanceOf(Set)})
test('6c takeover keeps syncTabs',()=>{
  const s=lite.createSmartState('i',P('a',{syncTabs:true})); s.get(); core.createSmartState('i',P('a')); fire('a','"z"'); expect(s.get()).toBe('z')})
test('6d takeover keeps first initial; reset',()=>{
  const s=lite.createSmartState('first',P('a')); s.get(); core.createSmartState('second',P('a')); s.reset(); expect(s.get()).toBe('first')})
test('7 clearSmartStates with storage remade by a render',()=>{
  const mk=()=>({getItem:(k:string)=>ls.getItem(k),setItem:(k:string,v:string)=>ls.setItem(k,v),removeItem:(k:string)=>ls.removeItem(k)})
  int.useFull(); const a=int.smartStore('i',P('a',{storage:mk()}),undefined,true); a.subscribe(()=>{}); a.set('secret')
  const b=int.smartStore('i',P('a',{storage:mk()}),a,true); expect(b).toBe(a); core.clearSmartStates(); expect(ls.getItem('a')).toBe(null); })
test('8 history first edit after empty async read',async()=>{
  const {storage}=slow(5); const s=core.createSmartState('',P('a',{storage})); const h=hist.withHistory(s); await s.whenHydrated(); await wait(5); s.set('x'); expect(h.canUndo()).toBe(true)})
test('9 ttl set before subscription, debounced',async()=>{
  int.useFull(); const a=int.smartStore('i',P('a',{ttl:40,writeDebounce:20}),undefined,true); a.get(); a.set('x'); let n=0; a.subscribe(()=>n++); await wait(120); expect(n).toBe(1)})
test('9b ttl set before subscription, async',async()=>{
  const {storage}=slow(5); int.useFull(); const a=int.smartStore('i',P('a',{ttl:60,storage}),undefined,true); a.get(); a.set('x'); let n=0; a.subscribe(()=>n++); await wait(150); expect(n).toBeGreaterThan(0); })
test('9b async onExpire',async()=>{const {storage}=slow(5); let e=0; int.useFull(); const a=int.smartStore('i',P('a',{ttl:60,storage,onExpire:()=>e++}),undefined,true); a.get(); a.set('x'); a.subscribe(()=>{}); await wait(200); expect(e).toBe(1)})
test('9 control: subscribed first',async()=>{let n=0; int.useFull(); const a=int.smartStore('i',P('a',{ttl:40,writeDebounce:20}),undefined,true); a.subscribe(()=>n++); a.set('x'); await wait(120); expect(n).toBe(2)})
test('6e takeover after failed write (quota)',()=>{const spy=vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw new Error('quota')}); try{const s=lite.createSmartState('i',P('a',{onError(){}})); s.set('B'); core.createSmartState('i',P('a',{onError(){}})); expect(s.get()).toBe('B')}finally{spy.mockRestore()}})
test('8b history second edit, edit before the read',async()=>{const {storage}=slow(5); const s=core.createSmartState('',P('a',{storage})); const h=hist.withHistory(s); s.set('1'); await s.whenHydrated(); await wait(5); s.set('2'); expect(h.canUndo()).toBe(true)})
for (const how of ['unmount','setState','flush']) test('vue: expired value not written back on '+how,async()=>{
  const real=Date.now; try{
  const k='v'+how; const scope=effectScope(); const [st,set,c]=scope.run(()=>useState('init',{persist:true,storageKey:k,ttl:60000}))!; set('token'); await nextTick()
  const t=real(); Date.now=()=>t+61000
  let seen:any; if(how==='unmount') scope.stop(); else if(how==='flush') c.flush(); else set((x:any)=>{seen=x;return x})
  await wait(5); expect(seen).not.toBe('token'); expect(ls.getItem(k)??'').not.toContain('token')
  } finally{Date.now=real}})

test('history of a keyed state: the first edit after an empty async read is a step', async () => {
  const { storage } = slow(5)
  const s = core.createSmartState('', P('hk', { storage })); s.get()
  const h = hist.withHistory(hist.keyedState('hk', { storage })); await s.whenHydrated(); await wait(5); s.set('x')
  expect(h.canUndo()).toBe(true)
})
