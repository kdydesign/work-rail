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
  <a href="package.json"><img src="docs/readme/badge-version.svg" alt="WorkRail 2.5.0"></a>
  <a href="LICENSE"><img src="docs/readme/badge-license.svg" alt="Apache-2.0"></a>
  <a href="https://github.com/kdydesign/work-rail/actions/workflows/app.yml"><img src="https://github.com/kdydesign/work-rail/actions/workflows/app.yml/badge.svg?branch=main" alt="Application CI"></a>
</p>

<p align="center"><a href="#install-windows"><strong>在 Windows 上安装</strong></a>　·　<a href="#install-mac"><strong>在 Mac 上安装</strong></a>　·　<a href="docs/release/user-guide.md"><strong>使用指南（韩文）</strong></a>　·　<a href="#archify"><strong>架构图</strong></a></p>

在同一个桌面应用里查看今天到期的日程，通过 SSH 连接测试服务器，发送已保存的 API 请求，或通过 SFTP 传输构建文件。可以先在自己的电脑上使用，需要与团队共享日程时再连接局域网。

## 选择工具

| 菜单 | 用途 |
| --- | --- |
| **Home** | 查看今天到期的日程，执行收藏的请求，检查服务器状态。使用**区域捕获**录制操作过程或截取屏幕的一部分。 |
| **PlanRail** | 在甘特图和日历中安排设计、开发及测试，把选定的项目共享给已获批准的成员。 |
| **NodeRail** | 通过 Windows 上的 nvm-windows、WSL2 中的 nodenv，或 Apple 芯片 Mac 上的 nvm 和 nodenv 管理 Node.js。 |
| **TermRail** | 按项目对 SSH 服务器分组。把打开的标签页拖到另一终端的边缘，即可并排查看两个会话并保存布局。 |
| **PostRail** | 保护 API 密钥，使用不同的值重复发送 POST 请求。每个环境分别记录下一个序号。 |
| **DeviceRail** | 检查 SSH 和 HTTP(S) 或 TCP 服务的状态。可以将宏复制到其他服务器，也可以把常用命令移到列表顶部。 |
| **FileRail** | 通过 SFTP 传输文件和文件夹。将构建文件从文件资源管理器或 Finder 拖到服务器文件夹即可上传。 |
| **DocRail** | 拖入 Markdown 文件，借助联动目录和 Mermaid 图表阅读设计文档。将需要的文档保存在本机，下次从上次的位置继续阅读。 |

<a id="install-windows"></a>

## 在 Windows 上安装

1. 打开 [WorkRail 最新发布页](https://github.com/kdydesign/work-rail/releases/latest)，在 **Assets** 中下载 Windows 11 x64 安装程序（`.exe`）。
2. 运行安装程序（.exe）。WorkRail 会安装到当前 Windows 用户账户。由于安装程序未签名，Windows 可能会提示无法验证发布者。

<a id="install-mac"></a>

## 在 Mac 上安装

1. 在运行 macOS 13 Ventura 或更高版本的 Apple 芯片 Mac 上，打开 [WorkRail 最新发布页](https://github.com/kdydesign/work-rail/releases/latest)，在 **Assets** 中下载名称含有 `mac-arm64` 且以 `-development.dmg` 结尾的文件。
2. 打开磁盘映像（.dmg），将 WorkRail 拖入“应用程序”文件夹，然后从该文件夹启动。

此 Mac 版本尚未通过 Apple 公证。首次打开时，macOS 可能会提示无法检查 WorkRail 是否含有恶意软件。如果确认 DMG 来自 WorkRail 官方发布页且值得信任，请先尝试打开一次，然后前往**系统设置 → 隐私与安全性 → 仍要打开**。[Apple 的说明](https://support.apple.com/zh-cn/102445)

## 从 Home 上传构建文件

1. 在 **FileRail → 添加服务器** 中输入 SFTP 服务器名称、主机、端口和用户名，然后保存。
2. 在 **Home → FileRail 服务器** 中选择已保存的服务器。接受新主机密钥前，请确认指纹与管理员提供的一致。
3. 打开目标文件夹，将文件从文件资源管理器或 Finder 拖到文件列表中，即可开始上传。

要将服务器放在日程旁边，请点击日期旁的“编辑小组件”。拖动标题可移动小组件，拖动右下角可调整大小。布局保存在本机。

## 用两个不同的值测试 API

打开已保存的 POST 请求，确认目标环境和测试 API。该 API 需要能接收 JSON 中的 `name` 字段。

1. 开启**重复发送**，添加名为 `name` 的重复键，选择**值列表**。
2. 打开**编辑值列表**，在第一栏输入 `test`。点击 **＋** 添加第二栏，输入 `service`，然后点击**应用**。
3. 在 JSON 正文中输入 `{"name":"${name}"}`，点击**发送 2 次**，即可依次发送 `test` 和 `service`。

发送次数由列表中的值数量决定。将请求保存为收藏后，从 Home 执行时默认只发送第一个值。要发送两个值，请开启**重复发送**。

## 录制演示或截取屏幕

在 **Home → 区域捕获** 中选择 **区域录制**，拖动鼠标框出要分享的部分，然后选择 **开始录制**。点击计时器旁的按钮停止录制，再从小组件中选择 **打开保存文件夹** 即可找到录制文件。

需要静态图片时，选择 **截图** 并拖动鼠标框选区域。图片默认复制到剪贴板，可以直接粘贴。在 **捕获设置** 中，可以选择 MP4 或 GIF 作为录制格式。截图可以保存为 PNG、复制到剪贴板，或同时保存并复制。默认快捷键为 **Ctrl+Shift+G**（开始或停止录制）和 **Ctrl+Shift+S**（截图）。

如果 Mac 提示需要录屏权限，请在 **系统设置 → 隐私与安全性** 中允许 WorkRail 录制屏幕，然后重新打开应用。

## 本地测试与构建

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

## 发布说明

[在 GitHub 上查看 WorkRail 发布说明](https://github.com/kdydesign/work-rail/releases)

## 如何使用帮助

按 **F1** 或点击标题栏中的**问号（?）**，即可打开当前菜单的离线帮助。在顶部选择菜单，再从左侧目录选择主题。应用设置和系统托盘的用法可在“通用”中找到。

如果不确定该选哪个菜单，可以输入 `SFTP` 等关键词搜索所有帮助主题。点击正文中的截图可将其放大，按 **Esc** 返回正文。

<a id="archify"></a>

## WorkRail 架构图

查看从选择屏幕区域到保存文件的过程，以及 FileRail 从连接服务器到处理同名文件的流程。图中使用韩文。 [Electron 运行架构](docs/architecture/2.2.1/runtime.svg) · [菜单结构图](docs/architecture/2.2.1/workrail.svg) · [区域捕获流程](docs/architecture/2.2.1/capture.svg) · [FileRail 传输流程](docs/architecture/2.2.1/filerail.svg) · [交互式结构图（ZIP）](https://github.com/kdydesign/work-rail/raw/refs/heads/main/docs/architecture/2.2.1/WorkRail-architecture.zip)

## 许可证

WorkRail 采用 [Apache License 2.0](LICENSE)。随附的第三方组件遵循各自的[许可证和声明](resources/licenses/)。
