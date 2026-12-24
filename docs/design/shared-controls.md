# WorkRail 공통 UI 기준

Home, PlanRail, NodeRail, TermRail, PostRail, DeviceRail, FileRail과 해당 설정·알림창에 2.4.0부터 적용한다. 2.5.0에서 추가한 DocRail도 같은 기준을 따른다. 새 기능은 아래 컴포넌트를 재사용한다. 새로운 상태 표현이 필요하면 공통 컴포넌트에 추가하고 실제로 쓰는 화면과 이 문서를 함께 갱신한다.

## 배경과 색상

[공통 색상](../../src/renderer/forest-crystal-tokens.css)을 기준으로 다크 화면을 유지한다. 기존 배경 위에서 앱 아이콘의 민트색이 조작과 선택을 표시한다. 유리 효과는 창과 패널에 두고 버튼은 반사광·그림자 없이 평평하게 그린다.

| 역할 | 기준 |
| --- | --- |
| 창과 패널 | 기존 흑연색 `#202225`와 `#2B2E31`. 창의 불투명도 42%, 패널·팝업 50%, 입력 필드 30% |
| 주요 동작 | `--wr-accent` #69BFB4 위에 `--wr-ink` #0B302F. 마우스로 가리키면 #79CABE, 누르는 동안 #5DB1A6 |
| 선택과 보조 동작 | `--wr-text` #8AD6CA와 `--wr-tint` 민트 14% |
| 의미 색상 | 녹화·삭제는 산호색, 즐겨찾기 별은 노란색. HTTP 메서드, 파일 종류, 프로젝트 색과 터미널 출력은 고유 의미를 유지 |

## 버튼

[ActionButton](../../src/renderer/components/ActionButton.tsx)과 [actions.css](../../src/renderer/components/actions.css)를 사용한다. 기본 동작은 `type="button"`이다. 폼 저장은 `type="submit"`을 명시한다. 기존 [IconButton](../../src/renderer/components/Icon.tsx), shadcn Button 및 Radix의 닫기·확인 요소도 같은 스타일을 사용한다. 별도 DOM 요소를 감싸 중첩 버튼을 만들지 않는다.

| 종류 | 쓰임과 예시 |
| --- | --- |
| `flat` | 기본. 도구 아이콘, 화면 전환, 설정, 취소. 평소에는 배경·테두리를 감추고 가리킬 때 배경을 표시 |
| `soft` | 목록에서 반복할 수 있는 사용·실행·SSH 열기·연결. 설치가 필요한 경우에만 보조형의 `outline` 변형을 사용 |
| `solid` | 작업 영역마다 가장 중요한 하나의 동작. 저장, 보내기, 장비 등록 |

- 목록은 `size="compact"` 26px, 일반 도구는 `standard` 32px, 큰 작업은 `large` 40px을 최소 높이로 쓴다. 아이콘 전용은 `iconOnly`와 접근 가능한 이름을 지정하고 14·16·19px 아이콘을 사용한다. 캡처처럼 넓은 조작 영역은 더 크게 쓸 수 있다.
- 위험한 동작에는 `tone="danger"`를 더한다. 편집 중 삭제 진입은 플랫, 삭제 확인은 강조형이다. Radix에서 요소 자체를 유지해야 할 때는 `data-wr-variant`, `data-wr-tone`을 사용한다. 키보드 초점은 2px로 표시한다.
- [NodeRail과 Home 버전 작업](../../src/renderer/workrail/NodeVersionControls.tsx)은 같은 작업 열을 사용한다. **사용**은 민트 면과 전환 아이콘, **설치**는 투명 배경·회색 테두리와 다운로드 아이콘을 쓰며 최소 너비는 76px이다. **사용 중**은 체크 표시가 있는 읽기 전용 배지다.

- Home에서 다른 메뉴를 여는 동작은 [HomeWidgetFooter](../../src/renderer/workrail/HomeWidget.tsx)를 사용한다. 가는 구분선 아래 오른쪽에 민트색 문구와 오른쪽 화살표를 두고, 전체 일정을 여는 경우에는 목적지를 구체적으로 표시한다.

## Home 위젯과 간트 차트

