# PersonalOS

**Your Life. Your Data. Your AI.**

![Windows x64](https://img.shields.io/badge/Windows-x64-0078D4?logo=windows) [![MIT License](https://img.shields.io/badge/License-MIT-238636)](LICENSE) ![Rust](https://img.shields.io/badge/Rust-1.92%2B-000000?logo=rust) ![Tauri 2](https://img.shields.io/badge/Tauri-2-FFC131?logo=tauri&logoColor=222222) ![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=222222) ![SQLite](https://img.shields.io/badge/SQLite-local-003B57?logo=sqlite)

[简体中文](README.zh-CN.md) · [Quick Start](#quick-start) · [First session](#first-session) · [FAQ](#faq) · [Screenshots](#see-personalos-in-action)

PersonalOS is an open-source **Personal Command Center** for Windows with a Chinese-first interface. Keep your timeline, projects, travel, knowledge, and goals in one workspace. Overview keeps World & Markets in a separate pane alongside your personal dashboard.

- **Local-first.** The personal workspace, 3D globe, place search, and world clocks work offline. Records and managed attachments live in local SQLite storage.
- **Privacy-first.** The workspace starts empty. You choose what to import, back up, and share. Market networking is optional and uses a separate cache for public data.
- **Portable AI Memory.** Save reusable facts, preferences, and instructions. Review a selection of local records and export it as Markdown or JSON for the AI tool of your choice.

## Overview

See your profile, projects, timeline, and goals at a glance, with the globe and World & Markets alongside them.

![Overview with a fictional profile, project, and independent World & Markets pane](docs/demo/overview.png)

These desktop screenshots show fictional records from an isolated demo workspace.

## Quick Start

### Run the Windows EXE

If you already have `PersonalOS-Windows-x64.exe`, open it directly on a Windows x64 computer with Microsoft Edge WebView2 Runtime installed. Node.js, Rust, and Visual Studio are only needed to build from source. The EXE is a standalone desktop application and stores your data in your Windows user profile.

### Build from source

Install Git, Node.js 24 LTS, Rust via `rustup` with a stable MSVC toolchain (1.92 or newer), and Visual Studio 2022 C++ Build Tools with the **Desktop development with C++** workload and a Windows SDK. Install Microsoft Edge WebView2 Runtime if it is missing. [Tauri Windows prerequisites](https://v2.tauri.app/start/prerequisites/)

Run these commands in PowerShell. Use an x64 Developer PowerShell for Visual Studio if the build cannot find MSVC.

```powershell
git clone https://github.com/PeterZhao888/PersonalOS.git
cd PersonalOS
npm.cmd ci
rustup target add x86_64-pc-windows-msvc
npm.cmd run tauri -- build --no-bundle --target x86_64-pc-windows-msvc -- --locked
```

Copy the release build to the release filename and launch it.

```powershell
Copy-Item .\src-tauri\target\x86_64-pc-windows-msvc\release\personalos.exe .\PersonalOS-Windows-x64.exe
Start-Process .\PersonalOS-Windows-x64.exe
```

For development, `npm.cmd run tauri -- dev -- --locked` opens the desktop app. `npm.cmd run dev` serves a browser preview at `http://127.0.0.1:1420`. Local record editing, native file dialogs, and market fetching use the desktop app.

## First session

1. On **Overview**, check the empty workspace. Open **Profile → 新建档案** to save a name and a short introduction. Use **Timeline** for life events or **Projects** for notes, logs, and milestones.
2. In **Places → 管理足迹**, add a city with **新增城市**, then add a visit. Actual visits update the globe and dashboard counts. The globe's optional DEMO markers are temporary and kept in memory.
3. Try **Knowledge → 新建笔记**, **Goals → 新建目标**, or **AI Memory → 新建记忆**. Confirm memories you want to reuse. Use **AI Context → 生成导出预览** to review and copy or save selected records.
4. Open **Settings → 数据备份与恢复**, choose **选择目录**, then select **创建备份** to create your first ZIP. You can also enable daily backups while the app is running.
5. Open **World** to see local clocks and quote details. For offline use, turn off **启用行情** in **Settings → Market Data · 行情数据**. Market fetching is enabled by default.

## FAQ

| Question | Answer |
| --- | --- |
| Where is my data stored? | **Settings → 本地存储 → 数据目录** shows the actual location. On Windows it defaults to `%LOCALAPPDATA%\org.personalos.template`. `personalos.db` holds your records and managed attachments. `market-cache.db` holds the public instrument catalogue, quote cache, and provider preferences. |
| Do I need internet access? | The desktop workspace, globe, AI Memory, context export, backup, and world clocks work offline once WebView2 is installed. Fetching market data and initially downloading source dependencies require internet access. |
| Do I need an API key? | The personal workspace and AI export require no account or API key. Supported **Gold API** gold and silver history requires an optional key. Their latest quotes and the configured Coinbase and FRED feeds use public endpoints without a key. |
| How do I back up or move PersonalOS to a new PC? | Create a ZIP in **Settings → 数据备份与恢复**. Keep a copy on another drive. On the new PC, open the same panel, select **校验本地备份**, choose the ZIP, and review the preview before confirming the restore. The ZIP covers the personal database and managed attachments. Back up externally linked project files separately, since the ZIP stores their paths. |
| How do I move my memory to another AI? | Open **AI Context**, choose the records and a template, generate a preview, and check it for private details. Copy the Markdown into a conversation or upload the Markdown or JSON where your AI tool accepts files. The destination tool controls whether it saves any content to long-term memory. |

## See PersonalOS in action

### 3D Earth

Open **Places** to explore visits on the globe, highlight countries, and open city details. The app offers reduced motion and a list view when WebGL is unavailable.

![Places showing the interactive 3D Earth and fictional travel records](docs/demo/3d-earth.png)

### AI Memory

Save confirmed preferences and instructions, tag entries, and review TXT, Markdown, or JSON imports before saving.

![AI Memory with tagged fictional memories and import controls](docs/demo/ai-memory.png)

### Knowledge

Write Markdown notes, add managed attachments, and link notes to projects.

![Knowledge with a fictional field note and an attachment](docs/demo/knowledge.png)

### Goals

Track milestones and progress, with the option to link goals to projects.

![Goals showing fictional milestones and progress](docs/demo/goals.png)

## Market data

| Source | What the app displays |
| --- | --- |
| FRED | Daily observations for the S&P 500, Nasdaq Composite, VIX, USD/CNY, and WTI. Dates reflect the observations, and publication can lag. |
| DXY | Unavailable while the template awaits a licensed feed. |
| Gold API | Latest gold and silver quotes are public. Their supported historical series requires the optional Gold API key. |
| Coinbase Exchange | BTC/USD spot quotes and supported historical ranges. |

Quote screens show the source, timestamp, and freshness. The built-in U.S. market holiday calendar covers 2026–2027. [Market sources, coverage, and terms](docs/market-data-providers.md)

## Privacy and storage

- SQLite files, ZIP backups, and AI exports are unencrypted. Protect them with Windows account permissions and review the export preview before sharing. The export filters high-sensitivity content and recognized credential formats.
- With markets enabled, Rust requests public symbols and date ranges from fixed providers. The optional key is stored in Windows Credential Manager as `PersonalOS.Template/Market/GoldAPI` and sent to Gold API for supported history requests.
- For an isolated launch, set `PERSONALOS_DATA_DIR` to a new absolute directory and `WEBVIEW2_USER_DATA_FOLDER` to a fresh WebView2 directory. The app keeps credentials in process memory in this mode.

[Privacy and backup details](docs/privacy.md) · [Public template privacy audit](docs/privacy-audit.md) · [Architecture](docs/architecture.md) · [Database schema](docs/data-schema.md)

## Development checks

```powershell
npm.cmd run check
npm.cmd test
npm.cmd run build
npm.cmd run test:e2e
cargo test --locked --manifest-path src-tauri/Cargo.toml
node scripts/smoke-desktop.mjs .\PersonalOS-Windows-x64.exe
node scripts/smoke-phase5.mjs .\PersonalOS-Windows-x64.exe
```

Build the standalone EXE before running the native smoke scripts. They use fresh test paths and offline market access by default. The browser suite uses Microsoft Edge on Windows, and test evidence is written to Git-ignored local directories.

## License

Original project code is available under the [MIT License](LICENSE). Maps, imagery, fonts, icons, and libraries retain their upstream terms. Basemap data comes from Natural Earth, and the Earth texture is adapted from NASA Goddard Scientific Visualization Studio imagery. [Asset credits and terms](docs/asset-licenses.md) · [Dependency licenses](docs/dependency-licenses.md)
