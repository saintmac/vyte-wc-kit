# vyte-wc-kit

Shared TypeScript library for Vyte Vue 3.5 web components. Public repo but proprietary (see LICENSE): never add an open-source licence. Consumed as a git dependency pinned to a tag (`github:saintmac/vyte-wc-kit#vX.Y.Z`); `prepare` builds `dist/` with `tsc`.

## Layout

- `src/defineVyteElement.ts`: registration, shadow / light DOM, `<head>` style + font injection
- `src/ngReady.ts`: `{{…}}` / NaN guard (port of the Vue 2 `NgProps` mixin)
- `src/attrs.ts`: attribute coercers
- `src/hostEvents.ts`, `src/host.ts`: 5-channel events; `findHost` walks up to the custom element root (Vue only sets `instance.ce` on the root)
- `src/api.ts`, `src/i18n.ts`, `src/debug.ts`, `src/strings.ts`
- `tests/`: Vitest + jsdom, one file per module

## Rules

- Never read or modify `window.Vue` (vyte-app loads Vue 2.5 globally).
- Vue is a peer dependency; no runtime dependencies.
- Relative imports use the `.js` extension (ESM output from `tsc`).
- Don't use Vue's own `emit` for host events inside custom elements: it dispatches `detail` as an array. Use `useHostEvents`.
- Vue doesn't inject styles when `shadowRoot: false`; the kit injects them into `<head>`.
- Any API change: update README, CHANGELOG and tests. Breaking change = major version.

## Commands

`npm test`, `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm run build`.

Work on feature branches with PRs into `master`. Releases are tags `vX.Y.Z` matching `package.json`.
