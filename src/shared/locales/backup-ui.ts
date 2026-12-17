export default {
  '백업 암호': ['Backup password', 'バックアップのパスワード', '备份密码'],
  '백업 암호 확인': ['Confirm backup password', 'バックアップのパスワードを再入力', '确认备份密码'],
  '백업 잠금 해제': ['Unlock backup', 'バックアップのロック解除', '解锁备份'],
  '백업 암호가 일치하지 않습니다.': ['The backup passwords do not match.', '入力したパスワードが一致しません。', '两次输入的备份密码不一致。'],
  '8~1,024자로 입력하세요. 암호를 잊으면 백업을 복원할 수 없습니다.': [
    'Use 8 to 1,024 characters. If you forget the password, you cannot restore this backup.',
    '8～1,024 文字で入力してください。パスワードを忘れるとバックアップを復元できません。',
    '请输入 8 至 1024 个字符。忘记密码后将无法恢复备份。',
  ],
  'DeviceRail 전체 백업': ['Full DeviceRail backup', 'DeviceRail の完全バックアップ', 'DeviceRail 完整备份'],
  'PostRail 전체 백업': ['Full PostRail backup', 'PostRail の完全バックアップ', 'PostRail 完整备份'],
  '장비 {0}대와 매크로 {1}개를 암호화합니다.': [
    'WorkRail will encrypt all devices ({0}) and macros ({1}).',
    '機器 {0} 台とマクロ {1} 件を暗号化します。',
    '将加密 {0} 台设备和 {1} 个宏。',
  ],
  'SSH 인증 정보와 시작 파일은 제외됩니다.': [
    'SSH credentials and startup files are excluded.',
    'SSH 認証情報と起動ファイルは含まれません。',
    '不包含 SSH 凭据和启动文件。',
  ],
  '그룹 {0}개, 요청 {1}개, 환경 {2}개를 암호화합니다.': [
    'WorkRail will encrypt all groups ({0}), requests ({1}) and environments ({2}).',
    'グループ {0} 件、リクエスト {1} 件、環境 {2} 件を暗号化します。',
    '将加密 {0} 个组、{1} 个请求和 {2} 个环境。',
  ],
  '비밀값과 첨부 경로가 포함됩니다. 첨부파일은 제외됩니다.': [
    'The backup includes secrets and attachment paths. Attached files are excluded.',
    '秘密の値と添付ファイルのパスを含みます。添付ファイル自体は含まれません。',
    '包含机密值和附件路径。附件本身不包含在内。',
  ],
  '전체 가져오기': ['Import all', 'すべてインポート', '全部导入'],
  'SSH 주소와 포트가 같은 장비의 설정과 매크로를 덮어씁니다.': [
    'This overwrites settings and macros for devices with the same SSH address and port.',
    'SSH アドレスとポートが一致する機器の設定とマクロを上書きします。',
    '将覆盖 SSH 地址和端口相同的设备设置和宏。',
  ],
  '같은 ID의 그룹, 요청, 환경을 덮어씁니다.': [
    'This overwrites groups, requests and environments with matching IDs.',
    'ID が一致するグループ、リクエスト、環境を上書きします。',
    '将覆盖 ID 相同的组、请求和环境。',
  ],
  '이 PC에만 있는 항목은 유지합니다.': [
    'Items found only on this PC are kept.',
    'この PC にしかない項目は残ります。',
    '仅在此电脑上存在的项目会保留。',
  ],
  '구버전 팀 공유 파일에서 생략된 환경 변수의 기존 값이 비워질 수 있습니다.': [
    'Values of environment variables omitted from older team files may be cleared.',
    '旧バージョンのチーム共有ファイルで省略された環境変数の値は空になることがあります。',
    '旧版团队共享文件中省略的环境变量的现有值可能会被清空。',
  ],
  '추가 {0}건 · 갱신 {1}건': ['Added {0} · Updated {1}', '追加 {0} 件 · 更新 {1} 件', '新增 {0} 项 · 更新 {1} 项'],
  '저장하지 않은 변경 사항은 복구할 수 없습니다.': [
    'Unsaved changes cannot be recovered.',
    '保存していない変更は復元できません。',
    '未保存的更改无法恢复。',
  ],
} as const
