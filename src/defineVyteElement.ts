import { defineCustomElement, type App, type Component } from 'vue'

export interface VyteElementOptions {
  /**
   * Render into a shadow root (default). Set to false for components wrapping
   * libraries bound to `document` (Google Maps, teleported popovers, ...).
   */
  shadow?: boolean
  /**
   * Extra CSS strings for the element (e.g. `import css from './styles.css?inline'`).
   * Shadow mode: added to the shadow root. Light mode: added once to `<head>`.
   * Styles from `.ce.vue` files are handled too (in light mode the root
   * component's own styles are moved to `<head>`).
   */
  styles?: string[]
  /**
   * Stylesheet URLs injected once into `<head>`, e.g. Google Fonts.
   * Fonts cannot be declared from inside a shadow root.
   */
  fontUrls?: string[]
  /** Raw CSS injected once into `<head>` (e.g. `@font-face` rules or design tokens on `:root`). */
  globalCss?: string
  /** Install plugins etc. on the element's Vue app. */
  configureApp?: (app: App) => void
  /** CSP nonce for injected `<style>` tags. */
  nonce?: string
}

const STYLE_ATTR = 'data-vyte-wc'

function injectHeadStyle(id: string, css: string, nonce?: string): void {
  if (typeof document === 'undefined' || !css) return
  const exists = Array.from(document.head.querySelectorAll(`style[${STYLE_ATTR}]`)).some(
    (s) => s.getAttribute(STYLE_ATTR) === id,
  )
  if (exists) return
  const style = document.createElement('style')
  style.setAttribute(STYLE_ATTR, id)
  if (nonce) style.setAttribute('nonce', nonce)
  style.textContent = css
  document.head.appendChild(style)
}

function injectHeadLink(href: string): void {
  if (typeof document === 'undefined') return
  const existing = Array.from(document.head.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')).some(
    (l) => l.getAttribute('href') === href,
  )
  if (existing) return
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = href
  link.setAttribute(STYLE_ATTR, 'font')
  document.head.appendChild(link)
}

/**
 * Define and register a Vyte web component.
 * - registers `tag` only once (safe if the script is loaded twice)
 * - shadow DOM by default, light DOM with `shadow: false`
 * - injects fonts / global CSS into `<head>`
 * Never touches `window.Vue` (vyte-app loads Vue 2 globally).
 */
export function defineVyteElement(
  tag: string,
  component: Component,
  options: VyteElementOptions = {},
): CustomElementConstructor {
  const existing = customElements.get(tag)
  if (existing) return existing

  const { shadow = true, styles = [], fontUrls = [], globalCss, configureApp, nonce } = options

  fontUrls.forEach(injectHeadLink)
  if (globalCss) injectHeadStyle(`${tag}:global`, globalCss, nonce)

  let definition = component as Component & { styles?: string[] }
  if (shadow) {
    if (styles.length) definition = { ...definition, styles: [...(definition.styles ?? []), ...styles] }
  } else {
    // Vue does not inject styles without a shadow root: put them in <head>
    const css = [...(definition.styles ?? []), ...styles].join('\n')
    injectHeadStyle(tag, css, nonce)
    if (definition.styles) definition = { ...definition, styles: undefined }
  }

  const Ctor = defineCustomElement(definition as Parameters<typeof defineCustomElement>[0], {
    shadowRoot: shadow,
    configureApp,
    nonce,
  })
  customElements.define(tag, Ctor)
  return Ctor
}
