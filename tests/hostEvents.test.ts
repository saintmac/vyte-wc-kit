import { defineComponent, h } from 'vue'
import { mount } from '@vue/test-utils'
import { callbackMethodName, defineVyteElement, useHostEvents, windowCallbackName } from '../src'
import { flush, mountElement, uniqueTag } from './helpers'

type Emitter = (name: string, detail?: object) => void

function makeComponent(tag: string, onSetup: (emit: Emitter) => void, child = false) {
  const Child = defineComponent({
    setup() {
      const { emit } = useHostEvents(tag, ['item-selected'])
      onSetup(emit)
      return () => h('span', 'child')
    },
  })
  return defineComponent({
    setup() {
      if (!child) {
        const { emit } = useHostEvents(tag, ['item-selected'])
        onSetup(emit)
      }
      return () => h('div', child ? [h(Child)] : 'root')
    },
  })
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('helpers', () => {
  it('builds legacy callback names', () => {
    expect(callbackMethodName('slot-selected')).toBe('onSlotSelected')
    expect(windowCallbackName('vyte-slot-picker', 'slot-selected')).toBe('vyteSlotPickerOnSlotSelected')
  })
})

describe.each([
  ['shadow DOM', true, false],
  ['light DOM', false, false],
  ['shadow DOM, emitted from a child component', true, true],
])('useHostEvents in a custom element (%s)', (_label, shadow, fromChild) => {
  it('fires all channels with the same detail', async () => {
    const tag = uniqueTag()
    let emit!: Emitter
    defineVyteElement(
      tag,
      makeComponent(tag, (e) => (emit = e), fromChild),
      { shadow },
    )
    const el = mountElement(tag) as HTMLElement & Record<string, unknown>
    await flush()

    const detail = { id: 42 }
    const received: Record<string, unknown> = {}

    el.addEventListener('item-selected', (e) => (received.element = (e as CustomEvent).detail))
    document.addEventListener('item-selected', (e) => (received.document = (e as CustomEvent).detail))
    const onWindow = (e: Event) => (received.window = (e as CustomEvent).detail)
    window.addEventListener(`${tag}:item-selected`, onWindow)
    const globalName = windowCallbackName(tag, 'item-selected')
    ;(window as unknown as Record<string, unknown>)[globalName] = (d: unknown) => (received.global = d)
    const off = (el.onItemSelected as (cb: (d: unknown) => void) => () => void)(
      (d) => (received.callback = d),
    )

    emit('item-selected', detail)

    expect(received.element).toBe(detail)
    expect(received.document).toBe(detail) // bubbles + composed: crosses the shadow boundary
    expect(received.window).toBe(detail)
    expect(received.global).toBe(detail)
    expect(received.callback).toBe(detail)

    // unregister
    off()
    received.callback = undefined
    emit('item-selected', detail)
    expect(received.callback).toBeUndefined()

    window.removeEventListener(`${tag}:item-selected`, onWindow)
    delete (window as unknown as Record<string, unknown>)[globalName]
  })

  it('emits a single element event (no duplicate from Vue CE emit) with detail as an object', async () => {
    const tag = uniqueTag()
    let emit!: Emitter
    defineVyteElement(
      tag,
      makeComponent(tag, (e) => (emit = e), fromChild),
      { shadow },
    )
    const el = mountElement(tag)
    await flush()
    const events: CustomEvent[] = []
    el.addEventListener('item-selected', (e) => events.push(e as CustomEvent))
    emit('item-selected', { id: 1 })
    expect(events).toHaveLength(1)
    expect(events[0]!.detail).toEqual({ id: 1 })
    expect(Array.isArray(events[0]!.detail)).toBe(false)
  })
})

describe('useHostEvents robustness', () => {
  it('a throwing listener does not prevent the other channels', async () => {
    const tag = uniqueTag()
    let emit!: Emitter
    defineVyteElement(
      tag,
      makeComponent(tag, (e) => (emit = e)),
    )
    const el = mountElement(tag) as HTMLElement & Record<string, unknown>
    await flush()
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const globalName = windowCallbackName(tag, 'item-selected')
    ;(window as unknown as Record<string, unknown>)[globalName] = () => {
      throw new Error('boom')
    }
    let got: unknown
    ;(el.onItemSelected as (cb: (d: unknown) => void) => void)((d) => (got = d))
    emit('item-selected', { ok: true })
    expect(got).toEqual({ ok: true })
    expect(errorSpy).toHaveBeenCalled()
    errorSpy.mockRestore()
    delete (window as unknown as Record<string, unknown>)[globalName]
  })

  it('normalizes camelCase names to kebab-case', async () => {
    const tag = uniqueTag()
    let emit!: Emitter
    defineVyteElement(
      tag,
      makeComponent(tag, (e) => (emit = e)),
    )
    const el = mountElement(tag)
    await flush()
    const handler = vi.fn()
    el.addEventListener('item-selected', handler)
    emit('itemSelected', {})
    expect(handler).toHaveBeenCalledTimes(1)
  })
})

describe('useHostEvents as a plain Vue component', () => {
  it('uses Vue emit (and the window channels) when there is no host element', async () => {
    const tag = uniqueTag()
    let emit!: Emitter
    const Comp = makeComponent(tag, (e) => (emit = e))
    const wrapper = mount(Comp)
    const onWindow = vi.fn()
    window.addEventListener(`${tag}:item-selected`, onWindow)
    emit('item-selected', { id: 3 })
    expect(wrapper.emitted('item-selected')).toEqual([[{ id: 3 }]])
    expect(onWindow).toHaveBeenCalledTimes(1)
    window.removeEventListener(`${tag}:item-selected`, onWindow)
  })
})
