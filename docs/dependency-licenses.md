# Dependency licenses

The [MIT license](../LICENSE) covers original PersonalOS code. Dependencies and media retain their upstream licenses. Use the lock files to identify the packages in this template. [Bundled assets and attribution](asset-licenses.md)

The npm inventory covers 217 lock entries including build tools and optional packages. The Rust inventory covers the 257 registry packages resolved by Cargo metadata for Windows x64. Another 164 Rust lock entries fall outside that resolution. The template is tested on Windows x64. Desktop distributions for other targets need their own dependency review.

Verbatim upstream files found in Windows Rust packages and installed npm runtime packages are collected in [third-party notices](../public/licenses/THIRD-PARTY-NOTICES.txt). The Vite build ships the notices with the app. The inventory is based on dependency manifests and the Windows feature graph. It includes development dependencies and packages that the final bundler may omit. npm and Cargo downloads also include their original license files where supplied by their publishers.

The Rust wrapper and `libsqlite3-sys` declarations apply to Rust code. The bundled SQLite engine is in the public domain. The bundled libcurl C source has its own curl license, and zlib has its own license. The notices reproduce the supplied curl and zlib terms. Microsoft Edge WebView2 is installed separately and distributed under Microsoft's terms. [SQLite copyright](https://sqlite.org/copyright.html) · [curl license](https://curl.se/docs/copyright.html) · [WebView2 distribution](https://learn.microsoft.com/microsoft-edge/webview2/concepts/distribution)

## npm lock inventory

