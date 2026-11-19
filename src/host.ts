import { getCurrentInstance, type ComponentInternalInstance } from 'vue'

/**
 * The custom element hosting the current component, or null when the component
 * is used as a plain Vue component. Unlike Vue's `useHost()`, this also works in
 * child components (Vue only sets `instance.ce` on the custom element's root).
 */
export function findHost(
  instance: ComponentInternalInstance | null = getCurrentInstance(),
): HTMLElement | null {
  let current: ComponentInternalInstance | null = instance
  while (current) {
    // `ce` is set by Vue on the root instance of a custom element (not in the public types)
    const ce = (current as ComponentInternalInstance & { ce?: unknown }).ce
    if (ce) return ce as HTMLElement
    current = current.parent
  }
  return null
}