- [위젯별 크기](../../src/renderer/workrail/homeLayout.ts)의 가로 단위는 20열 중 한 열이고 세로 단위는 기본 높이 256px의 4분의 1인 64px이다. 각 위젯의 기본값과 상하한은 `widgetBounds`에 둔다. 영역 캡처는 기본 3칸이며 높이가 넉넉한 창에서는 FileRail 서버가 아래쪽 여유를 활용한다.
- [Home 배치](../../src/renderer/workrail/HomeGrid.tsx)는 저장한 순서를 따른다. 옆 위젯의 크기를 유지하고, 공간이 모자라면 다음 줄로 옮긴다. 너비 1160px 미만에서는 높이만 조절한다. 예전 배치의 크기는 조절한 방향만 격자에 맞춘다.
- 기본 크기에서 오늘의 일정, 참여자, Node 버전, PostRail·DeviceRail 즐겨찾기는 5행과 하단 이동 링크까지 스크롤 없이 보이게 한다. 오늘의 일정은 6개부터 목록 안에서 스크롤하고 최대 10개까지 표시한다. 좁은 창에서 SSH 상태가 두 줄로 나뉘거나 반복 실행 입력이 추가되면 높이를 직접 지정하지 않은 요약 위젯만 내용에 맞춰 늘어난다.
- [간트 막대](../../src/renderer/components/GanttView.tsx)는 프로젝트 색을 반투명하게 채우고 시작점에 3px 색선을 둔다. 표시 높이는 24px이고 클릭 영역은 28px이다. 이름 때문에 기간을 늘리지 않는다. 짧은 막대는 오른쪽에 이름을 두고, 오른쪽이 좁으면 더 넓은 왼쪽을 활용한다.

## 배지

[Badge](../../src/renderer/components/Badge.tsx)와 [badge.css](../../src/renderer/components/badge.css)를 사용한다. 색을 보지 않아도 의미를 알 수 있게 문구를 함께 표시한다. 표·목록은 `compact` 18px, 기본은 `standard` 20px이다. 역할, 공유 범위와 연결 상태가 함께 있으면 각각 구분한다.

| tone | 글자색 | 적용 기준 |
| --- | --- | --- |
| shared | #8AD6CA | 공유 일정과 프로젝트, 환경 로그인 사용 |
| role | #CFC1ED | 호스트·멤버 역할 |
| neutral | #C5CFD0 | 개인, 남은 일수, LTS, 형식, 임시 연결 등 일반 정보 |
| attention | #F0C584 | 오늘 마감, 승인 대기, 오래된 정보 |
| success | #A1D7AB | 사용 중, 정상, 연결됨, 성공 |
| error | #F0A09D | 비정상, 실패, 승인 취소 등 오류 상태 |

## 드롭다운

기준 화면은 **PlanRail → 일정 추가 → 소속 프로젝트**다. [Select](../../src/renderer/components/Select.tsx)와 [선택 컨트롤 스타일](../../src/renderer/components/choice-controls.css)에서 닫힌 필드와 펼친 항목을 한 쌍으로 관리한다.

- `size`는 표·목록의 `compact`, 도구 모음의 `toolbar`, 일반 폼의 `form`을 쓴다. 필드와 목록 행 높이는 각각 24/26px, 32/30px, 40/36px이다. 너비는 화면에 맞춘다.
- 현재 값은 체크와 강조색으로, 마우스나 방향키로 가리킨 행은 배경으로 표시한다. Enter로 선택하고 Esc로 목록만 닫고 초점을 돌려준다. 화면 가장자리에서 열리는 방향을 바꾸고 팝업의 본문 스크롤과 분리한다.
- [FileRail 경로](../../src/renderer/filerail/AddressBar.tsx)는 직접 입력할 수 있는 콤보 상자에 같은 스타일을 쓴다. Home의 숨겨진 선택 필드는 너비 측정 전용이다. 서버 선택에는 공통 Select의 `singleLineOptions`를 쓴다. 버튼 크기를 유지하고 펼친 목록은 서버명에 맞춰 넓힌다. 화면보다 긴 이름은 한 줄에서 말줄임표로 줄이고 마우스를 올리면 전체 이름을 표시한다.

## 팝업

입력·확인 대화상자의 기준은 **FileRail → 서버 추가**다. [PopupHeading](../../src/renderer/components/PopupHeading.tsx)과 [glass-popup.css](../../src/renderer/components/glass-popup.css)를 사용한다. 기존 Radix·네이티브 dialog의 포커스와 키보드 처리는 유지한다. 자체 창에 표시하는 [매크로 실행 확인](../../src/renderer/run-confirmation.html)도 같은 토큰과 스타일을 가져온다.

