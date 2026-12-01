# Bundled assets and attribution / 随包资源与署名

| 本地路径 | 来源及用途 | 许可 |
| --- | --- | --- |
| `public/globe/countries.geojson` | Natural Earth 1:110m Admin 0 Countries v5.1.1，保留名称、代码和简化精度的几何 | 公共领域 |
| `public/globe/earth.webp` | NASA SVS 3615 的无云 Blue Marble Next Generation（2048 × 1024），结合 Natural Earth 海陆遮罩重新配色和编码 | NASA 媒体可复用，Natural Earth 数据为公共领域 |
| `public/globe/boundaries.png` | 同一数据的国家边界栅格图层 | 公共领域 |
| `public/globe/country-ids.png` 和 `country-index.json` | 从同一 1:110m 数据生成的国家编号纹理与代码索引，供球面着色和点击使用 | 公共领域 |
| `public/globe/cities.json` | Natural Earth 1:50m Populated Places v5.1.2，提取名称、地区和经纬度，共 1,248 个具有两字母代码的条目 | 公共领域 |
| `public/globe/stars.png` | 项目程序生成的背景星点 | 项目自制视觉 |
| `public/mark.svg`、`src-tauri/icons/` | PersonalOS 应用标志 | 项目自制视觉 |
| `@fontsource-variable/inter`、`@fontsource-variable/jetbrains-mono` | 本地嵌入的 Inter 与 JetBrains Mono 字体 | SIL Open Font License 1.1 |
| `lucide-react` | 界面线条图标 | ISC 和 MIT，详见包内许可证 |

Made with Natural Earth. 数据集的默认边界采用 Natural Earth 的既定口径，仅用于地理可视化。

卫星图署名 NASA/Goddard Space Flight Center Scientific Visualization Studio。Blue Marble Next Generation 数据由 Reto Stöckli（NASA/GSFC）与 NASA Earth Observatory 提供。

- [Natural Earth 许可声明](https://www.naturalearthdata.com/about/terms-of-use/)
- [Natural Earth 1:110m Admin 0 Countries](https://www.naturalearthdata.com/downloads/110m-cultural-vectors/)
- [v5.1.1 源 GeoJSON](https://github.com/nvkelso/natural-earth-vector/blob/v5.1.1/geojson/ne_110m_admin_0_countries.geojson)
- [Natural Earth 1:50m Populated Places](https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-populated-places/)
- [v5.1.2 城市源 GeoJSON](https://github.com/nvkelso/natural-earth-vector/blob/v5.1.2/geojson/ne_50m_populated_places.geojson)
- [NASA SVS 3615 及署名](https://svs.gsfc.nasa.gov/3615/)
- [NASA SVS FAQ on reuse](https://svs.gsfc.nasa.gov/help/#frequently-asked-questions)
- [NASA images and media usage guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/)
- [Inter 字体许可证](https://github.com/rsms/inter/blob/master/LICENSE.txt)
- [JetBrains Mono 字体许可证](https://github.com/JetBrains/JetBrainsMono/blob/master/OFL.txt)
- [Lucide 图标许可证](https://lucide.dev/license)

随包资源已经生成，构建时无需下载地图。字体和图标的许可文本随应用存放在 `/licenses/`。重新生成本版纹理可运行 `python scripts/build-globe-assets.py <Natural Earth 源 GeoJSON> --satellite <NASA SVS 无云 JPG>`，此维护脚本需要 Pillow。

The Earth texture is adapted from the cloud-free `earth_noClouds.0330.jpg` credited on the NASA SVS page. NASA's media guidelines apply, including the restrictions on NASA branding and implied endorsement. Natural Earth declares its raster and vector data public domain. The original source-code MIT license does not replace third-party terms. Screenshots in `docs/demo/` reproduce these assets under the same terms and contain fictional workspace records.

运行 `python scripts/build-place-catalog.py <Natural Earth 1:50m 城市源 GeoJSON>` 可重新生成城市目录和编号纹理。城市搜索还使用浏览器内置的 Intl 国家名称。国家纹理使用数据集的两字母代码，科索沃使用 `XK`。没有可用边界的地区仍可保存坐标、查看城市和计入实际到访。
