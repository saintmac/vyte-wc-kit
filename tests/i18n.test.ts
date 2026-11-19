import { defineComponent, h, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { createI18n, formatDate, formatTime } from '../src'

const i18n = createI18n({
  en: { hello: 'Hello {name}', only_en: 'English only' },
  fr: { hello: 'Bonjour {name}' },
})

describe('createI18n', () => {
  it('resolves locales', () => {
    expect(i18n.resolveLocale('fr')).toBe('fr')
    expect(i18n.resolveLocale('fr-FR')).toBe('fr')
    expect(i18n.resolveLocale('FR_be')).toBe('fr')
    expect(i18n.resolveLocale('de')).toBe('en')
    expect(i18n.resolveLocale(undefined)).toBe('en')
    expect(i18n.resolveLocale('{{lang}}')).toBe('en')
  })

  it('translates with interpolation and falls back', () => {
    expect(i18n.translate('fr', 'hello', { name: 'Martin' })).toBe('Bonjour Martin')
    expect(i18n.translate('fr', 'only_en')).toBe('English only')
    expect(i18n.translate('fr', 'missing')).toBe('missing')
    expect(i18n.translate('en', 'hello')).toBe('Hello {name}')
  })

  it('useI18n is reactive on lang', async () => {
    const lang = ref('en')
    const Comp = defineComponent({
      setup() {
        const { t } = i18n.useI18n(lang)
        return () => h('p', t('hello', { name: 'A' }))
      },
    })
    const wrapper = mount(Comp)
    expect(wrapper.text()).toBe('Hello A')
    lang.value = 'fr'
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toBe('Bonjour A')
  })

  it('supports a custom fallback', () => {
    const fr = createI18n({ fr: { a: 'b' } }, { fallback: 'fr' })
    expect(fr.translate('en', 'a')).toBe('b')
  })
})

describe('formatDate / formatTime', () => {
  const d = new Date(Date.UTC(2026, 10, 19, 14, 5))
  it('formats with Intl', () => {
    expect(formatDate(d, 'fr', { day: 'numeric', month: 'long', timeZone: 'UTC' })).toBe('19 novembre')
    expect(formatTime(d, 'en', { hour12: false, timeZone: 'UTC' })).toBe('14:05')
    expect(formatTime(d, 'en', { hour12: true, timeZone: 'UTC' })).toMatch(/2:05\s?PM/)
  })
})
