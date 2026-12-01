# vyte-wc-kit

> **Proprietary.** © Vyte, all rights reserved. Not open source and not licensed for any use outside Vyte. See [LICENSE](LICENSE).

Shared helpers for Vyte's **Vue 3.5 web components**, so a component behaves the same whether it is embedded in an AngularJS page or in a plain HTML page. The kit never reads or modifies `window.Vue`.

## Install

```bash
npm i github:saintmac/vyte-wc-kit#v1.0.0
```

`prepare` builds `dist/` on install. Vue `^3.5` is a peer dependency.

## Example

```ts
// src/main.ts
import { defineVyteElement } from 'vyte-wc-kit'
import VyteHello from './VyteHello.ce.vue'

defineVyteElement('vyte-hello', VyteHello)
```

```vue
<!-- src/VyteHello.ce.vue -->
<script setup lang="ts">
import { computed } from 'vue'
import { apiFetch, boolAttr, createI18n, useHostEvents, useNgReady } from 'vyte-wc-kit'

const props = defineProps<{ env?: string; lang?: string; team?: string; compact?: string | boolean }>()

const i18n = createI18n({ en: { hello: 'Hello {team}' }, fr: { hello: 'Bonjour {team}' } })
const { t } = i18n.useI18n(() => props.lang)
const compact = computed(() => boolAttr(props.compact))
const { emit } = useHostEvents('vyte-hello', ['team-loaded'])

const { onReady } = useNgReady(props, ['env', 'team'])
onReady(async () => {
  const team = await apiFetch(`/teams/${props.team}`, { env: props.env })
  emit('team-loaded', { team })
})
</script>

<template>
  <p :class="{ compact }">{{ t('hello', { team: props.team ?? '' }) }}</p>
</template>
```

## API

### `defineVyteElement(tag, component, options?)`

Registers the custom element once (loading the script twice is safe).

| Option         | Default |                                             |
| -------------- | ------- | ------------------------------------------- |
| `shadow`       | `true`  | `false` renders in the light DOM            |
| `styles`       | `[]`    | extra CSS strings                           |
| `fontUrls`     | `[]`    | stylesheet URLs injected once into `<head>` |
| `globalCss`    |         | raw CSS injected once into `<head>`         |
| `configureApp` |         | `(app) => app.use(...)`                     |
| `nonce`        |         | CSP nonce for injected `<style>`            |

In light DOM mode, the root component's styles and `styles` are injected into `<head>`; child-component styles must be passed through `styles`, and nothing scopes them.

Use `shadow: false` only when the component wraps a library that queries `document`, teleports to `<body>`, or must join an outer `<form>`.

### `useNgReady(props, keys?)`

Waits until the listed props are no longer pending (a string containing `{{`, or `NaN`), then calls `onReady` once per change. `isNgPending(value)` is exported too.

```ts
const { ready, onReady } = useNgReady(props, ['env', 'team'])
onReady(() => load())
```

### Attribute coercers

Pending values return the default.

| Helper                         | Example                                                 |
| ------------------------------ | ------------------------------------------------------- |
| `boolAttr(v, default = false)` | `''`, `'true'`, `'1'`, `'yes'`, `'on'` → `true`         |
| `numberAttr(v, default?)`      | `'30'` → `30`                                           |
| `listAttr(v, { separator })`   | `'a, b'` → `['a', 'b']`                                 |
| `numberListAttr(v)`            | `'30,60'` → `[30, 60]`                                  |
| `jsonAttr(v, default)`         | object → as is; JSON string → parsed; invalid → default |

### `useHostEvents(tag, events?)`

```ts
const { emit } = useHostEvents('vyte-slot-picker', ['slot-selected'])
emit('slot-selected', { slot })
```

Each event reaches the host, with the same `detail`, through:

1. a bubbling, composed `CustomEvent('slot-selected')` on the element
2. `CustomEvent('vyte-slot-picker:slot-selected')` on `window`
3. `window.vyteSlotPickerOnSlotSelected(detail)`, if defined
4. Vue emit, when used as a plain Vue component
5. `el.onSlotSelected(cb)`, which returns an unregister function

Use this instead of Vue's `emit` in custom elements (Vue puts the payload in `detail[0]`).

### API, i18n, debug

```ts
await apiFetch('/slots/days', { env, token, query: { team } }) // JSON; throws ApiError(status, body)
apiBaseUrl(env, version?)

const i18n = createI18n({ en: {...}, fr: {...} }, { fallback: 'en' })
const { t, locale } = i18n.useI18n(() => props.lang) // 'fr-FR' → 'fr'
formatDate(date, locale.value, { weekday: 'long' })
formatTime(date, locale.value, { hour12: false })

debugLog(tag, ...args) // only when localStorage.vytedebug === 'true'
```

## Development

```bash
npm ci
npm test
npm run lint
npm run typecheck
npm run build
```

Releases are `vX.Y.Z` tags matching `package.json`, with a `CHANGELOG.md` entry.