| Package path relative to `node_modules` | Version | Declared license | Role |
| --- | --- | --- | --- |
| `@dimforge/rapier3d-compat` | 0.12.0 | Apache-2.0 | Development |
| `@fontsource-variable/inter` | 5.3.0 | OFL-1.1 | Runtime graph |
| `@fontsource-variable/jetbrains-mono` | 5.3.0 | OFL-1.1 | Runtime graph |
| `@jridgewell/gen-mapping` | 0.3.13 | MIT | Development |
| `@jridgewell/remapping` | 2.3.5 | MIT | Development |
| `@jridgewell/resolve-uri` | 3.1.3 | MIT | Development |
| `@jridgewell/sourcemap-codec` | 1.6.0 | MIT | Development |
| `@jridgewell/trace-mapping` | 0.3.31 | MIT | Development |
| `@oxc-project/types` | 0.160.0 | MIT | Development |
| `@playwright/test` | 1.65.1 | Apache-2.0 | Development |
| `@rolldown/binding-android-arm-eabi` | 1.3.4 | MIT | Development |
| `@rolldown/binding-android-arm64` | 1.3.4 | MIT | Development |
| `@rolldown/binding-darwin-arm64` | 1.3.4 | MIT | Development |
| `@rolldown/binding-darwin-x64` | 1.3.4 | MIT | Development |
| `@rolldown/binding-freebsd-x64` | 1.3.4 | MIT | Development |
| `@rolldown/binding-linux-arm-gnueabihf` | 1.3.4 | MIT | Development |
| `@rolldown/binding-linux-arm64-gnu` | 1.3.4 | MIT | Development |
| `@rolldown/binding-linux-arm64-musl` | 1.3.4 | MIT | Development |
| `@rolldown/binding-linux-ppc64-gnu` | 1.3.4 | MIT | Development |
| `@rolldown/binding-linux-s390x-gnu` | 1.3.4 | MIT | Development |
| `@rolldown/binding-linux-x64-gnu` | 1.3.4 | MIT | Development |
| `@rolldown/binding-linux-x64-musl` | 1.3.4 | MIT | Development |
| `@rolldown/binding-openharmony-arm64` | 1.3.4 | MIT | Development |
| `@rolldown/binding-wasm32-wasi` | 1.3.4 | MIT | Development |
| `@rolldown/binding-win32-arm64-msvc` | 1.3.4 | MIT | Development |
| `@rolldown/binding-win32-x64-msvc` | 1.3.4 | MIT | Development |
| `@rolldown/pluginutils` | 1.1.1 | MIT | Development |
| `@tailwindcss/node` | 4.3.5 | MIT | Development |
| `@tailwindcss/oxide` | 4.3.5 | MIT | Development |
| `@tailwindcss/oxide-android-arm64` | 4.3.5 | MIT | Development |
| `@tailwindcss/oxide-darwin-arm64` | 4.3.5 | MIT | Development |
| `@tailwindcss/oxide-darwin-x64` | 4.3.5 | MIT | Development |
| `@tailwindcss/oxide-freebsd-x64` | 4.3.5 | MIT | Development |
| `@tailwindcss/oxide-linux-arm-gnueabihf` | 4.3.5 | MIT | Development |
| `@tailwindcss/oxide-linux-arm64-gnu` | 4.3.5 | MIT | Development |
| `@tailwindcss/oxide-linux-arm64-musl` | 4.3.5 | MIT | Development |
| `@tailwindcss/oxide-linux-x64-gnu` | 4.3.5 | MIT | Development |
| `@tailwindcss/oxide-linux-x64-musl` | 4.3.5 | MIT | Development |
| `@tailwindcss/oxide-wasm32-wasi` | 4.3.5 | MIT | Development |
| `@tailwindcss/oxide-wasm32-wasi/node_modules/@emnapi/core` | 1.11.3 | MIT | Development |
| `@tailwindcss/oxide-wasm32-wasi/node_modules/@emnapi/runtime` | 1.11.3 | MIT | Development |
| `@tailwindcss/oxide-wasm32-wasi/node_modules/@emnapi/wasi-threads` | 1.2.3 | MIT | Development |
| `@tailwindcss/oxide-wasm32-wasi/node_modules/@napi-rs/wasm-runtime` | 1.2.2 | MIT | Development |
| `@tailwindcss/oxide-wasm32-wasi/node_modules/@tybys/wasm-util` | 0.10.3 | MIT | Development |
| `@tailwindcss/oxide-wasm32-wasi/node_modules/tslib` | 2.8.1 | 0BSD | Development |
| `@tailwindcss/oxide-win32-arm64-msvc` | 4.3.5 | MIT | Development |
| `@tailwindcss/oxide-win32-x64-msvc` | 4.3.5 | MIT | Development |
| `@tailwindcss/vite` | 4.3.5 | MIT | Development |
| `@tauri-apps/api` | 2.13.0 | Apache-2.0 OR MIT | Runtime graph |
| `@tauri-apps/cli` | 2.13.0 | Apache-2.0 OR MIT | Development |
| `@tauri-apps/cli-darwin-arm64` | 2.13.0 | Apache-2.0 OR MIT | Development |
| `@tauri-apps/cli-darwin-x64` | 2.13.0 | Apache-2.0 OR MIT | Development |
| `@tauri-apps/cli-linux-arm-gnueabihf` | 2.13.0 | Apache-2.0 OR MIT | Development |
| `@tauri-apps/cli-linux-arm64-gnu` | 2.13.0 | Apache-2.0 OR MIT | Development |
| `@tauri-apps/cli-linux-arm64-musl` | 2.13.0 | Apache-2.0 OR MIT | Development |
| `@tauri-apps/cli-linux-riscv64-gnu` | 2.13.0 | Apache-2.0 OR MIT | Development |
| `@tauri-apps/cli-linux-x64-gnu` | 2.13.0 | Apache-2.0 OR MIT | Development |
| `@tauri-apps/cli-linux-x64-musl` | 2.13.0 | Apache-2.0 OR MIT | Development |
| `@tauri-apps/cli-win32-arm64-msvc` | 2.13.0 | Apache-2.0 OR MIT | Development |
| `@tauri-apps/cli-win32-ia32-msvc` | 2.13.0 | Apache-2.0 OR MIT | Development |
| `@tauri-apps/cli-win32-x64-msvc` | 2.13.0 | Apache-2.0 OR MIT | Development |
| `@tweenjs/tween.js` | 23.1.3 | MIT | Development |
| `@types/chai` | 5.2.3 | MIT | Development |
| `@types/debug` | 4.1.13 | MIT | Runtime graph |
| `@types/deep-eql` | 4.0.2 | MIT | Development |
| `@types/estree` | 1.0.11 | MIT | Runtime graph |
| `@types/estree-jsx` | 1.0.5 | MIT | Runtime graph |
| `@types/hast` | 3.0.5 | MIT | Runtime graph |
| `@types/mdast` | 4.0.4 | MIT | Runtime graph |
| `@types/ms` | 2.1.0 | MIT | Runtime graph |
| `@types/node` | 24.10.1 | MIT | Development |
| `@types/react` | 19.3.3 | MIT | Runtime graph |
| `@types/react-dom` | 19.3.0 | MIT | Development |
| `@types/stats.js` | 0.17.4 | MIT | Development |
| `@types/three` | 0.187.0 | MIT | Development |
| `@types/unist` | 3.0.3 | MIT | Runtime graph |
| `@types/webxr` | 0.5.24 | MIT | Development |
| `@ungap/structured-clone` | 1.4.0 | ISC | Runtime graph |
| `@vitejs/plugin-react` | 6.3.0 | MIT | Development |
| `@vitest/mocker` | 5.1.2 | MIT | Development |
| `@vitest/spy` | 5.1.2 | MIT | Development |
| `assertion-error` | 2.0.1 | MIT | Development |
| `bail` | 2.0.2 | MIT | Runtime graph |
| `ccount` | 2.0.1 | MIT | Runtime graph |
| `chai` | 6.3.0 | MIT | Development |
| `character-entities` | 2.0.2 | MIT | Runtime graph |
| `character-entities-html4` | 2.1.0 | MIT | Runtime graph |
| `character-entities-legacy` | 3.0.0 | MIT | Runtime graph |
| `character-reference-invalid` | 2.0.1 | MIT | Runtime graph |
| `comma-separated-tokens` | 2.0.3 | MIT | Runtime graph |
| `csstype` | 3.2.4 | MIT | Runtime graph |
| `debug` | 4.4.3 | MIT | Runtime graph |
| `decode-named-character-reference` | 1.3.0 | MIT | Runtime graph |
| `dequal` | 2.0.3 | MIT | Runtime graph |
| `detect-libc` | 2.1.2 | Apache-2.0 | Development |
| `devlop` | 1.1.0 | MIT | Runtime graph |
| `echarts` | 6.1.0 | Apache-2.0 | Runtime graph |
| `enhanced-resolve` | 5.27.0 | MIT | Development |
| `es-module-lexer` | 2.3.2 | MIT | Development |
| `estree-util-is-identifier-name` | 3.0.0 | MIT | Runtime graph |
| `estree-walker` | 3.0.3 | MIT | Development |
| `expect-type` | 1.4.0 | Apache-2.0 | Development |
| `extend` | 3.0.2 | MIT | Runtime graph |
| `fdir` | 6.5.0 | MIT | Development |
| `fflate` | 0.8.3 | MIT | Development |
| `framer-motion` | 12.43.0 | MIT | Runtime graph |
| `framer-motion/node_modules/tslib` | 2.9.1 | 0BSD | Runtime graph |
| `fsevents` | 2.3.3 | MIT | Development |
| `graceful-fs` | 4.2.12 | BlueOak-1.0.0 | Development |
| `hast-util-to-jsx-runtime` | 2.3.7 | MIT | Runtime graph |
| `hast-util-whitespace` | 3.0.0 | MIT | Runtime graph |
| `html-url-attributes` | 3.0.1 | MIT | Runtime graph |
| `inline-style-parser` | 0.2.9 | MIT | Runtime graph |
| `is-alphabetical` | 2.0.1 | MIT | Runtime graph |
| `is-alphanumerical` | 2.0.1 | MIT | Runtime graph |
| `is-decimal` | 2.0.1 | MIT | Runtime graph |
| `is-hexadecimal` | 2.0.1 | MIT | Runtime graph |
| `is-plain-obj` | 4.1.0 | MIT | Runtime graph |
| `jiti` | 2.7.0 | MIT | Development |
| `lightningcss` | 1.33.0 | MPL-2.0 | Development |
| `lightningcss-android-arm64` | 1.33.0 | MPL-2.0 | Development |
| `lightningcss-darwin-arm64` | 1.33.0 | MPL-2.0 | Development |
| `lightningcss-darwin-x64` | 1.33.0 | MPL-2.0 | Development |
| `lightningcss-freebsd-x64` | 1.33.0 | MPL-2.0 | Development |
| `lightningcss-linux-arm-gnueabihf` | 1.33.0 | MPL-2.0 | Development |
| `lightningcss-linux-arm64-gnu` | 1.33.0 | MPL-2.0 | Development |
| `lightningcss-linux-arm64-musl` | 1.33.0 | MPL-2.0 | Development |
| `lightningcss-linux-x64-gnu` | 1.33.0 | MPL-2.0 | Development |
| `lightningcss-linux-x64-musl` | 1.33.0 | MPL-2.0 | Development |
| `lightningcss-win32-arm64-msvc` | 1.33.0 | MPL-2.0 | Development |
| `lightningcss-win32-x64-msvc` | 1.33.0 | MPL-2.0 | Development |
| `longest-streak` | 3.1.0 | MIT | Runtime graph |
| `lucide-react` | 0.577.0 | ISC | Runtime graph |
| `magic-string` | 1.4.5 | MIT | Development |
| `mdast-util-from-markdown` | 2.1.0 | MIT | Runtime graph |
| `mdast-util-mdx-expression` | 2.0.1 | MIT | Runtime graph |
| `mdast-util-mdx-jsx` | 3.2.2 | MIT | Runtime graph |
| `mdast-util-mdxjs-esm` | 2.0.1 | MIT | Runtime graph |
| `mdast-util-phrasing` | 4.1.0 | MIT | Runtime graph |
| `mdast-util-to-hast` | 13.2.2 | MIT | Runtime graph |
| `mdast-util-to-markdown` | 2.2.5 | MIT | Runtime graph |
| `mdast-util-to-string` | 4.0.0 | MIT | Runtime graph |
| `meshoptimizer` | 1.1.1 | MIT | Development |
| `micromark` | 4.0.3 | MIT | Runtime graph |
| `micromark-core-commonmark` | 2.0.4 | MIT | Runtime graph |
| `micromark-factory-destination` | 2.0.1 | MIT | Runtime graph |
| `micromark-factory-label` | 2.0.1 | MIT | Runtime graph |
| `micromark-factory-space` | 2.1.0 | MIT | Runtime graph |
| `micromark-factory-title` | 2.0.1 | MIT | Runtime graph |
| `micromark-factory-whitespace` | 2.0.1 | MIT | Runtime graph |
| `micromark-util-character` | 2.1.1 | MIT | Runtime graph |
| `micromark-util-chunked` | 2.0.1 | MIT | Runtime graph |
| `micromark-util-classify-character` | 2.0.1 | MIT | Runtime graph |
| `micromark-util-combine-extensions` | 2.0.1 | MIT | Runtime graph |
| `micromark-util-decode-numeric-character-reference` | 2.0.2 | MIT | Runtime graph |
| `micromark-util-decode-string` | 2.0.1 | MIT | Runtime graph |
| `micromark-util-edit-map` | 1.0.0 | MIT | Runtime graph |
| `micromark-util-encode` | 2.0.1 | MIT | Runtime graph |
| `micromark-util-html-tag-name` | 2.0.1 | MIT | Runtime graph |
| `micromark-util-normalize-identifier` | 2.0.1 | MIT | Runtime graph |
| `micromark-util-resolve-all` | 2.0.1 | MIT | Runtime graph |
| `micromark-util-sanitize-uri` | 2.0.1 | MIT | Runtime graph |
| `micromark-util-subtokenize` | 2.1.0 | MIT | Runtime graph |
| `micromark-util-symbol` | 2.0.1 | MIT | Runtime graph |
| `micromark-util-types` | 2.0.3 | MIT | Runtime graph |
| `motion` | 12.23.24 | MIT | Runtime graph |
| `motion-dom` | 12.43.0 | MIT | Runtime graph |
| `motion-utils` | 12.39.0 | MIT | Runtime graph |
| `motion/node_modules/tslib` | 2.9.1 | 0BSD | Runtime graph |
| `ms` | 2.1.3 | MIT | Runtime graph |
| `nanoid` | 3.3.20 | MIT | Development |
| `napi-windows-process-start-time` | 0.1.0 | MIT | Development |
| `obug` | 3.0.0 | MIT | Development |
| `parse-entities` | 4.0.2 | MIT | Runtime graph |
| `parse-entities/node_modules/@types/unist` | 2.0.11 | MIT | Runtime graph |
| `picocolors` | 1.1.1 | ISC | Development |
| `picomatch` | 4.0.7 | MIT | Development |
| `playwright` | 1.65.1 | Apache-2.0 | Development |
| `playwright-core` | 1.65.1 | Apache-2.0 | Development |
| `postcss` | 8.5.34 | MIT | Development |
| `property-information` | 7.2.0 | MIT | Runtime graph |
| `react` | 19.3.1 | MIT | Runtime graph |
| `react-dom` | 19.3.1 | MIT | Runtime graph |
| `react-markdown` | 10.1.0 | MIT | Runtime graph |
| `remark-parse` | 11.0.0 | MIT | Runtime graph |
| `remark-rehype` | 11.1.2 | MIT | Runtime graph |
| `rolldown` | 1.3.4 | MIT | Development |
| `scheduler` | 0.28.0 | MIT | Runtime graph |
| `source-map-js` | 1.2.4 | BSD-3-Clause | Development |
| `space-separated-tokens` | 2.0.2 | MIT | Runtime graph |
| `std-env` | 4.3.0 | MIT | Development |
| `stringify-entities` | 4.0.5 | MIT | Runtime graph |
| `style-to-object` | 2.0.2 | MIT | Runtime graph |
| `tailwindcss` | 4.3.5 | MIT | Development |
| `tapable` | 2.3.4 | MIT | Development |
| `three` | 0.187.0 | MIT | Runtime graph |
| `tinybench` | 6.2.5 | MIT | Development |
| `tinyexec` | 1.4.0 | MIT | Development |
| `tinyglobby` | 0.2.17 | MIT | Development |
| `trim-lines` | 3.0.1 | MIT | Runtime graph |
| `trough` | 2.2.0 | MIT | Runtime graph |
| `tslib` | 2.3.0 | 0BSD | Runtime graph |
| `typescript` | 5.9.3 | Apache-2.0 | Development |
| `undici-types` | 7.16.0 | MIT | Development |
| `unified` | 11.0.5 | MIT | Runtime graph |
| `unist-util-is` | 6.0.1 | MIT | Runtime graph |
| `unist-util-position` | 5.0.0 | MIT | Runtime graph |
| `unist-util-stringify-position` | 4.0.0 | MIT | Runtime graph |
| `unist-util-visit` | 5.2.0 | MIT | Runtime graph |
| `unist-util-visit-parents` | 6.1.0 | MIT | Runtime graph |
| `vfile` | 6.0.3 | MIT | Runtime graph |
| `vfile-message` | 4.0.4 | MIT | Runtime graph |
| `vite` | 8.4.0 | MIT | Development |
| `vitest` | 5.1.2 | MIT | Development |
| `why-is-node-running` | 3.2.1 | MIT | Development |
| `zrender` | 6.1.0 | BSD-3-Clause | Runtime graph |
| `zwitch` | 2.0.4 | MIT | Runtime graph |

