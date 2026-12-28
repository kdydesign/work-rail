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
  <a href="package.json"><img src="docs/readme/badge-version.svg" alt="WorkRail 2.5.1"></a>
  <a href="LICENSE"><img src="docs/readme/badge-license.svg" alt="Apache-2.0"></a>
  <a href="https://github.com/kdydesign/work-rail/actions/workflows/app.yml"><img src="https://github.com/kdydesign/work-rail/actions/workflows/app.yml/badge.svg?branch=main" alt="Application CI"></a>
</p>

<p align="center"><a href="#install-windows"><strong>Install on Windows</strong></a>　·　<a href="#install-mac"><strong>Install on Mac</strong></a>　·　<a href="docs/release/user-guide.md"><strong>User guide (Korean)</strong></a>　·　<a href="#archify"><strong>Architecture</strong></a></p>

Check today’s deadlines, open a terminal on a test server, send a saved API request and transfer a build over SFTP from one desktop app. Start on your own computer and connect to your team’s LAN when you want to share schedules.

## Choose a tool

| Menu | What you can do |
| --- | --- |
| **Home** | See what’s due today, run a favorite request and check a server before connecting. Use **Area capture** to record a demo or take a screenshot. |
| **PlanRail** | Plan design, development and QA on a Gantt chart or calendar. Share selected projects with approved teammates. |
| **NodeRail** | Manage Node.js with nvm-windows, nodenv in WSL2, or nvm and nodenv on Apple Silicon. |
| **TermRail** | Group SSH servers by project. Drag an open tab to the edge of another terminal to see both sessions side by side, then save the layout. |
| **PostRail** | Save REST requests, protect API keys and test a POST with a different value on each run. Each environment keeps its own sequence numbers. |
| **DeviceRail** | Check SSH and HTTP(S) or TCP services. Copy a macro to another server and arrange the commands you use most at the top. |
| **FileRail** | Transfer files and folders over SFTP. Drag a build from File Explorer or Finder onto a remote folder to upload it. |
| **DocRail** | Drop a Markdown file to read it with a live outline and Mermaid diagrams. Save a local copy to pick up where you left off. |

<a id="install-windows"></a>

## Install on Windows

1. Open the [latest WorkRail release](https://github.com/kdydesign/work-rail/releases/latest). Under **Assets**, download the Windows 11 x64 installer ending in `.exe`.
2. Run the installer (.exe). It installs WorkRail for your Windows account. Windows may show an unknown-publisher warning for this unsigned installer.

<a id="install-mac"></a>

## Install on Mac

1. On an Apple Silicon Mac running macOS 13 Ventura or later, open the [latest WorkRail release](https://github.com/kdydesign/work-rail/releases/latest). Under **Assets**, download the `mac-arm64` file ending in `-development.dmg`.
2. Open the disk image (.dmg), drag WorkRail into **Applications**, then launch it from there.

This Mac build has not been notarized by Apple. On first launch, macOS may say it cannot check WorkRail for malicious software. If you downloaded the DMG from the official WorkRail release and trust it, try opening the app once, then go to **System Settings → Privacy & Security → Open Anyway**. [Apple’s guide to opening trusted apps](https://support.apple.com/en-us/102445)

## Upload a build from Home

1. In **FileRail → Add server**, give your SFTP server a name, enter the host, port and username, then save.
2. Open **Home → FileRail server** and select the saved server. Check the host key fingerprint with your administrator before accepting a new key.
3. Open the destination folder. Drag a file from File Explorer or Finder into the file list to start the upload.

To keep your server next to your schedule, choose **Edit widgets** beside the date. Drag a widget by its title to move it or by its lower-right corner to resize it. Your layout is saved on this computer.

## Test an API with two different values

Open a saved POST request for a test API that accepts a JSON field called `name`. Check the target environment before sending.

1. Turn on **Repeat request**. Add a repeat key named `name` and choose **Value list**.
2. Open **Edit value list**, enter `test`, then click **+** and enter `service`. Click **Apply**.
3. Set the JSON body to `{"name":"${name}"}`. Click **Send ×2** to send `test` first and `service` second.

The list sets the number of requests. If you save the request as a favorite, Home sends only the first value unless you turn on **Repeat request**.

## Record a demo or capture a screenshot

In **Home → Area capture**, choose **Record area**, drag around the part of the screen you want to share, then select **Start recording**. Stop from the recording timer. Choose **Open save folder** in the widget to find the recording.

For a still image, choose **Screenshot** and drag over the area. The image is copied to the clipboard by default. **Capture settings** lets you choose MP4 or GIF for recordings and save screenshots as PNG, copy them to the clipboard, or do both. The default shortcuts are **Ctrl+Shift+G** to start or stop recording and **Ctrl+Shift+S** for a screenshot.

On Mac, if WorkRail asks for permission to record the screen, allow it under **System Settings → Privacy & Security** and reopen WorkRail.

## Local testing and builds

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

## Release notes

[Read the WorkRail release notes on GitHub.](https://github.com/kdydesign/work-rail/releases)

## Using Help

Press **F1** or click the **?** in the title bar to open offline help for the current menu. Choose a menu at the top and a topic on the left. Use **General** for app settings and tray behavior.

Search for a term such as `SFTP` to find topics across all menus. Click a screenshot to enlarge it and press **Esc** to return to the article.

<a id="archify"></a>

## Inside WorkRail

Follow a screen capture from selection to saving, or a file transfer from connection to conflict resolution. The diagrams are in Korean. [Electron architecture](docs/architecture/2.2.1/runtime.svg) · [Menu overview](docs/architecture/2.2.1/workrail.svg) · [Area capture](docs/architecture/2.2.1/capture.svg) · [FileRail transfer](docs/architecture/2.2.1/filerail.svg) · [Interactive diagrams (ZIP)](https://github.com/kdydesign/work-rail/raw/refs/heads/main/docs/architecture/2.2.1/WorkRail-architecture.zip)

## License

WorkRail is licensed under the [Apache License 2.0](LICENSE). Bundled third-party components retain their respective [licenses and notices](resources/licenses/).
