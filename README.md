# vyte-wc-kit

Shared embedding kit for Vyte **Vue 3.5 web components**. It makes a component work the same way:

- inside **vyte-app** (AngularJS 1.2, embedded through `<vue-webcomponent component="…">`), and
- on **client websites** (plain `<script>` + custom element tag).

It replaces the helpers that were copied by hand into each Vue 2 web component (`NgProps.js`, `env` → API URL, event fan-out, `vue-translate-plugin`, `debugLog`).

The kit never reads or modifies `window.Vue`. vyte-app loads Vue 2.5 globally, and each component bundles its own Vue 3.

## Install

This is a private git dependency, pinned to a release tag:

```bash
npm i github:saintmac/vyte-wc-kit#v1.0.0
```

```json
"dependencies": { "vyte-wc-kit": "github:saintmac/vyte-wc-kit#v1.0.0" }
```

npm clones the repo and runs `prepare`, which builds `dist/`. Vue `^3.5` is a peer dependency.

Access to the private repo:

| Where          | How                                                                                                                                                                                                                 |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Local          | SSH key or `gh auth login` with access to `saintmac/vyte-wc-kit`                                                                                                                                                    |
| Docker         | pass a read token as `GITHUB_TOKEN`; the container rewrites git URLs to HTTPS (see vyte-wc-template's `docker-compose.yml`)                                                                                         |
| GitHub Actions | repo secret `VYTE_WC_KIT_TOKEN` (fine-grained token, _Contents: read_ on this repo), then `git config --global url."https://x-access-token:${TOKEN}@github.com/".insteadOf "ssh://git@github.com/"` before `npm ci` |

## Minimal component

```ts
// src/main.ts
import { defineVyteElement } from 'vyte-wc-kit'
import VyteHello from './VyteHello.ce.vue'

defineVyteElement('vyte-hello', VyteHello, {
  shadow: true, // default
  fontUrls: ['https://fonts.googleapis.com/css?family=Assistant:400,600&display=swap'],
})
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

Wraps Vue's `defineCustomElement` and registers the tag once. If the script is loaded twice, the existing constructor is returned.

| Option         | Default |                                                                                           |
| -------------- | ------- | ----------------------------------------------------------------------------------------- |
| `shadow`       | `true`  | `false` renders in the light DOM (`shadowRoot: false`)                                    |
| `styles`       | `[]`    | extra CSS strings, e.g. `import css from './x.css?inline'`                                |
| `fontUrls`     | `[]`    | stylesheet URLs injected once into `<head>`. Fonts can't be declared inside a shadow root |
| `globalCss`    |         | raw CSS injected once into `<head>` (`@font-face`, `:root` tokens)                        |
| `configureApp` |         | `(app) => app.use(...)`                                                                   |
| `nonce`        |         | CSP nonce for injected `<style>`                                                          |

In shadow mode, styles from `.ce.vue` files (the root and its children) and `styles` go into the shadow root. In light mode, Vue doesn't inject styles, so the kit puts the root component's styles and `styles` into one `<style data-vyte-wc="<tag>">` in `<head>`. In light mode, child-component styles must be passed through `styles`, and you should prefix your classes because nothing scopes them.

### `useNgReady(props, keys?)`

This is the port of `NgProps.invalidProps()`. A value is _pending_ while it is a string containing `{{` (not yet interpolated by AngularJS) or a `NaN` number.

```ts
const { ready, onReady } = useNgReady(props, ['env', 'team'])
onReady(() => load()) // once all keys are valid, then on every change
```

Changes made in the same tick are batched, so the `{{x}}` → value transition triggers **exactly one** call. `isNgPending(value)` is exported too.

### Attribute coercers

Hosts can only set attributes (strings). Declare such props loosely, e.g. `String` / `[String, Boolean]`, and coerce them in a `computed`. Pending values return the default.

| Helper                         | Example                                                                                      |
| ------------------------------ | -------------------------------------------------------------------------------------------- |
| `boolAttr(v, default = false)` | `''`, `'true'`, `'1'`, `'yes'`, `'on'` → `true`; `'false'`, `'0'`, `'no'`, `'off'` → `false` |
| `numberAttr(v, default?)`      | `'30'` → `30`, invalid → default                                                             |
| `listAttr(v, { separator })`   | `'a, b'` → `['a', 'b']`                                                                      |
| `numberListAttr(v)`            | `'30,60'` → `[30, 60]`                                                                       |
| `jsonAttr(v, default)`         | object (set as DOM property) → as is; JSON string → parsed; invalid → default                |

**Properties vs attributes:** for complex data, prefer setting a DOM property from JS (`el.places = [...]`). Vue custom elements expose every prop as a property. JSON attributes are the fallback for AngularJS and plain HTML.

### `useHostEvents(tag, events?)`

```ts
const { emit } = useHostEvents('vyte-slot-picker', ['slot-selected'])
emit('slot-selected', { slot })
```

Each event reaches the host through **5 channels**, all with the same `detail` object:

1. `CustomEvent('slot-selected', { detail, bubbles: true, composed: true })` on the element. This is what vyte-app's `jslisteners` listens to, and it crosses the shadow boundary.
2. `window` → `CustomEvent('vyte-slot-picker:slot-selected', { detail })`
3. `window.vyteSlotPickerOnSlotSelected(detail)`, if defined
4. Vue emit, only when the component is used as a plain Vue component, without a host element
5. `el.onSlotSelected(cb)`, which registers a callback and returns an unregister function. Methods are installed on mount for the names listed in `events`.

Names are normalized to kebab-case. A throwing listener is logged and doesn't stop the other channels. It works from child components too. Use `emit` from the kit rather than Vue's `emit` in custom elements: Vue's custom element emit puts the payload in `detail[0]`.

### API helpers

```ts
apiBaseUrl('prod') // https://api.vyte.in
apiBaseUrl('dev', 'v2') // https://api-dev.vyte.in/v2
await apiFetch('/slots/days', { env, token, query: { team } }) // JSON; throws ApiError(status, body)
```

### i18n

```ts
const i18n = createI18n({ en: {...}, fr: {...} }, { fallback: 'en' })
const { t, locale } = i18n.useI18n(() => props.lang) // 'fr-FR' → 'fr', unknown → fallback
t('hello', { name: 'Martin' })                        // 'Bonjour Martin'
formatDate(date, locale.value, { weekday: 'long' })   // Intl, replaces moment locales
formatTime(date, locale.value, { hour12: false, timeZone: 'Europe/Paris' })
```

A missing key falls back to the fallback locale, then to the key itself, logged via `debugLog`.

### `debugLog(tag, ...args)`

Logs only when `localStorage.vytedebug === 'true'`, and survives blocked storage.

## Shadow DOM or light DOM?

Shadow DOM is the default. It isolates the component from client-site CSS and stops its CSS from leaking out. Design-system tokens still pass through as CSS custom properties; use `vyte-design-system`'s `*.host.css`.

Use `shadow: false` when the component:

- wraps a library that looks things up in `document` (Google Maps, some date pickers);
- teleports popovers or modals to `<body>`;
- must take part in an outer `<form>` or browser autofill.

## Development

```bash
npm ci
npm test          # vitest (jsdom)
npm run lint      # eslint + typescript-eslint
npm run typecheck
npm run build     # tsc → dist/
```

## Releasing

1. Update `version` in `package.json` and add a `## [x.y.z]` section to `CHANGELOG.md`.
2. Merge to `master`, then `git tag vX.Y.Z && git push origin vX.Y.Z`.
3. `release.yml` runs CI, checks the tag matches `package.json`, and creates a GitHub release from the changelog.

Semver: breaking changes only in major versions. Consumers pin `#vX.Y.Z`, and Renovate opens bump PRs.
