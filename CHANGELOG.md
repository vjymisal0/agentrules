# Changelog

## Unreleased

- Write `engines.node` as `>=18` (was `>=18.0.0`; same range).

## 1.1.3

- Set the npm `author` field to Vijay Misal (https://github.com/vjymisal0).

## 1.1.0

- Added TypeScript declarations for the programmatic API (`detectWorkspace`, `generateMasterTemplate`, `syncFiles`, `checkSync`, `TARGETS`).
- Added an `exports` map.
- Fixed the README import path to `@vjymisal0/agentrules`.
- Fixed the `syncFiles` JSDoc return type: `written` holds `{ key, path }` objects.

## 1.0.0

- Initial release.
