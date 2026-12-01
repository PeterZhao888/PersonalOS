# PersonalOS

**Your Life. Your Data. Your AI.**

![Windows x64](https://img.shields.io/badge/Windows-x64-0078D4?logo=windows) [![MIT License](https://img.shields.io/badge/License-MIT-238636)](LICENSE) ![Rust](https://img.shields.io/badge/Rust-1.92%2B-000000?logo=rust) ![Tauri 2](https://img.shields.io/badge/Tauri-2-FFC131?logo=tauri&logoColor=222222) ![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=222222) ![SQLite](https://img.shields.io/badge/SQLite-local-003B57?logo=sqlite)

[English](README.md) · [快速开始](#快速开始) · [首次使用](#首次使用) · [常见问题](#常见问题) · [界面展示](#界面展示)

PersonalOS 是面向 Windows 的开源中文**个人工作台（Personal Command Center）**。在同一个工作区管理人生时间线、项目、足迹、知识和目标。Overview 右侧保留独立的 World & Markets 面板，可同时查看世界时钟和公开行情。

- **本地优先（Local-first）**。个人工作区、3D 地球仪、地点搜索和世界时钟均可离线使用。记录和托管附件保存在本机 SQLite 数据库中。
- **隐私优先（Privacy-first）**。首次启动是空白工作区，导入、备份和分享范围由你决定。行情联网可关闭，公开行情使用独立缓存。
- **可迁移的 AI 记忆（Portable AI Memory）**。保存可复用的事实、偏好和指令，预览后将选定的本地记录导出为 Markdown 或 JSON，交给你选择的 AI 工具。

## Overview · 个人概览

集中查看档案、项目、时间线和目标，右侧同时显示地球仪与独立的 World & Markets。

![个人概览中的虚构档案、项目和独立 World & Markets 面板](docs/demo/overview.png)

以下是隔离演示工作区的真实桌面截图，记录均为虚构。

## 快速开始

### 直接运行 Windows EXE

如果你已取得 `PersonalOS-Windows-x64.exe`，在已安装 Microsoft Edge WebView2 Runtime 的 Windows x64 电脑上双击即可启动。Node.js、Rust 和 Visual Studio 只在源码构建时需要。EXE 可独立运行，个人数据保存在当前 Windows 用户的目录下。

### 从源码构建

安装 Git、Node.js 24 LTS、通过 `rustup` 安装的稳定版 Rust MSVC 工具链（1.92 或更新），以及 Visual Studio 2022 C++ 生成工具。安装生成工具时选择 **使用 C++ 的桌面开发** 工作负载并包含 Windows SDK。如果系统缺少 Microsoft Edge WebView2 Runtime，也请先安装。[Tauri Windows 前置条件](https://v2.tauri.app/start/prerequisites/)

在 PowerShell 运行以下命令。如果找不到 MSVC，请使用 Visual Studio 的 x64 开发者 PowerShell。

```powershell
git clone https://github.com/PeterZhao888/PersonalOS.git
cd PersonalOS
npm.cmd ci
rustup target add x86_64-pc-windows-msvc
npm.cmd run tauri -- build --no-bundle --target x86_64-pc-windows-msvc -- --locked
```

将 Release 可执行文件复制为发布文件名，再启动它。

```powershell
Copy-Item .\src-tauri\target\x86_64-pc-windows-msvc\release\personalos.exe .\PersonalOS-Windows-x64.exe
Start-Process .\PersonalOS-Windows-x64.exe
```

开发时可运行 `npm.cmd run tauri -- dev -- --locked` 启动桌面端。运行 `npm.cmd run dev` 后可在浏览器打开 `http://127.0.0.1:1420` 预览界面。编辑本地记录、使用原生文件选择器和获取行情请使用桌面端。

## 首次使用

1. 启动后先看 **Overview**。打开 **Profile → 新建档案**，填入名称和简短介绍。可以在 **Timeline** 记录人生事件，或在 **Projects** 添加项目正文、日志和里程碑。
2. 打开 **Places → 管理足迹**，点击 **新增城市**，保存后添加到访。实际到访会更新地球仪和概览统计。可切换的 DEMO 标记仅在内存中展示。
3. 可以从 **Knowledge → 新建笔记**、**Goals → 新建目标** 或 **AI Memory → 新建记忆** 开始。把准备复用的记忆设为已确认，然后在 **AI Context** 选择记录，点击 **生成导出预览**，检查后复制或另存。
4. 打开 **Settings → 数据备份与恢复**，点击 **选择目录**，再点 **创建备份** 生成第一个 ZIP。也可以开启应用运行期间的每日备份。
5. 打开 **World** 查看世界时钟和行情详情。行情联网默认开启，想离线使用时可在 **Settings → Market Data · 行情数据** 关闭 **启用行情**。

## 常见问题

| 问题 | 操作或说明 |
| --- | --- |
| 数据存在哪里？ | 在 **Settings → 本地存储 → 数据目录** 查看实际路径。Windows 默认使用 `%LOCALAPPDATA%\org.personalos.template`。`personalos.db` 保存记录和托管附件，`market-cache.db` 保存公开品种目录、行情缓存和提供商偏好。 |
| 必须联网吗？ | 安装 WebView2 后，个人工作区、地球仪、AI 记忆、上下文导出、备份和世界时钟均可离线使用。获取行情和首次下载源码依赖需要联网。 |
| 需要 API Key 吗？ | 使用个人工作区和导出 AI 上下文无需账户或 API Key。**Gold API** 支持的黄金和白银历史行情需要配置可选 Key。贵金属最新价、Coinbase 和 FRED 行情使用免密钥的公开接口。 |
| 如何备份或换电脑？ | 在 **Settings → 数据备份与恢复** 创建 ZIP，并将副本保存到另一块硬盘。在新电脑打开同一面板，点击 **校验本地备份**，选择 ZIP 并核对预览后确认恢复。ZIP 包含个人库和托管附件。项目关联的外部文件在 ZIP 中只保留路径，文件本身需要单独备份。 |
| 如何把记忆迁移到其他 AI？ | 在 **AI Context** 选择记录和导出模板，生成预览并检查隐私内容。将 Markdown 复制到对话中，或在目标工具支持上传时提交 Markdown 或 JSON 文件。是否写入长期记忆由目标 AI 工具决定。 |

## 界面展示

### 3D Earth · 地球仪

打开 **Places**，在地球仪上查看到访记录、高亮国家并打开城市详情。支持减少动效，WebGL 不可用时可用列表查看。

![Places 页面中的交互式 3D 地球仪和虚构到访记录](docs/demo/3d-earth.png)

### AI Memory · AI 记忆

保存已确认的偏好和指令，为条目加标签，或在保存前预览导入的 TXT、Markdown 和 JSON。

![AI 记忆页面中的虚构记忆、标签和导入入口](docs/demo/ai-memory.png)

### Knowledge · 知识库

编写 Markdown 笔记、添加托管附件，并将笔记关联到项目。

![知识库中的虚构观察笔记和附件](docs/demo/knowledge.png)

### Goals · 目标

记录里程碑和进度，并按需关联项目。

![目标页面中的虚构里程碑和目标进度](docs/demo/goals.png)

## 行情说明

| 数据源 | 界面展示 |
| --- | --- |
| FRED | 标普 500、纳斯达克综合、VIX、USD/CNY 和 WTI 均为日度观察数据。界面保留观察日期，实际发布日期可能滞后。 |
| DXY | 暂无获准行情源，显示不可用。 |
| Gold API | 黄金和白银最新价使用公开接口，获取支持的历史数据需要配置可选 Gold API Key。 |
| Coinbase Exchange | BTC/USD 现货报价和支持的历史区间。 |

界面显示报价来源、时间戳与时效状态。内置美国市场节假日日历覆盖 2026–2027 年。[行情口径、来源与条款](docs/market-data-providers.md)

## 隐私与存储

- SQLite、ZIP 备份和 AI 导出文件以未加密形式保存。请用 Windows 账户权限保护文件，并在分享前审核预览。导出会过滤高敏感内容和可识别的凭据格式。
- 行情开启时，Rust 向固定提供商请求公开品种和日期范围。可选 Key 保存在 Windows 凭据管理器中的 `PersonalOS.Template/Market/GoldAPI` 项，仅在请求支持的历史数据时发送给 Gold API。
- 如需隔离启动，将 `PERSONALOS_DATA_DIR` 设置为全新的绝对路径，并通过 `WEBVIEW2_USER_DATA_FOLDER` 指定全新的 WebView2 用户目录。此模式下应用将凭据保存在进程内存中。

[隐私与备份细节](docs/privacy.md) · [公开模板隐私审计](docs/privacy-audit.md) · [项目架构](docs/architecture.md) · [数据库结构](docs/data-schema.md)

## 开发与验收

```powershell
npm.cmd run check
npm.cmd test
npm.cmd run build
npm.cmd run test:e2e
cargo test --locked --manifest-path src-tauri/Cargo.toml
node scripts/smoke-desktop.mjs .\PersonalOS-Windows-x64.exe
node scripts/smoke-phase5.mjs .\PersonalOS-Windows-x64.exe
```

运行原生验收脚本前请先构建独立 EXE。脚本为每次测试建立全新目录，默认以离线行情模式运行。Windows 浏览器测试使用 Microsoft Edge，测试产物存放在 Git 忽略的本地目录。

## 许可

项目原创代码采用 [MIT License](LICENSE)。地图、卫星图、字体、图标及依赖沿用各自上游条款。底图采用 Natural Earth 数据，地球纹理基于 NASA 戈达德科学可视化工作室的图像制作。[资源溯源与署名](docs/asset-licenses.md) · [依赖许可](docs/dependency-licenses.md)
