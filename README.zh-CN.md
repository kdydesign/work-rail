<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/logo-dark.svg">
    <img src="docs/readme/logo-light.svg" alt="WorkRail" width="460">
  </picture>
</p>

<p align="center"><a href="README.md">English</a> · <a href="README.ko.md">한국어</a> · <strong>简体中文</strong> · <a href="README.ja.md">日本語</a></p>

<h3 align="center">在同一个桌面工具箱中管理团队日程、开发环境和测试设备</h3>

<p align="center"><img src="docs/readme/workspace-overview.webp" width="1200" alt="同一工作区集成了仪表盘、日程管理、Node.js 版本管理、SSH 终端、API 测试、设备状态监控、FileRail 的 SFTP 文件传输和 DocRail 的 Markdown 文档阅读功能。"></p>

<p align="center">
  <a href="https://github.com/kdydesign/work-rail/stargazers"><img src="docs/readme/badge-star.svg" alt="GitHub stars"></a>
  <a href="https://github.com/kdydesign/work-rail/releases"><img src="docs/readme/badge-platform.svg" alt="Windows 11 x64 · macOS arm64"></a>
  <a href="package.json"><img src="docs/readme/badge-version.svg" alt="WorkRail 2.5.2"></a>
  <a href="LICENSE"><img src="docs/readme/badge-license.svg" alt="Apache-2.0"></a>
  <a href="https://github.com/kdydesign/work-rail/actions/workflows/app.yml"><img src="https://github.com/kdydesign/work-rail/actions/workflows/app.yml/badge.svg?branch=main" alt="Application CI"></a>
</p>

<p align="center"><a href="#install-windows"><strong>在 Windows 上安装</strong></a>　·　<a href="#install-mac"><strong>在 Mac 上安装</strong></a>　·　<a href="#app-help"><strong>帮助</strong></a>　·　<a href="#archify"><strong>架构图</strong></a></p>

## 为什么选择 WorkRail？

测试失败时，你可以在同一个应用中检查设备状态、通过 SSH 排查原因，再重新发送已保存的 API 请求。需要核对设计文档和发布时间时，也能随时查看。

按自己的习惯选择常用工具，安排 Home 面板。既可以独自使用，也可以在局域网内与团队成员共享指定项目的日程。

## 主要功能

| 工具 | 用途 |
| --- | --- |
| **Home** | 查看今日日程和服务器状态，执行收藏的请求。可将选定区域录制为 MP4 或 GIF，也可截取 PNG 图片。 |
| **PlanRail** | 用甘特图或日历管理设计、开发和测试日程，与已获批准的成员共享指定项目。 |
| **NodeRail** | 在 Windows、WSL2 和搭载 Apple 芯片的 Mac 上安装和切换 Node.js 版本。 |
| **TermRail** | 按项目对 SSH 服务器分组，在同一窗口并排使用多个终端并保存布局。 |
| **PostRail** | 保存 REST 请求，切换测试环境，每次执行时可使用不同的输入值。 |
| **DeviceRail** | 分别监控 SSH 和各项 HTTP(S) 或 TCP 服务，接收异常通知并执行已保存的命令。 |
| **FileRail** | 并排浏览本地和服务器上的文件夹，通过 SFTP 双向传输文件和文件夹。 |
| **DocRail** | 通过与正文同步滚动的目录浏览 Markdown 文档，查看链接、图片、语法高亮代码和 Mermaid 图表，还可以在本机保存副本。 |

<a id="install-windows"></a>

## 在 Windows 上安装

1. 打开 [WorkRail 最新发布页](https://github.com/kdydesign/work-rail/releases/latest)，在 **Assets** 中下载 Windows 11 x64 安装程序（`.exe`）。
2. 运行安装程序（.exe）。WorkRail 会安装到当前 Windows 用户账户。由于安装程序未签名，Windows 可能会提示无法验证发布者。

<a id="install-mac"></a>

## 在 Mac 上安装

1. 在运行 macOS 13 Ventura 或更高版本的 Apple 芯片 Mac 上，打开 [WorkRail 最新发布页](https://github.com/kdydesign/work-rail/releases/latest)，在 **Assets** 中下载名称含有 `mac-arm64` 且以 `-development.dmg` 结尾的文件。
2. 打开磁盘映像（.dmg），将 WorkRail 拖入“应用程序”文件夹，然后从该文件夹启动。

此 Mac 版本尚未通过 Apple 公证。首次打开时，macOS 可能会提示无法检查 WorkRail 是否含有恶意软件。如果确认 DMG 来自 WorkRail 官方发布页且值得信任，请先尝试打开一次，然后前往**系统设置 → 隐私与安全性 → 仍要打开**。[Apple 的说明](https://support.apple.com/zh-cn/102445)

<a id="app-help"></a>

## 帮助

按 **F1** 或点击标题栏中的 **?**，即可打开当前工具的离线帮助。你也可以搜索所有工具的帮助内容，或查阅[使用指南（韩文）](docs/release/user-guide.md)。

## 发布说明

[在 GitHub 上查看 WorkRail 发布说明](https://github.com/kdydesign/work-rail/releases)

<a id="archify"></a>

## 架构图

[Electron 运行架构](docs/architecture/2.5.1/runtime.svg) · [Home 和各项工具](docs/architecture/2.5.1/workrail.svg)

[区域捕获](docs/architecture/2.5.1/capture.svg) · [SFTP 文件传输](docs/architecture/2.5.1/filerail.svg) · [Markdown 文档浏览与保存](docs/architecture/2.5.1/docrail.svg)

图中使用韩文。解压[交互式架构图（ZIP）](https://github.com/kdydesign/work-rail/raw/refs/heads/main/docs/architecture/2.5.1/WorkRail-architecture.zip)后打开 `runtime.html`，即可离线浏览各张图。

## 本地测试与构建

<details>
<summary>从源码运行、测试和打包 WorkRail</summary>

要从源码运行 WorkRail，请先安装 Git 和 **Node.js 24.22.1**，然后执行以下命令。

```sh
git clone https://github.com/kdydesign/work-rail.git
cd work-rail
npm ci
npm run dev
```

开发模式会使用本机的 WorkRail 数据。自动测试使用临时配置，不会改动你的日常工作数据。

| 操作 | 命令 |
| --- | --- |
| 运行单元测试 | `npm run test:unit` |
| 验证整个应用，包括构建和 Electron 测试 | `npm run verify:app` |
| 构建应用 | `npm run build` |
| 在 Windows 上生成 x64 安装程序 | `npm run dist:win` |
| 在 Apple 芯片 Mac 上生成开发版 DMG | `npm run dist:mac:dev` |

</details>

## 许可证

WorkRail 采用 [Apache License 2.0](LICENSE)。随附的第三方组件遵循各自的[许可证和声明](resources/licenses/)。
