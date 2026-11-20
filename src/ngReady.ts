import { computed, nextTick, watch, type ComputedRef } from 'vue'

/**
 * True while a value has not been interpolated by AngularJS yet:
 * a string still containing `{{` (e.g. `"{{config.env}}"`), or a NaN number
 * (a Number prop that received `"{{x}}"`).
 * Port of the `NgProps.invalidProps()` mixin used by the Vue 2 web components.
 */
export function isNgPending(value: unknown): boolean {
  if (typeof value === 'string') return value.includes('{{')
  if (typeof value === 'number') return Number.isNaN(value)
  return false
}

export interface NgReady {
  /** true once none of the watched props is pending */
  ready: ComputedRef<boolean>
  /**
   * Run `cb` once all watched props are valid, and again whenever one of them
   * changes while all are valid. Changes made in the same tick are batched into
   * one call, so a `{{x}}` → value transition triggers exactly one load.
   * Returns a stop function.
   */
  onReady: (cb: () => void) => () => void
}

export function useNgReady<P extends object>(props: P, keys?: readonly (keyof P & string)[]): NgReady {
  const watched = (keys ?? (Object.keys(props) as (keyof P & string)[])).slice()
  const values = () => watched.map((k) => props[k])
  const ready = computed(() => values().every((v) => !isNgPending(v)))

  const onReady = (cb: () => void) => {
    let scheduled = false
    const schedule = () => {
      if (scheduled) return
      scheduled = true
      void nextTick(() => {
        scheduled = false
        if (ready.value) cb()
      })
    }
    // multi-source watch: only fires when one of the values actually changes
    return watch(
      watched.map((k) => () => props[k]),
      () => schedule(),
      { immediate: true },
    )
  }

  return { ready, onReady }
}
