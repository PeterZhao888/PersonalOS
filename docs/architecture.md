# PersonalOS 架构

## 运行方式

Windows 桌面端由 Tauri 创建 WebView2 窗口。Vite 构建的静态前端随可执行文件打包。浏览器预览使用相同的 React 界面、3D 地球、时钟和行情目录，个人数据库的状态显示为「浏览器预览」。

```mermaid
flowchart LR
  UI[React 界面] -->|个人命令与摘要| Repo[Rust PersonalRepository]
  Repo --> Personal[(personalos.db)]
  Repo --> Backup[SQLite Backup API / ZIP]
  Repo --> Context[确定性 Markdown / JSON]
  UI -->|行情命令| Market[Rust MarketService]
  Market --> Catalog[(market-cache.db)]
  Market -->|HTTPS| Adapter[Gold API / Coinbase Exchange / FRED CSV]
  Market --> Credentials[Windows Credential Manager]
  UI --> Clock[Intl / IANA 时区]
  UI --> Earth[Three.js / 本地资源]
```

## 前端

- `src/app` 管理 hash 导航、侧栏、快速跳转与窗口布局。桌面首页的中间栏与右侧全球信息栏分别滚动。紧凑窗口将全球信息栏排到概览之后。
- `src/features/places` 负责 Three.js 球体、轨道控制、大气着色器、经纬度投影和 2D 地点列表。概览与 Places 共用场景。场景按需加载，像素比上限为 1.5，刷新限约 30 fps，页面隐藏或预览离开可见区时暂停。退出页面时释放场景资源。国家边界可以单独切换。
- `personal_read` 的足迹结果驱动首页与 Places 的着色和标记。国家 ID 纹理与图例映射将到访国家投影至同一球面，点选以射线与同一纹理像素识别国家。演示坐标来自 `fixtures/demo-places.ts`。
- 档案、项目、事件和地点的表单经 `personal_write` 提交。提交成功后，应用重新读取相应模块、首页摘要和需要更新的足迹。项目文件先经用户选择与预览，再与项目正文一起保存。
- `src/features/world` 使用 `Intl.DateTimeFormat` 显示世界时钟。Overview 行情和 World 使用同一份报价与设置。品种链接可直接打开历史走势、口径、来源、报价时间和抓取时间。
- ECharts 用于项目状态和真实历史行情，按需加载。React state 管理交互状态，浏览器存储用于非敏感的动效偏好。

## Rust 边界

WebView 通过 `workspace_summary`、`personal_read`、`personal_write`、`asset_read`、`asset_write` 和 `set_display_scale` 访问个人库。写入动作由 Rust 枚举限定，校验后使用参数化 SQL 在事务中提交。显示比例保存在个人库，应用启动时通过 WebView2 恢复。

Phase 5 的附件和备份通过专用命令使用 Windows 文件选择器。项目打开命令以项目 ID 和关联类型定位已保存的文件夹、受支持文档或 HTTP(S) 链接。备份写到临时文件后再移动到目标路径，恢复使用 SQLite 的目标事务及经过校验的保护快照。一个数据目录同一时间由一个 Phase 5 实例写入。

行情命令使用独立数据库。Rust 适配不同来源、校验结果并控制刷新频率。网络请求在阻塞工作线程完成，WebView 读取缓存可独立进行。各报价请求失败时保留同一来源的最近成功缓存。缺失价格和时间戳为 JSON `null`。详见[行情数据源](market-data-providers.md)。
