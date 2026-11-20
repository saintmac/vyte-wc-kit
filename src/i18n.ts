import { computed, toValue, type ComputedRef, type MaybeRefOrGetter } from 'vue'
import { debugLog } from './debug.js'
import { isNgPending } from './ngReady.js'

export type Messages = Record<string, string>
export type Locales = Record<string, Messages>
export type TranslateParams = Record<string, string | number>

export interface I18nOptions {
  /** locale used when `lang` is unknown or a key is missing (default `en`) */
  fallback?: string
}

export interface UseI18n {
  /** resolved locale, e.g. `fr` for `fr-FR` */
  locale: ComputedRef<string>
  t: (key: string, params?: TranslateParams) => string
}

export interface I18n {
  /** resolve `lang` (`fr-FR`, `FR`, `{{lang}}`, undefined, ...) to a supported locale */
  resolveLocale: (lang: string | null | undefined) => string
  translate: (lang: string | null | undefined, key: string, params?: TranslateParams) => string
  /** reactive translator for a component; pass the `lang` prop as a getter */
  useI18n: (lang: MaybeRefOrGetter<string | null | undefined>) => UseI18n
}

function interpolate(message: string, params?: TranslateParams): string {
  if (!params) return message
  return message.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  )
}

export function createI18n(locales: Locales, options: I18nOptions = {}): I18n {
  const fallback = options.fallback ?? 'en'

  const resolveLocale = (lang: string | null | undefined): string => {
    if (!lang || isNgPending(lang)) return fallback
    const normalized = lang.trim().toLowerCase().replace('_', '-')
    if (locales[normalized]) return normalized
    const base = normalized.split('-')[0]
    if (base && locales[base]) return base
    return fallback
  }

  const translate = (lang: string | null | undefined, key: string, params?: TranslateParams): string => {
    const locale = resolveLocale(lang)
    const message = locales[locale]?.[key] ?? locales[fallback]?.[key]
    if (message === undefined) {
      debugLog('vyte-wc-kit', `i18n: missing key "${key}" for "${locale}"`)
      return key
    }
    return interpolate(message, params)
  }

  const useI18n = (lang: MaybeRefOrGetter<string | null | undefined>): UseI18n => {
    const locale = computed(() => resolveLocale(toValue(lang)))
    return {
      locale,
      t: (key, params) => translate(locale.value, key, params),
    }
  }

  return { resolveLocale, translate, useI18n }
}

type DateInput = Date | string | number

function toDate(value: DateInput): Date {
  return value instanceof Date ? value : new Date(value)
}

/** Locale-aware date, e.g. `formatDate(d, 'fr', { weekday: 'long', day: 'numeric', month: 'long' })` */
export function formatDate(
  value: DateInput,
  lang: string,
  options: Intl.DateTimeFormatOptions = { dateStyle: 'medium' },
): string {
  return new Intl.DateTimeFormat(lang, options).format(toDate(value))
}

/** Locale-aware time; `hour12` forces 12/24h (`timeFormat` props), `timeZone` an IANA zone. */
export function formatTime(
  value: DateInput,
  lang: string,
  options: { hour12?: boolean; timeZone?: string } = {},
): string {
  return new Intl.DateTimeFormat(lang, {
    hour: 'numeric',
    minute: '2-digit',
    hour12: options.hour12,
    timeZone: options.timeZone,
  }).format(toDate(value))
}
