export default {
  '백업 암호는 공백만으로 설정할 수 없으며 8~1024자여야 합니다.': ['Use 8 to 1,024 characters for the backup password, including at least one non-space character.', 'バックアップのパスワードは空白以外の文字を含む 8～1,024 文字で入力してください。', '备份密码长度须为 8 至 1024 个字符，且不能全为空格。'],
  '백업 암호가 틀렸거나 파일이 손상되었습니다.': ['The backup password is incorrect or the file is damaged.', 'バックアップのパスワードが間違っているか、ファイルが破損しています。', '备份密码错误或文件已损坏。'],
  '백업 종류나 파일 형식을 확인하세요.': ['Check the backup type and file format.', 'バックアップの種類とファイル形式を確認してください。', '请检查备份类型和文件格式。'],
  '읽을 수 있는 JSON 파일을 선택하세요. 평문은 8 MiB, 암호화된 백업은 11 MiB까지 지원합니다.': ['Select a readable JSON file. The size limit is 8 MiB for plain text and 11 MiB for encrypted backups.', '読み込み可能な JSON ファイルを選択してください。上限は平文で 8 MiB、暗号化したバックアップで 11 MiB です。', '请选择可读取的 JSON 文件。明文文件最大为 8 MiB，加密备份最大为 11 MiB。'],
  '다른 파일 작업이 끝난 뒤 다시 시도하세요.': ['Try again when the other file operation finishes.', 'ほかのファイル操作が終わってから再試行してください。', '请在其他文件操作完成后重试。'],
} as const