## Rust Windows x64 inventory

| Crate | Version | Declared license |
| --- | --- | --- |
| [adler2](https://crates.io/crates/adler2/2.0.1) | 2.0.1 | 0BSD OR MIT OR Apache-2.0 |
| [aho-corasick](https://crates.io/crates/aho-corasick/1.1.5) | 1.1.5 | Unlicense OR MIT |
| [alloc-no-stdlib](https://crates.io/crates/alloc-no-stdlib/3.0.0) | 3.0.0 | BSD-3-Clause |
| [alloc-stdlib](https://crates.io/crates/alloc-stdlib/0.3.0) | 0.3.0 | BSD-3-Clause |
| [anyhow](https://crates.io/crates/anyhow/1.0.105) | 1.0.105 | MIT OR Apache-2.0 |
| [autocfg](https://crates.io/crates/autocfg/1.5.1) | 1.5.1 | Apache-2.0 OR MIT |
| [base64](https://crates.io/crates/base64/0.23.1) | 0.23.1 | MIT OR Apache-2.0 |
| [bit-set](https://crates.io/crates/bit-set/0.11.1) | 0.11.1 | Apache-2.0 OR MIT |
| [bit-vec](https://crates.io/crates/bit-vec/0.10.2) | 0.10.2 | Apache-2.0 OR MIT |
| [bitflags](https://crates.io/crates/bitflags/2.13.2) | 2.13.2 | MIT OR Apache-2.0 |
| [block-buffer](https://crates.io/crates/block-buffer/0.12.1) | 0.12.1 | MIT OR Apache-2.0 |
| [brotli](https://crates.io/crates/brotli/9.1.3) | 9.1.3 | BSD-3-Clause AND MIT |
| [brotli-decompressor](https://crates.io/crates/brotli-decompressor/6.4.0) | 6.4.0 | BSD-3-Clause/MIT |
| [bs58](https://crates.io/crates/bs58/0.5.1) | 0.5.1 | MIT/Apache-2.0 |
| [byteorder](https://crates.io/crates/byteorder/1.5.0) | 1.5.0 | Unlicense OR MIT |
| [bytes](https://crates.io/crates/bytes/1.12.2) | 1.12.2 | MIT |
| [camino](https://crates.io/crates/camino/1.2.6) | 1.2.6 | MIT OR Apache-2.0 |
| [cargo-platform](https://crates.io/crates/cargo-platform/0.3.3) | 0.3.3 | MIT OR Apache-2.0 |
| [cargo_metadata](https://crates.io/crates/cargo_metadata/0.23.1) | 0.23.1 | MIT |
| [cargo_toml](https://crates.io/crates/cargo_toml/1.0.1) | 1.0.1 | Apache-2.0 OR MIT |
| [cc](https://crates.io/crates/cc/1.12.0) | 1.12.0 | MIT OR Apache-2.0 |
| [cfb](https://crates.io/crates/cfb/0.14.0) | 0.14.0 | MIT |
| [cfg-if](https://crates.io/crates/cfg-if/1.0.5) | 1.0.5 | MIT OR Apache-2.0 |
| [chrono](https://crates.io/crates/chrono/0.4.45) | 0.4.45 | MIT OR Apache-2.0 |
| [const-oid](https://crates.io/crates/const-oid/0.10.3) | 0.10.3 | Apache-2.0 OR MIT |
| [cookie](https://crates.io/crates/cookie/0.18.3) | 0.18.3 | MIT OR Apache-2.0 |
| [cpufeatures](https://crates.io/crates/cpufeatures/0.3.1) | 0.3.1 | MIT OR Apache-2.0 |
| [crc32fast](https://crates.io/crates/crc32fast/1.5.6) | 1.5.6 | MIT OR Apache-2.0 |
| [crossbeam-channel](https://crates.io/crates/crossbeam-channel/0.5.17) | 0.5.17 | MIT OR Apache-2.0 |
| [crossbeam-utils](https://crates.io/crates/crossbeam-utils/0.8.23) | 0.8.23 | MIT OR Apache-2.0 |
| [crypto-common](https://crates.io/crates/crypto-common/0.2.2) | 0.2.2 | MIT OR Apache-2.0 |
| [cssparser](https://crates.io/crates/cssparser/0.38.0) | 0.38.0 | MPL-2.0 |
| [cssparser-macros](https://crates.io/crates/cssparser-macros/0.7.1) | 0.7.1 | MPL-2.0 |
| [ctor](https://crates.io/crates/ctor/1.0.14) | 1.0.14 | Apache-2.0 OR MIT |
| [curl](https://crates.io/crates/curl/0.4.51) | 0.4.51 | MIT |
| [curl-sys](https://crates.io/crates/curl-sys/0.4.91+curl-8.22.0) | 0.4.91+curl-8.22.0 | MIT |
| [darling](https://crates.io/crates/darling/0.24.1) | 0.24.1 | MIT |
| [darling_core](https://crates.io/crates/darling_core/0.24.1) | 0.24.1 | MIT |
| [darling_macro](https://crates.io/crates/darling_macro/0.24.1) | 0.24.1 | MIT |
| [deranged](https://crates.io/crates/deranged/0.5.9) | 0.5.9 | MIT OR Apache-2.0 |
| [derive_more](https://crates.io/crates/derive_more/2.1.1) | 2.1.1 | MIT |
| [derive_more-impl](https://crates.io/crates/derive_more-impl/2.1.1) | 2.1.1 | MIT |
| [digest](https://crates.io/crates/digest/0.11.3) | 0.11.3 | MIT OR Apache-2.0 |
| [dirs](https://crates.io/crates/dirs/7.0.0) | 7.0.0 | MIT OR Apache-2.0 |
| [dirs-sys](https://crates.io/crates/dirs-sys/0.5.0) | 0.5.0 | MIT OR Apache-2.0 |
| [displaydoc](https://crates.io/crates/displaydoc/0.2.7) | 0.2.7 | MIT OR Apache-2.0 |
| [dom_query](https://crates.io/crates/dom_query/0.30.0) | 0.30.0 | MIT |
| [dpi](https://crates.io/crates/dpi/0.1.2) | 0.1.2 | Apache-2.0 AND MIT |
| [dtoa](https://crates.io/crates/dtoa/1.0.11) | 1.0.11 | MIT OR Apache-2.0 |
| [dtoa-short](https://crates.io/crates/dtoa-short/0.3.5) | 0.3.5 | MPL-2.0 |
| [dunce](https://crates.io/crates/dunce/1.0.5) | 1.0.5 | CC0-1.0 OR MIT-0 OR Apache-2.0 |
| [dyn-clone](https://crates.io/crates/dyn-clone/1.0.20) | 1.0.20 | MIT OR Apache-2.0 |
| [embed-resource](https://crates.io/crates/embed-resource/3.0.12) | 3.0.12 | MIT |
| [equivalent](https://crates.io/crates/equivalent/1.0.3) | 1.0.3 | Apache-2.0 OR MIT |
| [erased-serde](https://crates.io/crates/erased-serde/0.4.11) | 0.4.11 | MIT OR Apache-2.0 |
| [fallible-iterator](https://crates.io/crates/fallible-iterator/0.3.0) | 0.3.0 | MIT/Apache-2.0 |
| [fallible-streaming-iterator](https://crates.io/crates/fallible-streaming-iterator/0.1.9) | 0.1.9 | MIT/Apache-2.0 |
| [fastrand](https://crates.io/crates/fastrand/2.5.0) | 2.5.0 | Apache-2.0 OR MIT |
| [fdeflate](https://crates.io/crates/fdeflate/0.3.7) | 0.3.7 | MIT OR Apache-2.0 |
| [find-msvc-tools](https://crates.io/crates/find-msvc-tools/0.1.16) | 0.1.16 | MIT OR Apache-2.0 |
| [flate2](https://crates.io/crates/flate2/1.1.11) | 1.1.11 | MIT OR Apache-2.0 |
| [fnv](https://crates.io/crates/fnv/1.0.7) | 1.0.7 | Apache-2.0 / MIT |
| [foldhash](https://crates.io/crates/foldhash/0.2.0) | 0.2.0 | Zlib |
| [form_urlencoded](https://crates.io/crates/form_urlencoded/1.2.3) | 1.2.3 | MIT OR Apache-2.0 |
| [getrandom](https://crates.io/crates/getrandom/0.3.4) | 0.3.4 | MIT OR Apache-2.0 |
| [getrandom](https://crates.io/crates/getrandom/0.4.3) | 0.4.3 | MIT OR Apache-2.0 |
| [glob](https://crates.io/crates/glob/0.3.4) | 0.3.4 | MIT OR Apache-2.0 |
| [hashbrown](https://crates.io/crates/hashbrown/0.12.3) | 0.12.3 | MIT OR Apache-2.0 |
| [hashbrown](https://crates.io/crates/hashbrown/0.16.1) | 0.16.1 | MIT OR Apache-2.0 |
| [hashbrown](https://crates.io/crates/hashbrown/0.17.2) | 0.17.2 | MIT OR Apache-2.0 |
| [hashlink](https://crates.io/crates/hashlink/0.11.1) | 0.11.1 | MIT OR Apache-2.0 |
| [heck](https://crates.io/crates/heck/0.5.0) | 0.5.0 | MIT OR Apache-2.0 |
| [hex](https://crates.io/crates/hex/0.4.3) | 0.4.3 | MIT OR Apache-2.0 |
| [html5ever](https://crates.io/crates/html5ever/0.40.1) | 0.40.1 | MIT OR Apache-2.0 |
| [http](https://crates.io/crates/http/1.5.0) | 1.5.0 | MIT OR Apache-2.0 |
| [hybrid-array](https://crates.io/crates/hybrid-array/0.4.15) | 0.4.15 | MIT OR Apache-2.0 |
| [ico](https://crates.io/crates/ico/0.6.0) | 0.6.0 | MIT |
| [icu_collections](https://crates.io/crates/icu_collections/2.4.0) | 2.4.0 | Unicode-3.0 |
| [icu_locale_core](https://crates.io/crates/icu_locale_core/2.4.0) | 2.4.0 | Unicode-3.0 |
| [icu_normalizer](https://crates.io/crates/icu_normalizer/2.4.0) | 2.4.0 | Unicode-3.0 |
| [icu_normalizer_data](https://crates.io/crates/icu_normalizer_data/2.4.0) | 2.4.0 | Unicode-3.0 |
| [icu_properties](https://crates.io/crates/icu_properties/2.4.0) | 2.4.0 | Unicode-3.0 |
| [icu_properties_data](https://crates.io/crates/icu_properties_data/2.4.0) | 2.4.0 | Unicode-3.0 |
| [icu_provider](https://crates.io/crates/icu_provider/2.4.0) | 2.4.0 | Unicode-3.0 |
| [ident_case](https://crates.io/crates/ident_case/1.0.1) | 1.0.1 | MIT/Apache-2.0 |
| [idna](https://crates.io/crates/idna/1.1.0) | 1.1.0 | MIT OR Apache-2.0 |
| [idna_adapter](https://crates.io/crates/idna_adapter/1.2.2) | 1.2.2 | Apache-2.0 OR MIT |
| [indexmap](https://crates.io/crates/indexmap/1.9.3) | 1.9.3 | Apache-2.0 OR MIT |
| [indexmap](https://crates.io/crates/indexmap/2.14.2) | 2.14.2 | Apache-2.0 OR MIT |
| [infer](https://crates.io/crates/infer/0.22.0) | 0.22.0 | MIT |
| [itoa](https://crates.io/crates/itoa/1.0.19) | 1.0.19 | MIT OR Apache-2.0 |
| [jiff](https://crates.io/crates/jiff/0.2.46) | 0.2.46 | Unlicense OR MIT |
| [jiff](https://crates.io/crates/jiff/1.0.3) | 1.0.3 | Unlicense OR MIT |
| [jiff-core](https://crates.io/crates/jiff-core/0.1.8) | 0.1.8 | Unlicense OR MIT |
| [jiff-core](https://crates.io/crates/jiff-core/1.0.2) | 1.0.2 | Unlicense OR MIT |
| [jiff-tzdb](https://crates.io/crates/jiff-tzdb/0.1.10) | 0.1.10 | Unlicense OR MIT |
| [jiff-tzdb](https://crates.io/crates/jiff-tzdb/1.0.0) | 1.0.0 | Unlicense OR MIT |
| [jiff-tzdb-platform](https://crates.io/crates/jiff-tzdb-platform/0.1.3) | 0.1.3 | Unlicense OR MIT |
| [jiff-tzdb-platform](https://crates.io/crates/jiff-tzdb-platform/1.0.0) | 1.0.0 | Unlicense OR MIT |
| [json-patch](https://crates.io/crates/json-patch/5.0.0) | 5.0.0 | MIT/Apache-2.0 |
| [jsonptr](https://crates.io/crates/jsonptr/0.8.2) | 0.8.2 | MIT OR Apache-2.0 |
| [keyboard-types](https://crates.io/crates/keyboard-types/0.8.3) | 0.8.3 | MIT OR Apache-2.0 |
| [libc](https://crates.io/crates/libc/0.2.191) | 0.2.191 | MIT OR Apache-2.0 |
| [libsqlite3-sys](https://crates.io/crates/libsqlite3-sys/0.36.0) | 0.36.0 | MIT |
| [libz-sys](https://crates.io/crates/libz-sys/1.1.33) | 1.1.33 | MIT OR Apache-2.0 |
| [litemap](https://crates.io/crates/litemap/0.8.3) | 0.8.3 | Unicode-3.0 |
| [lock_api](https://crates.io/crates/lock_api/0.4.14) | 0.4.14 | MIT OR Apache-2.0 |
| [log](https://crates.io/crates/log/0.4.35) | 0.4.35 | MIT OR Apache-2.0 |
| [markup5ever](https://crates.io/crates/markup5ever/0.40.0) | 0.40.0 | MIT OR Apache-2.0 |
| [memchr](https://crates.io/crates/memchr/2.8.3) | 2.8.3 | Unlicense OR MIT |
| [mime](https://crates.io/crates/mime/0.3.18) | 0.3.18 | MIT OR Apache-2.0 |
| [miniz_oxide](https://crates.io/crates/miniz_oxide/0.8.9) | 0.8.9 | MIT OR Zlib OR Apache-2.0 |
| [miniz_oxide](https://crates.io/crates/miniz_oxide/0.9.1) | 0.9.1 | MIT OR Zlib OR Apache-2.0 |
| [mio](https://crates.io/crates/mio/1.2.5) | 1.2.5 | MIT |
| [muda](https://crates.io/crates/muda/0.22.0) | 0.22.0 | Apache-2.0 OR MIT |
| [new_debug_unreachable](https://crates.io/crates/new_debug_unreachable/1.0.6) | 1.0.6 | MIT |
| [num-conv](https://crates.io/crates/num-conv/0.2.2) | 0.2.2 | MIT OR Apache-2.0 |
| [num-traits](https://crates.io/crates/num-traits/0.2.19) | 0.2.19 | MIT OR Apache-2.0 |
| [once_cell](https://crates.io/crates/once_cell/1.21.4) | 1.21.4 | MIT OR Apache-2.0 |
| [option-ext](https://crates.io/crates/option-ext/0.2.0) | 0.2.0 | MPL-2.0 |
| [parking_lot](https://crates.io/crates/parking_lot/0.12.5) | 0.12.5 | MIT OR Apache-2.0 |
| [parking_lot_core](https://crates.io/crates/parking_lot_core/0.9.12) | 0.9.12 | MIT OR Apache-2.0 |
| [percent-encoding](https://crates.io/crates/percent-encoding/2.3.2) | 2.3.2 | MIT OR Apache-2.0 |
| [phf](https://crates.io/crates/phf/0.14.0) | 0.14.0 | MIT |
| [phf_codegen](https://crates.io/crates/phf_codegen/0.14.0) | 0.14.0 | MIT |
| [phf_generator](https://crates.io/crates/phf_generator/0.14.0) | 0.14.0 | MIT |
| [phf_macros](https://crates.io/crates/phf_macros/0.14.0) | 0.14.0 | MIT |
| [phf_shared](https://crates.io/crates/phf_shared/0.14.0) | 0.14.0 | MIT |
| [pin-project-lite](https://crates.io/crates/pin-project-lite/0.2.18) | 0.2.18 | Apache-2.0 OR MIT |
| [pkg-config](https://crates.io/crates/pkg-config/0.3.34) | 0.3.34 | MIT OR Apache-2.0 |
| [plist](https://crates.io/crates/plist/1.10.5) | 1.10.5 | MIT |
| [png](https://crates.io/crates/png/0.18.1) | 0.18.1 | MIT OR Apache-2.0 |
| [potential_utf](https://crates.io/crates/potential_utf/0.1.6) | 0.1.6 | Unicode-3.0 |
| [powerfmt](https://crates.io/crates/powerfmt/0.2.1) | 0.2.1 | MIT OR Apache-2.0 |
| [precomputed-hash](https://crates.io/crates/precomputed-hash/0.1.1) | 0.1.1 | MIT |
| [proc-macro2](https://crates.io/crates/proc-macro2/1.0.107) | 1.0.107 | MIT OR Apache-2.0 |
| [quick-xml](https://crates.io/crates/quick-xml/0.42.0) | 0.42.0 | MIT |
| [quote](https://crates.io/crates/quote/1.0.47) | 1.0.47 | MIT OR Apache-2.0 |
| [raw-window-handle](https://crates.io/crates/raw-window-handle/0.6.2) | 0.6.2 | MIT OR Apache-2.0 OR Zlib |
| [ref-cast](https://crates.io/crates/ref-cast/1.0.27) | 1.0.27 | MIT OR Apache-2.0 |
| [ref-cast-impl](https://crates.io/crates/ref-cast-impl/1.0.27) | 1.0.27 | MIT OR Apache-2.0 |
| [regex](https://crates.io/crates/regex/1.13.2) | 1.13.2 | MIT OR Apache-2.0 |
| [regex-automata](https://crates.io/crates/regex-automata/0.4.19) | 0.4.19 | MIT OR Apache-2.0 |
| [regex-syntax](https://crates.io/crates/regex-syntax/0.8.12) | 0.8.12 | MIT OR Apache-2.0 |
| [rusqlite](https://crates.io/crates/rusqlite/0.38.0) | 0.38.0 | MIT |
| [rustc-hash](https://crates.io/crates/rustc-hash/2.1.3) | 2.1.3 | Apache-2.0 OR MIT |
| [rustc_version](https://crates.io/crates/rustc_version/0.4.1) | 0.4.1 | MIT OR Apache-2.0 |
| [same-file](https://crates.io/crates/same-file/1.0.6) | 1.0.6 | Unlicense/MIT |
| [schannel](https://crates.io/crates/schannel/0.1.30) | 0.1.30 | MIT |
| [schemars](https://crates.io/crates/schemars/0.8.22) | 0.8.22 | MIT |
| [schemars](https://crates.io/crates/schemars/0.9.0) | 0.9.0 | MIT |
| [schemars](https://crates.io/crates/schemars/1.2.3) | 1.2.3 | MIT |
| [schemars_derive](https://crates.io/crates/schemars_derive/0.8.22) | 0.8.22 | MIT |
| [scopeguard](https://crates.io/crates/scopeguard/1.2.0) | 1.2.0 | MIT OR Apache-2.0 |
| [selectors](https://crates.io/crates/selectors/0.41.0) | 0.41.0 | MPL-2.0 |
| [semver](https://crates.io/crates/semver/1.0.28) | 1.0.28 | MIT OR Apache-2.0 |
| [serde](https://crates.io/crates/serde/1.0.229) | 1.0.229 | MIT OR Apache-2.0 |
| [serde-untagged](https://crates.io/crates/serde-untagged/0.1.9) | 0.1.9 | MIT OR Apache-2.0 |
| [serde_core](https://crates.io/crates/serde_core/1.0.229) | 1.0.229 | MIT OR Apache-2.0 |
| [serde_derive](https://crates.io/crates/serde_derive/1.0.229) | 1.0.229 | MIT OR Apache-2.0 |
| [serde_derive_internals](https://crates.io/crates/serde_derive_internals/0.29.1) | 0.29.1 | MIT OR Apache-2.0 |
| [serde_json](https://crates.io/crates/serde_json/1.0.154) | 1.0.154 | MIT OR Apache-2.0 |
| [serde_repr](https://crates.io/crates/serde_repr/0.1.21) | 0.1.21 | MIT OR Apache-2.0 |
| [serde_spanned](https://crates.io/crates/serde_spanned/1.1.3) | 1.1.3 | MIT OR Apache-2.0 |
| [serde_with](https://crates.io/crates/serde_with/3.25.0) | 3.25.0 | MIT OR Apache-2.0 |
| [serde_with_macros](https://crates.io/crates/serde_with_macros/3.25.0) | 3.25.0 | MIT OR Apache-2.0 |
| [serialize-to-javascript](https://crates.io/crates/serialize-to-javascript/0.1.2) | 0.1.2 | MIT OR Apache-2.0 |
| [serialize-to-javascript-impl](https://crates.io/crates/serialize-to-javascript-impl/0.1.2) | 0.1.2 | MIT OR Apache-2.0 |
| [servo_arc](https://crates.io/crates/servo_arc/0.5.0) | 0.5.0 | MIT OR Apache-2.0 |
| [sha2](https://crates.io/crates/sha2/0.11.2) | 0.11.2 | MIT OR Apache-2.0 |
| [shlex](https://crates.io/crates/shlex/2.0.1) | 2.0.1 | MIT OR Apache-2.0 |
| [simd-adler32](https://crates.io/crates/simd-adler32/0.3.10) | 0.3.10 | MIT |
| [siphasher](https://crates.io/crates/siphasher/1.0.4) | 1.0.4 | MIT OR Apache-2.0 |
| [smallvec](https://crates.io/crates/smallvec/1.16.6) | 1.16.6 | MIT OR Apache-2.0 |
| [socket2](https://crates.io/crates/socket2/0.6.5) | 0.6.5 | MIT OR Apache-2.0 |
| [softbuffer](https://crates.io/crates/softbuffer/0.4.8) | 0.4.8 | MIT OR Apache-2.0 |
| [stable_deref_trait](https://crates.io/crates/stable_deref_trait/1.2.1) | 1.2.1 | MIT OR Apache-2.0 |
| [static_vcruntime](https://crates.io/crates/static_vcruntime/3.0.0) | 3.0.0 | MIT OR Apache-2.0 OR Zlib |
| [string_cache](https://crates.io/crates/string_cache/0.11.0) | 0.11.0 | MIT OR Apache-2.0 |
| [string_cache_codegen](https://crates.io/crates/string_cache_codegen/0.11.2) | 0.11.2 | MIT OR Apache-2.0 |
| [strsim](https://crates.io/crates/strsim/0.11.1) | 0.11.1 | MIT |
| [syn](https://crates.io/crates/syn/2.0.119) | 2.0.119 | MIT OR Apache-2.0 |
| [syn](https://crates.io/crates/syn/3.0.10) | 3.0.10 | MIT OR Apache-2.0 |
| [synstructure](https://crates.io/crates/synstructure/0.14.0) | 0.14.0 | MIT |
| [tao](https://crates.io/crates/tao/0.38.0) | 0.38.0 | Apache-2.0 |
| [tauri](https://crates.io/crates/tauri/2.13.0) | 2.13.0 | Apache-2.0 OR MIT |
| [tauri-build](https://crates.io/crates/tauri-build/2.8.0) | 2.8.0 | Apache-2.0 OR MIT |
| [tauri-codegen](https://crates.io/crates/tauri-codegen/2.8.0) | 2.8.0 | Apache-2.0 OR MIT |
| [tauri-macros](https://crates.io/crates/tauri-macros/2.8.0) | 2.8.0 | Apache-2.0 OR MIT |
| [tauri-runtime](https://crates.io/crates/tauri-runtime/2.13.0) | 2.13.0 | Apache-2.0 OR MIT |
| [tauri-runtime-wry](https://crates.io/crates/tauri-runtime-wry/2.13.0) | 2.13.0 | Apache-2.0 OR MIT |
| [tauri-utils](https://crates.io/crates/tauri-utils/2.11.0) | 2.11.0 | Apache-2.0 OR MIT |
| [tauri-winres](https://crates.io/crates/tauri-winres/0.3.7) | 0.3.7 | MIT |
| [tendril](https://crates.io/crates/tendril/0.5.1) | 0.5.1 | MIT OR Apache-2.0 |
| [thiserror](https://crates.io/crates/thiserror/2.0.21) | 2.0.21 | MIT OR Apache-2.0 |
| [thiserror-impl](https://crates.io/crates/thiserror-impl/2.0.21) | 2.0.21 | MIT OR Apache-2.0 |
| [time](https://crates.io/crates/time/0.3.55) | 0.3.55 | MIT OR Apache-2.0 |
| [time-core](https://crates.io/crates/time-core/0.1.9) | 0.1.9 | MIT OR Apache-2.0 |
| [time-macros](https://crates.io/crates/time-macros/0.2.32) | 0.2.32 | MIT OR Apache-2.0 |
| [tinystr](https://crates.io/crates/tinystr/0.8.5) | 0.8.5 | Unicode-3.0 |
| [tinyvec](https://crates.io/crates/tinyvec/1.13.3) | 1.13.3 | Zlib OR Apache-2.0 OR MIT |
| [tokio](https://crates.io/crates/tokio/1.54.1) | 1.54.1 | MIT |
| [toml](https://crates.io/crates/toml/1.2.3+spec-1.1.0) | 1.2.3+spec-1.1.0 | MIT OR Apache-2.0 |
| [toml_datetime](https://crates.io/crates/toml_datetime/1.1.3+spec-1.1.0) | 1.1.3+spec-1.1.0 | MIT OR Apache-2.0 |
| [toml_parser](https://crates.io/crates/toml_parser/1.1.7+spec-1.1.0) | 1.1.7+spec-1.1.0 | MIT OR Apache-2.0 |
| [toml_writer](https://crates.io/crates/toml_writer/1.2.0+spec-1.1.0) | 1.2.0+spec-1.1.0 | MIT OR Apache-2.0 |
| [tracing](https://crates.io/crates/tracing/0.1.44) | 0.1.44 | MIT |
| [tracing-core](https://crates.io/crates/tracing-core/0.1.36) | 0.1.36 | MIT |
| [tray-icon](https://crates.io/crates/tray-icon/0.27.0) | 0.27.0 | MIT OR Apache-2.0 |
| [typeid](https://crates.io/crates/typeid/1.0.3) | 1.0.3 | MIT OR Apache-2.0 |
| [typenum](https://crates.io/crates/typenum/1.20.1) | 1.20.1 | MIT OR Apache-2.0 |
| [unicode-ident](https://crates.io/crates/unicode-ident/1.0.27) | 1.0.27 | (MIT OR Apache-2.0) AND Unicode-3.0 |
| [unicode-segmentation](https://crates.io/crates/unicode-segmentation/1.13.3) | 1.13.3 | MIT OR Apache-2.0 |
| [url](https://crates.io/crates/url/2.5.9) | 2.5.9 | MIT OR Apache-2.0 |
| [urlpattern](https://crates.io/crates/urlpattern/0.6.0) | 0.6.0 | MIT |
| [utf8_iter](https://crates.io/crates/utf8_iter/1.1.0) | 1.1.0 | Apache-2.0 OR MIT |
| [utf_types](https://crates.io/crates/utf_types/1.0.0) | 1.0.0 | Apache-2.0 OR MIT |
| [uuid](https://crates.io/crates/uuid/1.29.3) | 1.29.3 | Apache-2.0 OR MIT |
| [vcpkg](https://crates.io/crates/vcpkg/0.2.15) | 0.2.15 | MIT/Apache-2.0 |
| [version_check](https://crates.io/crates/version_check/0.9.5) | 0.9.5 | MIT/Apache-2.0 |
| [vswhom](https://crates.io/crates/vswhom/0.1.0) | 0.1.0 | MIT |
| [vswhom-sys](https://crates.io/crates/vswhom-sys/0.1.3) | 0.1.3 | MIT |
| [walkdir](https://crates.io/crates/walkdir/2.5.1) | 2.5.1 | Unlicense/MIT |
| [web-time](https://crates.io/crates/web-time/1.1.0) | 1.1.0 | MIT OR Apache-2.0 |
| [web_atoms](https://crates.io/crates/web_atoms/0.3.0) | 0.3.0 | MIT OR Apache-2.0 |
| [webview2-com](https://crates.io/crates/webview2-com/0.39.1) | 0.39.1 | MIT |
| [webview2-com-macros](https://crates.io/crates/webview2-com-macros/0.8.1) | 0.8.1 | MIT |
| [webview2-com-sys](https://crates.io/crates/webview2-com-sys/0.39.1) | 0.39.1 | MIT |
| [winapi-util](https://crates.io/crates/winapi-util/0.1.11) | 0.1.11 | Unlicense OR MIT |
| [window-vibrancy](https://crates.io/crates/window-vibrancy/0.8.1) | 0.8.1 | Apache-2.0 OR MIT |
| [windows](https://crates.io/crates/windows/0.62.2) | 0.62.2 | MIT OR Apache-2.0 |
| [windows-collections](https://crates.io/crates/windows-collections/0.3.2) | 0.3.2 | MIT OR Apache-2.0 |
| [windows-core](https://crates.io/crates/windows-core/0.62.2) | 0.62.2 | MIT OR Apache-2.0 |
| [windows-future](https://crates.io/crates/windows-future/0.3.2) | 0.3.2 | MIT OR Apache-2.0 |
| [windows-implement](https://crates.io/crates/windows-implement/0.60.2) | 0.60.2 | MIT OR Apache-2.0 |
| [windows-interface](https://crates.io/crates/windows-interface/0.59.3) | 0.59.3 | MIT OR Apache-2.0 |
| [windows-link](https://crates.io/crates/windows-link/0.2.1) | 0.2.1 | MIT OR Apache-2.0 |
| [windows-numerics](https://crates.io/crates/windows-numerics/0.3.1) | 0.3.1 | MIT OR Apache-2.0 |
| [windows-result](https://crates.io/crates/windows-result/0.4.1) | 0.4.1 | MIT OR Apache-2.0 |
| [windows-strings](https://crates.io/crates/windows-strings/0.5.1) | 0.5.1 | MIT OR Apache-2.0 |
| [windows-sys](https://crates.io/crates/windows-sys/0.61.2) | 0.61.2 | MIT OR Apache-2.0 |
| [windows-threading](https://crates.io/crates/windows-threading/0.2.1) | 0.2.1 | MIT OR Apache-2.0 |
| [windows-version](https://crates.io/crates/windows-version/0.1.7) | 0.1.7 | MIT OR Apache-2.0 |
| [winnow](https://crates.io/crates/winnow/1.0.5) | 1.0.5 | MIT |
| [winreg](https://crates.io/crates/winreg/0.56.0) | 0.56.0 | MIT |
| [writeable](https://crates.io/crates/writeable/0.6.4) | 0.6.4 | Unicode-3.0 |
| [wry](https://crates.io/crates/wry/0.58.2) | 0.58.2 | Apache-2.0 OR MIT |
| [yoke](https://crates.io/crates/yoke/0.8.4) | 0.8.4 | Unicode-3.0 |
| [yoke-derive](https://crates.io/crates/yoke-derive/0.8.4) | 0.8.4 | Unicode-3.0 |
| [zerofrom](https://crates.io/crates/zerofrom/0.1.8) | 0.1.8 | Unicode-3.0 |
| [zerofrom-derive](https://crates.io/crates/zerofrom-derive/0.1.8) | 0.1.8 | Unicode-3.0 |
| [zerotrie](https://crates.io/crates/zerotrie/0.2.5) | 0.2.5 | Unicode-3.0 |
| [zerovec](https://crates.io/crates/zerovec/0.11.9) | 0.11.9 | Unicode-3.0 |
| [zerovec-derive](https://crates.io/crates/zerovec-derive/0.11.7) | 0.11.7 | Unicode-3.0 |
| [zip](https://crates.io/crates/zip/2.6.1) | 2.6.1 | MIT |
| [zlib-rs](https://crates.io/crates/zlib-rs/0.6.9) | 0.6.9 | Zlib |
| [zmij](https://crates.io/crates/zmij/1.0.23) | 1.0.23 | MIT |

## Manifests without a separate license or notice file

The installed archives for the following components declare a license in their package metadata. See the linked package versions above or the original archives for upstream licensing details.

- Cargo alloc-stdlib 0.3.0
- Cargo selectors 0.41.0
- Cargo webview2-com 0.39.1
- Cargo webview2-com-macros 0.8.1
- Cargo webview2-com-sys 0.39.1

MPL-2.0 and other file-level obligations continue to apply to the relevant upstream files and modifications. To redistribute a built application, include its notices and provide any source access required by the applicable licenses. Preserve provider terms separately from the software licenses. [Market data providers](market-data-providers.md)