- 모서리 14px, 배경 흐림 10px, 제목 16px, 우측 X 28×28px이다. 긴 내용은 16px 여백의 본문에서 스크롤하고 제목과 동작은 보이게 둔다.
- 하단 버튼은 오른쪽에 8px 간격으로 모은다. 삭제가 있으면 **삭제 │ 취소 저장** 순으로 두고 구분선을 표시한다. 저장소에 기록할 때는 **저장**, [값 목록 편집](postrail-230-controls.md#값-목록-편집)처럼 상위 초안만 바꿀 때는 **적용**을 쓴다.
- 삭제·폐기 확인의 초기 초점은 취소나 편집 계속에 둔다. X와 Esc로 돌아오면 입력값과 초점을 유지한다. 각 기능의 배경 클릭 정책과 작업 중 닫기 제한을 지킨다. 선택 목록·문맥 메뉴는 호출 위치를 따른다.

## 달력과 탭

[CalendarDay](../../src/renderer/components/CalendarDay.tsx)와 [탭·날짜 스타일](../../src/renderer/components/tabs-calendar.css)을 날짜 선택기와 월간 화면이 공유한다. 오늘은 테두리, 선택일은 채운 배경, 휴일은 산호색, 다른 달은 낮은 대비다. 날짜 직접 입력, 월 이동, 일정 드래그와 날짜 셀 전체의 클릭 영역을 유지한다.

[Tabs와 WorkTab](../../src/renderer/components/Tabs.tsx)을 사용한다. 공통 설정과 공유 설정은 40px, 편집 탭은 33px, 연결 탭은 기존 높이를 유지한다. 선택은 민트색과 2px 밑줄로 표시한다. 긴 번역은 한 줄로 스크롤하고 선택 탭이 보이게 한다. 좌우 방향키와 Home·End로 이동한다. TermRail과 FileRail은 별도 닫기와 기존 탭 동작을 유지한다.

## 스위치

[Switch](../../src/renderer/components/ui/switch.tsx)를 켜기·끄기와 개별 항목 선택에 사용한다. 설정은 36×20px, 표와 목록은 `compact` 32×18px이다. 이름을 제공하고 Space로 전환할 수 있게 한다. 프로젝트 내보내기와 반복 보내기는 선택 변경과 최종 실행을 분리한다. MP4·GIF처럼 여러 값 중 하나를 고르는 항목은 라디오 버튼을 유지한다.

## 순서 변경 손잡이

[DeviceRail 서버 목록](../../src/renderer/devicerail/DeviceTable.tsx)을 기준으로 한다. DeviceRail의 서버·매크로는 [공통 손잡이](../../src/renderer/components/OrderGrip.tsx)와 [공통 스타일](../../src/renderer/components/order-grip.css)을 사용한다.

- 이름 왼쪽에 여섯 점 모양의 Lucide `GripVertical` 아이콘(16px)을 둔다. 즐겨찾기 별이 있으면 그 왼쪽에 둔다. 클릭 영역은 22×28px이며 평소에는 테두리와 배경을 표시하지 않는다.
- 손잡이에서만 끌기를 시작한다. 가리킬 때는 잡는 손, 끄는 동안은 쥔 손 커서를 사용한다. 위로 이동하면 대상 행 위쪽, 아래로 이동하면 아래쪽에 테마 강조색으로 2px 삽입선을 표시한다. 놓거나 취소하면 지운다.
- 손잡이에 ‘항목 이름 순서 변경’이라는 접근성 이름과 드래그·방향키 안내를 제공한다. 손잡이에 초점을 두고 ↑·↓를 누르면 한 칸씩 이동하고 초점은 옮긴 항목에 남는다. 첫 행에서 ↑, 마지막 행에서 ↓를 누르면 순서를 유지한다.
- 같은 도구와 항목 종류 안에서만 이동한다. 항목이 하나이거나 저장 중이면 이동을 막는다. 저장에 실패하면 원래 순서를 유지하고 오류를 알린다. 순서 변경으로 항목 선택이나 실행이 일어나지 않게 한다.

### 이름을 직접 끄는 목록

[TermRail 서버와 그룹](../../src/renderer/termrail/ServerList.tsx)은 이름 자체를 끌어 정렬하며 별도 손잡이를 두지 않는다. 이름에서 위·아래 방향키를 사용할 수 있고 공통 삽입선을 표시한다. 그룹은 목록 안에서만 이동한다. 서버는 한 대만 있어도 빈 터미널이나 기존 터미널에 끌어 연결할 수 있다. 목록에 놓으면 연결을 시작하지 않는다.

## 검토 시점

설계와 구현 검토에서 기준 화면과 변경 화면을 비교한다. 다크 화면에서 좁은 창과 긴 번역, 펼침·선택·포커스·비활성 상태를 확인한다. 팝업의 입력 오류와 중첩 창, 초점 복귀를 포함한다. [검증 안내](../harness/validation.md)에서 기능별 명령과 실제 검증 범위를 확인한다.
