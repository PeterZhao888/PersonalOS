# PersonalOS Desktop

[简体中文](README.zh-CN.md)

PersonalOS is a local-first Windows workspace for personal records, travel, projects, and reusable AI context. The desktop interface is Chinese-first. A fresh install opens with an empty personal workspace and a separate World & Markets pane.

![PersonalOS overview with an interactive globe and fictional workspace records](docs/demo/overview.png)

The screenshots use fictional records in an isolated test workspace. [AI Memory](docs/demo/ai-memory.png) · [Knowledge](docs/demo/knowledge.png) · [Goals](docs/demo/goals.png)

## What you can do

| Area | Features |
| --- | --- |
| Personal workspace | Build a profile and life timeline. Track project notes, logs, milestones, and linked documents. Organize goals and interests. |
| Places | Record visits, plans, and remote experiences. Explore actual visits on an interactive 3D globe with country highlights, city markers, a list fallback, and reduced-motion controls. |
| World & Markets | See local world clocks and public market quotes with sources, timestamps, and freshness. View supported histories and manage instruments and caches in Settings. |
| AI Memory & Knowledge | Manage memory status, tags, and sensitivity. Preview TXT, Markdown, or JSON imports. Keep Markdown notes and attachments. Export a selected context as Markdown or JSON for an AI tool of your choice. |
| Backup & restore | Create or verify ZIP snapshots of the personal database and managed attachments. Preview a restore, retain a protective snapshot, and enable daily backups while the app is running. |

## Run on Windows

Use Windows x64 with Microsoft Edge WebView2 Runtime. Install the Visual Studio 2022 C++ build tools and a Windows SDK. Run the desktop build from an x64 Native Tools prompt if MSVC is missing from `PATH`. Use Node.js 24 LTS and a stable MSVC Rust toolchain. The Rust manifest declares 1.92 as its minimum and verification used 1.93. [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/)

From the project directory, install the locked dependencies and start the desktop app.

```powershell
npm ci
rustup target add x86_64-pc-windows-msvc
npm run tauri -- dev -- --locked
```

Build a standalone executable or use the existing NSIS bundle configuration. The executable requires WebView2 on the destination computer.

```powershell
npm run tauri -- build --no-bundle --target x86_64-pc-windows-msvc -- --locked
# Optional NSIS installer
npm run tauri -- build --target x86_64-pc-windows-msvc -- --locked
```

The standalone executable is `src-tauri/target/x86_64-pc-windows-msvc/release/personalos.exe`. For a browser preview, run `npm run dev` and open `http://127.0.0.1:1420`. Desktop persistence, native file dialogs, and market fetching are available through Tauri.

## First session

1. Open **Profile** to create a profile, then add entries in **Timeline**, **Projects**, or **Places**. The globe's optional DEMO markers live in memory and leave visit counts unchanged.
2. Use **AI Memory** for reusable facts or preferences, **Knowledge** for Markdown notes with attachments, and **Goals** for milestones and progress. **AI Context** previews the records selected for export before writing a file.
3. Open **Settings → 数据备份与恢复** to choose a backup folder, create a ZIP, or preview a restore. Project file references retain their external paths. Back up those files separately if you want their contents included in your own recovery plan.
4. Open **World** for clocks and market details. Settings controls market networking. Latest gold and silver prices can use the public feed. Their supported history requires a Gold API key. [Market sources and terms](docs/market-data-providers.md)

## Privacy and storage

- Windows normally creates `%LOCALAPPDATA%\org.personalos.template` on first launch. Settings shows the actual directory. `personalos.db` holds personal records and managed attachment bytes. `market-cache.db` holds the public instrument catalogue, quote history, and provider settings.
- The React interface uses typed Tauri commands. Rust validates writes and applies numbered SQLite migrations in transactions. Map and font assets ship locally. The personal workspace and world clocks work offline.
- Market networking is enabled by default and can be switched off in Settings. Rust contacts fixed provider endpoints for public symbols and date ranges. The optional key uses the Windows Credential Manager target `PersonalOS.Template/Market/GoldAPI` and is sent only to Gold API for supported history requests.
- Set `PERSONALOS_DATA_DIR` to a new absolute path for an isolated launch. Keys in that mode are held only in process memory. Native smoke scripts create fresh data and WebView2 directories and use offline market access by default.

## Limits

This is a Windows x64, single-user template with a Chinese-first interface. Data files, backups, and exports are readable by anyone with access to those files. Context-export filters cover sensitivity flags and recognized credential patterns, so review the preview before sharing it. Provider availability, history, access, and terms vary. DXY has an unavailable placeholder pending a licensed feed. The app contains a fixed U.S. market holiday calendar for 2026–2027. [Privacy details](docs/privacy.md) · [Market sources and terms](docs/market-data-providers.md)

## Development checks

```powershell
npm run check
npm test
npm run build
npm run test:e2e
cargo test --locked --manifest-path src-tauri/Cargo.toml
node scripts/smoke-desktop.mjs
node scripts/smoke-phase5.mjs
```

Build the standalone executable before running the native smoke scripts. They accept an executable path as their first argument and write evidence to ignored local directories. The browser suite uses Microsoft Edge on Windows. [Architecture](docs/architecture.md) · [Database schema](docs/data-schema.md) · [Privacy audit](docs/privacy-audit.md)

## License

Original project code is provided under the [MIT License](LICENSE). The map, satellite imagery, fonts, icons, and libraries retain their upstream terms. Basemap data is from Natural Earth. The Earth texture is adapted from a NASA Goddard Scientific Visualization Studio image. [Asset credits and terms](docs/asset-licenses.md) · [Dependency licenses](docs/dependency-licenses.md)
