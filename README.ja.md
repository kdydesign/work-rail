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

<p align="center"><a href="#install-windows"><strong>Windows にインストールする</strong></a>　·　<a href="#install-mac"><strong>Mac にインストールする</strong></a>　·　<a href="docs/release/user-guide.md"><strong>利用ガイド（韓国語）</strong></a>　·　<a href="#archify"><strong>構成図</strong></a></p>

今日の締め切りを確認し、テストサーバーに SSH で接続したり、保存した API リクエストを送信したり、SFTP でビルドを転送したりできます。自分の PC で始めて、予定をチームと共有するときに LAN に接続してください。

## 用途から選ぶ

| メニュー | できること |
| --- | --- |
| **Home** | 今日が期限の予定を確認し、お気に入りのリクエストを実行したり、サーバーの状態を確認したりできます。**範囲キャプチャ**で操作の録画やスクリーンショットの撮影もできます。 |
| **PlanRail** | 設計・開発・QA の日程をガントチャートやカレンダーで管理し、選んだプロジェクトを承認済みのメンバーと共有できます。 |
| **NodeRail** | Windows の nvm-windows、WSL2 の nodenv、Apple Silicon の nvm・nodenv で Node.js を管理できます。 |
| **TermRail** | SSH サーバーをプロジェクト別にまとめられます。開いているタブを別のターミナルの端にドラッグすると、2 つのセッションを並べてレイアウトを保存できます。 |
| **PostRail** | API キーを保護し、毎回異なる値で POST を送信できます。連番は環境ごとに記録されます。 |
| **DeviceRail** | SSH と HTTP(S)・TCP サービスの状態を確認できます。マクロを別のサーバーに複製したり、よく使うコマンドを先頭に移動したりできます。 |
| **FileRail** | SFTP でファイルやフォルダーを転送できます。エクスプローラーや Finder からサーバーのフォルダーにビルドファイルをドラッグすると、アップロードが始まります。 |
| **DocRail** | Markdown ファイルをドロップして、目次や Mermaid の図と一緒に読めます。必要な文書を端末に保存すれば、次回は続きから開けます。 |

<a id="install-windows"></a>

## Windows にインストールする

1. [WorkRail の最新リリース](https://github.com/kdydesign/work-rail/releases/latest)の **Assets** から、Windows 11 x64 用のインストーラー（`.exe`）をダウンロードします。
2. インストーラー（.exe）を実行します。現在の Windows ユーザーのみにインストールされます。署名されていないため、発行元を確認できないという警告が表示される場合があります。

<a id="install-mac"></a>

## Mac にインストールする

1. macOS 13 Ventura 以降の Apple Silicon Mac では、[WorkRail の最新リリース](https://github.com/kdydesign/work-rail/releases/latest)の **Assets** から、名前に `mac-arm64` を含み `-development.dmg` で終わるファイルをダウンロードします。
2. ディスクイメージ（.dmg）を開き、WorkRail を「アプリケーション」フォルダにドラッグして起動します。

この Mac 版は Apple の公証を受けていません。初回起動時に、悪意のあるソフトウェアが含まれていないことを確認できないと表示される場合があります。WorkRail の公式リリースから入手し、信頼できるファイルであることを確認したら、一度起動を試した後で「システム設定」→「プライバシーとセキュリティ」→「このまま開く」を選択してください。[Apple の案内](https://support.apple.com/ja-jp/102445)

## Home からビルドファイルをアップロードする

1. **FileRail → サーバーを追加** で SFTP サーバーの名前、ホスト、ポート、ユーザー名を入力して保存します。
2. **Home → FileRail サーバー** で登録したサーバーを選びます。新しいホスト鍵を承認する前に、管理者から受け取ったフィンガープリントと一致することを確認してください。
3. 転送先のフォルダーを開き、エクスプローラーまたは Finder からファイル一覧にファイルをドラッグすると、アップロードが始まります。

サーバーを予定の横に配置するには、日付の横の「ウィジェットを編集」を選びます。タイトルをドラッグすると移動し、右下の角をドラッグするとサイズを変更できます。配置はこのパソコンに保存されます。

## 2 つの値で API をテストする

JSON の `name` フィールドを受け取るテスト用 API の保存済み POST リクエストを開き、送信先の環境を確認します。

1. **繰り返し送信**をオンにし、繰り返しキー `name` を追加して**値リスト**を選びます。
2. **値リストを編集**を開き、最初の欄に `test` を入力します。**＋** で追加した欄に `service` を入力し、**適用**を押します。
3. JSON 本文に `{"name":"${name}"}` を入力します。**2 回送信**を押すと、`test`、`service` の順で送信されます。

送信回数はリストの値の数で決まります。お気に入りに保存して Home から実行すると、最初の値だけが送信されます。両方を送るには**繰り返し送信**をオンにします。

## デモを録画する・スクリーンショットを撮る

**Home → 範囲キャプチャ**で **範囲録画**を選び、共有したい範囲をドラッグして **録画開始**を押します。タイマーの横で録画を停止し、ウィジェットの **保存フォルダーを開く** から録画ファイルを確認できます。

静止画を撮るには **スクリーンショット** を選んで範囲をドラッグします。初期設定では画像がクリップボードにコピーされ、そのまま貼り付けられます。**キャプチャ設定**では録画形式を MP4 または GIF に変更できます。スクリーンショットは PNG 保存、クリップボードへのコピー、またはその両方を選べます。初期ショートカットは録画の開始・停止が **Ctrl+Shift+G**、スクリーンショットが **Ctrl+Shift+S** です。

Mac で画面収録の許可を求められた場合は、**システム設定 → プライバシーとセキュリティ** で WorkRail の画面収録を許可し、アプリを開き直してください。

## ローカルでのテストとビルド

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

## リリースノート

[GitHub で WorkRail のリリースノートを読む](https://github.com/kdydesign/work-rail/releases)

## ヘルプの使い方

**F1** キーを押すか、タイトルバーの **?** をクリックすると、現在のメニューのオフラインヘルプが開きます。上部のメニューを選び、左の目次から項目を開いてください。アプリの設定やトレイの使い方は「共通」にあります。

どのメニューを選べばよいか分からないときは、`SFTP` などのキーワードでヘルプ全体を検索できます。本文の画像はクリックで拡大し、**Esc** キーで元に戻せます。

<a id="archify"></a>

## WorkRail の構成図

範囲を選んでキャプチャを保存するまでの流れと、FileRail でサーバーに接続して同名ファイルを処理するまでの流れを確認できます。図は韓国語です。 [Electron の実行構成](docs/architecture/2.2.1/runtime.svg) · [メニュー構成図](docs/architecture/2.2.1/workrail.svg) · [範囲キャプチャの流れ](docs/architecture/2.2.1/capture.svg) · [FileRail の転送フロー](docs/architecture/2.2.1/filerail.svg) · [対話型の構成図（ZIP）](https://github.com/kdydesign/work-rail/raw/refs/heads/main/docs/architecture/2.2.1/WorkRail-architecture.zip)

## ライセンス

WorkRail は [Apache License 2.0](LICENSE) で配布されています。同梱のサードパーティー製コンポーネントには、それぞれの[ライセンスと告知](resources/licenses/)が適用されます。
