# Changelog

All notable changes to this project are documented here. Versions follow [semver](https://semver.org).

## [1.0.0]

### Added

- `defineVyteElement`: registration guard, shadow DOM by default with `shadow: false` opt-out, style / font / global CSS injection
- `useNgReady` + `isNgPending`: wait for AngularJS `{{…}}` interpolation, one load per transition
- Attribute coercers: `boolAttr`, `numberAttr`, `listAttr`, `numberListAttr`, `jsonAttr`
- `useHostEvents`: 5-channel event emitter (element event, window event, window callback, Vue emit, `el.onX(cb)`)
- `apiBaseUrl`, `apiFetch`, `ApiError`
- `createI18n`, `formatDate`, `formatTime`
- `debugLog`, `isDebugEnabled`, `findHost`
