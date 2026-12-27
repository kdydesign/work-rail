<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/logo-dark.svg">
    <img src="docs/readme/logo-light.svg" alt="WorkRail" width="460">
  </picture>
</p>

<p align="center"><a href="README.md">English</a> · <strong>한국어</strong> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.ja.md">日本語</a></p>

<h3 align="center">팀 일정과 개발 환경, 테스트 장비를 한곳에서 관리하는 데스크톱 툴킷</h3>

<p align="center"><img src="docs/readme/workspace-overview.webp" width="1200" alt="한 작업 공간에 모인 대시보드, 일정 관리, Node.js 버전 관리, SSH 터미널, API 테스트, 장비 상태 확인, FileRail의 SFTP 파일 전송과 DocRail의 Markdown 문서 읽기."></p>

<p align="center">
  <a href="https://github.com/kdydesign/work-rail/stargazers"><img src="docs/readme/badge-star.svg" alt="GitHub stars"></a>
  <a href="https://github.com/kdydesign/work-rail/releases"><img src="docs/readme/badge-platform.svg" alt="Windows 11 x64 · macOS arm64"></a>
  <a href="package.json"><img src="docs/readme/badge-version.svg" alt="WorkRail 2.5.0"></a>
  <a href="LICENSE"><img src="docs/readme/badge-license.svg" alt="Apache-2.0"></a>
  <a href="https://github.com/kdydesign/work-rail/actions/workflows/app.yml"><img src="https://github.com/kdydesign/work-rail/actions/workflows/app.yml/badge.svg?branch=main" alt="Application CI"></a>
</p>

<p align="center"><a href="#install-windows"><strong>Windows에 설치하기</strong></a>　·　<a href="#install-mac"><strong>Mac에 설치하기</strong></a>　·　<a href="docs/release/user-guide.md"><strong>사용 안내</strong></a>　·　<a href="#archify"><strong>구조도</strong></a></p>

오늘 마감할 일정을 확인하고, 테스트 서버에 SSH로 접속하고, 저장한 API 요청을 보내거나 SFTP로 빌드 파일을 전송할 수 있습니다. 개인 PC에서 바로 시작하고, 일정을 팀과 나누고 싶을 때 LAN 공유를 연결하세요.

## 어떤 일을 할 수 있나요?

| 메뉴 | 할 수 있는 일 |
| --- | --- |
| **Home** | 오늘 마감할 일정을 보고 즐겨찾는 요청을 실행하거나 서버 상태를 확인하세요. **영역 캡처**로 시연을 녹화하거나 스크린샷을 찍을 수 있습니다. |
| **PlanRail** | 설계·개발·QA 일정을 간트와 달력으로 보고, 선택한 프로젝트를 승인된 팀원과 공유하세요. |
| **NodeRail** | Windows의 nvm-windows, WSL2의 nodenv, Apple Silicon의 nvm·nodenv로 Node.js 버전을 관리하세요. |
| **TermRail** | SSH 서버를 프로젝트별로 묶으세요. 열린 탭을 다른 터미널 가장자리로 끌어 두 세션을 나란히 보고 배치를 저장할 수 있습니다. |
| **PostRail** | API 키를 보호하고 회차마다 다른 값으로 POST를 보내세요. 환경을 바꿔도 각 환경의 다음 번호를 기억합니다. |
| **DeviceRail** | SSH와 HTTP(S)·TCP 서비스 상태를 확인하세요. 매크로를 다른 서버에 복제하고 자주 쓰는 명령을 맨 위로 옮길 수 있습니다. |
| **FileRail** | SFTP로 파일과 폴더를 전송하세요. 파일 탐색기나 Finder에서 빌드 파일을 서버 폴더로 끌어 놓으면 바로 업로드됩니다. |
| **DocRail** | Markdown 파일을 끌어 놓고 목차와 Mermaid 흐름도로 설계서를 읽으세요. 필요한 문서만 이 PC에 저장하고 읽던 곳부터 이어 볼 수 있습니다. |

<a id="install-windows"></a>

## Windows에 설치하기

