# 行情数据源

应用面向单人本地使用。Rust 使用 libcurl 与 Windows 原生 TLS，按固定品种和时间范围下载行情。报价及历史保存在独立 SQLite 缓存中。

## 已采用的数据源

| 提供商 | 品种与口径 | 免费额度与接入 | 延迟与历史 |
| --- | --- | --- | --- |
| Gold API | XAU/USD、XAG/USD，综合现货参考价，美元 / 金衡盎司 | 最新价免密钥，服务商公布无固定额度，建议缓存至少 30 秒。免费账户的历史和 OHLC 合计 10 请求 / 小时，共用同一 Key。 | 最新价约每 30 秒更新一次，`updatedAt` 是 Gold API 向上游取价时间。配置 Key 后可获取 UTC 日均价，支持 1W 至 1Y。 |
| Coinbase Exchange | BTC/USD，Coinbase BTC-USD 现货最近成交，美元 / BTC | 公开 REST，免账户、免密钥。每 IP 10 请求 / 秒，突发 15。 | 最新报价时间来自实际成交。每次 K 线请求最多 300 个区间。使用完成的小时和日 K 线收盘价，支持 1D、1W、1M、3M、1Y。 |
| FRED 官方 CSV 下载 | SP500、NASDAQCOM、VIXCLS、DEXCHUS、DCOILWTICO | 单序列官方导出，免密钥。未找到公开的下载请求额度，本应用每序列最多每小时启动一次更新。 | 三个指数使用日收盘价。DEXCHUS 是 H.10 纽约午间买入参考价，通常按周发布。WTI 是美国 EIA 库欣现货 FOB 日度观察值。均支持 1W 至 1Y，不提供日内曲线。 |

Gold API 条款允许应用使用其接口，服务商说明存在上游回退，未承诺长期 SLA。Coinbase 的公开市场数据许可允许单人个人或研究用途，限制对外再分发。FRED 的个人条款允许个人非商业下载和可视化，原始版权归各数据所有方。此处使用官方公开的逐序列 CSV 下载渠道，FRED API 的专门条款限制缓存，应用没有采用该 API。列表和详情保留来源，详情显示相应版权归属。FRED 和各发布机构的长期历史与数据口径比较稳定，CSV 下载格式及发布滞后仍可能变化。应用只缓存最近约一年数据。 [Gold API 文档](https://gold-api.com/docs) · [Gold API 指南](https://gold-api.com/llms.txt) · [Gold API 定价](https://gold-api.com/pricing) · [Gold API 条款](https://gold-api.com/terms) · [Coinbase ticker](https://docs.cdp.coinbase.com/api-reference/exchange-api/rest-api/products/get-product-ticker) · [Coinbase candles](https://docs.cdp.coinbase.com/api-reference/exchange-api/rest-api/products/get-product-candles) · [Coinbase 配额](https://docs.cdp.coinbase.com/exchange/rest-api/rate-limits) · [Coinbase 数据条款](https://www.coinbase.com/legal/market_data) · [FRED 官方 CSV 下载](https://fred.stlouisfed.org/help/data/downloading/using-the-download-data-link) · [FRED 个人条款](https://fred.stlouisfed.org/legal/terms/) · [FRED API 条款](https://fred.stlouisfed.org/docs/api/terms_of_use.html)

### 日度序列口径

| 品种 | 单位 | 观察口径 | 涨跌基准 |
| --- | --- | --- | --- |
| 标普 500 | 指数点 | S&P Dow Jones Indices LLC 的 SP500 日收盘 | 上一有效收盘 |
| 纳斯达克综合 | 指数点 | Nasdaq, Inc. 的 NASDAQCOM 日收盘 | 上一有效收盘 |
| VIX | 指数点 | Cboe 的 VIXCLS 日收盘 | 上一有效收盘 |
| USD/CNY | CNY / USD | 美联储 H.10 美元兑人民币 CNY 现货参考序列。取样地为纽约，具体是午间电汇买入价；无法从该序列证明成交场地或等同境内银行间盘口。 | 上一有效观测 |
| WTI | USD / 桶 | EIA 的库欣 WTI 现货 FOB | 上一有效观测 |

BTC 以同一交易场所的上一 UTC 日收盘为基准。贵金属在配置历史 Key 并成功获得数据后，与上一可用 UTC 日均价比较。无可比基准时，涨跌留空。WTI 的基准为零或负值时，仅显示价差。FRED 日度数据保留观察日期精度，界面另列应用成功抓取时间。 [SP500](https://fred.stlouisfed.org/series/SP500) · [NASDAQCOM](https://fred.stlouisfed.org/series/NASDAQCOM) · [VIXCLS](https://fred.stlouisfed.org/series/VIXCLS) · [DEXCHUS](https://fred.stlouisfed.org/series/DEXCHUS) · [DCOILWTICO](https://fred.stlouisfed.org/series/DCOILWTICO)

## 提供商限制

DXY 在界面中显示为 Unavailable。模板保留品种定义，启用行情需要获准来源的接口和授权。其他品种在来源拒绝访问、超时或限额时保留同一来源最近的成功缓存，旧值标为 Stale，无缓存时显示 Unavailable。服务的地区可用性与时效随提供商变化。[ICE 指数数据目录](https://developer.ice.com/fixed-income-data-services/catalog/ice-data-indices-currency-indices)

模板分发的是行情适配器代码。运行时取得的数值和历史记录继续受服务商和序列所有方的条件约束。随模板发布的演示截图采用离线行情空状态。


## 更新、状态和密钥

- 默认前台间隔 5 分钟，可选 5–60 分钟。隐藏、最小化或后台窗口采用三倍间隔。手动刷新仍服从来源的最短间隔、请求锁和退避。
- Gold API 与 Coinbase 最新价每个品种至少间隔 60 秒。Coinbase 小时线最短 15 分钟、日线最短 1 小时。贵金属历史每品种最短 4 小时。每批最多并发 3 个任务。遇到网络或服务端暂时错误，短暂等待后重试一次，后续按失败次数指数退避。遇到 429 时按 `Retry-After`，无该字段时默认等待 15 分钟，同一来源共享对应冷却。
- Live 仅用于最近十分钟内的 Gold API 上游取价或 Coinbase 成交。日线在市场正常时段标为 Delayed，标普、Nasdaq 和 VIX 在已知常规会话外标为 Closed。标普和 Nasdaq 另按 2026–2027 官方节假日和部分提前收盘日历判断。VIX 特殊节假日、临时停牌与异常会话未接入。 [NYSE](https://www.nyse.com/trade/hours-calendars) · [Nasdaq 2026](https://www.nasdaq.com/trading-calendar) · [Nasdaq 2027](https://www.nasdaq.com/docs/2027-trading-calendar) · [VIX 计算时段](https://www.cboe.com/tradable_products/vix/vix_options/specifications)
- 需要贵金属历史时，可创建 [Gold API 免费账户](https://gold-api.com/pricing)，生成 API Key，然后填入 Settings → Market Data → Gold API Key。密钥使用 Windows Credential Manager 本地账户存储，读取状态只返回是否已配置。正式行情 SQLite、前端包和日志不保存密钥。隔离运行将测试密钥保存在进程内存中。
