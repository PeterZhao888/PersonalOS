# Public template privacy audit

Reviewed 2026-12-01 on Windows x64. Scope includes the source template, documentation, fixtures, dependency locks, migrations, bundled media, and showcase images. [File inventory](file-inventory.txt)

## Template contents

| Area | Audit result |
| --- | --- |
| Source and history | Copied from a file allowlist into a new directory. No old repository metadata or commits. The project brief uses generic examples. |
| Personal storage | Personal and market databases, WAL and SHM files, imported documents, managed attachments, backups, AI context exports, and WebView2 user data were excluded. |
| Identifiers and credentials | Source, docs, configuration, and text assets were checked for private paths, original storage targets, and common credential formats. A local comparison with selected private record values returned no matches. The comparison records contain no values from the source data. |
| Dependencies and geography | npm and Cargo lock files and numbered SQL migrations are included. Build caches, binaries, logs, and test output directories were excluded. The bundled globe assets were regenerated in scratch storage and matched the seven distributed files by SHA-256. |
| Published images | The four 1440 × 1040 captures show a fresh Windows WebView2 test session populated with fictional people, records, and documents. The captures display a fictional-data label and the app's offline market state. |
| Original installation | Consistent read-only SQLite snapshots were encrypted with Windows CurrentUser DPAPI and stored outside this template. Both original databases matched their preflight logical SHA-256 digests. The original shortcut and its executable matched their SHA-256 digests. |

## Verification

| Check | Result |
| --- | --- |
| `npm ci` with an offline cache | Passed with the existing dependency lock |
| `npm run check`, `npm test`, `npm run build` | Passed. 11 unit tests. Vite reported a size advisory for the globe chunk. |
| `npm run test:e2e` | 6 passed. Edge checks covered navigation, the three-column layout, independent World & Markets scrolling, 3D controls, reduced motion, the WebGL fallback, and empty quote states. |
| `cargo test --locked --manifest-path src-tauri/Cargo.toml` | 16 passed. The live HTTPS provider test was skipped. |
| Windows standalone release build | Passed with Tauri, the locked Rust graph, and MSVC. |
| Native Windows smoke scripts | Passed using fresh data and WebView2 directories. First launch migrated all 19 personal tables with zero rows and created a separate market database with its public instrument catalogue and zero quotes and history. Fixture tests exercised the workspace, AI Memory import, context preview and export, Knowledge attachments, Projects, Goals, ZIP restore, and reopen persistence. |
| Credential isolation | The default template has its own Windows Credential Manager target. Native isolated tests exercised save, status and removal in memory and used no Windows credential APIs. |

Provider payloads and refresh behavior were covered with fixtures and offline checks. Live availability and installer execution were outside this run. The following documents cover provider terms, dataset credits, and license notices. [Market providers](market-data-providers.md) · [Asset licenses](asset-licenses.md) · [Dependency licenses](dependency-licenses.md)

## Standalone Windows x64 release candidate

Verified locally on 2026-12-01. The candidate was built from a clean archive of public source commit `719d8ca` using the npm and Cargo locks, Node.js 24.14.1, Rust 1.93.0, and MSVC. The Tauri build used `--no-bundle` and targeted `x86_64-pc-windows-msvc`. The build reused offline tooling and dependency caches. The application code and bundled assets came from the public template.

| Release property | Verified value |
| --- | --- |
| File | `PersonalOS-Windows-x64.exe` |
| Size | 16,681,472 bytes |
| SHA-256 | `b57f3e6d352cbd66e00fe0ec3272f2cb39810677adf803b2c1ac07bbe6bd6317` |
| Format and signature | Standalone Windows x64 GUI executable, unsigned |

| Release check | Result |
| --- | --- |
| Binary and assets | The executable and production assets were screened for private application paths, recognized credential patterns, test-record values, and embedded SQLite file headers. The scan returned zero matches. All 44 packaged non-HTML assets matched the clean build files by SHA-256 when read through the running app's local protocol. |
| First launch | The executable opened with fresh SQLite and WebView2 directories and an offline market proxy. All 19 personal tables in schema version 3 contained zero rows. The separate market database had nine public instrument entries and zero cached quotes or history. Both databases passed SQLite integrity and foreign key checks. |
| Credentials | The isolated launch selected the app's in-memory credential store. The Gold API status started unconfigured, changed after entering a disposable test key, and returned to unconfigured after process exit and relaunch. The key was absent from the SQLite files checked after exit. This run used synthetic records and a disposable key. |
| Browser and Rust checks | TypeScript checking, 11 JavaScript unit tests, the Vite production build, and six Edge end-to-end tests passed. Rust ran 16 passing tests and skipped the one live HTTPS test. Vite emitted its existing globe chunk-size advisory. |
| Native smoke checks | Both desktop smoke suites passed against the release executable with fresh profiles. They covered personal records and globe interactions, memory import and context export, local attachments, backup creation and restore, and data persistence across app restarts. |
| Showcase screenshots | The READMEs reuse the four original WebView2 captures and add a Places capture from the release executable. All five use visibly labeled fictional data and were reviewed for personal content, local paths, and PNG text, Exif, and time metadata. |
