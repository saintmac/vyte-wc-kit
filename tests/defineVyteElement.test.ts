import { defineComponent, h, type Component } from 'vue'
import { defineVyteElement } from '../src'
import { flush, mountElement, uniqueTag } from './helpers'

const Hello = defineComponent({
  props: { name: { type: String, default: 'world' } },
  setup(props) {
    return () => h('p', { class: 'hello' }, `hello ${props.name}`)
  },
})

afterEach(() => {
  document.body.innerHTML = ''
  document.head.innerHTML = ''
})

describe('defineVyteElement', () => {
  it('registers the tag once and returns the existing constructor on a second call', () => {
    const tag = uniqueTag()
    const first = defineVyteElement(tag, Hello)
    const second = defineVyteElement(tag, Hello)
    expect(customElements.get(tag)).toBe(first)
    expect(second).toBe(first)
  })

  it('renders in a shadow root by default, with styles inside it', async () => {
    const tag = uniqueTag()
    defineVyteElement(tag, Hello, { styles: ['.hello { color: red; }'] })
    const el = mountElement(tag, { name: 'vyte' })
    await flush()
    expect(el.shadowRoot).not.toBeNull()
    expect(el.shadowRoot!.querySelector('.hello')!.textContent).toBe('hello vyte')
    expect(el.shadowRoot!.querySelector('style')!.textContent).toContain('color: red')
    expect(document.head.querySelector('style')).toBeNull()
  })

  it('renders in the light DOM with shadow: false and injects styles into <head> once', async () => {
    const tag = uniqueTag()
    defineVyteElement(tag, { ...Hello, styles: ['.hello { margin: 0; }'] } as Component, {
      shadow: false,
      styles: ['.hello { color: blue; }'],
    })
    const a = mountElement(tag)
    mountElement(tag)
    await flush()
    expect(a.shadowRoot).toBeNull()
    expect(a.querySelector('.hello')!.textContent).toBe('hello world')
    const styles = document.head.querySelectorAll(`style[data-vyte-wc="${tag}"]`)
    expect(styles).toHaveLength(1)
    expect(styles[0]!.textContent).toContain('color: blue')
    expect(styles[0]!.textContent).toContain('margin: 0')
  })

  it('injects font stylesheets and global CSS into <head> once', () => {
    const font = 'https://fonts.googleapis.com/css?family=Assistant:400,600&display=swap'
    defineVyteElement(uniqueTag(), Hello, { fontUrls: [font], globalCss: ':root { --x: 1 }' })
    defineVyteElement(uniqueTag(), Hello, { fontUrls: [font] })
    expect(document.head.querySelectorAll(`link[href="${font}"]`)).toHaveLength(1)
    expect(document.head.querySelector('style')!.textContent).toContain('--x')
  })

  it('maps kebab-case attributes to props and reacts to attribute changes', async () => {
    const tag = uniqueTag()
    defineVyteElement(tag, Hello)
    const el = mountElement(tag, { name: '{{user.name}}' })
    await flush()
    expect(el.shadowRoot!.textContent).toContain('{{user.name}}')
    el.setAttribute('name', 'Martin')
    await flush()
    expect(el.shadowRoot!.textContent).toContain('hello Martin')
  })

  it('never reads or modifies window.Vue (Vue 2 global loaded by vyte-app)', async () => {
    const fakeVue2 = { version: '2.5.17', use: vi.fn(), component: vi.fn() }
    const w = window as unknown as Record<string, unknown>
    w.Vue = fakeVue2
    const tag = uniqueTag()
    defineVyteElement(tag, Hello)
    mountElement(tag)
    await flush()
    expect(w.Vue).toBe(fakeVue2)
    expect(fakeVue2.use).not.toHaveBeenCalled()
    expect(fakeVue2.component).not.toHaveBeenCalled()
    delete w.Vue
  })

  it('passes configureApp to the element app', async () => {
    const tag = uniqueTag()
    const configureApp = vi.fn()
    defineVyteElement(tag, Hello, { configureApp })
    mountElement(tag)
    await flush()
    expect(configureApp).toHaveBeenCalledTimes(1)
  })
})
