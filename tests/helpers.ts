import { nextTick } from 'vue'

let counter = 0
/** unique tag per test: custom elements can't be redefined in a jsdom window */
export function uniqueTag(prefix = 'vyte-test'): string {
  counter += 1
  return `${prefix}-${counter}-${Math.random().toString(36).slice(2, 7)}`
}

/** wait for Vue CE mount + reactive updates + nextTick-scheduled callbacks */
export async function flush(): Promise<void> {
  for (let i = 0; i < 3; i++) {
    await nextTick()
    await Promise.resolve()
  }
}

export function mountElement<T extends HTMLElement = HTMLElement>(
  tag: string,
  attrs: Record<string, string> = {},
  parent: HTMLElement = document.body,
): T {
  const el = document.createElement(tag) as T
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v)
  parent.appendChild(el)
  return el
}
