# 검증 안내

## 변경별 진입점

명령은 저장소 루트에서 실행한다. 앱 개발은 [.node-version](../../.node-version)과
[package.json](../../package.json)의 Node·npm을 사용한다. 하네스만 실행할 때는 Node 24 이상과 Git이면 된다.
TermRail과 FileRail의 SSH 단위·E2E 검사는 PATH의 OpenSSH `ssh-keygen`으로 일회성 Ed25519 호스트 키를 만든다. Windows에서는 OpenSSH 클라이언트에 포함되어 있다. [테스트 키 생성](../../tests/fixtures/ssh-host-key.ts)

| 변경·확인 대상 | 실행할 검사 | 통과가 뜻하는 범위 |
| --- | --- | --- |
| 문서·에이전트 지침 | `node scripts/harness/run.mjs verify` + 변경한 경로·명령의 실제 대상 확인 | 저장소 구조·참조·상태 일관성. 문장 내용의 진실성은 별도 대조 |
| 순수 날짜·정렬·시각화 계산 중 반복 확인 | `npm run test:unit -- tests/unit/date.test.ts --reporter=dot` (날짜 검사 예) | 지정 단위 검사. 제품 변경의 최종 통합 검사를 대체하지 않음 |
| 제품 코드 | `npm run verify:app` | 타입·release 정적 검사·3개 TZ unit·UI·build·Electron native·E2E |
| Apple Silicon 패키지 | `npm run dist:mac:dev` 또는 인증서를 사용한 `npm run dist:mac` | 마운트한 DMG의 앱·SQLite·소스 신원 검사. 정식 빌드에서는 ZIP 내부 앱, Gatekeeper·스테이플 티켓도 확인. [CI 실기 범위](../release/policy.md#apple-silicon-패키지) |
| Windows 설치본 | clean Windows에서 `npm run dist:win`, 이어 `npm run dist:win:test-update`; CI의 `scripts/release/build-legacy.ps1`은 고정0.2.1 fixture 생성 | 실제 NSIS 산출물과 소스 SHA·해시. 설치 실행 성공은 별도 검사 |
| 패키지 설치 lifecycle | 일회성 Windows CI VM의 `npm run test:packaged` | 실제 제품 앱·설치·차단 후 오프라인 동작·업데이트·제거/재설치, 실제 updater 인계·자동 재실행(0.8.0 추가·실행 결과 별도) |
| 사용자 PC | [실기 양식](../release/manual-checklist.md) | 사용자가 실행·보고한 항목만. [기존 MVP 인수 범위](../release/user-acceptance.md) 유지 |

`npm test`·`npm run lint` 스크립트는 없다. 타입 검사는 `npm run typecheck`, 제품 빌드는 `npm run build`다.
Windows 명령은 [배포 정책](../release/policy.md)과 [Windows 검증 기록](../release/windows-validation.md)을 먼저 읽는다.
설치본 생성은 dirty checkout·기존 출력물을 거부한다. 출력은 보존·이동한 뒤 실행하며 강제로 덮어쓰지 않는다.
검증용 다음 버전은 같은 코드·같은 DB 스키마의 fixture이며 새 기능이나 스키마 업그레이드의 검증이 아니다.

## 의존성과 빌드 권한 점검

- `npm audit --package-lock-only`와 `npm audit --package-lock-only --omit=dev`로 전체와 운영 의존성을 구분한다. 두 명령은 npm 보안 권고 조회가 필요하다. 같은 권고가 여러 상위 패키지에 표시되므로 최초 의존 경로와 실제 사용 API를 확인한다. Electron은 개발 의존성이지만 설치본에 런타임이 포함된다.
- [의존성 버전 지정](../../package.json)의 `node-gyp`과 `tar`는 함께 확인한다. `node-gyp` 12가 사용하는 스트림 방식은 `tar` 8과 호환되지 않는다. 상위 빌드 도구를 갱신하면 `npm ci`와 `npm ls node-gyp tar semver minimatch`로 설치와 해석 결과를 확인하고 불필요한 버전 지정은 제거한다. 패키지 생성과 업데이트 검사는 위 표를 따른다.
- GitHub Actions는 공식 릴리즈의 커밋 SHA 40자와 버전 주석을 함께 갱신한다. [릴리즈 검사](../../tests/release/source.test.mjs)는 워크플로의 읽기 권한, 외부 단계의 SHA 고정과 체크아웃 인증 정보 미보존을 확인한다. 서명·공증 작업은 npm 캐시를 재사용하지 않는다.

## 문서함, 터미널과 시작 폴더 (2.5.0)

- [DocRail 화면 검사](../../tests/ui/docrail.test.tsx)로 원시 HTML 실행 차단, 문서별 웹 이미지 허용, 코드 색상과 원문 복사, 문서함 전환, 화면에서 벗어난 도표의 해제를 확인한다. [Electron 검사](../../tests/e2e/docrail.spec.ts)는 원본 삭제·재시작 뒤 사본과 위치 복원, 명시적 저장과 중복 처리, 본문 검색, 미리보기 만료, 잘못된 인코딩과 도표의 처리를 확인한다.
- 2.5.1의 [경로·이미지 검사](../../tests/unit/docrail-assets.test.ts)는 문서 폴더를 벗어나는 경로와 심볼릭 링크, 확장자와 내용이 맞지 않는 파일을 확인한다. Electron에서 중복 한글 제목, 다른 문서의 특정 절과 뒤로 가기, 저장 사본의 이미지·링크를 확인한다. 일회성 HTTP 서버로 외부 이미지 허용 전 요청이 없는지 확인하고 색상이 다른 JSON 키와 값을 한 번에 검색한다.
- DocRail에서 일반 휠 스크롤과 Ctrl+휠 확대를 구분하고, 긴 문서의 접힌 목차에서 떨어진 제목으로 이동한 뒤 여백을 바꿔도 해당 절을 유지하는지 확인한다. 여백은 재시작 뒤에도 유지해야 한다. 확대 창에서 Mermaid 도표의 격리, 확대·이동·화면 맞춤, Esc로 닫은 뒤 초점과 본문 배율 복귀를 검사한다.
- [TermRail 화면 검사](../../tests/ui/terminal-pane.test.tsx)로 표시 창의 예약·해제, 조합 중 입력을 확인한다. [임시 SSH 서버 검사](../../tests/e2e/termrail-ssh.spec.ts)에서는 분리한 창과 다시 합친 창에서 서버별 Backspace, Delete, 한글, 붙여넣기의 실제 전송값을 비교한다. 편집기 설정에 따른 기존 글자 삭제 범위는 별도 확인 대상이다.
- [FileRail 권한 검사](../../tests/unit/filerail-ipc.test.ts)는 연결과 조회 이력, 기존 서버의 변경 여부를 확인한다. [임시 SFTP 서버 검사](../../tests/e2e/filerail.spec.ts)에서 같은 목록 안의 양방향 드래그, 빈 곳에서 시작한 선택과 Esc 취소, Delete 확인 대상, 반대쪽 패널로 전송할 항목을 확인한다. Home에서는 스크롤로 화면 밖 행까지 선택한다. 원격 폴더의 파일이 표시되면 시작 폴더를 지정하고 양쪽 경로와 파일 선택을 확인한다. 앱 종료와 기존 SFTP 연결 해제를 확인한 뒤 같은 프로필로 재시작한다. 다시 접속하면 두 시작 폴더의 파일이 표시되고 탭을 닫으면 연결이 해제되어야 한다.

## Home과 작업 패널 편집 (2.1.0)

Home 위젯의 기본 폭, 작은 창에서의 배치와 키보드·마우스 편집은 [Home 화면 검사](../../tests/e2e/node-presentation.spec.ts)에서 확인한다. [터미널 세션 검사](../../tests/e2e/termrail-ssh.spec.ts)는 탭을 합친 뒤 기존 SSH 연결과 스크롤 기록, 양쪽 세션의 입력을 확인한다. [장비 매크로 검사](../../tests/e2e/devicerail-detail-scroll.spec.ts)는 출력이 계속될 때 매크로 패널 안에서만 스크롤되는지 검증한다. [FileRail 화면 검사](../../tests/ui/filerail.test.tsx)와 [Home의 파일 서버 검사](../../tests/ui/home-filerail.test.tsx)는 서버 삭제 중 표시, 부분 실패 이후 남은 항목과 재시도를 확인한다.

[Home 목록 검사](../../tests/e2e/node-presentation.spec.ts)는 높이 256px의 기본 배치에서 다섯 행과 하단 링크가 보이는지 검사한다. 오늘의 일정은 2·5개일 때 스크롤이 없고 6·10개일 때 목록 안에서 마지막 행에 도달해야 한다. 11개를 등록하면 첫 10개까지 표시한다. [서버 선택 검사](../../tests/e2e/filerail.spec.ts)는 일반 서버명과 화면보다 긴 서버명 모두 한 줄인지, 긴 이름의 전체 문구가 제공되는지, Esc로 닫으면 버튼 크기와 초점이 유지되는지 확인한다.

## FileRail 전송과 메뉴 설정

- `npm run test:unit -- filerail`은 일회성 로컬 폴더와 SFTP 서버에서 호스트 키 확인, 전송 중단, 파일 충돌과 폴더 병합을 검사한다. `npm run test:ui -- filerail menu-preferences`는 서버 등록, 경로 이동, 메뉴 순서 저장과 숨긴 경로 처리를 검사한다.
- [전송 작업 검사](../../tests/unit/filerail-jobs.test.ts)는 두 서버 사이의 계정 점유, 진행에 따른 무응답 시간 갱신, 충돌 대기와 취소 후 정리 기한을 확인한다. [IPC 검사](../../tests/unit/filerail-ipc.test.ts)는 완료 이벤트 전달 실패, 두 서버의 동시 충돌, 취소 후 재시도, 늦은 응답과 폴더 새로고침 시간 초과를 재현한다.
- [FileRail Electron 테스트](../../tests/e2e/filerail.spec.ts)는 메인 창에서 SFTP 서버에 접속해 업로드·다운로드하고, 시스템 클립보드에 기록한 파일과 폴더를 붙여넣는다. SFTP 쓰기 응답을 멈춘 상태에서 전송 목록으로 취소한 뒤 임시 파일이 사라지고 같은 파일을 재전송할 수 있는지 검사한다. 단독 실행은 `npm run build:test` 후 `npx playwright test --config playwright.config.mts tests/e2e/filerail.spec.ts` 순서다. 전체 앱 검사는 아래 절차를 사용한다.
- Windows 탐색기 및 macOS Finder 인수에서는 실제 파일과 빈 하위 폴더를 함께 복사한 뒤 서버에 붙여넣고, 로컬 삭제 대상이 휴지통에 있는지 확인한다. 운영 장비는 SFTP가 활성화된 상태에서 연결한다.

## 문맥 조회와 저장소 검사

`node scripts/harness/run.mjs context`는 읽기 전용이다. 진행 중인 단계의 재개를 우선하고,
없으면 선행 단계가 끝난 열린 단계를 제안한다. 모두 완료되면 `selected: null`, `frontier: []`를 반환한다.
명시한 단계가 완료·차단·미존재이면 오류다. 진행 중인 단계가 여러 개면 선택을 요구한다.
단계·담당자·승인을 자동으로 바꾸지 않으며 명령 성공이 사용자 승인을 뜻하지 않는다.

`node scripts/harness/run.mjs verify`는 저장소 위치를 스크립트 경로에서 찾는다.
외부 의존성 설치나 네트워크 없이 로컬·CI에서 같은 검사를 실행한다.

| 검사 | 범위 |
| --- | --- |
| runtime / git-context | Node 버전, 실제 Git 커밋과 작업 트리 상태 |
| repository | 필수 문서, AGENTS 150줄 이내, 로컬 링크, 단계 의존 관계·지도/상태 일관성·완료 인수인계 |
| working-tree / index / commit whitespace | 미스테이징·스테이징·최근 커밋의 공백 오류 |
| harness-tests | `scripts/harness/*.test.mjs` 전체 발견·실행. 테스트 없음·실패도 검사 실패 |

총 7종 검사다. Git 명령별 30초, Node test runner 30초, 하네스 CI 전체 5분 제한이다.
검증기는 모든 검사 결과를 모으고 하나라도 실패하면 종료 코드 1을 반환한다.
CI는 commit 공백 검사를 위해 fetch-depth 2를 사용한다.
빠른 반복 검사는 `node scripts/harness/check.mjs`, 검사기 회귀만 실행할 때는
`node --test --test-isolation=none scripts/harness/*.test.mjs`다. 종료 전에는 통합 verify를 실행한다.

### 현재 자동화의 경계

[check.mjs](../../scripts/harness/check.mjs)는 저장소 루트의 Markdown과 docs 아래 Markdown만 순회한다.
이 문서들의 인라인 로컬 파일 링크만 검사하며 `.agents/skills/` 내부는 순회하지 않는다.
코드 예시·앵커·참조형·HTML 링크·외부 URL, 백틱 경로·명령·식별자 존재는 검사하지 않는다.
따라서 지침·스킬 변경 시 링크와 명령을 별도로 대조해야 한다. 개선 제안은 [재점검 기록](review.md)에 둔다.

티켓 메타데이터는 첫 `##` 제목 앞에 두고 중복 필드를 금지한다.
closed 티켓은 인수인계의 결과·승인 사항·산출물 링크·검증·다음 작업이 채워져 있어야 한다.
빈 양식·주석만으로는 통과하지 않는다. STATUS·MAP·티켓 상태도 대조하지만 실제 승인 권한이나
내용의 충실도는 사람이 확인한다. `repository-harness-only` 통과는 앱 실행·보안·설치 검증이 아니다.

## 앱 실행 환경과 격리

새 개발 환경은 `npm ci`로 준비한다. Electron 다운로드와 native 준비에 네트워크가 필요하고,
prebuilt를 사용할 수 없으면 C++ 빌드 도구가 필요하다. 일반 Node와 Electron의 native 실행 환경을 혼용하지 않는다.
`npm run test:native`는 실제 Electron 런타임을 사용한다.

Linux headless는 GUI 라이브러리와 Xvfb가 필요하다. `xvfb-run -a npm run verify:app`를 사용하거나
이미 준비한 DISPLAY에서 실행한다. Electron sandbox는 유지한다. CI는 일회성 Linux VM에서
chrome-sandbox 소유권/권한을 준비한다. 환경이 sandbox 실행을 지원하지 않으면 원인과 미검증 범위를 기록한다.

일반 `npm run dev`와 제품 실행은 사용자 앱 데이터의 실제 DB를 사용한다. 시험 입력이 필요하면 별도 OS 사용자나
일회성 프로필로 격리한다. Linux의 개발 명령 확인은 다음처럼 새 디렉터리를 사용한다.

```sh
ST_DOC_PROFILE=$(mktemp -d)
XDG_CONFIG_HOME="$ST_DOC_PROFILE" npm run dev
```

headless에서는 준비된 DISPLAY가 추가로 필요하다. 이 예는 Linux용이며 Windows에 같은 환경변수를 적용하지 않는다.
자동 native/E2E 검사는 자체 임시 DB·Chromium 프로필을 사용한다. 오류 주입은 별도 test main에만 있고
제품 main에는 테스트용 프로필 override가 없다. 운영 DB 경로를 시험 경로로 넘기지 않는다.
패키지 검사 전에 실제0.2.1 및0.8.0 fixture가 필요하다. CI는 `pwsh -File scripts/release/build-legacy.ps1`와 `pwsh -File scripts/release/build-legacy-startup.ps1`로 각각 고정 소스의 별도 임시 worktree에서 준비한다.
패키지 검사는 실제 AppData·방화벽을 다루므로 기존 프로필 없는 일회성 GitHub-hosted Windows VM에서만 실행한다.
신규 설치는 경로 인수 없이 [기본 설치 폴더](../superpowers/specs/2026-11-28-workrail-ui-install-design.md)를 확인한다. 업데이트는 등록된 기존 경로에서 검증한다.

NSIS include·확장 지점 변경은 `node --use-env-proxy scripts/testing/nsis-compile-smoke.mjs`로 설치·제거 템플릿을 먼저 컴파일할 수 있다. 처음에는 pinned builder의 체크섬 검증 toolset 다운로드가 필요하다. 실제 템플릿과 플러그인을 사용하되 payload는 비실행 placeholder이며 생성 EXE를 실행하지 않고 임시 결과를 삭제한다. Windows 제품 빌드·설치 실행 검증을 대체하지 않는다.

앱 검사는 공유 artifact 디렉터리를 정리하므로 전체/개별 검사를 겹쳐 실행하지 않는다.
verify:app의 순서는 typecheck → test:release → test:tz → test:ui → build → test:native → test:e2e다.
Windows 1.8.0의 [실패 실행](https://github.com/kdydesign/simple-timeline/actions/runs/47044062410)에서 시간대 하나의 단위 검사 도중 60초 제한에 도달했다. UTC·뉴욕·서울에서 같은 전체 단위 검사를 순서대로 실행하며, Linux·macOS는 시간대당 120초, Windows는 240초를 둔다. 상위 `test:tz` 단계는 세 시간대 예산의 합에 30초를 더한다. Windows에서는 디스크를 쓰는 검사를 순차 실행하며, 2.0.0에서 개별 검사가 통과하는 도중 UTC 실행이 기존 120초에 도달했다. [해당 CI 실행](https://github.com/kdydesign/work-rail/actions/runs/48069936044)
기본 제한은 180초다. `test:ui` 전체는 300초, `test:native` 전체는 360초, `test:e2e` 전체는 900초다. 첫 실패에서 멈추고 나머지를 `not-run`으로 기록한다. 실패 시 콘솔에 단계명, 오류 코드 또는 종료 상태, 실제 소요 시간과 제한 시간을 남긴다. `artifacts/app/latest.json`의 단계별 `elapsedMs`와 `timeoutMs`를 비교하고 `errorCode`가 `ETIMEDOUT`인지 확인한다.

2.4.0 [Windows 실행](https://github.com/kdydesign/work-rail/actions/runs/49216155924/job/151406994912)에서 UI 검사 617건을 진행하던 중 이전 180초 제한에 도달했다. [Linux 작업 트리 검증](../wayfinder/STATUS.md)에서도 Electron 검사 178건이 600초 안에 끝나지 않았다. 두 단계의 전체 제한을 조정해 느린 실행 환경에서 남은 검사를 수행할 시간을 확보했다. 단계 전체가 멈춘 경우 감지가 각각 최대 120초, 300초 늦어진다. 개별 테스트 제한과 CI 작업의 45분 제한은 유지한다.
0.6.0의 순차 sandbox Electron 68개 회귀는 실제180초에64개 통과 뒤 종료된 근거로 전체 예산만 늘렸다.
0.8.1은 Windows93개 검사 중82개 통과 후240초에 중단된 근거로 전체 E2E 예산을360초로 보정했다([0.8.1 기록](../implementation/2026-11-12-startup-and-install.md)).
개별 테스트·assertion·네트워크 요청 제한은 유지한다. [실행 기록](../implementation/2026-11-10-lan-sharing.md)을 따른다.
native 내부 Electron 실행 예산은300초다(상위 명령360초에 컴파일·프로필 정리 포함). Windows에서 이전 성공 단계58.45초 뒤 두 실행이 내부60초 제한으로 종료되어120초로 조정했으나, 시간 기록을 추가한 실행도 case51 도중 종료되었다. 첫50개는92.82초, 그중 케이스 실행92.55초였고 시작26ms·정리72ms로 실행 비용이 대부분이었다. 전체70개 중 남은20개의 완료 시간은 미확인이므로300초를 할당하고 case51 세부 단계도 기록한다. 이 조정은 Windows 통과 근거가 아니며, 시간 기록을 남긴 Windows 재실행 성공이 필요하다. 실제 멈춤의 감지는 이전120초보다 최대180초 늦어질 수 있다.
개별 검사로 실패를 재현·수정한 뒤 변경에 필요한 통합 검사를 마친다. 실패·skip을 성공으로 바꾸지 않는다.

## 결과와 CI 읽기

| 근거 | 내용·보존 |
| --- | --- |
| `artifacts/harness/latest.json`, `latest.log` | scope·시각·OS·Node·HEAD·dirty·검사 결과와 상세 로그. [Repository harness](../../.github/workflows/harness.yml)는 Ubuntu/Windows, 5분 제한, artifact 14일 보관 |
| `artifacts/app/latest.json`, 명령별 `.log` | `application-tests`의 SHA·dirty·완료/실패/미실행. 로그 이름은 스크립트의 콜론을 하이픈으로 바꾼 이름 |
| `artifacts/native/`, `artifacts/e2e/` | native `results.json`의 케이스 실행·정리 시간, `latest.log`의 시작 단계, `runner.json`의 프로세스·프로필 정리 시간과 마지막 관측 단계(제한 초과 포함). E2E JSON·프로세스 로그·화면·성능 fixture 결과 |
| `artifacts/packaged/`, `release/`, `artifacts/windows-update/`, `artifacts/windows-legacy/` | Windows lifecycle 결과·정식 설치본·검증 전용 업데이트 fixture |

[Application CI](../../.github/workflows/app.yml)는 Ubuntu/Windows, 작업별 45분 제한으로 앱 검사를 실행한다.
Windows 앱 작업은 공식 nvm 1.1.10·1.1.11·1.2.2 인수 스크립트를 실행한다. 별도 Windows 작업은 nvm 2.0.1 shim·link 모드를 각각 일회성 VM의 표준 사용자 계정으로 검사한다.
Windows에서만 현재·검증 전용 다음 버전·고정된 실제0.2.1 설치본을 만들고 패키지 검사를 실행한다. 로그는 실패해도 업로드하며 설치본은 성공한 경우만 제공한다.
Windows 패키지 검사 실패 시 CI는 일회성 VM의 Application Error 이벤트 1000에서 프로세스 이름·PID, 예외 코드, 모듈·오프셋을 `artifacts/packaged/windows-crashes.json`에 보존한다. Windows가 이벤트를 기록하지 않았으면 빈 배열이다.
`test:packaged`는 test-only updater harness를 별도 `artifacts/packaged-harness`에 번들한 뒤 기존 lifecycle과 `packaged.update.spec.ts`를 순서대로 실행한다. 새 검사는 실제 production adapter·bootstrap 종료·NSIS·자동 재실행·read-only 자료 보존을 검증하며, 자동 재실행한 앱은 강제 종료하지 않고 일회성 VM 폐기에 맡긴다. 이 harness는 app.asar에 포함되지 않으며 production catalog가 test-only 파일을 거부하는 계약도 유지한다. 실행하지 않은 Windows 검사는 통과로 기록하지 않는다.
이 workflow는 retention-days를 지정하지 않아 저장소/조직 기본 보관 설정을 따른다. 모두 14일이라고 가정하지 않는다.
두 workflow 모두 push·pull_request·수동 실행을 받으며 문서만 변경해도 Application의 설치본 생성까지 실행한다.

latest는 다음 실행에서 덮어쓴다. 실행 시작에 running/false로 바뀌며 중단 시 이전 PASS를 재사용하지 않는다.
completed와 passed, 개별 검사 결과를 함께 읽는다. dirty 보고서는 깨끗한 HEAD의 결과가 아니므로
필요한 근거는 실행 SHA·환경·CI URL과 함께 문서에 남긴다. 문서 커밋 SHA와 사용자가 검증한 설치본 소스 SHA를 구분한다.

PlanRail의 확대 배율 저장 검사는 앱 종료 이벤트를 먼저 구독하고, 실제 종료 후 같은 프로필로 새 프로세스를 연다. PostRail 인증서 검사는 기본 Electron 세션의 별도 창에서 일회성 HTTPS 서버에 접속해 인증서 오류 코드를 확인한다. 이 결과를 환경별 로그인·API 호출 전후에 비교한다. 테스트 서버와 인증서는 실행마다 생성한다. [PlanRail 검사](../../tests/e2e/planrail-navigation.spec.ts) · [PostRail 검사](../../tests/e2e/postrail-tls.spec.ts)

[PlanRail 간트 검사](../../tests/e2e/planrail-design.spec.ts)는 테스트 일정이 포함된 날짜를 먼저 선택하고 해당 막대의 표시 여부와 글자 크기를 확인한다. 간트는 화면에 걸친 막대만 그리므로 실행일에 따라 초기 화면에 막대가 없을 수 있다.

[공유 승인 취소 검사](../../tests/e2e/sharing.spec.ts)는 호스트 재시작 후 수동 동기화를 확인한다. 승인 취소 후에는 멤버의 자동 동기화로 상태가 `revoked`가 되는지 기다린 뒤 수동 동기화 버튼 비활성화, 공유 일정 제거, 개인 일정 보존과 종료 알림 한 건을 확인한다.

## 성능 분석

최적화 전에 같은 빌드·데이터·뷰포트·조작으로 기준선을 수집한다. 제품 코드에 계측기를 추가하지 않고도 기존 Electron 테스트 빌드, 일회성 프로필과 CDP로 CPU·힙·DOM·IPC를 볼 수 있다. 원시 프로파일은 저장소 밖에 보관하고 보고서에 기준 SHA, 반복 수, 측정 단위, 미측정 항목을 남긴다. 코드 변경이 승인된 뒤에만 같은 조건에서 전후를 비교한다.

[2026-11-20 WorkRail 성능 기준선](performance-baseline-2026-11-20.md)에 조작별 수치, 원인 후보와 회귀 검증 조건을 기록했다.
[Electron 2차 분석](electron-phase2-2026-11-20.md)은 대량 조회 중 메인 이벤트 루프와 보조 창의 시간·메모리를 측정했다. [1·2차 구현과 전후 비교](../implementation/2026-11-20-electron-performance.md)에서 변경 후 결과를 확인할 수 있다.

### TermRail 분리 창 (2.5.0)

일회성 프로필에서 터미널을 별도 창으로 연다. 응답이 즉시 준비되는 로컬 모형에서 읽기 간격과 응답 준비부터 xterm 출력 처리까지의 시간을 따로 기록한다. 본창과 별도 창을 모두 표시하고, 본창을 숨긴 뒤 다시 표시한다. 분리한 터미널의 읽기가 1초 간격으로 늦어지는지 비교한다. 키 내용과 터미널 출력은 기록하지 않는다.

Windows와 Apple Silicon Mac에서는 본창 최소화·가림·트레이 숨김·복귀를 각각 확인한다. 분리 직후와 10분·30분 뒤에 한글 조합, 대량 출력, 반복 분리와 복귀를 시험한다. 로컬 모형 수치는 네트워크 왕복이나 실제 화면 표시 지연을 포함하지 않는다.

### 연속 스크린샷 (2.4.0)

2026-12-17에 수정 전(`ed14e27`)과 스크린샷 변경을 적용한 작업 트리를 비교했다. Linux x64, Node 24.22.1, Electron 45.2.1, Xvfb 1920×1080, 일회성 프로필, `npm run build:test`를 사용했다. 앱 전체 검사와 성능 측정을 따로 실행했다.

1. Home에서 준비된 선택 창이 숨겨진 상태로 시작한다. 스크린샷 처리는 **클립보드 복사**로 둔다. XTest로 전역 단축키 **Ctrl+Shift+S**를 누른 뒤 (100, 130)부터 (1060, 670)까지 드래그하고 300ms 뒤 놓는다. 같은 화면에서 커서 포함·제외를 각각 10회 측정한다.
2. 테스트 프로세스에서 main의 상태 통지, 선택 창의 `show` 이벤트, `desktopCapturer.getSources` 호출, `clipboard.write` 호출과 완료 시각을 기록한다. 중앙값은 각 구간별로 따로 계산한다. 선택 대기 시간과 드래그 시간은 저장 구간에서 제외한다.

| 측정 구간의 중앙값(ms) | 커서 포함 전 | 포함 후 | 커서 제외 전 | 제외 후 |
| --- | ---: | ---: | ---: | ---: |
| 선택 시작 통지 → 선택 창 표시 이벤트 | 1 | 1 | 1 | 1 |
| 저장 시작 → 화면 소스 요청 | 88.5 | 38.5 | 69.5 | 34 |
| 저장 시작 → 클립보드 쓰기 시작 | 167.5 | 92 | 151 | 80.5 |
| 클립보드 쓰기 시작 → 완료 | 9 | 7.5 | 7 | 6 |
| 저장 시작 → 복사 완료 및 대기 상태 | 176.5 | 100.5 | 157 | 87 |

드래그를 놓자마자 단축키를 한 번 더 보내는 별도 검사에서 변경 전에는 두 설정 모두 2초 안에 다음 창이 열리지 않았다. 변경 후에는 앞 이미지의 저장 시작부터 다음 선택 창 표시까지 각각 80ms와 79ms가 걸렸다(설정별 1회). 복사 완료 전에도 새 선택을 시작했다. 이 시간은 키 입력부터 디스플레이가 실제로 그려지기까지의 지연을 측정한 값은 아니다.

선택 창을 숨기자마자 화면을 읽으면 가려졌던 창의 회색 바탕이 찍힐 수 있었다. 두 화면 갱신 주기만큼 기다리되 작업 창 준비 시간도 포함한다. 별도로 클립보드 쓰기를 350ms 지연시킨 뒤 빨강·초록·파랑·청록을 연달아 촬영했다. 커서 설정별 4장씩 3회, 총 24장의 PNG 크기(960×540), 중앙 색상과 복사 순서를 확인했다. 각 묶음 뒤에는 대기 중인 선택 창 한 개만 남았다. [세션 검사](../../tests/unit/area-capture-session.test.ts)와 [엔진 검사](../../tests/unit/area-capture-engine.test.ts)로 순서·중복 입력·취소·권한 회수를 확인한다.

Windows 및 macOS 실기, 고해상도 다중 모니터, 클립보드 관리자나 보안 소프트웨어에 따른 지연은 측정하지 않았다.

### NodeRail 1.9.0 메뉴 전환과 포커스 복귀 (2026-12-08)

Windows 환경이 선택된 상태에서 공식 배포 목록 조회와 로컬 환경 검사를 따로 셌다. 기준 커밋은 `056c2a8`이다. Linux에서 Node 24.22.1, Vitest와 JSDOM으로 실제 React 훅, 명령 라우팅, 환경 선택기, Windows 서비스를 연결했다. OS 탐색은 실행 중인 Windows 환경 하나와 설치된 Node 하나를 반환하도록 대체했다. HTTP 전송 함수는 공식 index.json을 별도로 한 번 받아 둔 본문을 반환하도록 대체했다. 아래 수치는 **각 조작에서 추가된 호출 수**다. 제품의 타이머나 장비 설치 상태는 변경하지 않았다.

| 조작 | 환경 목록 탐색 | Windows Node 설치 상태 검사 | index.json 전송 함수 호출 | 메인 서비스의 상태 변경 통지 |
| --- | ---: | ---: | ---: | ---: |
| Home에서 앱 시작 | 1 | 1 | 0 | 4 |
| NodeRail 첫 진입 | 1 | 1 | 1 | 6 |
| Home으로 나갔다 NodeRail 재진입 (2회 합계) | 2 | 2 | 2 | 12 |
| Home에서 창 포커스 복귀 (3회 합계) | 3 | 3 | 0 | 12 |

- **공식 목록.** NodeRail을 떠나면 자동 조회 표시가 초기화된다. 다시 열면 기존 목록이 있어도 환경을 다시 탐색하고, Windows에서는 로컬 설치 상태 검사가 끝난 뒤 공식 목록을 요청한다. 동시에 진행 중인 목록 요청은 공유하지만 완료된 목록에는 재사용 기한이 없다. GET의 제한 시간은 15초다. 이 값은 정상 조회의 소요 시간이 아니다. 프록시를 지정한 Windows 다운로드 세션은 HTTP 캐시도 꺼져 있다. 기본 세션에서는 HTTP 캐시가 개입할 수 있어 fetch 호출과 실제 서버 도달 횟수를 구분해야 한다. [화면 진입](../../src/renderer/workrail/useNodeManagement.ts#L206) · [Windows 조회 순서](../../src/main/node-management/service.ts#L434) · [공식 목록 요청](../../src/main/node-management/catalog.ts#L65) · [프록시 세션](../../src/main/node-management/zip-transport.ts#L8)
- **로컬 검사.** 포커스 이벤트는 현재 메뉴와 무관하게 getState를 호출한다. Windows에서는 WSL 등록 조회, nvm 실행 파일 해시, 설치 버전과 파일 검사가 포함될 수 있다. Mac에서는 환경 탐색 시 사용자 로그인 셸을 열고, 관리자와 기본 버전을 조회한다. 사용자 셸 초기화 시간이나 설치된 버전 수에 따라 비용이 달라진다. [포커스 처리](../../src/renderer/workrail/useNodeManagement.ts#L194) · [환경 탐색](../../src/main/bootstrap.ts#L135) · [Windows](../../src/main/node-management/discovery.ts#L96) · [Mac](../../src/main/node-management/mac-host.ts#L98)
- **화면 갱신.** 예시 목록은 압축 해제 후 339,616바이트였다. Windows용으로 선별한 601개 버전을 포함한 상태는 JSON 기준 약 51 KiB다. 이는 실제 Electron IPC 전송량의 측정값은 아니다. 메인에서 전체 상태를 통지하며, 숨겨진 NodeRail도 마운트 상태를 유지한다. 렌더마다 전체 목록을 필터·정렬한 뒤 첫 30행을 표시한다. [상태 통지](../../src/main/node-management/ipc.ts#L11) · [화면 생명주기](../../src/renderer/App.tsx#L846) · [목록 처리](../../src/renderer/workrail/NodeScreen.tsx#L64)

**우선순위와 검증 기준.** 첫째, 환경과 네트워크 경로에 맞는 최근 성공 목록을 즉시 보여주고 유효기간 내 같은 환경 재진입의 자동 요청을 0회로 만든다. 명시적인 목록 새로고침은 1회로 유지하고, 자동 갱신 실패 시 기존 목록을 보존한다. 둘째, 표시용 인벤토리 캐시를 두고 짧은 시간의 포커스 복귀를 합친다. 수동 환경 검사, 설치·전환 직전의 대상 및 무결성 검증과 작업 후 상태 확인은 별도로 보장한다. 셋째, 목록이 그대로일 때 IPC와 숨긴 화면의 전체 정렬을 줄인다. 실제 Windows의 프록시 사용 여부별, Apple Silicon의 관리자별로 메뉴 클릭부터 기존 목록 표시와 최신 목록 준비까지의 시간을 따로 측정해야 체감 지연의 비중을 판정할 수 있다.

### NodeRail 1.9.1 재조회 개선

공식 배포 목록의 유효기간은 성공적으로 받은 시각부터 1시간이다. 같은 환경에 다시 들어갈 때 유효한 목록을 즉시 사용한다. 오래됐으면 기존 행을 보여주면서 갱신한다. 수동 목록 새로고침은 유효기간을 건너뛴다. Windows에서 새 검사로 nvm 프록시나 다운로드 차단 상태가 바뀐 것을 확인하면 이전 경로의 목록과 진행 중이던 응답을 폐기한다.

Home과 NodeRail에서 창 포커스가 돌아올 때 정상 검사 후 30초 이내면 보관된 상태를 사용하고, 진행 중인 자동 검사가 있으면 추가 요청을 만들지 않는다. 수동 환경 재검사, 오류 복구, 설치·전환의 대상 검증은 이 조건을 사용하지 않는다. 숨긴 NodeRail은 화면 갱신을 미루고, 돌아올 때 최신 상태를 표시한다. [메뉴 전환과 수동 조회 테스트](../../tests/ui/workrail.test.tsx) · [숨긴 화면 테스트](../../tests/ui/node-detail.test.tsx) · [프록시 변경과 오프라인 테스트](../../tests/unit/node-management.test.ts)

1.9.0 기준선의 601개 버전 응답을 재사용해 같은 Windows 어댑터 대역과 React 훅에서 호출 수를 다시 계측했다. Home 시작 → NodeRail 진입 총 3회(Home 왕복 2회) → Home에서 창 포커스 복귀 3회의 **전체 합계**다.

| 호출 | 1.9.0 | 1.9.1 |
| --- | ---: | ---: |
| 공식 목록 전송 함수 | 3 | 1 |
| 로컬 Node 설치 상태 검사 | 7 | 2 |
| 메인 서비스 상태 변경 통지 | 34 | 10 |

첫 진입까지의 작업량은 같았다. 1.9.1에서 이어지는 메뉴 왕복과 포커스 복귀는 위 세 호출을 추가하지 않았다. 계측한 값은 호출 횟수이며 실제 사내 프록시와 Apple Silicon에서의 응답 시간은 별도 측정 대상이다.

Linux x64에서 타입·릴리즈 검사, 세 시간대 단위 검사, UI 502건, 제품 빌드, 네이티브 106건, Electron E2E 150건이 통과했다. 전체 검사 반복 중 뉴욕 시간대의 TermRail 타이밍 단언이 한 번 실패했고, 같은 시간대에서 해당 파일 11건을 재실행해 통과했다. 최초 전체 실행에서 기존 WSL 테스트가 메뉴 진입 직후 자동 새로고침을 기대했던 부분은 수동 새로고침 전후를 검증하도록 갱신했다. 빌드에서 사용하는 도움말 이미지 메타데이터의 대상 버전도 1.9.1에 맞췄다.

### 2.0.2 연결과 PostRail 공유 검증

2026-12-09에 2.0.1 소스 ecfd6d5 위의 보안 패치를 Linux x64, Node 24.22.1, 격리된 프로필에서 검사했다. 저장소 하네스 7개와 전체 앱 검사의 타입·릴리즈·세 시간대 단위·UI·빌드·네이티브·Electron E2E 단계가 모두 통과했다. 이 기록의 범위는 로컬 실행이며 설치본과 실제 사내 서버는 포함하지 않는다.

- 기존 PostRail 프로필의 TLS 선택과 첨부를 보존한다. 새 환경은 검증하며, 검증 예외가 필요한 환경만 따로 저장한다. [Electron TLS 검사](../../tests/e2e/postrail-tls.spec.ts)
- 가져온 요청·복제본은 Home과 편집기의 같은 메인 전송 경로를 사용한다. 첫 전송 취소, 목적지·변수 변경 시 재승인, 첨부 재선택, 저장 후 재실행을 검사한다. [승인](../../tests/unit/postrail-ipc.test.ts) · [저장과 복원](../../tests/unit/postrail-transfer.test.ts) · [Home 안내](../../tests/ui/home-postrail.test.tsx)
- 팀 공유 JSON은 포함을 선택한 환경 변수 값만 내보낸다. 전체 백업의 기존 형식은 보존한다. 로그인과 응답에 쓰인 민감한 헤더는 마스킹한다. [전송 결과 검사](../../tests/unit/postrail-runner.test.ts)
- 업데이트 HTTPS는 프로세스의 TLS 기본값과 관계없이 검증한다. SSH 호스트 키가 인증 대기 중 교체되면 전송을 중단한다. [업데이트 수신](../../tests/unit/update-transport.test.ts) · [SSH 인증](../../tests/unit/termrail-ssh.test.ts) · [SFTP 인증](../../tests/unit/filerail-sessions.test.ts)
- 실행 의존성의 `npm audit --omit=dev` 결과는 2026-12-09 기준 0건이다. 전체 의존성은 빌드 도구에서 높음 1개, 중간 11개를 보고했다. 현재 패키저와 node-gyp는 tar 7의 Node 스트림 인터페이스를 사용한다. tar 8.1.5에서 같은 방식으로 수행한 읽기·쓰기 스트림 호환 검사는 통과하지 않았다. 패키저 갱신 시 Windows와 macOS 패키징을 함께 점검한다.

## 변경 시 검토할 실패 경로

- 권한·IPC: 발신자/main frame·URL·입력 검증, 고정 preload API, SQL 바인딩을 확인한다.
  [보안 검사](../../tests/e2e/security.spec.ts)와 [IPC 단위 검사](../../tests/unit/ipc.test.ts)를 참조한다.
- 날짜·배치: 하루짜리·윤년·월/주/연도 경계·0001/9999년과 포함 일수를 확인한다.
  [시각화 계약](../design/visualization.md)과 3개 TZ unit 결과를 대조한다.
- 저장·실패: commit 후 성공, FK 원자 삭제, 입력/마지막 정상 데이터 보존, 결과 불명 create의 자동 재전송 방지를 확인한다.
  [DB 검사](../../tests/native/)와 [실패 E2E](../../tests/e2e/failures.spec.ts)를 참조한다.
- 가상화·포커스: 화면 밖 행 제거 시 BODY로 포커스를 잃지 않고, 숨긴 overflow의 native scroll이 좌표를 바꾸지 않는지 확인한다.
  [검토 회귀](../../tests/e2e/review.spec.ts)를 따른다. 모달을 연 채 창을 좁혀도 최상위 모달을 inert 배경 밖에 두고 Escape/복귀를 확인한다.
- [공통 UI](../design/shared-controls.md) 변경 시 [선택과 스위치](../../tests/ui/choice-controls.test.tsx)·[목록 초점](../../tests/ui/select-focus.test.tsx)·[Node 작업](../../tests/ui/node-detail.test.tsx)과 해당 메뉴의 UI 검사를 실행한다.
  실제 앱에서는 [창과 유리 표면](../../tests/e2e/forest-crystal.spec.ts)·[버전 작업 대비와 Home](../../tests/e2e/node-presentation.spec.ts)·[네 언어와 작은 창](../../tests/e2e/locale-layout.spec.ts)을 확인한다.
  선택한 값과 키보드로 가리킨 행, 날짜 강조, 가려지는 메뉴, 잘린 상태 문구, 입력 오류와 대화상자 하단을 살핀다. 다크 모드에서 색·아이콘과 문구, 초점 표시를 함께 확인한다.
- shadcn/Radix 변경은 [구성 지도](../design/architecture.md#renderer-공통-ui와-스타일)와
  [UI 회귀](../../tests/ui/planrail-design.test.tsx)·[실제 Electron 회귀](../../tests/e2e/planrail-design.spec.ts)를 대조한다.
  중첩 Select/날짜 팝오버의 포커스·Escape, 도움말·릴리즈노트를 포함한8개 툴팁의 실제 위치, 확인창 중 제목 표시줄 클릭을 포함한다.
  Linux에 창 관리자가 없으면 native 최소화/최대화 상태 검사는 환경 한계로 표시하지만 실제 명령 전달과 숨김/복원은 검사한다.
- 범위·근거: 자동화 viewport·실패 주입을 실제 Windows 배율/Narrator·물리 장애 결과로 확대하지 않는다.
  대량 fixture 수치는 해당 환경의 관측이며 사용자 PC 성능 보장이나 SLA가 아니다.

0.8.4의 사전 준비/재사용 및 전체 도움말 검사 확장 후 Linux 전체 Electron 실행은84개 통과 단계에서360초 제한에 도달했다. 한 건의 구형 확인창 기대도 함께 수정했으며, 전체 E2E 예산만600초로 늘려 남은 공유·업데이트 시나리오를 수행한다. 개별 케이스45초 및 IPC/저장 제한은 유지한다. 전체 멈춤 감지는 최대240초 늦어질 수 있으며 성공 여부는 최종 전체 실행으로 확인한다.

Windows에서는 DeviceRail 저장·서비스와 PostRail 저장·IPC 파일을 Vitest 단독 실행 그룹에서 순서대로 실행한다. SQLite 파일에 여러 번 저장하거나 재시작하는 아래 통합 사례는 Windows에서만 사례당 15초를 배정한다. 실제 파일과 SQLite 동기화 설정, 개별 네트워크·대기 검증, 세 시간대의 검사 범위는 유지한다.

- [DeviceRail](../../tests/unit/device-store.test.ts)의 v3 등록 순서 이관과 양방향 이동·재시작, [서비스](../../tests/unit/device-service.test.ts)의 장애 알림 저장·재시작과 [매크로별 마지막 결과·순서 변경·재시작](https://github.com/kdydesign/work-rail/actions/runs/52198324497/job/161414015077).
- [PostRail 저장소](../../tests/unit/postrail-store.test.ts)에서 [그룹 이동과 다음 번호 보존](https://github.com/kdydesign/work-rail/actions/runs/52189843025/job/161386716011)을 확인하는 사례. 그룹과 요청 저장, 번호 예약, 잘못된 대상 거부와 양방향 이동을 한 흐름에서 검증한다.
- [PostRail IPC](../../tests/unit/postrail-ipc.test.ts)의 환경 생성·수정 후 보호 변수 조회, JSON 왕복, 가져온 요청 승인 범위, 반복 중 TLS 설정 전환, 설정 변경 전 시작한 로그인 결과 폐기. 보호 변수 검사는 환경만 생성하고 수정한 뒤 저장 결과와 재조회 결과에서 마스킹을 검증한다. 신뢰한 화면의 명시적인 개별 조회만 성공해야 한다.

[기존 Windows 실행](https://github.com/kdydesign/work-rail/actions/runs/47046383080) · [등록 순서 검사 시간 초과](https://github.com/kdydesign/work-rail/actions/runs/49237441522) · [PostRail IPC 두 건 시간 초과](https://github.com/kdydesign/work-rail/actions/runs/49246526647)


0.8.5는 [릴리즈노트·저장 확인 검증](../implementation/2026-11-17-release-notes-confirmations.md)을 추가한다. `tests/e2e/release-notes.spec.ts`는 도움말과의 독립 IPC·동시 표시·명시적 닫기 후 새 창의 읽기 위치·트레이 복원을 검사한다. `tests/e2e/help.spec.ts`는 schema2의 main/request/preload/navigation/module 기록을 실제 격리 Electron에서 검사한다. 회사PC 첫 열기 지연은 새 `help-latest.json`과 같은 실행의 `startup-latest.json`으로 별도 확인하며 Linux 시간으로 해결 판정하지 않는다.


## 개발 멤버 실행 (0.8.8)

`npm run dev:member`는 설치 호스트와 별도 프로필로 개발 멤버를 실행한다.
Windows: `%APPDATA%\PlanrailDev\member`; 다른 OS: Electron appData 아래 `PlanrailDev/member`.
DB·보호 저장소·업데이트 파일·updater 캐시를 이 폴더에 분리하며 재실행하면 보존한다.
프로필을 정한 뒤 단일 인스턴스 잠금을 얻는다. 설치본 또는 production 실행은 개발 플래그를 무시한다.

1. 설치된 호스트에서 공유를 시작하고 테스트 PC의 실제 LAN IP를 참여자로 등록한다.
2. 저장소에서 `npm run dev:member`를 실행한다. 일반 dev 서버는 종료해 포트5173을 비워 둔다.
3. 제목 표시줄 설정 → 공유 설정 → 멤버로 연결에서 호스트의 LAN IP·포트를 입력한다.
4. 양쪽 지문을 대조하고 연결 승인을 완료한다. 자동 승인이나 IP 검사 우회는 하지 않는다.
5. 개인 일정과 공유 자료의 동시 표시, 공통+개인 휴일 합산을 확인한다.

개발 실행의 실제 업데이트 설치 인계와 Windows 자동 실행 등록은 차단한다.
일반 `npm run dev`는 운영 프로필을 사용할 수 있으므로 자동화에서 실행하지 않는다.
개발 멤버도 사용자가 테스트 자료를 보관하는 지속 프로필이므로 자동화는 임시 appData 또는 기존 E2E fixture를 사용한다.
Windows 설치 호스트+개발 멤버의 방화벽·DPAPI·동일 LAN IP 실기는 Linux 테스트와 별도로 검증한다.

시간대별 단위 검사는 실제 SSH·TLS·프록시·WSL 및 달력 타이밍 검사를 파일별로 단독 실행한 뒤, 나머지 파일을 격리된 worker 최대 3개로 검사한다. 세 시간대의 대상과 개별 제한은 동일하다.
