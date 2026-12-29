# 진행 상태

2026-12-29 **WorkRail 2.5.3 · FileRail 전송 관리.** 수정 전 [IPC 검사](../../tests/unit/filerail-ipc.test.ts)에서 파일 저장 후 마지막 진행 알림 전송이 실패하면 다음 요청이 차단됐다. 첫 서버에서 이름 충돌을 기다리는 동안 다른 서버의 전송도 차단됐다. [서버 계정별 작업](../design/architecture.md#filerail-전송-수명과-취소-253)이 끝나면 알림보다 먼저 점유를 해제한다. Home과 FileRail의 [진행 중인 전송](../release/user-guide.md#filerail로-파일-전송하기)에서 개별 취소가 가능하다.

Linux x64, Node 24.22.1에서 `2ad6e2f` 기반 미커밋 작업 트리로 임시 SFTP 서버의 쓰기 응답을 멈춘 뒤 전송 목록에서 취소했다. 임시 파일이 정리된 뒤 같은 연결에서 같은 파일을 다시 전송해 원본과 일치하는지 확인했다. [시간 제한 검사](../../tests/unit/filerail-jobs.test.ts)는 가상 시계로 진행 갱신, 이름 충돌 대기 제외, 취소 후 정리 기한을 다룬다.

타입 검사, 릴리즈 검사, UTC·뉴욕·서울 단위 검사(각 1,246건 통과, 8건 건너뜀)를 마쳤다. `verify:app`은 UI 단계에서 300초를 넘어 중단됐고 일정 알림과 메뉴 설정 검사도 각 5초를 초과했다. 테스트별 제한을 유지하고 `npm run test:ui -- --maxWorkers=1`로 다시 실행해 687건이 모두 통과했다. 제품 빌드, 네이티브 106건, Electron 200건은 개별 실행해 통과했다. Windows 전용 녹화 1건은 건너뛰었다. Windows·Mac 실기와 사용자 서버에서의 재현 여부는 별도 확인이 필요하다.

2026-12-29 **WorkRail 2.5.2 · FileRail 드래그 선택.** [내 컴퓨터와 서버 목록](../release/user-guide.md#filerail로-파일-전송하기)과 Home의 FileRail 서버에서 행이나 빈 곳부터 여러 항목을 선택할 수 있다. [범위 선택](../../src/renderer/filerail/useFileRange.ts)은 같은 목록에서 끝나며 반대쪽 패널에 놓으면 끌기 시작할 때 정한 항목의 전송 확인 창이 열린다.

Linux x64, Node 24.22.1에서 `b3663ac` 기반 미커밋 작업 트리로 [임시 SFTP 서버 검사](../../tests/e2e/filerail.spec.ts) 11건과 FileRail·Home UI 검사 31건을 통과했다. 범위 선택 후 Delete 확인과 취소, Esc로 선택 복원, Home에서 화면 밖 항목까지 스크롤, 업로드·다운로드를 확인했다.

타입·릴리즈 검사와 세 시간대별 단위 검사(각 1,239건 통과, 8건 건너뜀)를 마쳤다. `verify:app`은 메뉴 순서 복원 검사에서 5초 제한을 넘어 중단됐다. 전체 UI를 다시 실행하면 685건 중 메뉴 설정, 일정 오류 표시, 참여자 복원 3건이 시간 제한을 넘었다. 같은 제한으로 해당 세 파일을 순차 실행해 18건 모두 통과했다. 개별 실행한 제품 빌드와 네이티브 106건, Electron 199건도 통과했다. Windows 전용 녹화 1건과 Windows·macOS 실기 동작은 Linux에서 확인하지 않았다.

2026-12-28 **WorkRail 2.5.1 유지 · PlanRail 달력 버튼 검사.** [Windows 재검사](https://github.com/kdydesign/work-rail/actions/runs/52200154483/job/161419857244)는 세 시간대의 단위 검사와 UI·빌드·네이티브 검사를 통과했다. Electron 199건 중 달력 버튼 색상 비교 1건이 실패했다. 1920×1080 가상 화면에서 클릭 직후 일정 추가 버튼에만 포인터가 남으면 배경색이 `#79cabe`이고 저장은 `#69bfb4`였다. [검사](../../tests/e2e/forest-crystal.spec.ts)에서 포인터를 옮기고 둘 다 기본 상태인지 확인한 뒤 배경색·글자색·테두리색을 비교한다. 제품 스타일과 대기 시간은 유지했다.

Linux에서 1920×1080 화면으로 해당 검사를 5회 반복하고 1280×1024 화면으로 같은 파일의 7건을 통과했다. `0f63cf3`의 [Ubuntu 전체 검사](https://github.com/kdydesign/work-rail/actions/runs/52200154483/job/161419856778)도 통과했다. 로컬 병렬 실행에서 메뉴 설정과 알림 UI 검사가 5초를 넘겨 일정을 공유하는 화면과 함께 세 파일을 따로 실행했다. 제한 시간과 검증 조건을 유지해 세 파일 14건, 나머지 64개 파일 671건을 통과했다.

2026-12-28 **WorkRail 2.5.1 유지 · Windows 저장소 검사.** [첫 빌드의 서울 시간대 검사](https://github.com/kdydesign/work-rail/actions/runs/52198324497/job/161414015077)에서 DeviceRail의 매크로 기록 확인이, [직전 빌드](https://github.com/kdydesign/work-rail/actions/runs/52189843025/job/161386716011)에서는 PostRail의 그룹 이동 확인이 각각 5초를 넘겼다. 임시 SQLite 파일에서 초기화를 포함해 각각 10회와 7회의 COMMIT을 관찰했다. Linux의 일회성 실험에서 각 COMMIT에 각각 550ms, 950ms의 지연을 넣으면 두 사례 모두 5초를 초과했고, 같은 지연으로 [기존 Windows 통합 검사 기준](../harness/validation.md)을 적용하면 통과했다. 실제 Windows 디스크 지연을 측정한 값은 아니다. 두 사례만 Windows에서 15초로 조정했다. 앱 코드, 동기화 설정, 단정문과 개별 작업 제한은 유지했다.

Linux x64, Node 24.22.1에서 타입 검사와 세 시간대별로 두 테스트 파일 61건씩을 통과했다. `ccd99d8`의 [Ubuntu 전체 검사](https://github.com/kdydesign/work-rail/actions/runs/52198324497/job/161414014799)와 [Mac 개발용 DMG 검사](https://github.com/kdydesign/work-rail/actions/runs/52198324510)는 통과했다. 로컬 추가 실행에서는 UI 전체 단계가 300초를 넘겼다. 개별 시간 초과가 기록된 세 파일을 한 작업자로 다시 검사해 14건이 통과했다.

2026-12-28 **WorkRail 2.5.1 · DocRail 링크, 이미지와 코드.** [본문](../release/user-guide.md#문서-링크-이미지와-코드)에서 한글 제목과 다른 Markdown 문서로 이동하고 뒤로 가기로 읽던 위치에 돌아간다. 로컬 이미지는 명시적으로 저장한 사본에 포함하고 웹 이미지는 문서별로 허용한 뒤 불러온다. [DocRail 검사](../../tests/e2e/docrail.spec.ts)에서 원본 삭제·재시작 후 저장된 그림과 연결 문서, 허용 전 웹 요청 0건, JSON의 색상이 다른 부분에 걸친 검색을 확인했다. [화면 검사](../../tests/ui/docrail.test.tsx)로 언어별 구문 강조와 원문 복사를 확인했다.

네이티브 검사에서 공유 파서를 CommonJS로 해석해 컴파일이 중단됐다. [파서](../../src/shared/docrail-markdown.mts)를 ES 모듈로 명시한 뒤 `1abffdc` 기반 미커밋 작업 트리에서 Linux x64, Node 24.22.1과 일회성 프로필로 `verify:app` 7단계를 통과했다. 릴리즈 46건, 세 시간대별 단위 1,239건(각 8건 제외), UI 685건, 네이티브 106건과 Electron 198건이 통과했다. Windows 전용 녹화 1건은 Linux에서 제외했다. Windows·macOS 실기와 설치 패키지는 미검증이다.

2026-12-24 **WorkRail 2.5.0 유지 · PostRail 보호 변수 검사.** `dffc450`에서 [Ubuntu 전체 검사](https://github.com/kdydesign/work-rail/actions/runs/51542400155/job/159294232758)와 로컬 Linux의 `verify:app` 7단계가 통과했다. [Windows의 UTC 단위 검사](https://github.com/kdydesign/work-rail/actions/runs/51542400155/job/159294232755)에서는 환경을 생성·수정해 보호 변수를 읽는 사례가 5초를 초과했다. 이 검사에서 사용하지 않는 API 요청 저장과 중간 조회를 없애고 Windows에서만 기존 다중 저장 사례의 15초 한도를 적용했다. 제품의 SQLite 설정, 접근 권한과 마스킹 검증은 유지했다. Linux x64, Node 24.22.1에서 타입 검사와 세 시간대별 [PostRail IPC 검사](../../tests/unit/postrail-ipc.test.ts) 18건씩을 통과했다. 같은 커밋의 [Mac 작업](https://github.com/kdydesign/work-rail/actions/runs/51542400228)은 GitHub 호스팅 러너가 배정되지 않아 실행 전에 취소됐다.

2026-12-24 **WorkRail 2.5.0 유지 · FileRail 시작 폴더 검사.** [`03b39da`의 Ubuntu 실행](https://github.com/kdydesign/work-rail/actions/runs/51536304775/job/159274322747)에서 제품 빌드까지 통과한 뒤 시작 폴더 검사 한 건이 45초를 넘겼다. 로그에 대기한 호출은 남지 않았고 기존 검사를 Linux에서 9회 반복해도 재현되지 않았다. [검사 절차](../harness/validation.md#문서함-터미널과-시작-폴더-250)에 원격 폴더 로딩, 앱 종료, 이전 SFTP 연결 해제 확인을 추가하고 재접속 검사를 별도 단계로 구분했다. 제품 코드와 제한 시간은 유지했다. 수정 후 Linux x64와 Node 24.22.1에서 해당 검사를 10회 연속 통과했고 타입 검사도 통과했다.

2026-12-24 **WorkRail 2.5.0 유지 · DocRail 읽기 화면.** [본문 여백과 배율](../release/user-guide.md#docrail로-설계서-읽기)을 조절하고 Mermaid 도표를 별도로 확대할 수 있다. 긴 문서에서도 왼쪽 위에 표시하는 목차 선은 최대 15개다. 네 언어로 580px·640px 창에서 도구 모음과 차트 버튼을 확인했다. [DocRail 검사](../../tests/e2e/docrail.spec.ts)에서 기본 본문 폭 806px, Ctrl+휠, 창을 다시 열었을 때 여백 복원, 차트 확대·이동 후 초점과 본문 배율 복귀를 확인했다.

`8105f91` 기반 작업 트리에서 Linux x64, Node 24.22.1과 일회성 프로필로 `verify:app` 7단계를 통과했다. 릴리즈 46건, 세 시간대별 단위 1,236건(각 8건 제외), UI 681건, 네이티브 106건, Electron 196건이 통과했다. Windows 전용 녹화 1건은 Linux에서 제외했다. 이번 변경은 Windows와 macOS 실기에서 확인하지 않았다.

2026-12-24 **WorkRail 2.5.0 · DocRail, TermRail, FileRail.** [DocRail](../release/user-guide.md#docrail로-설계서-읽기)에서 Markdown을 미리 보고 이 PC에 저장한다. 문서함 접기, 절별 목차, 본문 검색과 오프라인 Mermaid 보기를 추가했다. 저장 전 읽던 위치가 재시작 뒤 첫 절로 돌아가는 사례를 재현해 저장 시점의 위치도 기록한다. [표시 및 저장 경계](../design/architecture.md#docrail-문서함과-탐색-250)와 네 언어의 도움말·릴리즈 노트를 갱신했다.

별도 터미널 창에서 [출력 읽기를 예약하는 창](../design/architecture.md#터미널과-파일-탐색기-250)을 변경했다. Linux 가상 화면의 [즉시 응답 모형](../harness/validation.md#termrail-분리-창-250)에서 본창을 숨기고 65회 입력했을 때 읽기 간격 중앙값은 1,000ms에서 75ms, 응답 준비부터 xterm 처리까지의 중앙값은 470ms에서 41ms, 최댓값은 979ms에서 83ms로 바뀌었다. 실제 장비의 네트워크와 화면 표시 시간은 포함하지 않는다. 기본 Backspace는 그대로 두고, 서버마다 Ctrl+H를 선택할 수 있게 했다. 임시 SSH 서버에서 분리·복귀 뒤 키 전송을 확인했고, FileRail은 임시 SFTP 서버에서 양쪽 시작 폴더 지정과 재접속을 확인했다.

`2d2c3ad` 기반 작업 트리에서 Linux x64, Node 24.22.1과 일회성 프로필로 [검증](../harness/validation.md#문서함-터미널과-시작-폴더-250)했다. 첫 UI 검사에서 PlanRail 알림 1건이 5초를 초과했다. 해당 파일 3건은 별도 실행에서 통과했고 제한 시간과 알림 동작을 유지했다. Mermaid·Vite·parse5 버전 조정 후 전체 및 운영 의존성에 대한 잠금 파일 기준 npm 보안 권고는 각각 0건이다.

첫 Electron 전체 실행에서는 FileRail의 새 `pinStart`가 기존 API 검사 목록에 없어 실패했다. [권한 검사](../../tests/e2e/security.spec.ts)에 핀과 DocRail의 공개 메서드, 하위 프레임 격리, 잘못된 파일과 연결 거부를 추가했다. 최종 `verify:app` 7단계가 통과했다. 릴리즈 46건, 세 시간대별 단위 1,236건(각 8건 제외), UI 680건, 네이티브 106건과 Electron 195건이 통과했다. Windows 전용 녹화 1건은 Linux에서 제외했다. Windows·Apple Silicon Mac 실기 장시간 동작, 실제 장비의 vi 설정과 설치 패키지는 미검증이다.

2026-12-21 **WorkRail 2.4.1 · PlanRail 자동 검사 수정.** [문서 반영 후 빌드](https://github.com/kdydesign/work-rail/actions/runs/50702128569)에서 Windows와 Ubuntu는 테스트 일정이 끝난 뒤 첫 화면에서 간트 막대를 찾지 못했다. Windows에서는 승인 취소 후 비활성화된 동기화 버튼을 누르다 대기 시간이 초과됐다. [검증 절차](../harness/validation.md)에 따라 일정 날짜를 먼저 선택하고, 승인 취소는 멤버의 상태와 버튼으로 확인한다. `926f480` 기반 작업 트리에서 Linux x64, Node 24.22.1로 관련 Electron 검사 8건, 타입 검사와 저장소 검사를 통과했다. 제품 코드와 버전은 유지했다.

2026-12-21 **WorkRail 2.4.1 · 배포 검증.** 제품 커밋 [`c5b56a3`](https://github.com/kdydesign/work-rail/commit/c5b56a3cc35a1c1929d4e14dbf5aa1979b4939a9)에서 [Windows·Linux 검사와 설치본](https://github.com/kdydesign/work-rail/actions/runs/50250689176), [Apple Silicon 개발 DMG](https://github.com/kdydesign/work-rail/actions/runs/50250689277), [저장소 검사](https://github.com/kdydesign/work-rail/actions/runs/50250689352)가 통과했다. [릴리즈 파일 검증](https://github.com/kdydesign/work-rail/actions/runs/50701896526)에서 Windows 설치본과 LAN ZIP 안의 EXE가 일치했고, DMG와 ZIP의 체크섬 및 첨부 파일 네 개의 크기와 SHA-256을 확인했다. Mac 개발용 DMG에는 Apple 공증이 없다. [설치·사용 안내](../release/user-guide.md) · [릴리즈](https://github.com/kdydesign/work-rail/releases/tag/v2.4.1)

2026-12-18 **WorkRail 2.4.1 · Home 목록과 서버 선택.** 변경 전 1850×1000 창에서 즐겨찾기 5개를 표시하면 DeviceRail은 26px, PostRail은 18px 넘쳐 하단 링크가 가려졌다. [기본 위젯](../design/shared-controls.md#home-위젯과-간트-차트)의 행과 여백을 조정해 항목 5개와 하단 링크를 함께 표시한다. 오늘의 일정은 6개부터 목록 안에서 스크롤하며 상한은 10개다. FileRail 서버 선택 목록은 버튼 너비와 별개로 이름에 맞춰 넓힌다.

[Home 검사](../../tests/e2e/node-presentation.spec.ts)는 4개 언어, 580~1850px 창과 일정 2·5·6·10·11개를 다룬다. [FileRail 검사](../../tests/e2e/filerail.spec.ts)는 서버명 한 줄 표시, 긴 이름의 말줄임과 전체 이름, Esc로 닫을 때 초점과 버튼 크기를 확인한다.

`7787a3e` 기반 변경 작업 트리에서 Linux x64, Node 24.22.1과 일회성 프로필로 확인했다. 첫 전체 검사에서 TermRail의 SSH 입력 간격 검사가 뉴욕 시간대에서 한 번 실패했다. 같은 시간대에서 개별 5회와 전체 재검사는 모두 통과했다. 발생 원인은 확정하지 못했고 TermRail과 검사 기준은 변경하지 않았다. `verify:app` 7단계를 통과했다. 릴리즈 46건, 세 시간대별 단위 1,234건(각 8건 제외), UI 675건, 네이티브 106건과 Electron 191건을 확인했다. Windows 전용 녹화 1건은 Linux에서 제외했다. 설치본은 [Application](https://github.com/kdydesign/work-rail/actions/workflows/app.yml)과 [macOS arm64](https://github.com/kdydesign/work-rail/actions/workflows/macos.yml)에서 별도로 검증한다.

2026-12-18 **WorkRail 2.4.0 · 간트와 Home.** [적용 계획](../superpowers/plans/2026-12-18-planrail-home.md)에 따라 간트에 프로젝트 색의 반투명 막대를 적용했다. 짧은 일정의 이름은 옆에 표시하며 월간 달력에서 이름을 바꿔도 간트로 돌아올 때 다시 배치한다. Home의 두 이동 버튼은 위젯 하단 공통 링크를 쓴다. [위젯 편집](../design/shared-controls.md#home-위젯과-간트-차트)은 20열·64px 단위로 조절한다. 공간이 부족하면 옆 위젯의 크기를 유지한 채 다음 줄로 넘긴다. 기존 배치는 사용자가 바꾸는 축만 격자에 맞춘다.

`84c4c11` 기반 변경 작업 트리에서 Linux x64, Node 24.22.1과 일회성 프로필로 검증했다. 집중 UI 20건과 Electron 16건을 통과했다. 전체 검사 중 DeviceRail 매크로 확인창을 다시 열어 초점을 읽을 때 Electron 연결이 끊긴 사례가 있었다. 별도 10회 중 1회 재현됐으며 종료 로그를 켠 이전 코드 15회와 변경 코드 25회는 모두 통과했다. 원인은 확정하지 못했다. DeviceRail 제품 코드를 변경하지 않고 전체 검사를 다시 실행해 `verify:app` 7단계를 통과했다. 릴리즈 46건, 세 시간대별 단위 1,234건(각 8건 제외), UI 675건, 네이티브 106건, Electron 189건을 확인했다. Windows 전용 녹화 1건은 Linux에서 제외했다. 설치본 검사는 [Application 워크플로](https://github.com/kdydesign/work-rail/actions/workflows/app.yml)에서 확인한다.

2026-12-18 **WorkRail 2.4.0 · 좁은 설정 창에서 마지막 탭 잘림 수정.** [Windows 검사](https://github.com/kdydesign/work-rail/actions/runs/50204606846/job/154833899031)에서 640×400 창으로 긴 탭을 표시하고 End 키로 이동하면 메뉴 탭의 99.48%만 보였다. 글꼴에 따라 탭 너비가 소수점 단위가 될 때 스크롤 끝에서 일부가 잘렸다. [공통 탭](../../src/renderer/components/tabs-calendar.css) 양쪽에 1px씩 실제 여백을 두고 [다국어 화면 검사](../../tests/e2e/locale-layout.spec.ts)에 0.25·0.5·0.75px 오프셋을 추가했다. 첫 탭과 마지막 탭의 초점 및 100% 노출 기준을 유지한다.

`26cc993` 기반 변경 작업 트리에서 Linux x64, Node 24.22.1과 일회성 프로필로 확인했다. 수정 전에는 같은 검사에서 오른쪽 끝이 잘렸고 수정 후 3회 연속 통과했다. `verify:app`의 일곱 단계가 통과했다. Electron은 185건을 통과했고 Windows 전용 녹화 1건은 제외됐다. Windows 설치 파일 생성 결과는 해당 커밋의 [Application 실행 기록](https://github.com/kdydesign/work-rail/actions/workflows/app.yml)에서 확인한다.

2026-12-18 **WorkRail 2.4.0 · 일곱 메뉴 공통 UI.** [적용 계획](../superpowers/plans/2026-12-18-common-ui.md)에 따라 기존 흑연색 다크 배경과 반투명 패널을 유지하고 앱 아이콘에서 가져온 민트색을 조작과 선택에 적용했다. Home과 NodeRail에서 설치는 다운로드 아이콘과 윤곽선, 사용은 전환 아이콘과 옅은 민트색, 사용 중은 체크 배지로 구분한다. [공통 UI 기준](../design/shared-controls.md)에 버튼·배지·팝업·드롭다운·달력·탭·스위치의 용도와 크기, 키보드 동작을 정리하고 [작업 지침](../../AGENTS.md)에 재사용 규칙을 반영했다.

첫 Electron 검사에서 발견한 캡처 설정의 목록 잘림, 월간 달력의 오늘 배경, 공유 필터의 선택색, 알림 스위치 크기, 작은 창에서 콘솔을 연 PostRail의 검색 결과 노출, 동작 줄이기 설정의 버튼 전환 효과를 수정했다. 공통 팝업 여백, 닫기 버튼을 포함한 초점 이동과 소형 도구 아이콘의 검사도 새 기준에 맞췄다. 실패한 9건은 재검사를 통과했다.

`333ec18` 기반 변경 작업 트리에서 Linux x64, Node 24.22.1과 일회성 프로필로 `verify:app` 일곱 단계를 다시 실행해 통과했다. 타입·릴리즈 46건·세 시간대별 단위 1,234건(각 8건 제외)·UI 671건·제품 빌드·네이티브 106건·Electron 185건을 확인했다. Windows 전용 녹화 1건은 제외됐다. [검증 안내](../harness/validation.md)에 따른 저장소 하네스도 통과했다. Windows와 macOS 설치본 및 실제 사용자 PC에서의 표시는 별도 확인 대상이다.

2026-12-17 **WorkRail 2.4.0 · 연속 스크린샷.** 복사 중 단축키를 다시 누르면 앞 이미지가 확보되는 대로 다음 영역을 선택할 수 있다. 이미지 저장은 촬영 순서를 지킨다. 커서 포함 시 영역을 고르는 동안 캡처 창을 미리 준비하며, 커서 제외 시 화면을 한 번만 잘라 PNG로 만든다. Linux 가상 화면에서 저장 시작부터 클립보드 복사 완료까지 중앙값이 커서 포함 176.5ms에서 100.5ms, 제외 157ms에서 87ms로 줄었다. [스크린샷 측정과 검증 범위](../harness/validation.md#연속-스크린샷-240)

`ed14e27` 기반 변경 작업 트리에서 Linux x64, Node 24.22.1과 일회성 프로필로 `verify:app` 일곱 단계를 통과했다. 릴리즈 46건, UTC·뉴욕·서울 단위 검사 각 1,234건(각 8건 제외), 화면 651건, 네이티브 106건, Electron 185건이 통과했다. Windows 전용 녹화 검사 1건은 제외했다. 별도 연속 촬영 검사에서 클립보드 쓰기를 350ms 지연해도 24장 모두 크기·중앙 색상·복사 순서가 일치했다. Windows·macOS 실기에서의 지연은 측정하지 않았다.

2026-12-17 **WorkRail 2.4.0 · DeviceRail과 PostRail 전체 백업.** [장비와 매크로](../release/user-guide.md#등록-장비와-매크로를-옮기기)와 [요청과 환경](../release/user-guide.md#postrail-요청과-환경을-json으로-옮기기)은 메뉴별로 전체를 암호화해 내보낸다. 가져올 때 한 번 확인하고 일치하는 항목을 갱신하며 새 항목을 추가한다. PC에만 있는 항목은 유지한다. 기존 평문 파일은 가져올 수 있다. DeviceRail 팝업은 배경을 눌러도 유지한다. PostRail 환경 목록을 넓히고 변경 사항 폐기 창의 두 버튼을 오른쪽에 배치했다. [저장·복원 기준](../design/architecture.md#postrail-비밀값과-암호화-백업-240) · [구현 계획](../superpowers/plans/2026-12-17-full-backups.md)

`79a735d` 기반 변경 작업 트리에서 Linux x64, Node 24.22.1과 일회성 프로필로 검사했다. `verify:app` 일곱 단계가 통과했다. 릴리즈 검사 46건, 화면 검사 651건, 네이티브 검사 106건, Electron 검사 185건이 통과했고 Windows 전용 녹화 검사 1건은 제외했다. 복원 대상별 변경 검사와 파일 검증을 보완한 뒤 `npm run test:tz`를 다시 실행해 UTC·뉴욕·서울에서 각각 1,222건 통과와 8건 제외를 확인했다. Windows·macOS 설치본과 실제 OS 보호 저장소는 이 로컬 검사 범위에 포함하지 않았다.

2026-12-16 **WorkRail 2.4.0 · 2차 보안 개선.** [PostRail 환경 관리](../release/user-guide.md#postrail-환경에-로그인과-https-설정하기)에서 자동 인식하거나 직접 지정한 비밀값을 운영체제 보호 저장소로 암호화한다. 환경을 복사할 때 비밀값을 제외한다. 당시 제공한 팀 공유용 내보내기는 이후 전체 백업으로 통합됐다. [PostRail 전체 백업](../release/user-guide.md#postrail-요청과-환경을-json으로-옮기기)과 [DeviceRail 기본 백업](../release/user-guide.md#등록-장비와-매크로를-옮기기)은 암호로 보호한다. 기존 평문 파일도 가져올 수 있다. [저장·전송·복원 경계](../design/architecture.md#postrail-비밀값과-암호화-백업-240) · [구현 계획](../superpowers/plans/2026-12-16-protected-transfers.md)

검증은 `2247325` 기반 변경 작업 트리에서 Linux x64, Node 24.22.1과 일회성 프로필로 진행했다. `verify:app`은 타입·릴리즈 검사 46건과 UTC 단위 검사를 마친 뒤 뉴욕 시간대 묶음의 120초 제한에서 중단됐다. 이후 같은 검사 항목을 단계별로 실행했다. 세 시간대 단위 검사(각 1,222건 통과·8건 제외), 화면 검사(645건), 제품 빌드, 가상 화면에서 네이티브 검사와 Electron 검사(184건 통과·1건 제외)를 확인했다. 뉴욕 TermRail 입력 간격, 메뉴·알림 화면, PlanRail 툴팁과 Electron 시작 시간 초과 2건은 개별 재실행에서 통과했다. 이 기록은 통합 명령 단일 실행의 성공을 의미하지 않는다. 실제 Windows·macOS 키체인은 검증 범위에서 제외했다.

2026-12-16 **WorkRail 2.4.0 · 1차 보안 개선.** [PostRail](../release/user-guide.md#postrail로-rest-요청-보내기)과 Home에서 인증서 검증 예외를 표시한다. PostRail 팀 공유는 선택한 변수 값의 개수, 전체 백업은 평문 저장 범위를 안내한다. [DeviceRail](../release/user-guide.md#devicerail에서-장비-확인하기)은 선택한 장비의 매크로 수와 명령 본문 포함 여부를 안내한다. 내보내기 형식과 로그인·전송 정책은 유지한다.

[의존성 및 워크플로 점검](../harness/validation.md#의존성과-빌드-권한-점검)에서 운영 의존성 경고는 2개에서 0개로, 전체는 높음 1개·중간 13개에서 중간 10개로 줄었다. 남은 항목은 빌드 도구가 사용하는 [glob 권고](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g) 한 건과 연결된다. 기존 `@electron/asar`와 `rimraf`가 콜백 API를 사용하므로 호환되는 상위 도구가 나오면 다시 검토한다.

Linux x64와 Node 24.22.1에서 `ec27fd8`에 변경을 적용해 확인했다. 로컬 `npm ci`의 Electron 헤더 요청이 프록시 403으로 차단되어 이 환경의 설치 절차에 따라 잠금 파일과 SQLite 사전 빌드 모듈을 사용했다. 일회용 로컬 HTTP 서버의 예제로 `node-gyp` 13.2.0과 `tar` 8.1.9의 다운로드·해제·체크섬 확인을 검증했다. `npm run verify:app`에서 타입·릴리즈 46건·세 시간대 단위 검사(각 1,186건 통과, 8건 제외) 이후 PlanRail 알림 편집 UI 검사가 두 번 5초를 넘겨 중단됐다. 해당 파일 단독 검사 3건과 전체 UI 순차 검사(`npm run test:ui -- --maxWorkers=1`) 629건을 통과했다. 제품 빌드, Electron 네이티브 106건, E2E 183건(Windows 전용 녹화 1건 제외)을 각각 실행해 통과했다.

2026-12-15 **WorkRail 2.4.0 · PostRail 본문 변수와 편집기.** [POST 내장 변수](../release/user-guide.md#postrail에서-반복-post-보내기)에 범위를 지정하는 무작위 정수와 MAC 주소를 추가했다. 기본 반복 키 `env_index`와 기존 `index`는 환경별 다음 번호를 공유한다. [편집기 검사](../../tests/e2e/postrail-controls.spec.ts)에서 스크롤한 입력란의 커서 옆 자동완성, Ctrl+S 요청 저장, 요청 추가 창의 마지막 HTTP 메서드까지 클릭할 수 있는지 확인했다. [로컬 HTTP 검사](../../tests/e2e/postrail.spec.ts)에서 JSON 숫자와 문자열, MAC 표기와 두 인덱스 표기의 값이 일치하는지 검증했다.

Linux x64와 Node 24.22.1에서 `a6e8fd1`에 변경을 적용한 작업 트리로 `npm run verify:app` 전 단계를 통과했다. 타입·릴리즈, 세 시간대 단위 검사(각 1,186건 통과, 8건 제외), UI 627건, 제품 빌드, 네이티브 106건, Electron 183건을 확인했다. Windows 전용 영역 녹화 1건과 Windows·macOS 설치본은 로컬 검증 범위에서 제외했다.

2026-12-14 **WorkRail 2.4.0 · TermRail 이름 드래그.** [왼쪽 목록](../design/shared-controls.md#이름을-직접-끄는-목록)에서 서버명과 그룹명을 직접 끌어 정렬한다. 서버를 바로 아래 행으로 이동할 때 순서가 바뀌지 않던 문제도 수정했다. 서버 추가와 레이아웃 저장 버튼은 그룹 추가와 같은 형태다. [Electron 검사](../../tests/e2e/termrail-dialogs.spec.ts)에서 목록 정렬과 그룹 이동은 연결을 열지 않고, 빈 터미널 연결과 열린 터미널 분할은 목록 순서를 유지함을 확인했다.

Linux x64와 Node 24.22.1에서 `5bffb28`에 변경을 적용한 작업 트리로 `npm run verify:app` 전 단계를 통과했다. 세 시간대 단위 검사(각 1,184건 통과, 8건 제외), UI 625건, 제품 빌드, 네이티브 106건, Electron 182건을 확인했다. Windows 전용 영역 녹화 1건과 Windows·macOS 설치본은 로컬 검증 범위에서 제외했다.

2026-12-14 **WorkRail 2.4.0 · 목록 정렬과 POST 본문 변수.** [공통 손잡이](../design/shared-controls.md#순서-변경-손잡이)로 TermRail 서버·그룹과 DeviceRail 매크로의 순서를 바꾼다. 매크로별 결과는 해당 항목 아래에 남는다. [PostRail](../release/user-guide.md#postrail에서-반복-post-보내기)은 요청과 환경별로 다음 번호를 기억하며, POST 본문에서 `${env_ipv4}`와 `${env_ipv6}`를 자동완성하고 전송마다 주소를 생성한다. [저장과 이관](../design/architecture.md#postrail-환경별-번호와-post-내장-변수-240) · [로컬 HTTP 전송 검사](../../tests/e2e/postrail.spec.ts)

Linux x64, Node 24.22.1에서 `fb48a8a`에 변경을 적용한 작업 트리로 확인했다. `verify:app`은 타입·릴리즈·세 시간대 단위 검사(각 1,184건 통과, 8건 제외) 후 UI 625건 중 메뉴 설정과 일정 알림 각 1건이 5초를 넘어 중단됐다. 두 파일을 순차 실행해 8건 모두 통과했다. 별도로 제품 빌드와 네이티브 검사 106건을 통과했다. Electron 182건 중 179건 통과, Windows 녹화 1건 제외, 도움말 예시와 기존 변수 가리키기 2건 실패 후 예시 검증과 완성된 변수 클릭 동작을 수정했다. 다시 빌드하고 PostRail UI 101건, 도움말·PostRail Electron 17건을 재실행해 모두 통과했다. 최종 변경 후 전체 일괄 검사와 Windows 설치본은 미검증이다.

2026-12-14 **WorkRail 2.4.0 · PostRail PUT 요청.** [요청 추가와 편집기](../release/user-guide.md#postrail로-rest-요청-보내기)에서 PUT을 선택해 POST와 같은 본문 형식으로 한 건씩 보낼 수 있다. 복제와 JSON 백업·가져오기에서도 PUT을 유지한다. 반복 보내기는 POST 전용이다.

Linux x64, Node 24.22.1에서 `ceb65dc`에 변경을 적용한 작업 트리로 `npm run verify:app` 전 단계를 통과했다. 타입·릴리즈, 세 시간대 단위 검사(각 1,178건 통과, 8건 제외), UI 620건, 제품 빌드, 네이티브 106건, Electron 179건을 확인했다. 로컬 HTTP 서버에서 PUT의 JSON과 raw 본문을 확인하고 Electron에서 PUT 생성과 본문 저장을 검증했다. Windows 전용 영역 녹화 1건과 Windows 설치본은 로컬 검증 범위에서 제외했다.

2026-12-14 **WorkRail 2.4.0 · FileRail 탐색기 업로드.** [서버 탭의 파일 목록과 트리](../release/user-guide.md#filerail로-파일-전송하기)에서 외부 파일을 놓으면 현재 원격 폴더 또는 선택한 폴더로 즉시 업로드한다. 패널 사이의 드래그는 기존 확인 창을 유지한다. [Electron 검사](../../tests/e2e/filerail.spec.ts)는 로컬 파일을 담은 드롭 이벤트와 일회성 SFTP 서버로 현재 폴더와 열지 않은 하위 폴더의 파일 내용, 충돌 시 건너뛰기와 목록 갱신을 확인했다.

Linux x64, Node 24.22.1, `82372c1`에 변경을 적용한 작업 트리에서 타입·릴리즈·세 시간대 단위 검사(각 1,176건 통과, 8건 제외)를 통과했다. `verify:app`은 UI 619건 중 PlanRail 참여자 검사 한 건이 5초를 넘겨 종료됐다. `tests/ui/sharing-review.test.tsx` 6건은 별도 재실행에서 통과했다. 이후 빌드, 네이티브 106건, Electron 178건이 통과했다. Windows 전용 녹화 한 건은 제외됐다. Windows 탐색기에서 실제 마우스로 놓는 동작은 미검증이다.

2026-12-14 **WorkRail 2.4.0 · Windows 검사 시간 조정.** 전체 UI·Electron 검사 제한과 실패 진단을 조정한 `82372c1`은 [Windows·Ubuntu 검사와 설치본 업로드](https://github.com/kdydesign/work-rail/actions/runs/49218272546)를 통과했다. 이 실행은 위 탐색기 업로드 변경 전의 결과다.

2026-12-14 **WorkRail 2.4.0 · 서버 그룹과 복제.** [설계와 검증 경로](../superpowers/plans/2026-12-14-workrail-240.md)에 따라 TermRail 서버 목록을 넓히고 너비 조절, 그룹별 정리와 서버 복제를 추가했다. FileRail에서는 서버 프로필을 복제하고 DeviceRail에서는 매크로 하나를 다른 서버에 저장할 수 있다. PostRail 그룹 이름 드래그와 본문 정렬 도구를 적용하고 네 언어의 도움말·릴리즈 노트를 갱신했다. 기존 단계 지도는 완료 상태를 유지한다.

Linux x64와 Node 24.22.1에서 `9f3b035`에 변경을 적용한 작업 트리로 검증했다. `npm run verify:app`의 타입·릴리즈 검사, 세 시간대별 단위 검사(각 1,176건 통과, 8건 제외), UI 617건, 빌드와 네이티브 106건이 통과했다. Electron 단계는 PostRail 트레이 종료 이벤트 대기 30초 초과가 한 건 있었고 전체 600초 제한으로 중단됐다. 첫 실행의 167건과 `npm run test:e2e -- tests/e2e/postrail.spec.ts:391 tests/e2e/{tray,updates,workrail}.spec.ts`의 11건을 합쳐 중복 한 건을 제외한 177건이 통과했다. 해당 PostRail 종료 검사를 세 번 더 반복해 모두 통과했으며 최초 지연 원인은 확인되지 않았다. Windows 전용 녹화 한 건과 Windows·macOS 설치본은 이 환경에서 확인하지 않았다.

2026-12-14 **WorkRail 2.3.0 · 배포 검증.** 제품 커밋 `d329e17`의 [Windows·Linux 검사와 설치본](https://github.com/kdydesign/work-rail/actions/runs/49199207137), [Apple Silicon 개발 DMG](https://github.com/kdydesign/work-rail/actions/runs/49199207133), [저장소 검사](https://github.com/kdydesign/work-rail/actions/runs/49199207158)가 통과했다. Mac 개발 빌드는 Apple 공증을 받지 않았다. [2.3.0 동작과 저장 경계](../design/architecture.md#postrail-반복-요청과-devicerail-서버-목록-230) · [릴리즈 게시 절차](../release/policy.md#github-릴리즈-게시)

2026-12-14 **WorkRail 2.3.0 · PostRail 편집 화면.** [값 목록 편집](../design/postrail-230-controls.md#값-목록-편집)에서 회차별 값을 적용하면 반복 횟수가 자동으로 결정된다. Home은 단건 실행으로 시작하고 반복을 켜면 같은 규칙을 쓴다. [공통 UI 기준](../design/shared-controls.md)에 맞춰 반복 방식 드롭다운과 중앙 팝업을 적용했다. 요청·응답의 포맷 정렬 버튼을 통일하고 환경 패널 기본 너비를 268px로 늘렸다. [구현 기준과 예외 처리](../design/postrail-230-controls.md) · [실제 전송 검사](../../tests/e2e/postrail.spec.ts) · [화면 검사](../../tests/e2e/postrail-controls.spec.ts)

Linux x64와 Node 24.22.1에서 `8ad94b3`에 변경을 적용한 작업 트리로 `npm run verify:app` 전 단계를 통과했다. 타입·릴리즈 검사, 세 시간대의 단위 검사(각 1,172건 통과, 8건 제외), UI 606건, 빌드, 네이티브 106건, Electron 175건이 통과했다. Windows 전용 녹화 1건은 제외됐다. 로컬 HTTP 서버에서 PostRail과 Home의 목록 전송 순서와 Home의 첫 값 단건 전송을 확인했다.

2026-12-14 **WorkRail 2.3.0 · PostRail 환경 관리와 반복 전송.** 환경별 복사·수정·삭제는 저장할 때 함께 적용된다. 변수 탭에서 TLS 설정을 바꾸고 로그인 설정 탭에서 본문에 변수를 자동완성할 수 있다. 요청 목록 너비와 그룹 순서를 조절하고 요청 본문의 JSON을 정렬한다. 반복 POST는 다음 번호부터 이어 보내거나 지정한 값 목록의 첫 줄부터 다시 보낸다. [요청·환경 사용 안내](../release/user-guide.md#postrail로-rest-요청-보내기) · [반복 예시](../release/user-guide.md#postrail에서-반복-post-보내기)

Linux x64와 Node 24.22.1에서 `9606cc3`에 변경을 적용한 작업 트리로 검증했다. 타입·릴리즈 검사, 세 시간대의 단위 검사(각 1,171건 통과, 8건 제외), UI 593건, 빌드, 네이티브 106건이 통과했다. `verify:app`의 Electron 단계가 600초를 초과했다. 도움말의 두 예시와 날짜가 겹치는 공유 일정을 각각 구분하도록 테스트를 보완한 뒤 `npm run test:e2e` 전체를 별도로 실행해 173건이 통과했다. Windows 전용 녹화 1건은 제외됐다. [반복 설정 전환과 실제 전송](../../tests/e2e/postrail.spec.ts) · [그룹 순서 복원](../../tests/e2e/postrail-group-order.spec.ts) · [팝업과 패널](../../tests/e2e/postrail-controls.spec.ts)

2026-12-11 **WorkRail 2.3.0 · DeviceRail 서버 정렬과 복사.** 서버 행의 손잡이를 드래그하거나 위·아래 방향키로 옮기면 이 PC에 목록 순서가 저장된다. 행의 복사를 누르면 SSH·서비스 설정과 알림을 채운 등록 창이 열리고, 저장 시 매크로와 명령도 새 장비에 별도로 등록된다. [서버 순서와 복사 안내](../release/user-guide.md#서버-순서-바꾸기와-등록-설정-복사하기)

2026-12-11 **WorkRail 2.2.1 · 영역 녹화 응답 개선.** 녹화와 스크린샷이 선택 창을 재사용하고, 작업 표시줄에서 다시 실행하면 기존 인스턴스에 동작을 전달한다. Windows 녹화 테두리의 각 변은 선택 영역 바깥의 독립된 창에 표시한다. 녹화를 시작하면 선택 범위와 준비 상태를 표시하고, 인코더가 시작되면 경과 시간을 표시한다. [캡처 사용 안내](../release/user-guide.md#home에서-영역-캡처하기) · [측정 조건과 결과](../superpowers/plans/2026-12-11-workrail-220-area-capture.md#221-영역-녹화-응답)

2026-12-11 **WorkRail 2.2.0 · 영역 캡처.** Home의 캡처 위젯과 두 전역 단축키, Windows 작업 표시줄에서 한 모니터의 일부를 촬영한다. 녹화 전 여덟 핸들로 크기를 조절하고, 녹화 중에는 선택 영역 밖의 테두리와 경과 시간으로 범위를 확인한다. 기본 화질은 표준이며 GIF는 화면에 맞춘 팔레트를 쓴다. Windows x64·Apple Silicon 설치본의 화면 기록 권한, 혼합 배율·커서, 출력 파일 재생·용량과 Windows 고정 아이콘 동작은 실기 확인이 남아 있다. [사용 안내](../release/user-guide.md#home에서-영역-캡처하기) · [구현 범위와 실기 인수 항목](../superpowers/plans/2026-12-11-workrail-220-area-capture.md)

2026-12-10 **WorkRail 2.1.0 · 작업 공간 편집.** Home에서 위젯 표시·크기·순서를 이 PC에 저장한다. TermRail은 열린 작업 탭의 분할과 SSH 연결을 함께 옮기고, 저장한 배치를 열 때 교체할 작업을 확인한다. DeviceRail은 서버 정보와 매크로 출력을 분리하고, FileRail은 서버 삭제의 현재 항목과 완료 수를 보여준다. [사용 안내](../release/user-guide.md) · [구현 범위와 검증 항목](../superpowers/plans/2026-12-10-workrail-210.md)

2026-12-09 **WorkRail 2.0.2 · 요청 공유와 연결 보안.** PostRail에서 팀 공유와 전체 백업을 선택하고 가져온 요청의 수신 서버·변수 이름을 전송 전에 확인한다. 새 환경은 TLS 인증서를 검증하며 기존 환경에 저장된 예외와 토큰 재사용을 유지한다. LAN 업데이트는 인증서 검증을 강제하고 SSH 인증 직전에 저장된 호스트 키를 다시 확인한다. [PostRail 사용 안내](../release/user-guide.md#postrail-환경에-로그인과-https-설정하기)

2026-12-09 **WorkRail 2.0.1 · FileRail 서버 관리와 이름 충돌 안내.** 열린 서버 탭에서 서버 목록으로 돌아가 다른 서버에 연결하거나 등록 정보를 편집·삭제할 수 있다. 등록을 삭제해도 열린 연결은 유지된다. 편집 창은 두 시작 폴더와 입력란별 오류를 표시한다. 파일 이름이 겹치면 전송 방향과 원본·대상 경로를 확인한다. Home의 FileRail 위젯은 PlanRail 상태의 높이를 기준으로 파일 목록을 표시한다. 키보드 포커스와 연결 해제 링크를 확인할 수 있다. 기본 창 크기는 1850×1000 DIP다. [사용 안내](../release/user-guide.md#filerail로-파일-전송하기)

2026-12-09 **WorkRail 2.0.0 · FileRail 탐색기와 Home 연결 해제.** 첫 화면 오른쪽의 저장 서버 목록에서 연결하고 우측 상단에서 서버를 추가한다. 서버 연결·파일 생성·이름 변경 창은 대상부터 표시한다. 파일별 전송 방향과 진행률, 충돌 대기는 FileRail 하단과 Home 위젯에서 확인한다. Home에서는 원격 트리·목록에 붙여넣을 수 있고 전송 중 연결 해제는 현재 묶음이 끝난 뒤 실행한다. [사용 안내](../release/user-guide.md#filerail로-파일-전송하기) · [승인 범위와 검증 경로](../superpowers/plans/2026-12-09-filerail-explorer.md)

2026-12-08 **WorkRail 2.0.0 · FileRail과 메뉴 설정.** 서버별 SFTP 탐색·전송과 이 기기의 도구 표시·정렬을 추가했다. FileRail에서는 경로 직접 입력, 서버 편집, 패널 간 드래그 전송을 제공한다. Home에서는 등록된 서버를 탐색하고 파일을 놓아 업로드할 수 있다. Home은 첫 번째에 표시한다. [사용 안내](../release/user-guide.md#filerail로-파일-전송하기) · [구현 경계와 구조도](../design/architecture.md#filerail과-메뉴-설정-200) · [구현 계획](../superpowers/plans/2026-12-08-filerail-200.md)

2026-12-08 **WorkRail 1.9.1 · NodeRail 조회 성능.** 같은 환경의 최근 배포 목록을 다시 사용하고 짧은 창 전환에서 로컬 검사를 줄였다. 수동 조회와 설치·전환 시 검사는 그대로 실행한다. [검증 조건과 결과](../harness/validation.md#noderail-191-재조회-개선)

2026-12-08 **WorkRail 1.9.0 · 네 언어와 Apple Silicon Mac.** 공통 설정에서 언어를 적용하고, Mac에서 Node 관리와 팀 업데이트 배포·수신을 사용할 수 있다. [구현과 검증 범위](../implementation/2026-12-08-locales-macos.md) · [설치·사용 안내](../release/user-guide.md#190-표시-언어와-mac-설치)

2026-12-07 **WorkRail 1.8.3 · DeviceRail 상세 스크롤.** 매크로 결과를 펼치면 상세 패널 안에서 출력을 읽을 수 있습니다. 목록과 상세가 위아래로 배치되는 좁은 창에서도 각 패널을 따로 스크롤합니다. [Electron 회귀 검사](../../tests/e2e/devicerail-detail-scroll.spec.ts)

2026-12-04 **WorkRail 1.8.2 · PlanRail 프로젝트 JSON 이전.** PlanRail 하단 공유 설정 왼쪽에서 프로젝트 단위로 가져오기·내보내기를 실행합니다. [사용 범위와 중복 처리](../release/user-guide.md#planrail-프로젝트-json-이전)
하단 배치 적용 후 전체 앱 검사가 통과했습니다. Electron에서 버튼 순서, JSON 왕복과 호스트 참여자 목록의 폭 조절을 확인했습니다. 초기 구현에서는 DB 간 식별자 충돌·롤백과 툴바의 JSON 왕복을 확인했습니다. 전체 화면 검사 144건 중 툴팁 검사 1건에서 발견된 기본 title을 제거한 뒤 제품을 다시 빌드하고 PlanRail 관련 화면 검사 7건을 통과했습니다.

2026-12-03 **WorkRail 1.8.1 · 제품 서비스 편집과 상태 표시.** 장비 편집기는 서비스별 입력·알림·제거를 같은 행에 배치한다. DeviceRail과 Home은 정상·비정상 건수를 함께 표시하고 Home에서 서비스별 결과를 확인할 수 있다. [작업 범위와 인수 기준](../superpowers/plans/2026-12-03-devicerail-service-presentation.md) · [사용 안내](../release/user-guide.md#devicerail에서-장비-확인하기)

2026-12-03 **WorkRail 1.8.0 · DeviceRail 다중 서비스 구현.** 장비별로 이름 있는 TCP·HTTP(S) 검사와 개별 알림을 등록할 수 있다. DeviceRail과 Home 모두 A 요약표를 사용하고 Home은 PlanRail·Node·PostRail·DeviceRail 순서로 한 줄의 가로 폭을 2:2:2.5:3.5로 나눈다. 1.7.0 장비 알림은 SSH와 기존 서비스에 이어받는다. DeviceRail과 TermRail 창은 PostRail의 팝업 스타일을 사용한다. [설계·이전 규칙](../superpowers/specs/2026-12-03-devicerail-named-services.md) · [Home 네 위젯](../design/mockups/home-1.8-widgets.png) · [구현·검증](../implementation/2026-12-03-devicerail-services.md)

2026-12-03 **WorkRail 1.7.0 · DeviceRail 매크로 창.** 추가·수정 창은 배경 클릭 시 초안을 유지하고 변경을 버릴 때 확인한다. 시작 파일 안내는 TermRail과 공유하며, 실행은 앱 안에서 대상 서버와 매크로를 확인한다. [설계·시안](../superpowers/specs/2026-12-03-devicerail-macro-dialogs.md) · [구현·검증](../superpowers/plans/2026-12-03-devicerail-macro-dialogs.md)

2026-12-02 **WorkRail 1.7.0 · 일정 공유와 업데이트 배포 분리.** 일정 역할과 승인은 PlanRail 하단 공유 설정에서 관리한다. 공통 설정에서 승인된 멤버를 팀 배포 PC로 지정하면 동기화를 마친 팀원은 일정 호스트가 꺼진 동안에도 해당 PC에서 업데이트를 받는다. 1.6.1 팀은 기존 호스트로 먼저 1.7.0을 배포한다. [설계와 인수 기준](../superpowers/specs/2026-12-02-lan-update-publisher-design.md) · [전환 절차](../release/user-guide.md#팀의-배포-pc에서-workrail-업데이트-받기)

2026-11-28 **WorkRail 1.2.0 화면·설치 통합.** 서버 목록과 상세는 수정 A안을 사용한다. PostRail의 요청·응답은 각각 스크롤하며, 새 설치는 사용자별 프로그램 폴더의 `Workrail`을 기본으로 제시한다. 제목 표시줄·Windows 셸·설치 프로그램은 승인된 민트 글래스 아이콘을 사용한다. [설계](../superpowers/specs/2026-11-28-workrail-ui-install-design.md) · [구현과 검증](../implementation/2026-11-28-workrail-ui-install.md)

2026-11-28 **WorkRail 1.2.0 · DeviceRail 서버 UI 후속 구현.** 서버 목록의 행에서 즐겨찾기·수정·삭제를 조작하고, 상세에서 SSH와 제품 서비스의 검사 시각 및 최근 매크로 결과를 확인한다. 장비 편집기와 매크로 추가 창에도 확정 설계를 적용했다. [항목별 반영과 검증](../implementation/2026-11-24-devicerail.md#서버-ui-후속-설계-반영) · [설계와 시안](../superpowers/specs/2026-11-28-devicerail-server-ui-design.md)

2026-11-28 **WorkRail 1.2.0 · Home 서버 상태 즐겨찾기와 PostRail 메뉴 수정.** Home에는 즐겨찾는 서버를 최대 5대까지 표시하고, PostRail 즐겨찾기와 같은 형태로 오른쪽 아래에 DeviceRail 열기를 배치했다. 앱에서 PostRail을 먼저 열면 추가·그룹·요청 메뉴가 화면 하단에 표시되던 원인은 TermRail 화면을 열어야 불러오는 메뉴 스타일이었다. 두 화면이 같은 메뉴 컴포넌트와 스타일을 함께 불러오도록 수정했다. [Home 사용 안내](../release/user-guide.md#devicerail에서-장비-확인하기) · [PostRail 메뉴 위치 검사](../../tests/e2e/postrail.spec.ts)

2026-11-28 **WorkRail 1.2.0 · DeviceRail UI 후속 설계 확정.** 서버 이름 왼쪽의 즐겨찾기 토글, 수정 A안의 두 상태 카드, Home 최대 5대 표시를 정했다. 매크로 결과는 서버마다 각 매크로의 마지막 실행 한 건을 보관하고, 선택한 서버에서 가장 최근에 실행한 결과를 자동으로 펼친다. [설계와 인수 기준](../superpowers/specs/2026-11-28-devicerail-server-ui-design.md) · [목록·Home 조작 시안](../design/mockups/device-monitor/favorites.html)

2026-11-25 **WorkRail 1.2.0 · 장비 이상 알림.** 장비별 선택, 두 회차 연속 실패 판정, 트레이 전체 무음과 재시작 후 중복 방지를 추가했다. [승인 설계와 검증 사례](../superpowers/specs/2026-11-25-devicerail-alerts-design.md)

2026-11-24 **WorkRail 1.2.0 · DeviceRail 구현.** 장비 표와 상세, Home 즐겨찾기, SSH·서비스 관측, TermRail 연결과 Linux 매크로를 추가했다. 장비 등록부터 Home 즐겨찾기·임시 탭까지 일회성 Electron 프로필에서 검증했다. 검사 범위와 남은 확인은 [구현 기록](../implementation/2026-11-24-devicerail.md)을 따른다. [확정 설계와 시안](../design/device-monitor.md)

2026-11-21 **WorkRail 1.1.0 설치 후 피드백 반영.** 쿼리·헤더의 즉시 입력, 응답 모드, 서버 오류 본문, 메뉴·툴팁, Home 결과와 TermRail 분할선을 수정했다. [변경과 검증](../implementation/2026-11-21-postrail-editor.md#110-현장-피드백-반영)

2026-11-21 **WorkRail 1.1.0 · PostRail 편집기와 Home 즐겨찾기 구현.** 요청 파라미터·파일·인증, 응답 편집과 복사, 환경 관리 및 console을 반영했다. Home에서는 저장한 반복 POST의 실행 버튼 아래에서 횟수를 선택하고 마지막 처리 회차의 응답을 열 수 있다. [구현·검증 기록](../implementation/2026-11-21-postrail-editor.md)

2026-11-20 **PostRail 편집기 후속 설계 · 헤더·응답 도구·요청 이름 검색 보강, 전체 승인 대기.** 넓은 환경 관리 창, 요청별 인증 표시, 환경별 토큰 비우기 및 세션 console 최근 1,000줄을 협의했다. 사용자는 쿼리·경로·POST 폼과 같은 PC의 첨부 경로 재사용을 선택했다. 헤더 표/raw 전환, 응답 본문 직접 편집과 수정본 복사, 수신 원문 조회와 독립된 JSON 포맷 정렬, 요청 이름만 검색하는 시안을 추가했다. [설계·시안과 인수 기준](../superpowers/specs/2026-11-20-postrail-editor-design.md)

2026-11-20 **Home·PlanRail과 Electron 성능 1·2차 구현.** 일정 조회·로컬 알림, 릴리즈노트 ×의 창 해제를 반영했다. 공유 인덱스 구현은 Home 준비 시간의 채택 기준에 따라 별도 후보 브랜치에 보관했다. [적용 범위와 측정 결과](../implementation/2026-11-20-electron-performance.md)


2026-11-20 **Home·첫 PlanRail 진입 성능 개선 1차 설계 확정 · 구현 보류.** 간트와 달력이 일정 인덱스를 공유하고 Home 준비 시간과 첫 PlanRail 조작 시간을 함께 평가하기로 했다. [확정 설계와 채택 기준](../superpowers/specs/2026-11-20-home-planrail-performance-design.md)

2026-11-20 승인된 PostRail 작업 화면과 Home 즐겨찾기를 제품에 반영했다. 환경별 토큰 재사용, 순차 전송, 회차별 결과 조회와 앱 종료 동작은 [구현·검증 기록](../implementation/2026-11-20-postrail.md)을 따른다.

2026-11-20 **PostRail 최종 설계 승인 · 제품 구현 전.** 사용자가 최신 PostRail 작업 화면·환경별 인증·Home 즐겨찾기와 시안을 확정했다. 아래 기록은 협의 이력이다. [최종 설계](../design/postrail-workspace.md) · [승인 시안](../design/mockups/postrail-workspace.html)

2026-11-20 PostRail 요청 메뉴에서 한 번에 같은 그룹에 복제하고 환경 변수 목록 아래에서 행을 추가하도록 [설계와 시안](../design/postrail-workspace.md)을 갱신했다. 목록 단축키는 유지한다. 제품 구현 전이다.

2026-11-20 PostRail 저장 요청 메뉴·단축키 복사와 그룹 붙여넣기, 환경 변수 추가·삭제 아이콘을 [설계와 시안](../design/postrail-workspace.md)에 반영했다. 제품 구현 전이다.

2026-11-20 PostRail 시안의 요청 이름 옆 변경 저장, 통합 추가 메뉴, 전체 높이의 왼쪽 패널과 PlanRail 알림 설정형 팝업을 [작업 화면 설계](../design/postrail-workspace.md)에 반영했다. 제품 구현 전이다.

2026-11-20 PostRail 시안에 요청 생성·수정, 그룹·요청 컨텍스트 메뉴, 메서드 선택과 표준 팝업의 하단 삭제 버튼을 반영했다. [설계와 시안](../design/postrail-workspace.md) · 제품 구현 전.

2026-11-20 PostRail 요청·응답 JSON 본문의 타입별 구문 강조와 요청 변수 표시를 [작업 화면 시안](../design/postrail-workspace.md)에 반영했다. 제품 구현 전이다.

2026-11-20 PostRail 후속 시안에 하단에서 펼치는 일반 텍스트 로그, Home 즐겨찾기 최대 5개와 공유 설정 관리 링크 스타일을 반영했다. [설계와 두 화면](../design/postrail-workspace.md) · 제품 구현 전.

2026-11-20 PostRail 화면을 코드 편집 중심으로 조정하고 PlanRail과 같은 하단 상태 바 및 Home 즐겨찾기 즉시 실행을 [후속 설계와 시안](../design/postrail-workspace.md)에 반영했다. Home에서는 현재 환경으로 실행하며 POST는 기본 단건 및 명시적 반복 실행을 모두 지원하는 설계로 합의했다. 제품 구현 전이다.

2026-11-20 PostRail 후속 설계 검토. 저장 요청 그룹, 기본 단건 보내기, 환경 관리·회차 결과 footer, 요청 아래 응답, Home 위젯과 환경별 토큰 재사용을 [설계 및 시안](../design/postrail-workspace.md)에 반영했다. 제품 구현 전이다.

2026-11-20 PostRail Q1~Q12 재검토 후 트레이 숨김·앱 종료, 환경별 토큰 수신 API 주소, 요청별 응답 대기 시간 정책을 추가 확정했다. 현재 단계는 설계 승인 및 인터랙티브 시안 검토이며 제품 구현 전이다. [재검토 기록 및 시안](../design/postrail-review.md)

2026-11-20 PostRail 첫 버전의 REST 요청, 환경별 인증, 반복 POST 번호와 결과 표시를 Q1~Q12로 확정했다. [승인 설계 및 화면 시안](../design/postrail.md). 현재 단계는 설계까지다.

2026-11-20 TermRail 시작 파일은 기본 셸을 열고 프롬프트에서 한 줄씩 입력한다. 서버 수정 창은 추가 창과 같은 표준 팝업을 사용한다. [검증 범위](../implementation/2026-11-20-termrail-default-shell.md)

2026-11-20 NodeRail 작업 로그와 버전 표시, Home의 5개 목록과 전체 보기, TermRail 파일 선택·팝업, 메뉴별 도움말을 반영했다. [구현 내용과 검사 범위](../implementation/2026-11-20-workrail-log-home-termrail-help.md)

2026-11-20 설치본 피드백 후속 작업으로 NodeRail ZIP 진단·상태 색상과 TermRail 시작 파일·작업 탭·보이기·입력 검증을 반영했다. [구현과 검사 범위](../implementation/2026-11-20-installed-feedback.md)

2026-11-19 TermRail SSH 터미널, Windows 공식 Node ZIP 설치 통합과 크기별 아이콘을 제품에 반영했다. 플랫폼별 인수 범위는 [구현·검증 기록](../implementation/2026-11-19-termrail-and-windows-zip.md)에서 확인한다.

2026-11-19 후속 개선은 설계 단계다. Windows x64 ZIP 설치 통일의 관리자별 검증 항목과 크기별 아이콘 기준은 [NodeRail·아이콘 설계](../design/windows-node-zip-all-versions.md)에, 트레이 숨김과 별도 창 닫기의 연결 유지 동작은 [TermRail 설계](../design/ssh-terminal-menu.md#전체-개선-재검토에서-확인한-세션-동작)에 기록했다. [통합 검토 기록](../harness/review.md)

2026-11-19 사용자가 TermRail 네 번째 시안과 사용자 동작을 승인했다. [확정 설계](../design/ssh-terminal-menu.md)에 승인 범위와 후속 기술 검토 항목을 기록했다. 현재 단계는 설계까지다.

2026-11-19 TermRail [네 번째 시안](../design/ssh-terminal-menu.md)에 서버 수정, ＋ 탭 서버 선택 메뉴, 개별 터미널 닫기와 분할 공간 재배치, 왼쪽 레이아웃 저장 버튼을 반영했다.

2026-11-19 TermRail 세 번째 시안에 공통 메뉴 크기, 서버 추가, 전체 레이아웃 교체, 분할선 크기 조절·비율 복원을 반영했다. [현재 화면과 레이아웃 전환](../design/ssh-terminal-menu.md)

2026-11-19 TermRail 화면 협의에서 서버 더블클릭으로 새 작업 탭을 열고 드래그로 분할하는 동작을 선택했다. [두 번째 시안과 설계](../design/ssh-terminal-menu.md)에서 탭 우클릭 별도 창·레이아웃 저장 위치를 검토한다.

2026-11-19 SSH 메뉴 Q1~Q6 협의 반영. TermRail, 탭·분할·별도 창·다중 모니터, 매번 아이디·비밀번호 입력, 레이아웃 열 때 전체 서버 접속 시작, 직접 SSH 연결을 선택했다. [협의 문서와 첫 화면 시안](../design/ssh-terminal-menu.md)에 기록했으며 세부 협의와 화면 확인을 진행 중이다. 기존 Windows ZIP·아이콘 설계와 함께 검토한다.

2026-11-19 후속 설계 초안 작성. 사용자가 Windows nvm 버전에 관계없이 공식 ZIP 직접 설치로 통일하도록 지정했다. 저장 구조별 처리·실패 복구·검증 기준과 내부 로고 축소 시안을 [후속 설계](../design/windows-node-zip-all-versions.md)에 기록했다. 세부안은 검토 단계이며 제품 코드는 변경하지 않았다.

2026-11-19 [승인 설계](../design/workrail-node-detail.md)의 레일 아이콘, 패널 A·검색 D, Home 작업 레이어·달력 일수, Windows/실행 중 WSL의 폴더·릴리스 열기를 구현했다. Windows footer E2E는 참여자 영역 실측값으로 검증한다. [구현 기록](../implementation/2026-11-19-node-detail.md)

2026-11-19 환경 연동·통합 화면의 16개 개선 구현·독립 검토와 clean `91df811`의 Linux 전체 검사·하네스를 완료했다. [현재 구현·검증 기록](../implementation/2026-11-19-workrail-environments.md)에 지원 버전, WSL·nvm 실기 한계와 검사 근거를 구분했다. 원격 Windows 패키지 판정은 해당 배포 SHA의 Application 실행과 artifact를 확인한다. 아래 설계 확정·미착수 문구는 당시 이력이며 완료된 MVP 지도는 다시 열지 않는다.

2026-11-19 Q12 확정: 사용자가 [환경별 Node 연동·Home 등 16개 통합 개선 설계](../design/workrail-environments-and-home.md)를 최종 승인했다. compact Home 시안·14px 공통 여백·위젯 목록 제한·작업 중 환경 변경 잠금·구버전 호스트 버전 확인 불가 처리까지 포함한다. **설계 확정·제품 구현 미착수**이며 아래 확인 대기 문구는 당시 이력이다.

2026-11-19 전체 설계 재검토: [16개 개선의 통합 설계](../design/workrail-environments-and-home.md)에 코드 근거·예외 상태·요구별 수용 기준을 보강했다. Q4 소스 컴파일 지원, Q7 WSL 기본 사용자만, Q8 도구 미설치 공식 안내, Q9 artifact/실제 EXE·ZIP WorkRail 통일, Q10 메뉴별 도움말 읽기 위치, Q11 footer `외 N명`을 확정했다. 아래 이전 미결 표기는 이력이다. 통합 설계 최종 확인 전이며 제품 구현은 시작하지 않았다. [지침·문서 재점검](../harness/review.md#2026-11-19--workrail-16개-개선-설계-재검토) 참조.

2026-11-19 새 설계 협의: [환경별 Node 연동·Home 개선](../design/workrail-environments-and-home.md)에 16개 요구와 공식 자료 조사, 호스트/멤버·NodeRail 검토 시안을 기록했다. WSL nodenv는 사용자 기본 버전만 변경하고, 종료된 배포판은 `환경 시작` 클릭 후 조회하는 것으로 Q1/Q2를 확정했다. Q3은 기존 nvm의 기능별 확인 후 가능한 기능 제공으로 확정했다. Q4 소스 빌드 범위는 미결이며, Q5 피드백에 따라 Home 하단을 작은 위젯으로 줄이고 공유 배지를 실제 PlanRail 스타일로 맞춘 v2 시안을 준비했다. 수정 시안 확인은 대기 중이다. Q6은 환경 자동 감지·단일 환경 자동 선택·복수 환경 마지막 선택 복원 및 `환경 변경`·최초 복수 환경 선택으로 확정하고 시안을 갱신했다. 최종 설계 승인 전, 제품 코드는 변경하지 않았다. 기존 완료 지도는 유지한다.

2026-11-19 설치본에서 UAC 승인 후 Node 설치 오류에 대응해 누락 AutoRun 처리를 보정하고 실행 단계별 오류를 표시했다. clean `01094fb`에서 Linux 앱 전체 검사와 하네스가 통과했다. Windows 실제 설치와 사용자 PC 원인 확정은 미검증이다. [검증 기록](../implementation/2026-11-18-workrail-polish-and-recovery.md#2026-11-19-설치본의-node-버전-설치-오류-후속).

2026-11-19 WR 앱·선 메뉴 아이콘, 화면 간격·표 헤더·경고 및 개발 복구 창 인계를 제품에 적용했다. clean `467be88`에서 Linux 앱 전체 7단계와 하네스가 통과했다. [후속 검증](../implementation/2026-11-18-workrail-polish-and-recovery.md#2026-11-19-후속-검증).

이전 후속 완료: [Node 경고·휴일 설정](../design/node-guidance-and-holiday-layout.md)의 Q1/Q2 선택과 MSI COM 판독 수정을 반영했다. clean `b42cb41`에서 Linux 전체 검사(UI 250·native 97·E2E 113)와 하네스 7개가 통과했다. Windows COM·실제 제거는 미검증이며 아이콘 교체는 보류한다. [구현 기록](../implementation/2026-11-18-node-guidance-and-holidays.md)을 따른다.

최신 구현·검증 완료: 사용자의 설계 반영 요청에 따라 [화면·역할 전환·Node 복구](../implementation/2026-11-18-workrail-polish-and-recovery.md)를 문서 선행 정리 후 구현했다. clean `f356b71`에서 로컬 전체 검사(3 TZ unit·UI·build·native·E2E)가 통과했다. Windows MSI/UAC/복구 실기 및 원격 CI는 미검증이다. 아래 설계 확인 대기·제품 미변경 문구는 이전 단계 이력이며 현재 완료 여부는 구현 기록을 따른다. 기존 MVP 지도는 다시 열지 않는다.

이전 설계 협의 — 화면 설계: [Home·PlanRail·NodeRail 화면 정리](../design/workrail-screen-polish.md)에 초기 8개 요청·Q1~Q4 선택 및 후속 v2/v3 수정 요청을 반영했다. v3는 Home 두 카드 높이 일치·알림 색상/무음 심벌·Node 제목 제거·설정 밀도/휴일 구분·우측 공유 버튼 및 메뉴/앱 아이콘 4안이다. 추가 E~H 비교 후 메뉴 **E 모듈형**·앱 **F WR 모노그램**을 사용자가 선택했고 BrandKit 확인용 보드에 반영했다. 전체 화면 설계 확인은 대기 중이며 제품 코드는 변경하지 않았다.

이전 설계 협의 — 역할 전환 설계: [호스트↔멤버](../design/sharing-role-switch.md) 양방향 전환을 협의했다. 이전 호스트 원본·등록·승인은 보관하고 원본은 별도 조회만 허용하며 현재 일정/알림에서 제외한다. 멤버→호스트는 수신 자료·알림·자격 정리 후 재승인을 요구한다. 공유·업데이트 배포는 자동 재개하지 않는다. 사용자 선택을 기록했으며 전체 설계 확인·구현 전이다.

이전 설계 협의 — 메뉴 설계 변경: [통합 도구 설계 Q10](../design/team-tool-expansion.md#q10-변경-반영-기준--상단-탭-b)을 사용자가 D 하단 도크에서 **B 상단 탭**으로 변경했다. 제목 표시줄 아래 홈·Planrail·Node 관리를 배치하고 기존 글래스 색상·재질과 상태 보존을 유지한다. Node 목록 A·통합 홈 B는 그대로다. 설계만 반영했으며 제품 코드는 여전히 하단 도크이고 후속 구현은 시작하지 않았다.

이전 설계 협의 — 확정 설계: [기존 Node 제거와 nvm 설치](../design/node-conflict-removal.md)는 Q1~Q6를 확정하고 독립 설계 검토를 마쳤다. 공식 MSI 제거를 Windows 표준 화면에서 지원하며 개발 실행은 독립 관리 창으로 이어간다. 사용자가 코드 수정을 금지했으므로 제품 코드는 변경하지 않았고 구현 전이다. 기존 MVP 완료 상태는 유지한다.

최신 후속: WorkRail 1.0.0 [통합 도구 설계](../design/team-tool-expansion.md)는 이름·도크 D·Node 목록 A·통합 현황 홈 B·W 아이콘 A와 구현 요청을 받았다. [구현·검증 기록](../implementation/2026-11-18-workrail.md)에 로컬 구현·독립 검토 및 clean `aa126ba`의 전체 자동 검사 통과를 기록했다. 경미한 동시 복구 조회 진단 한계는 기록을 따른다. 기존 MVP 완료 상태는 유지하며 게시·push·Windows 실기는 수행하지 않았다.

이전 후속: 0.8.8 [설정 탭·개인 휴일·워킹데이](../design/settings-and-working-days.md)는 Q10 승인 후 구현·도움말 갱신·검토를 완료했다. 제품 소스 `8a11bed1dacf158bc847832d4c26aa3642b93f5f`의 Application과 Repository harness는 Windows·Linux 모두 성공했다. 로컬 전체 검사 실패와 회사 PC 미검증 범위는 [구현·검증 기록](../implementation/2026-11-18-settings-working-days.md)에 별도로 보존한다. 기존 MVP 완료 상태는 유지한다.

이전 후속: 0.8.7 [휴일 기간·삼각 표시](../design/holiday-ranges-and-markers.md)는 수정 시안 승인 후 구현·독립 검토·로컬 단계별 검증을 완료했다. 통합 실행의 시간 초과와 재실행 결과는 검증 기록에 구분했다. 최종 SHA의 원격 CI는 Actions와 완료 보고를 따른다. [검증 기록](../implementation/2026-11-17-holiday-ranges.md)을 따른다. 기존 MVP 완료 상태는 유지한다.
이전 후속: 0.8.6 [멤버 버전·공통 휴일·연결 승인 요청 알림](../design/member-versions-holidays-and-pairing-notices.md)은 Q1~Q11과 시안 검토 후 전체 구현을 승인받았다. 제품 구현·독립 검토 보정·로컬 전체7단계 검증을 완료했다. 최종 SHA의 원격 CI는 Actions와 완료 보고를 따른다. [구현 기록](../implementation/2026-11-17-member-holidays.md). 기존 MVP 지도 완료 상태는 유지한다.
이전 후속: 0.8.5 릴리즈노트·저장 확인·창 외형·도움말 진단 구현·독립 검토·로컬 전체 검증 완료. 원격 CI는 최종 SHA의 Actions와 종료 보고를 따른다. [승인 설계](../design/release-notes-and-confirmations.md) · [검증 기록](../implementation/2026-11-17-release-notes-confirmations.md). 최초 도움말13초의 실제 성능 수정은 새 Windows 진단 이후이며, 사전 준비 시점은 유지한다.
이전 후속: 0.8.4 [편집·탐색·전체 기능 도움말](../design/editing-navigation-and-help.md) Q1~Q8 구현·독립 검토·로컬 전체 검증 완료. 원격 CI와 최종 SHA는 종료 보고에서 확인한다. [구현 기록](../implementation/2026-11-16-editing-navigation-help.md)에서 검증 상태를 확인한다. 기존 MVP 지도는 유지한다.


현재: 스테이지 7 완료. 기본 설치 인수 범위의 MVP를 마무리했다.
이전 후속: 0.8.2 [호스트·멤버 도움말 창](../design/host-member-help.md). H1~H8 확정 후 사용자가 별도 구현을 요청했다. [구현·검증 기록](../implementation/2026-11-16-host-member-help.md)에서 오프라인 도움말과 실제 검증 범위를 확인한다.
이전 후속: 0.8.3 업데이트 Windows 알림·전체 무음·호스트 접속 멤버·트레이 자동 실행 표시를 구현하고 독립 검토·로컬 전체 검증을 완료했다. 사용자가 도움말 완료 후 구현을 명시했다. [승인 설계](../design/notification-controls-and-member-presence.md)·[구현 기록](../implementation/2026-11-16-notification-controls-and-presence.md)을 따른다. 0.8.2 도움말 CI는 bfb7887에서 보정 후 양 OS·Windows 설치까지 성공했다. 기존 MVP 지도는 유지한다.
이전 후속: 0.8.1 버튼 재질·로그인 자동 실행·수동 설치 종료 구현·독립 검토 완료. `c914232`의 양 OS 전체 앱 검사와 실제 Windows 설치3개 통과. 회사 PC의 실제 로그인 인수는 미검증이다. [확정 설계](../design/windows-login-startup.md)·[실행 기록](../implementation/2026-11-12-startup-and-install.md#최종-windows-결과)을 따른다. MVP 단계 완료 상태는 유지한다.
이전 후속: 0.8.0 호스트 배포 기반 앱 업데이트를 구현했다. [승인 설계](../design/lan-app-updates.md)·[구현·검증 기록](../implementation/2026-11-11-lan-app-updates.md)에 로컬 검사와 실제 Windows 미검증 범위를 구분한다. 기존 MVP 완료 상태를 유지한다. 최종 SHA·CI 결과는 종료 메시지를 따른다.
이전 후속: 0.7.0 공유 변경 알림 구현·로컬 전체 검증 완료. [구현·검증 기록](../implementation/2026-11-11-shared-change-notifications.md)을 따른다.
이전 후속: 0.6.10 참여자 한 줄 배치·상태 배지 보정. [구현·검증](../implementation/2026-11-11-participant-row.md)을 따른다.
이전 후속: 0.6.9 참여자 필드 검증·삭제와 작은 알림 스위치를 반영했다. [구현·검증](../implementation/2026-11-11-sharing-participants.md)을 따른다.
이전 후속: 0.6.8 목록 삭제·알림 간편 편집·월 목록·창 숨김·스타일을 반영했다. [구현·검증](../implementation/2026-11-11-quick-actions.md)을 따른다. 최종 SHA·CI 상태는 종료 메시지에서 확인한다.
이전 후속: 0.6.3 간트 행을 축소하고 시작일·종료일 알림을 스위치로 변경했다. [구현·검증](../implementation/2026-11-10-compact-rows.md)을 따른다. 최종 SHA·CI 상태는 종료 메시지에서 확인한다.
이전 후속: 0.6.2 Forest Crystal 투과와 유리 표현을 보정하고 시안의 P 아이콘을 적용했다. [승인 설계](../design/forest-crystal.md)·[보정과 검증 범위](../implementation/2026-11-10-glass-correction.md)를 따른다. Windows 실제 바탕화면 투과는 별도 인수 항목이며 최종 커밋·원격 반영 여부는 종료 메시지에서 확인한다.
후속: Planrail 0.6.0 사내 LAN 공유를 구현했다. [승인 설계](../design/lan-project-sharing.md)와 [구현·검증 기록](../implementation/2026-11-10-lan-sharing.md)을 따른다.
두 격리 Electron 프로필의 loopback TLS 자동 검증과 실제 Windows·회사망 인수는 구분하며 기존 지도 완료 상태는 유지한다.
이전 후속: Planrail 0.5.0 달력 미리보기·닫기 선택·About·창 크기·포커스·간트 하단 개선을 구현했다.
[승인 설계](../design/calendar-preview-and-desktop-polish.md)와 [구현·검증 기록](../implementation/2026-11-10-desktop-polish.md)을 따른다.
Windows native 대화상자·배율 실기는 미검증이며, 최종 SHA·CI 결과는 종료 메시지에서 확인한다.
이전 후속: Planrail 0.4.0 일정 알림·간트 계층 개선 구현과 로컬 전체 검증을 완료했다.
[알림 확정 설계](../design/reminders-and-hierarchy.md)·[구현 기록](../implementation/2026-11-05-reminders.md)을 따른다. Windows 알림 실기는 미검증이며 CI·최종 SHA는 종료 메시지에서 확인한다.
이전 후속: Planrail 0.3.0 구현·main 반영과 Windows/Linux CI를 완료했다.
[확정 설계](../design/planrail-improvements.md)·[구현 기록](../implementation/2026-11-05-planrail.md)·[버전별 Windows 근거](../release/windows-validation.md)를 따른다.
기존 MVP 사용자 인수를 0.3.0 실기 인수로 확대하지 않으며 지도는 완료 상태를 유지한다.
이전 후속: [개선·오류 대응 설계](../design/post-mvp-improvements.md)를 사용자와 확정하고 문서에 반영했다.
구현과 자동 검증 결과는 [후속 구현 기록](../implementation/2026-11-04-post-mvp-improvements.md)을 따른다.
기존 MVP 단계는 완료 상태를 유지하며 사용자 Windows PC 시작 시간·새 설치 화면의 실기 확인은 남아 있다.
[실행 기록](../implementation/stage-07.md)과 [인수인계](handoffs/07-windows-release.md)를 참조한다.
실제 Electron·SQLite CRUD·간트·달력과 Windows NSIS 빌드가 있다.
[Windows 검증 기록](../release/windows-validation.md)에서 실제 설치 lifecycle과 미실행 실기 항목을 구분한다.
Windows Server CI의 설치·오프라인·업데이트·제거 후 보존은 통과했다.
사용자 기본 설치·실행·업데이트·제거/재설치와 데이터 보존 확인 및 상세 검증 분리는
[사용자 인수 기록](../release/user-acceptance.md)을 따른다. 상세 미확인 항목을 통과로 표시하지 않았다.
최종 문서 commit·push 및 CI 결과와 SHA는 종료 메시지에서 확인한다.

프로젝트 설정과 실행 명령: [Codex 하네스](../harness/README.md).
새 세션은 루트 [AGENTS.md](../../AGENTS.md)에서 시작한다.
초기 하네스 설정의 기록: [설정 인수인계](handoffs/00-harness.md).
MVP 이후 성능·코드 보정: [리팩토링 실행 기록](../implementation/2026-11-04-refactoring.md).
현재 운영 문서·검증의 점검 결과: [하네스 재점검 기록](../harness/review.md).

| 스테이지 | 이름 | 상태 |
| --- | --- | --- |
| 1 | [도메인·날짜 규칙 설계](stages/01-domain.md) | 완료 |
| 2 | [Electron·SQLite 구조 설계](stages/02-architecture.md) | 완료 |
| 3 | [화면·간트·달력 설계](stages/03-experience.md) | 완료 |
| 4 | [구현 계획 확정](stages/04-implementation-plan.md) | 완료 |
| 5 | [기본 앱·저장·CRUD 구현](stages/05-foundation-crud.md) | 완료 |
| 6 | [간트·달력 구현](stages/06-visualizations.md) | 완료 |
| 7 | [Windows 설치·오프라인 검증](stages/07-windows-release.md) | 완료 |

상태: 미착수 → 진행 중 → 사용자 확인 대기 → 완료. 진행 불가이면 차단됨.
완료는 완료 기준 충족·필요한 승인·인수인계·저장소 반영까지 확인한 경우다.
아직 원격에 반영하지 못했다면 로컬 완료와 GitHub 반영 여부를 별도로 기록한다.

## 다음 실행 규칙

`node scripts/harness/run.mjs context`의 `selected: null`, `frontier: []`는 완료된 지도의 정상 결과다.
후속 요청은 [세션 절차](../harness/session.md)에 따라 진행하고, 이 지도의 완료 상태를 자동으로 바꾸지 않는다.
새 작업의 상세는 관련 문서에 기록하며 이 상태 인덱스에는 필요한 요약과 링크만 둔다.
