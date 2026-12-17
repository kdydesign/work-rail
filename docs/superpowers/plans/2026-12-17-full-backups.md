# WorkRail 2.4.0 전체 백업과 가져오기 구현 계획

[검증 결과와 범위](../../wayfinder/STATUS.md) · [백업과 복원 기준](../../design/architecture.md#postrail-비밀값과-암호화-백업-240)

**목표** 두 메뉴에서 내보내기는 암호화한 전체 자료로 통일한다. 가져오기는 항목 선택 없이 기존 항목을 갱신하고 새 항목을 추가하며 로컬에만 있는 항목을 보존한다.

**구조** Electron main이 파일 선택과 복호화, 충돌 판단 및 저장을 맡는다. React에는 선택한 파일 이름, 암호 필요 여부, 임시 식별자와 결과 건수만 전달한다. 기존 SQLite 저장 단위와 인증 자료 보호 정책을 유지한다.

### 1. 백업 저장과 복원

- [x] tests/unit/device-transfer.test.ts와 postrail-transfer.test.ts에서 A·B와 B·C 병합, 주소 중복과 잘못된 입력, 재적용, 구버전 호환 및 원상 복구를 확인한다.
- [x] src/main/backup-transfer.ts, 두 메뉴의 transfer-dialogs.ts, IPC·preload·공유 타입에서 개별 선택과 평문 저장을 제거한다. 암호 오류 시 같은 파일로 재시도하고 취소 시 대기 자료를 없앤다.
- [x] DeviceRail은 주소와 SSH 포트가 여러 번 일치할 때 이름까지 확인하고 모호하면 쓰지 않는다. PostRail은 종류와 ID를 사용하며 전송 승인 및 토큰을 무효화한다.

### 2. 공통 팝업과 화면

- [x] tests/ui의 두 메뉴 전송·팝업 검사에서 암호화, 한 번에 가져오기, 기존 평문 확인과 배경 클릭을 확인한다.
- [x] BackupPassword, useBackupImport, DeviceTransfer, LibraryTransfer를 공통 흐름으로 통합한다. DeviceRail 대화상자는 배경 클릭을 무시한다. PostRail 환경 창은 840px, 목록은 220px로 조정하고 폐기 창에서만 하단 동작을 우측에 둔다.

### 3. 검증과 안내

- [x] tests/e2e/postrail-backup.spec.ts와 보안 계약을 갱신한다. 앱의 네 언어 도움말, 2.4.0 릴리즈 노트, 사용자 안내와 구조 문서에 반영한다.
- [x] `npm run verify:app`과 `node scripts/harness/run.mjs verify`로 확인하고 플랫폼별 검증 범위를 기록한다.
