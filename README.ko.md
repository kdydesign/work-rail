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
  <a href="package.json"><img src="docs/readme/badge-version.svg" alt="WorkRail 2.5.1"></a>
  <a href="LICENSE"><img src="docs/readme/badge-license.svg" alt="Apache-2.0"></a>
  <a href="https://github.com/kdydesign/work-rail/actions/workflows/app.yml"><img src="https://github.com/kdydesign/work-rail/actions/workflows/app.yml/badge.svg?branch=main" alt="Application CI"></a>
</p>

<p align="center"><a href="#install-windows"><strong>Windows에 설치하기</strong></a>　·　<a href="#install-mac"><strong>Mac에 설치하기</strong></a>　·　<a href="#app-help"><strong>도움말</strong></a>　·　<a href="#archify"><strong>구조도</strong></a></p>

## WorkRail을 쓰는 이유

테스트가 실패했을 때 장비 상태를 확인하고 SSH로 접속해 원인을 살핀 뒤, 저장해 둔 API 요청을 다시 보낼 수 있습니다. 설계 문서와 출시 일정도 같은 앱에서 확인하세요.

자주 쓰는 도구만 골라 Home을 구성하세요. 혼자서도 바로 사용할 수 있고, 팀과 함께 일할 때는 같은 네트워크에서 원하는 프로젝트의 일정을 공유할 수 있습니다.

## 주요 기능

| 도구 | 할 수 있는 일 |
| --- | --- |
| **Home** | 오늘의 일정과 서버 상태를 확인하고 즐겨찾는 요청을 실행합니다. 화면 일부를 MP4·GIF로 녹화하거나 PNG로 캡처합니다. |
| **PlanRail** | 설계부터 개발, 검증까지 일정을 간트 차트와 달력으로 관리하고 승인한 팀원과 프로젝트를 공유합니다. |
| **NodeRail** | Windows, WSL2, Apple Silicon Mac에서 Node.js 버전을 설치하고 전환합니다. |
| **TermRail** | SSH 서버를 프로젝트별로 묶고 여러 터미널을 나란히 열어 원하는 배치를 저장합니다. |
| **PostRail** | REST 요청을 저장하고 환경을 바꿔 가며 테스트합니다. 실행할 때마다 다른 입력값을 보낼 수 있습니다. |
| **DeviceRail** | SSH와 개별 HTTP(S)·TCP 서비스 상태를 확인하고 이상 알림을 받거나 저장한 명령을 실행합니다. |
| **FileRail** | 내 컴퓨터와 서버의 폴더를 나란히 보고 SFTP로 파일과 폴더를 주고받습니다. |
| **DocRail** | 목차와 링크로 Markdown 문서를 탐색하고 이미지, 구문 강조가 적용된 코드, Mermaid 도표를 확인합니다. 필요한 문서는 이 PC에 사본으로 저장합니다. |

<a id="install-windows"></a>

## Windows에 설치하기

1. [WorkRail 최신 릴리즈](https://github.com/kdydesign/work-rail/releases/latest)의 **Assets**에서 Windows 11 x64용 설치 파일(`.exe`)을 받으세요.
2. 설치 파일(.exe)을 실행하세요. 현재 Windows 계정에 설치됩니다. 서명되지 않은 설치 파일이라 Windows에 게시자를 확인할 수 없다는 안내가 표시될 수 있습니다.

<a id="install-mac"></a>

## Mac에 설치하기

1. macOS 13 Ventura 이상을 사용하는 Apple Silicon Mac에서는 [WorkRail 최신 릴리즈](https://github.com/kdydesign/work-rail/releases/latest)의 **Assets**에서 이름에 `mac-arm64`가 포함된 `-development.dmg` 파일을 받으세요.
2. 디스크 이미지(.dmg)를 열고 WorkRail을 **응용 프로그램** 폴더로 드래그한 뒤 실행하세요.

이 Mac 빌드는 Apple 공증을 받지 않아 처음 실행할 때 macOS가 악성 소프트웨어 유무를 확인할 수 없다는 메시지를 표시할 수 있습니다. 공식 WorkRail 릴리즈에서 받은 파일이고 신뢰한다면, 앱 실행을 한 번 시도한 뒤 **시스템 설정 → 개인정보 보호 및 보안 → 그래도 열기**를 선택하세요. [Apple의 앱 실행 안내](https://support.apple.com/ko-kr/102445)

<a id="app-help"></a>

## 도움말

**F1**을 누르거나 제목 표시줄의 **?**를 클릭하면 현재 도구의 오프라인 도움말이 열립니다. 모든 도구의 도움말을 검색하거나 [사용 안내](docs/release/user-guide.md)에서 자세한 절차를 확인하세요.

## 릴리즈 노트

[GitHub에서 WorkRail 릴리즈 노트 보기](https://github.com/kdydesign/work-rail/releases)

<a id="archify"></a>

## 구조도

[Electron 실행 구조](docs/architecture/2.5.1/runtime.svg) · [Home과 도구](docs/architecture/2.5.1/workrail.svg)

[영역 캡처](docs/architecture/2.5.1/capture.svg) · [SFTP 전송](docs/architecture/2.5.1/filerail.svg) · [Markdown 탐색과 저장](docs/architecture/2.5.1/docrail.svg)

[대화형 구조도 ZIP](https://github.com/kdydesign/work-rail/raw/refs/heads/main/docs/architecture/2.5.1/WorkRail-architecture.zip)을 풀고 `runtime.html`을 열면 오프라인에서 구조도를 따라가며 살펴볼 수 있습니다.

## 로컬 테스트 및 빌드 방법

<details>
<summary>소스에서 실행하기, 테스트 및 설치 파일 만들기</summary>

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

</details>

## 라이선스

WorkRail은 [Apache License 2.0](LICENSE)으로 배포합니다. 함께 제공되는 타사 구성 요소에는 각각의 [라이선스와 고지](resources/licenses/)가 적용됩니다.
