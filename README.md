<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/logo-dark.svg">
    <img src="docs/readme/logo-light.svg" alt="WorkRail" width="460">
  </picture>
</p>

<p align="center"><strong>English</strong> · <a href="README.ko.md">한국어</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.ja.md">日本語</a></p>

<h3 align="center">One desktop toolkit for team schedules, development environments and test devices.</h3>

<p align="center"><img src="docs/readme/workspace-overview.webp" width="1200" alt="One workspace for the dashboard, schedules, Node.js versions, SSH sessions, API tests, device status, SFTP transfers in FileRail and Markdown reading in DocRail."></p>

<p align="center">
  <a href="https://github.com/kdydesign/work-rail/stargazers"><img src="docs/readme/badge-star.svg" alt="GitHub stars"></a>
  <a href="https://github.com/kdydesign/work-rail/releases"><img src="docs/readme/badge-platform.svg" alt="Windows 11 x64 · macOS arm64"></a>
  <a href="package.json"><img src="docs/readme/badge-version.svg" alt="WorkRail 2.5.2"></a>
  <a href="LICENSE"><img src="docs/readme/badge-license.svg" alt="Apache-2.0"></a>
  <a href="https://github.com/kdydesign/work-rail/actions/workflows/app.yml"><img src="https://github.com/kdydesign/work-rail/actions/workflows/app.yml/badge.svg?branch=main" alt="Application CI"></a>
</p>

<p align="center"><a href="#install-windows"><strong>Install on Windows</strong></a>　·　<a href="#install-mac"><strong>Install on Mac</strong></a>　·　<a href="#app-help"><strong>Help</strong></a>　·　<a href="#archify"><strong>Architecture</strong></a></p>

## Why WorkRail?

When a test fails, you can check the device, open an SSH session and replay the API request in the same app. Keep the design notes and the release schedule close at hand while you investigate.

Arrange your Home dashboard around the tools you use most. Work on your own or share selected projects with teammates over your local network.

## Features

| Tool | What you can do |
| --- | --- |
| **Home** | See today’s schedule, check servers and run favorite requests. Record part of your screen as MP4 or GIF, or take a PNG screenshot. |
| **PlanRail** | Track design, development and testing on a Gantt chart or calendar. Share selected projects with approved teammates. |
| **NodeRail** | Install and switch Node.js versions on Windows, in WSL2 and on Apple Silicon Macs. |
| **TermRail** | Group SSH servers by project, work in split terminals and save layouts for later. |
| **PostRail** | Save REST requests, switch environments and test an API with a different input on each run. |
| **DeviceRail** | Monitor SSH and individual HTTP(S) or TCP services, get alerts and run saved commands. |
| **FileRail** | Browse local and remote folders side by side. Upload and download files and folders over SFTP. |
| **DocRail** | Read Markdown with a live outline, links, images, syntax highlighting and Mermaid diagrams. Save a local copy for later. |

<a id="install-windows"></a>

## Install on Windows

1. Open the [latest WorkRail release](https://github.com/kdydesign/work-rail/releases/latest). Under **Assets**, download the Windows 11 x64 installer ending in `.exe`.
2. Run the installer (.exe). It installs WorkRail for your Windows account. Windows may show an unknown-publisher warning for this unsigned installer.

<a id="install-mac"></a>

## Install on Mac

1. On an Apple Silicon Mac running macOS 13 Ventura or later, open the [latest WorkRail release](https://github.com/kdydesign/work-rail/releases/latest). Under **Assets**, download the `mac-arm64` file ending in `-development.dmg`.
2. Open the disk image (.dmg), drag WorkRail into **Applications**, then launch it from there.

This Mac build has not been notarized by Apple. On first launch, macOS may say it cannot check WorkRail for malicious software. If you downloaded the DMG from the official WorkRail release and trust it, try opening the app once, then go to **System Settings → Privacy & Security → Open Anyway**. [Apple’s guide to opening trusted apps](https://support.apple.com/en-us/102445)

<a id="app-help"></a>

## Help

Press **F1** or click **?** in the title bar for offline help with the current tool. You can also search across all tools or browse the [user guide (Korean)](docs/release/user-guide.md).

## Release notes

[Read the WorkRail release notes on GitHub.](https://github.com/kdydesign/work-rail/releases)

<a id="archify"></a>

## Architecture

[Electron architecture](docs/architecture/2.5.1/runtime.svg) · [Home and tools](docs/architecture/2.5.1/workrail.svg)

[Area capture](docs/architecture/2.5.1/capture.svg) · [SFTP transfers](docs/architecture/2.5.1/filerail.svg) · [Markdown and saved documents](docs/architecture/2.5.1/docrail.svg)

The diagrams are in Korean. Extract the [Interactive diagrams (ZIP)](https://github.com/kdydesign/work-rail/raw/refs/heads/main/docs/architecture/2.5.1/WorkRail-architecture.zip) and open `runtime.html` to explore them offline.

## Local testing and builds

<details>
<summary>Run from source, test and package WorkRail</summary>

To run WorkRail from source, install Git and Node.js **24.22.1**, then run the following commands.

```sh
git clone https://github.com/kdydesign/work-rail.git
cd work-rail
npm ci
npm run dev
```

Development mode uses your local WorkRail data. The automated tests use temporary profiles.

| Task | Command |
| --- | --- |
| Run unit tests | `npm run test:unit` |
| Check the whole app, including the build and Electron tests | `npm run verify:app` |
| Build the app | `npm run build` |
| Create a Windows x64 installer on Windows | `npm run dist:win` |
| Create a development DMG on an Apple Silicon Mac | `npm run dist:mac:dev` |

</details>

## License

WorkRail is licensed under the [Apache License 2.0](LICENSE). Bundled third-party components retain their respective [licenses and notices](resources/licenses/).
