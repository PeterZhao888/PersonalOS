# PersonalOS Desktop

[English](README.md)

PersonalOS 是面向 Windows 的中文个人工作台。你可以在本机管理档案、行程、项目和可复用的 AI 上下文。首次启动会建立空白个人工作区，右侧保留独立的 World & Markets 面板。

![PersonalOS 首页、交互式地球仪与虚构记录](docs/demo/overview.png)

所有展示图均使用隔离测试工作区中的虚构记录。[AI 记忆](docs/demo/ai-memory.png) · [知识笔记](docs/demo/knowledge.png) · [目标](docs/demo/goals.png)

## 功能

| 模块 | 用途 |
| --- | --- |
| 个人工作区 | 维护个人档案和人生时间线。管理项目正文、进展日志、里程碑、文件引用、目标和兴趣。 |
| Places | 记录实际到访、计划和远程经历。在 3D 地球仪上查看到访国家与城市。支持列表回退与减少动效。 |
| World & Markets | 查看本地世界时钟、公开行情、数据来源、时间戳和时效状态。按品种查看支持的历史行情，在设置中管理品种与缓存。 |
| AI Memory 与 Knowledge | 管理记忆状态、标签和敏感级别。预览导入的 TXT、Markdown 或 JSON。保存 Markdown 笔记和附件，按选定范围导出 Markdown 或 JSON 上下文。 |
| 备份与恢复 | 创建并校验个人库和托管附件的 ZIP 快照。预览恢复内容，保留恢复前保护快照，并可在应用运行期间每日备份。 |

## 在 Windows 上运行

准备 Windows x64、Microsoft Edge WebView2 Runtime、Visual Studio 2022 C++ 构建工具和 Windows SDK。如果终端找不到 MSVC，请从 x64 Native Tools 命令提示符运行桌面构建。使用 Node.js 24 LTS 和 MSVC Rust 工具链。Rust 清单声明的最低版本为 1.92，本次用 1.93 验证。[Tauri Windows 前置条件](https://v2.tauri.app/start/prerequisites/)

在工程目录安装锁定的依赖并启动桌面端。

```powershell
npm ci
rustup target add x86_64-pc-windows-msvc
npm run tauri -- dev -- --locked
```

可以构建独立可执行文件，也可以用工程已有的 NSIS 配置构建安装包。目标电脑需已安装 WebView2。

```powershell
npm run tauri -- build --no-bundle --target x86_64-pc-windows-msvc -- --locked
# 可选的 NSIS 安装包
npm run tauri -- build --target x86_64-pc-windows-msvc -- --locked
```

独立可执行文件位于 `src-tauri/target/x86_64-pc-windows-msvc/release/personalos.exe`。运行 `npm run dev` 后可在浏览器打开 `http://127.0.0.1:1420` 预览界面。数据持久化、原生文件选择器和行情抓取需要 Tauri 桌面端。

## 开始使用

1. 在 **Profile** 创建档案，然后在 **Timeline**、**Projects** 或 **Places** 添加记录。地球仪自带可切换的 DEMO 标记，数据留在内存，实际到访统计保持独立。
2. 在 **AI Memory** 保存可以复用的事实或偏好，在 **Knowledge** 写笔记和添加附件，在 **Goals** 维护里程碑和进度。**AI Context** 可在另存前预览所选内容。
3. 在 **Settings → 数据备份与恢复** 选择目录、创建 ZIP 或预览恢复。项目中的外部文件只保存路径引用，这类文件本身需要单独备份。
4. 在 **World** 查看时钟与行情详情。可在设置中关闭行情联网。贵金属最新价可使用公开接口，支持的历史数据需要 Gold API Key。[行情口径、来源与条款](docs/market-data-providers.md)

## 隐私与存储

- Windows 首次运行通常创建 `%LOCALAPPDATA%\org.personalos.template`。设置页显示实际目录。`personalos.db` 保存个人记录与托管附件内容，`market-cache.db` 保存公开品种目录、行情缓存和提供商偏好。
- React 通过类型化 Tauri 命令访问本地数据。Rust 校验写入，在事务中执行编号 SQLite 迁移。地图和字体在本地打包。个人工作区和世界时钟支持离线使用。
- 行情默认开启，可在 Settings 关闭。Rust 向固定行情接口请求公开品种与日期范围。可选的密钥使用独立的 Windows 凭据项 `PersonalOS.Template/Market/GoldAPI`，仅在请求相应历史行情时发送给 Gold API。
- 如需隔离启动，将 `PERSONALOS_DATA_DIR` 设为一个全新的绝对目录。此时密钥只保存在进程内存中。原生验收脚本每次建立独立数据目录和 WebView2 用户目录，默认以离线行情模式测试。

## 已知限制

模板面向 Windows x64 单用户，界面中文优先。数据库、备份和导出文件以明文存储。导出过滤依赖敏感级别和可识别的凭据格式，分享前应检查预览。不同提供商的可用性、时效、历史范围和条款各异。DXY 暂无获准行情源，显示不可用。内置美国市场节假日日历覆盖 2026–2027 年。[隐私与备份细节](docs/privacy.md) · [行情口径、来源与条款](docs/market-data-providers.md)

## 开发与验收

```powershell
npm run check
npm test
npm run build
npm run test:e2e
cargo test --locked --manifest-path src-tauri/Cargo.toml
node scripts/smoke-desktop.mjs
node scripts/smoke-phase5.mjs
```

运行原生验收脚本前先构建独立可执行文件。两个脚本均可用第一个参数指定可执行文件，测试产物写入 Git 忽略的本地目录。Windows 浏览器测试使用 Microsoft Edge。[架构](docs/architecture.md) · [数据结构](docs/data-schema.md) · [隐私审计](docs/privacy-audit.md)

## 许可

项目原创代码采用 [MIT License](LICENSE)。地图数据、卫星图、字体、图标和依赖沿用上游条款。底图采用 Natural Earth 数据，地球纹理基于 NASA 戈达德科学可视化工作室的图像制作。[资源溯源与署名](docs/asset-licenses.md) · [依赖许可](docs/dependency-licenses.md)
