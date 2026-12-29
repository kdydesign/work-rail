<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/logo-dark.svg">
    <img src="docs/readme/logo-light.svg" alt="WorkRail" width="460">
  </picture>
</p>

<p align="center"><a href="README.md">English</a> · <a href="README.ko.md">한국어</a> · <a href="README.zh-CN.md">简体中文</a> · <strong>日本語</strong></p>

<h3 align="center">チームの予定、開発環境、テスト機器をひとつにまとめたデスクトップツールキット</h3>

<p align="center"><img src="docs/readme/workspace-overview.webp" width="1200" alt="ダッシュボード、予定管理、Node.js のバージョン管理、SSH ターミナル、API テスト、機器の状態確認、FileRail の SFTP ファイル転送、DocRail の Markdown 閲覧をひとつのワークスペースに集約。"></p>

<p align="center">
  <a href="https://github.com/kdydesign/work-rail/stargazers"><img src="docs/readme/badge-star.svg" alt="GitHub stars"></a>
  <a href="https://github.com/kdydesign/work-rail/releases"><img src="docs/readme/badge-platform.svg" alt="Windows 11 x64 · macOS arm64"></a>
  <a href="package.json"><img src="docs/readme/badge-version.svg" alt="WorkRail 2.5.1"></a>
  <a href="LICENSE"><img src="docs/readme/badge-license.svg" alt="Apache-2.0"></a>
  <a href="https://github.com/kdydesign/work-rail/actions/workflows/app.yml"><img src="https://github.com/kdydesign/work-rail/actions/workflows/app.yml/badge.svg?branch=main" alt="Application CI"></a>
</p>

<p align="center"><a href="#install-windows"><strong>Windows にインストールする</strong></a>　·　<a href="#install-mac"><strong>Mac にインストールする</strong></a>　·　<a href="#app-help"><strong>ヘルプ</strong></a>　·　<a href="#archify"><strong>構成図</strong></a></p>

## WorkRail を使う理由

テストに失敗したら、機器の状態を確認し、SSH で接続して原因を調べ、保存しておいた API リクエストを再送できます。設計書やリリース予定も同じアプリで確認できます。

よく使うツールを選び、Home のレイアウトを自分好みに調整できます。個人での利用はもちろん、同じ LAN 上のメンバーとプロジェクト単位で予定を共有できます。

## 主な機能

| ツール | できること |
| --- | --- |
| **Home** | 今日の予定やサーバーの状態を確認し、お気に入りのリクエストを実行できます。画面の一部を MP4 や GIF で録画したり、PNG で保存したりできます。 |
| **PlanRail** | 設計から開発、テストまでの予定をガントチャートやカレンダーで管理し、選んだプロジェクトを承認済みのメンバーと共有できます。 |
| **NodeRail** | Windows、WSL2、Apple シリコン搭載 Mac で Node.js のバージョンをインストールして切り替えられます。 |
| **TermRail** | SSH サーバーをプロジェクト別にまとめ、複数の端末を並べてレイアウトを保存できます。 |
| **PostRail** | 保存した REST リクエストを環境ごとに試したり、実行するたびに入力値を変えたりできます。 |
| **DeviceRail** | SSH と個々の HTTP(S)・TCP サービスを監視し、異常の通知を受け取ったり、保存したコマンドを実行したりできます。 |
| **FileRail** | ローカルとサーバーのフォルダーを並べて表示し、SFTP でファイルやフォルダーを送受信できます。 |
| **DocRail** | スクロールに連動する目次で Markdown 文書をたどれます。リンク、画像、コードの色分け、Mermaid 図に対応し、手元にコピーも保存できます。 |

<a id="install-windows"></a>

## Windows にインストールする

1. [WorkRail の最新リリース](https://github.com/kdydesign/work-rail/releases/latest)の **Assets** から、Windows 11 x64 用のインストーラー（`.exe`）をダウンロードします。
2. インストーラー（.exe）を実行します。現在の Windows ユーザーのみにインストールされます。署名されていないため、発行元を確認できないという警告が表示される場合があります。

<a id="install-mac"></a>

## Mac にインストールする

1. macOS 13 Ventura 以降の Apple Silicon Mac では、[WorkRail の最新リリース](https://github.com/kdydesign/work-rail/releases/latest)の **Assets** から、名前に `mac-arm64` を含み `-development.dmg` で終わるファイルをダウンロードします。
2. ディスクイメージ（.dmg）を開き、WorkRail を「アプリケーション」フォルダにドラッグして起動します。

この Mac 版は Apple の公証を受けていません。初回起動時に、悪意のあるソフトウェアが含まれていないことを確認できないと表示される場合があります。WorkRail の公式リリースから入手し、信頼できるファイルであることを確認したら、一度起動を試した後で「システム設定」→「プライバシーとセキュリティ」→「このまま開く」を選択してください。[Apple の案内](https://support.apple.com/ja-jp/102445)

<a id="app-help"></a>

## ヘルプ

**F1** キーを押すか、タイトルバーの **?** をクリックすると、使用中のツールのオフラインヘルプが開きます。全ツールのヘルプを検索できるほか、[利用ガイド（韓国語）](docs/release/user-guide.md)も参照できます。

## リリースノート

[GitHub で WorkRail のリリースノートを読む](https://github.com/kdydesign/work-rail/releases)

<a id="archify"></a>

## 構成図

[Electron の実行構成](docs/architecture/2.5.1/runtime.svg) · [Home と各ツール](docs/architecture/2.5.1/workrail.svg)

[範囲キャプチャ](docs/architecture/2.5.1/capture.svg) · [SFTP 転送](docs/architecture/2.5.1/filerail.svg) · [Markdown 文書の閲覧と保存](docs/architecture/2.5.1/docrail.svg)

図は韓国語です。[対話型の構成図（ZIP）](https://github.com/kdydesign/work-rail/raw/refs/heads/main/docs/architecture/2.5.1/WorkRail-architecture.zip)を展開して `runtime.html` を開くと、オフラインで各図をたどれます。

## ローカルでのテストとビルド

<details>
<summary>ソースからの起動、テスト、パッケージの作成</summary>

ソースから WorkRail を起動するには、Git と **Node.js 24.22.1** をインストールし、次のコマンドを実行します。

```sh
git clone https://github.com/kdydesign/work-rail.git
cd work-rail
npm ci
npm run dev
```

開発モードでは、このコンピュータに保存された WorkRail のデータを使用します。自動テストは一時プロファイルで実行されます。

| 操作 | コマンド |
| --- | --- |
| 単体テストを実行 | `npm run test:unit` |
| ビルドと Electron テストを含むアプリ全体の検証 | `npm run verify:app` |
| アプリをビルド | `npm run build` |
| Windows で x64 インストーラーを作成 | `npm run dist:win` |
| Apple Silicon Mac で開発用 DMG を作成 | `npm run dist:mac:dev` |

</details>

## ライセンス

WorkRail は [Apache License 2.0](LICENSE) で配布されています。同梱のサードパーティー製コンポーネントには、それぞれの[ライセンスと告知](resources/licenses/)が適用されます。
