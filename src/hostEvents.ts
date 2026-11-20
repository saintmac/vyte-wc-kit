import { getCurrentInstance, onBeforeUnmount, onMounted } from 'vue'
import { debugLog } from './debug.js'
import { findHost } from './host.js'
import { camelize, hyphenate, pascalize } from './strings.js'

export type HostEventCallback<D = unknown> = (detail: D) => void

const CALLBACKS = Symbol.for('vyte-wc-kit.callbacks')

interface HostWithCallbacks extends HTMLElement {
  [CALLBACKS]?: Map<string, Set<HostEventCallback>>
  [method: string]: unknown
}

function callbacksFor(host: HostWithCallbacks, name: string): Set<HostEventCallback> {
  const map = (host[CALLBACKS] ??= new Map())
  let set = map.get(name)
  if (!set) map.set(name, (set = new Set()))
  return set
}

/** Name of the element method used to register a callback: `slot-selected` → `onSlotSelected` */
export function callbackMethodName(name: string): string {
  return `on${pascalize(name)}`
}

/** Name of the window global callback: (`vyte-slot-picker`, `slot-selected`) → `vyteSlotPickerOnSlotSelected` */
export function windowCallbackName(tag: string, name: string): string {
  return `${camelize(tag)}On${pascalize(name)}`
}

function safely(tag: string, channel: string, fn: () => void): void {
  try {
    fn()
  } catch (error) {
    // one failing listener must not prevent the other channels from firing
    console.error(`[${tag}] ${channel} listener failed`, error)
  }
}

export interface HostEvents {
  emit: <D extends object | undefined>(name: string, detail?: D) => void
}

/**
 * Event emitter reaching every kind of host, with the same `detail` object on all channels:
 *  1. bubbling + composed `CustomEvent(name, { detail })` on the host element
 *     (what vyte-app's `jslisteners` uses via addEventListener)
 *  2. `window` `CustomEvent('<tag>:<name>', { detail })`
 *  3. `window.<camelTag>On<PascalName>(detail)` if defined
 *  4. Vue emit, only when used as a plain Vue component (no host element)
 *  5. callbacks registered on the element via `el.on<PascalName>(cb)`
 *
 * `events` lists the event names (kebab-case) so channel 5 methods can be
 * installed on the element as soon as it is mounted.
 *
 * Must be called from `setup()`.
 */
export function useHostEvents(tag: string, events: readonly string[] = []): HostEvents {
  const instance = getCurrentInstance()
  let host: HostWithCallbacks | null = null
  const installed: string[] = []

  const install = (name: string) => {
    if (!host) return
    const method = callbackMethodName(name)
    if (typeof host[method] === 'function') return
    const target = host
    target[method] = (cb: HostEventCallback) => {
      const set = callbacksFor(target, name)
      set.add(cb)
      return () => set.delete(cb)
    }
    installed.push(method)
  }

  onMounted(() => {
    host = findHost(instance) as HostWithCallbacks | null
    events.map(hyphenate).forEach(install)
  })

  onBeforeUnmount(() => {
    const target = host
    if (!target) return
    // keep registered callbacks when the element is only moved in the DOM
    // (Vue unmounts on disconnect); methods are re-installed on remount
    installed.forEach((m) => delete target[m])
    installed.length = 0
  })

  const emit = <D extends object | undefined>(rawName: string, detail?: D) => {
    const name = hyphenate(rawName)
    const element = host ?? (findHost(instance) as HostWithCallbacks | null)
    debugLog(tag, 'emit', name, detail)

    if (element) {
      safely(tag, 'element event', () =>
        element.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true })),
      )
    }
    safely(tag, 'window event', () => window.dispatchEvent(new CustomEvent(`${tag}:${name}`, { detail })))
    const globalCb = (window as unknown as Record<string, unknown>)[windowCallbackName(tag, name)]
    if (typeof globalCb === 'function') {
      safely(tag, 'window callback', () => (globalCb as HostEventCallback)(detail))
    }
    if (!element && instance) {
      // plain Vue usage: the parent listens with @name
      safely(tag, 'vue emit', () => instance.emit(name, detail))
    }
    if (element) {
      const set = element[CALLBACKS]?.get(name)
      set?.forEach((cb) => safely(tag, 'element callback', () => cb(detail)))
    }
  }

  return { emit }
}
