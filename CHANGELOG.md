# Changelog

## 1.1.4

- Write `engines.node` as `>=18` (was `>=18.0.0`; same range).
- LICENSE and README name Vijay Misal as the copyright holder.
- CI tests Node 18, 20, 22 and 24.

## 1.1.3

- Set the npm `author` field to Vijay Misal (https://github.com/vjymisal0).

## 1.1.0

- Added TypeScript declarations for the programmatic API (`detectWorkspace`, `generateMasterTemplate`, `syncFiles`, `checkSync`, `TARGETS`).
- Added an `exports` map.
- Fixed the README import path to `@vjymisal0/agentrules`.
- Fixed the `syncFiles` JSDoc return type: `written` holds `{ key, path }` objects.

## 1.0.0

- Initial release.
