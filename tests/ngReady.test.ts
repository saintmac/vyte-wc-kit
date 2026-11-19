import { defineComponent, h, reactive } from 'vue'
import { mount } from '@vue/test-utils'
import { isNgPending, useNgReady } from '../src'
import { flush } from './helpers'

describe('isNgPending', () => {
  it('detects un-interpolated AngularJS values and NaN numbers', () => {
    expect(isNgPending('{{config.env}}')).toBe(true)
    expect(isNgPending('prefix {{x}}')).toBe(true)
    expect(isNgPending(Number.NaN)).toBe(true)
    expect(isNgPending('dev')).toBe(false)
    expect(isNgPending(3)).toBe(false)
    expect(isNgPending(undefined)).toBe(false)
    expect(isNgPending({})).toBe(false)
  })
})

function setup(initial: Record<string, unknown>, keys?: string[]) {
  const props = reactive({ ...initial })
  const calls: number[] = []
  let readyRef: { value: boolean } | undefined
  const Comp = defineComponent({
    setup() {
      const { ready, onReady } = useNgReady(props, keys)
      readyRef = ready
      onReady(() => calls.push(Date.now()))
      return () => h('div')
    },
  })
  const wrapper = mount(Comp)
  return { props, calls, ready: () => readyRef!.value, wrapper }
}

describe('useNgReady', () => {
  it('runs immediately when all props are valid', async () => {
    const { calls, ready } = setup({ env: 'dev', team: 'a' })
    await flush()
    expect(ready()).toBe(true)
    expect(calls).toHaveLength(1)
  })

  it('waits for interpolation and runs exactly once on the {{x}} → value transition', async () => {
    const { props, calls, ready } = setup({ env: '{{config.env}}', team: '{{team}}', n: Number.NaN })
    await flush()
    expect(ready()).toBe(false)
    expect(calls).toHaveLength(0)

    // AngularJS interpolates all attributes in the same digest
    props.env = 'dev'
    props.team = 'sales'
    props.n = 3
    await flush()
    expect(ready()).toBe(true)
    expect(calls).toHaveLength(1)
  })

  it('does not run while one prop is still pending', async () => {
    const { props, calls } = setup({ env: '{{env}}', team: '{{team}}' })
    props.env = 'dev'
    await flush()
    expect(calls).toHaveLength(0)
    props.team = 'sales'
    await flush()
    expect(calls).toHaveLength(1)
  })

  it('re-runs when a watched prop changes later', async () => {
    const { props, calls } = setup({ env: 'dev', lang: 'en' })
    await flush()
    props.lang = 'fr'
    await flush()
    expect(calls).toHaveLength(2)
  })

  it('only watches the given keys', async () => {
    const { props, calls } = setup({ env: 'dev', other: '{{x}}' }, ['env'])
    await flush()
    expect(calls).toHaveLength(1)
    props.other = 'changed'
    await flush()
    expect(calls).toHaveLength(1)
  })
})
