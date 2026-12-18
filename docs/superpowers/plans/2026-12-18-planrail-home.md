# WorkRail 2.4.0 간트와 Home 적용 계획

[공통 UI 기준](../../design/shared-controls.md)을 유지하면서 승인한 A안, 하단 이동 링크, 위젯별 크기 조절을 적용한다. React와 CSS로 구현하고 Electron에서 실제 너비와 포커스를 확인한다. 저장 형식과 버전은 유지한다.

- [x] [간트](../../../src/renderer/components/GanttView.tsx)에서 프로젝트 색의 반투명 막대와 짧은 일정명을 검증한다. 하루짜리 일정과 긴 일정을 함께 열고 오른쪽 여유가 부족하면 이름이 왼쪽에 나타나는지 검사한다. 막대 기간·키보드 편집·양끝 핸들·월간 달력은 유지한다.
- [x] [Home](../../../src/renderer/workrail/Home.tsx) 두 이동 버튼을 [위젯 하단](../../../src/renderer/workrail/HomeWidget.tsx)으로 통일한다. 기존 문구, 이동 목적지와 키보드 초점을 보존하고 [화면 검사](../../../tests/e2e/node-presentation.spec.ts)로 확인한다.
- [x] [배치](../../../src/renderer/workrail/homeLayout.ts)에 기본 크기와 상하한을 정의한다. [편집기](../../../src/renderer/workrail/HomeGrid.tsx)의 포인터와 방향키로 한 칸씩 조절한다. 20칸을 넘기면 기존 순서로 줄을 바꾸고 옆 위젯의 크기를 보존한다. 좁은 창 전환, 편집 취소, 저장값 복원, FileRail 연결 유지까지 확인한다.
- [x] 도움말과 버전별 안내를 네 언어로 맞춘다. 일회성 프로필에서 집중 검사와 앱 전체 검사를 차례로 실행하고 하네스를 검증한다.
