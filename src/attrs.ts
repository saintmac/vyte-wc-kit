import { debugLog } from './debug.js'
import { isNgPending } from './ngReady.js'

/*
 * Attribute coercers. Hosts (AngularJS 1.2 interpolation, plain HTML on client
 * sites) can only set attributes, so every value may arrive as a string.
 * Declare such props as `[String, Boolean, Number, Object, Array]` (or leave
 * the type open) and coerce with these helpers in a `computed`.
 *
 * While a value is still pending (`{{…}}` / NaN) the coercers return the
 * default; use `useNgReady` on the raw props to wait for interpolation.
 */

const TRUE_STRINGS = new Set(['', 'true', '1', 'yes', 'on'])
const FALSE_STRINGS = new Set(['false', '0', 'no', 'off'])

/**
 * Boolean attribute: presence (`""`), `"true"`, `"1"`, `"yes"`, `"on"` → true;
 * `"false"`, `"0"`, `"no"`, `"off"` → false; absent → `defaultValue`.
 * Also accepts the attribute name itself (`hide-header="hide-header"`).
 */
export function boolAttr(value: unknown, defaultValue = false): boolean {
  if (value === undefined || value === null || isNgPending(value)) return defaultValue
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value !== 0
  if (typeof value === 'string') {
    const v = value.trim().toLowerCase()
    if (TRUE_STRINGS.has(v)) return true
    if (FALSE_STRINGS.has(v)) return false
    return true // any other non-empty value: attribute is present
  }
  return Boolean(value)
}

/** Number attribute; invalid, empty or pending → `defaultValue`. */
export function numberAttr(value: unknown, defaultValue: number): number
export function numberAttr(value: unknown, defaultValue?: number): number | undefined
export function numberAttr(value: unknown, defaultValue?: number): number | undefined {
  if (value === undefined || value === null || isNgPending(value)) return defaultValue
  if (typeof value === 'number') return Number.isFinite(value) ? value : defaultValue
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value)
    return Number.isFinite(n) ? n : defaultValue
  }
  return defaultValue
}

export interface ListAttrOptions {
  separator?: string
}

/** `"30,60"` → `["30", "60"]`. Arrays pass through. */
export function listAttr(value: unknown, options: ListAttrOptions = {}): string[] {
  const separator = options.separator ?? ','
  if (Array.isArray(value)) return value.map(String)
  if (typeof value !== 'string' || isNgPending(value)) return []
  return value
    .split(separator)
    .map((s) => s.trim())
    .filter((s) => s !== '')
}

/** `"30,60"` → `[30, 60]`; non-numeric entries are dropped. */
export function numberListAttr(value: unknown, options: ListAttrOptions = {}): number[] {
  if (Array.isArray(value)) return value.map(Number).filter(Number.isFinite)
  return listAttr(value, options).map(Number).filter(Number.isFinite)
}

/**
 * Complex data. Preferred path: the host sets a DOM property (`el.places = [...]`),
 * which arrives as an object and passes through. Fallback for AngularJS / HTML:
 * a JSON string attribute. Never throws; invalid JSON → `defaultValue`.
 */
export function jsonAttr<T>(value: unknown, defaultValue: T): T {
  if (value === undefined || value === null || isNgPending(value)) return defaultValue
  if (typeof value !== 'string') return value as T
  if (value.trim() === '') return defaultValue
  try {
    return JSON.parse(value) as T
  } catch (error) {
    debugLog('vyte-wc-kit', 'jsonAttr: invalid JSON', value, error)
    return defaultValue
  }
}
