# Changelog

## 1.2.0

Checks are stricter in this version. Commands with a mistyped target, command or option used to exit with code 0 and now exit with code 1.

- `check --targets=claud` reported that everything was in sync, because unknown target names were ignored. Unknown and empty target lists are now errors. `checkSync` reports an unknown key as a difference.
- `agentrules --check`, which the README named, printed the help text and exited with code 0. It now runs the check. `sync --check` checks and writes nothing.
- Unknown commands, unknown options and extra arguments are now errors.
- `--targets claude`, with a space, was ignored and wrote every file. It now works like `--targets=claude`.
- `sync --help` wrote files. It now shows the help text.
- `check` reported drift for every file when Git had checked the repository out with Windows line endings. Line endings are now ignored.
- Printed commands say `npx @vjymisal0/agentrules`. `npx agentrules` fails unless the package is installed, because no npm package has that name.
- The rules that `init` writes now name working commands for Go, Rust, Python and Bun projects. Before, a Go project got `go run build`. Build and lint scripts that `package.json` does not have are marked "(configure if needed)", and the repository link is correct.
- File system errors print one line instead of a stack trace.
- The README warns that `init` and `sync` replace existing rule files, and no longer claims support for custom agent frameworks.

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