1. [WorkRail 최신 릴리즈](https://github.com/kdydesign/work-rail/releases/latest)의 **Assets**에서 Windows 11 x64용 설치 파일(`.exe`)을 받으세요.
2. 설치 파일(.exe)을 실행하세요. 현재 Windows 계정에 설치됩니다. 서명되지 않은 설치 파일이라 Windows에 게시자를 확인할 수 없다는 안내가 표시될 수 있습니다.

<a id="install-mac"></a>

## Mac에 설치하기

1. macOS 13 Ventura 이상을 사용하는 Apple Silicon Mac에서는 [WorkRail 최신 릴리즈](https://github.com/kdydesign/work-rail/releases/latest)의 **Assets**에서 이름에 `mac-arm64`가 포함된 `-development.dmg` 파일을 받으세요.
2. 디스크 이미지(.dmg)를 열고 WorkRail을 **응용 프로그램** 폴더로 드래그한 뒤 실행하세요.

이 Mac 빌드는 Apple 공증을 받지 않아 처음 실행할 때 macOS가 악성 소프트웨어 유무를 확인할 수 없다는 메시지를 표시할 수 있습니다. 공식 WorkRail 릴리즈에서 받은 파일이고 신뢰한다면, 앱 실행을 한 번 시도한 뒤 **시스템 설정 → 개인정보 보호 및 보안 → 그래도 열기**를 선택하세요. [Apple의 앱 실행 안내](https://support.apple.com/ko-kr/102445)

## Home에서 빌드 파일 올리기

1. **FileRail → 서버 추가**에서 서버 이름과 SFTP 접속 정보(호스트, 포트, 사용자 이름)를 입력하고 저장합니다.
2. **Home → FileRail 서버**에서 저장한 서버를 선택합니다. 새 호스트 키를 승인하기 전에 관리자가 알려 준 지문과 일치하는지 확인하세요.
3. 대상 폴더를 연 뒤 파일 탐색기나 Finder에서 파일을 끌어 목록에 놓으면 업로드가 시작됩니다.

일정 옆에 서버를 두고 싶다면 날짜 옆 **위젯 편집**을 누르세요. 위젯 제목을 끌어 자리를 옮기고 오른쪽 아래 모서리를 끌어 크기를 조절할 수 있습니다. 배치는 이 PC에 저장됩니다.

## 두 가지 값으로 API 테스트하기

JSON의 `name` 필드를 받는 테스트 API의 저장된 POST 요청을 엽니다. 전송할 환경을 먼저 확인하세요.

1. **반복 보내기**를 켜고 반복 키 `name`을 추가한 뒤 **값 목록**을 선택합니다.
2. **값 목록 편집**에서 첫 칸에 `test`를 입력합니다. **＋**로 두 번째 칸을 추가해 `service`를 입력하고 **적용**을 누릅니다.
3. JSON 본문에 `{"name":"${name}"}`을 입력합니다. **2회 보내기**를 누르면 `test`, `service` 순으로 전송됩니다.

전송 횟수는 목록에 입력한 값의 개수로 정해집니다. 이 요청을 즐겨찾기에 저장해 Home에서 실행할 때는 **반복 보내기**를 켜야 두 값을 모두 보냅니다. 기본으로는 첫 값만 보냅니다.

## 시연 녹화와 스크린샷

**Home → 영역 캡처**에서 **영역 녹화**를 누르고 공유할 부분을 드래그한 뒤 **녹화 시작**을 선택하세요. 타이머 옆에서 녹화를 종료하고 위젯의 **저장 폴더 열기**를 누르면 녹화 파일을 찾을 수 있습니다.

한 장만 필요할 때는 **스크린샷**을 누르고 영역을 드래그하세요. 기본 설정에서는 바로 붙여넣을 수 있도록 이미지를 클립보드에 복사합니다. **캡처 설정**에서 녹화 형식은 MP4와 GIF 중에서 고르고, 스크린샷은 PNG 저장, 클립보드 복사 또는 둘 다 선택할 수 있습니다. 기본 단축키는 녹화 시작·종료 **Ctrl+Shift+G**, 스크린샷 **Ctrl+Shift+S**입니다.

Mac에서 화면 기록 권한을 요청하면 **시스템 설정 → 개인정보 보호 및 보안**에서 WorkRail의 화면 기록을 허용한 뒤 앱을 다시 여세요.

## 로컬 테스트 및 빌드 방법

WorkRail을 소스에서 직접 실행하려면 Git과 **Node.js 24.22.1**을 설치한 뒤 다음 명령을 실행하세요.

```sh
git clone https://github.com/kdydesign/work-rail.git
cd work-rail
npm ci
npm run dev
```

개발 모드에서는 이 PC의 WorkRail 데이터를 사용합니다. 자동 테스트는 임시 프로필에서 실행됩니다.

| 하고 싶은 일 | 명령 |
| --- | --- |
| 단위 테스트 실행 | `npm run test:unit` |
| 빌드와 Electron 실행 테스트를 포함한 앱 전체 검증 | `npm run verify:app` |
| 앱 빌드 | `npm run build` |
| Windows에서 x64 설치 파일 생성 | `npm run dist:win` |
| Apple Silicon Mac에서 개발용 DMG 생성 | `npm run dist:mac:dev` |

## 릴리즈 노트

[GitHub에서 WorkRail 릴리즈 노트 보기](https://github.com/kdydesign/work-rail/releases)

## 도움말 사용 방법

사용 중인 화면에서 **F1**을 누르거나 제목 표시줄의 **물음표(?)**를 클릭하면 현재 메뉴의 오프라인 도움말이 열립니다. 상단에서 메뉴를 고르고 왼쪽 목차에서 기능을 선택하세요. 앱 설정과 트레이 사용법은 **공통**에 있습니다.

어느 메뉴에 있는지 모를 때는 `시작 폴더`처럼 궁금한 내용을 검색하세요. 모든 메뉴의 도움말에서 찾을 수 있습니다. 본문 스크린샷을 클릭하면 확대되고 **Esc**를 누르면 글로 돌아옵니다.

<a id="archify"></a>

## WorkRail 구조도

화면을 선택해 캡처 파일을 저장하는 과정과 FileRail에서 서버에 연결해 같은 이름의 파일을 처리하는 과정을 살펴볼 수 있습니다. [Electron 실행 구조](docs/architecture/2.2.1/runtime.svg) · [메뉴 구조도](docs/architecture/2.2.1/workrail.svg) · [영역 캡처 흐름](docs/architecture/2.2.1/capture.svg) · [FileRail 전송 흐름](docs/architecture/2.2.1/filerail.svg) · [대화형 구조도 ZIP](https://github.com/kdydesign/work-rail/raw/refs/heads/main/docs/architecture/2.2.1/WorkRail-architecture.zip)

## 라이선스

WorkRail은 [Apache License 2.0](LICENSE)으로 배포합니다. 함께 제공되는 타사 구성 요소에는 각각의 [라이선스와 고지](resources/licenses/)가 적용됩니다.
