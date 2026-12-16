import type {PortableLibrary, PortableRequest} from './transfer'
import {postRailRepeatVariables, repeatListSize, repeatVariablesError, validPostRailNumber} from '../../shared/postrail-run'
import type {PrRepeatVariable} from '../../shared/postrail'
import {repeatVariable, requestOptions} from './request-options'
import {isDeepStrictEqual} from 'node:util'
import {randomUUID} from 'node:crypto'
import {lockedSecretsMessage,secretNames} from '../../shared/postrail-secrets'
import {environmentLoginErrors,validPostRailAuthMode} from '../../shared/postrail-environment'
import {closeSync, constants, fstatSync, mkdirSync, openAsBlob, openSync} from 'node:fs'
import {basename, isAbsolute, join, posix, win32} from 'node:path'
import {DatabaseSync, type SQLOutputValue} from 'node:sqlite'
import {isPostRailMethod, postRailCopyName, type PrEnv, type PrEnvSave, type PrFile, type PrLibrary, type PrMutation, type PrRequest} from '../../shared/postrail'

export class PostRailStoreError extends Error {
  readonly name = 'PostRailStoreError'
}

export function portableFileName(path:string) {
  const drive = /^[a-z]:[/\\]/i
  const network = /^\\\\[^?.\\][^\\]*\\[^\\]+\\/
  const extended = /^\\\\\?\\(?:[a-z]:\\|UNC\\[^\\]+\\[^\\]+\\)/i
  if (drive.test(path) || network.test(path) || extended.test(path)) return win32.basename(path)
  return posix.isAbsolute(path) ? posix.basename(path) : ''
}

function checkRegularFile(path:string) {
  let fd:number
  try {fd = openSync(path,constants.O_RDONLY | constants.O_NONBLOCK)}
  catch {throw new PostRailStoreError('첨부 파일을 다시 선택하세요.')}
  try {
    if (!fstatSync(fd).isFile()) throw new PostRailStoreError('첨부 파일을 다시 선택하세요.')
  } finally {
    closeSync(fd)
  }
}

interface VariableProtector {
  isEncryptionAvailable(): boolean
  encryptString?(value: string): Buffer
  decryptString(ciphertext: Buffer): string
  getSelectedStorageBackend?(): string
}

const schema = `
  CREATE TABLE groups (id TEXT PRIMARY KEY, name TEXT NOT NULL) STRICT;
  CREATE TABLE requests (
    id TEXT PRIMARY KEY, group_id TEXT REFERENCES groups(id) ON DELETE SET NULL,
    definition TEXT NOT NULL, next_index TEXT NOT NULL DEFAULT '1'
  ) STRICT;
  CREATE TABLE environments (id TEXT PRIMARY KEY, definition TEXT NOT NULL, ciphertext BLOB) STRICT;
  CREATE TABLE selection (
    singleton INTEGER PRIMARY KEY CHECK(singleton = 1),
    environment_id TEXT REFERENCES environments(id) ON DELETE SET NULL
  ) STRICT;
  INSERT INTO selection VALUES(1, NULL);
  PRAGMA user_version = 1;
`

// Version 5 readers would otherwise save a masked definition over protected data.
const protectEnvironments = `
  ALTER TABLE environments ADD COLUMN protected_values BLOB;
  PRAGMA user_version = 6;
`

const insertGroup = `INSERT INTO groups (id, name, position)
  VALUES (?, ?, (SELECT COALESCE(MAX(position), 0) + 1 FROM groups))`

function text(value: unknown): string {
  if (typeof value !== 'string') throw new PostRailStoreError('입력한 값을 확인하세요.')
  return value
}

function required(value: unknown): string {
  const trimmed = text(value).trim()
  if (!trimmed) throw new PostRailStoreError('이름과 필수 입력값을 확인하세요.')
  return trimmed
}

function bool(value: unknown): boolean {
  if (typeof value !== 'boolean') throw new PostRailStoreError('선택 항목을 확인하세요.')
  return value
}

function stringMap(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new PostRailStoreError('이름과 값을 확인하세요.')
  const entries = Object.entries(value)
  if (entries.some(([key, item]) => !key.trim() || key !== key.trim() || typeof item !== 'string')) {
    throw new PostRailStoreError('이름과 값을 확인하세요.')
  }
  return Object.fromEntries(entries)
}

export function requestDefinition(request: PrRequest) {
  const {method, timeoutMs} = request
  if (!isPostRailMethod(method)) throw new PostRailStoreError('HTTP 메서드를 확인하세요.')
  if (timeoutMs !== null && (!Number.isSafeInteger(timeoutMs) || timeoutMs <= 0 || timeoutMs > 2_147_483_647)) {
    throw new PostRailStoreError('응답 대기 시간을 확인하세요.')
  }
  if (request.authMode!==undefined && !validPostRailAuthMode(request.authMode)) throw new PostRailStoreError('요청 인증 설정을 확인하세요.')
  const options = requestOptions(request)
  const headers = options.headerRows
    ? Object.fromEntries(options.headerRows.filter(row => row.enabled).map(row => [row.name,row.value]))
    : stringMap(request.headers)
  return {
    ...options, name:required(request.name), method, url:required(request.url), headers,
    body:text(request.body), useAuth:bool(request.useAuth), ...(request.authMode && {authMode:request.authMode}), timeoutMs, favorite:bool(request.favorite),
  }
}

function validateNames(names:unknown, variables:Record<string,string>): asserts names is string[] {
  if (!Array.isArray(names) || new Set(names).size !== names.length ||
      Array.from(names).some(name=>typeof name !== 'string' || !Object.hasOwn(variables,name))) {
    throw new PostRailStoreError('이름과 값을 확인하세요.')
  }
}

export function envDefinition(env: PrEnv) {
  const variables = stringMap(env.variables)
  if (Object.hasOwn(variables,'index')) throw new PostRailStoreError('index는 예약된 변수 이름입니다.')
  if (env.secretNames !== undefined) validateNames(env.secretNames,variables)
  const names = secretNames({variables,secretNames:env.secretNames})
  return {
    name:required(env.name), variables, ...(names.length && {secretNames:names}),
    apiOrigin:text(env.apiOrigin), loginUrl:text(env.loginUrl),
    loginHeaders:stringMap(env.loginHeaders), loginBody:text(env.loginBody), tokenPath:text(env.tokenPath),
    tokenHeader:text(env.tokenHeader), tokenPrefix:text(env.tokenPrefix),
    defaultUseAuth:env.defaultUseAuth === undefined ? true : bool(env.defaultUseAuth),
    skipCertificateVerification:env.skipCertificateVerification === undefined ? false : bool(env.skipCertificateVerification),
  }
}

type Row = Record<string, SQLOutputValue>

function readRequest(row: Row): PrRequest {
  const definition=requestDefinition(JSON.parse(text(row.definition)))
  const nextIndex=decimal(row.next_index)
  // Older versions advance only this column. Keep it authoritative when reopening their data.
  const index=definition.repeatVariables?.find(variable=>variable.name==='index')
  if (index) index.next=nextIndex
  return {...definition,id:text(row.id),groupId:row.group_id===null ? null : text(row.group_id),nextIndex}
}

function applyCounter(request:PrRequest,row:Row) {
  const name=text(row.name)
  const next=decimal(row.next_value)
  if (name==='index') request.nextIndex=next
  const variable=request.repeatVariables?.find(item=>item.name===name)
  if (variable && !variable.values) variable.next=next
}

function decimal(value: unknown): string {
  if (!validPostRailNumber(value)) throw new PostRailStoreError('저장된 다음 번호를 읽을 수 없습니다.')
  return value
}

function requireRow(row: Row | undefined): Row {
  if (!row) throw new PostRailStoreError('저장된 항목을 찾을 수 없습니다.')
  return row
}

export class PostRailStore {
  private readonly db: DatabaseSync
  private readonly pickedFiles = new Map<string, Map<string,string>>()

  constructor(profile: string, private readonly protector: VariableProtector) {
    mkdirSync(profile, {recursive:true, mode:0o700})
    this.db = new DatabaseSync(join(profile, 'postrail.sqlite'))
    try {
      this.db.exec('PRAGMA foreign_keys = ON; PRAGMA secure_delete = ON; PRAGMA synchronous = FULL; PRAGMA busy_timeout = 3000')
      const versionQuery = this.db.prepare('PRAGMA user_version')
      if (versionQuery.get()!.user_version === 6) return
      this.transaction('BEGIN IMMEDIATE', () => {
        const version = versionQuery.get()!.user_version
        if (version === 6) return
        if (version === 5) return this.db.exec(protectEnvironments)
        if (version !== 0 && version !== 1 && version !== 2 && version !== 3 && version !== 4) throw new PostRailStoreError('지원하지 않는 PostRail 저장 형식입니다.')
        if (version !== 3 && version !== 4) {
          if (version === 0) this.db.exec(schema)
          if (version === 2) this.db.exec('ALTER TABLE request_files RENAME TO previous_request_files')
          this.db.exec(`CREATE TABLE request_files (
            request_id TEXT NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
            id TEXT NOT NULL, path TEXT, imported_name TEXT, PRIMARY KEY (request_id,id),
            CHECK (path IS NOT NULL OR imported_name IS NOT NULL)
          ) STRICT;`)
          if (version === 2) {
            this.db.exec(`INSERT INTO request_files (request_id,id,path) SELECT request_id,id,path FROM previous_request_files;
              DROP TABLE previous_request_files`)
          }
          this.db.exec(`CREATE TABLE imported_requests (
            request_id TEXT PRIMARY KEY REFERENCES requests(id) ON DELETE CASCADE
          ) STRICT;
          CREATE TABLE import_approvals (
            request_id TEXT NOT NULL REFERENCES imported_requests(request_id) ON DELETE CASCADE,
            environment_id TEXT NOT NULL REFERENCES environments(id) ON DELETE CASCADE,
            scope TEXT NOT NULL, PRIMARY KEY (request_id,environment_id)
          ) STRICT; PRAGMA user_version = 3;`)
        }
        if (version !== 4) this.db.exec(`ALTER TABLE groups ADD COLUMN position INTEGER NOT NULL DEFAULT 0;
          UPDATE groups SET position = rowid;
          CREATE INDEX groups_position ON groups(position);
          PRAGMA user_version = 4;`)
        // Legacy requests have one cursor. Attribute it only to the selected environment.
        this.db.exec(`CREATE TABLE request_counters (
          request_id TEXT NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
          environment_id TEXT NOT NULL REFERENCES environments(id) ON DELETE CASCADE,
          name TEXT NOT NULL, next_value TEXT NOT NULL,
          PRIMARY KEY (environment_id, request_id, name)
        ) STRICT;
        INSERT INTO request_counters
          SELECT r.id,s.environment_id,'index',r.next_index FROM requests r CROSS JOIN selection s
          WHERE s.environment_id IS NOT NULL AND r.next_index <> '1';
        UPDATE requests SET next_index='1' WHERE next_index <> '1' AND EXISTS
          (SELECT 1 FROM selection WHERE environment_id IS NOT NULL);
        PRAGMA user_version = 5;`)
        this.db.exec(protectEnvironments)
      })
    } catch (error) {
      this.db.close()
      throw error
    }
  }

  private transaction<T>(begin: 'BEGIN' | 'BEGIN IMMEDIATE', apply: () => T): T {
    this.db.exec(begin)
    try {
      const result = apply()
      this.db.exec('COMMIT')
      return result
    } catch (error) {
      if (this.db.isTransaction) this.db.exec('ROLLBACK')
      throw error
    }
  }

  private requireProtection() {
    if (!this.protector.isEncryptionAvailable() || this.protector.getSelectedStorageBackend?.() === 'basic_text') {
      throw new PostRailStoreError(lockedSecretsMessage)
    }
  }

  private protectEnvironment(id:string, env:ReturnType<typeof envDefinition>) {
    const names = env.secretNames ?? []
    if (!names.some(name=>env.variables[name] !== '')) return {definition:JSON.stringify(env), protectedValues:null}
    const variables = {...env.variables}
    const values = Object.fromEntries(names.map(name=>[name,variables[name]]))
    for (const name of names) variables[name] = ''
    try {
      this.requireProtection()
      const payload = JSON.stringify({id,values})
      const protectedValues = this.protector.encryptString?.(payload)
      // Verify recovery before replacing the only copy during migration or an edit.
      if (!protectedValues?.length || this.protector.decryptString(protectedValues) !== payload) throw Error()
      return {definition:JSON.stringify({...env,variables}), protectedValues}
    } catch {
      throw new PostRailStoreError(lockedSecretsMessage)
    }
  }

  private migrateSecrets() {
    const candidates = this.db.prepare('SELECT id, definition, ciphertext FROM environments WHERE protected_values IS NULL').all()
    for (const {id,definition,ciphertext} of candidates) {
      const env = envDefinition(JSON.parse(text(definition)))
      if (ciphertext === null && !env.secretNames?.some(name=>env.variables[name] !== '')) continue
      try {
        if (ciphertext !== null) {
          this.requireProtection()
          const password = text(this.protector.decryptString(Buffer.from(ciphertext as Uint8Array)))
          // A password explicitly edited in version 5, including an empty one, takes precedence.
          if (!Object.hasOwn(env.variables,'password')) env.variables.password = password
          env.secretNames = secretNames(env)
        }
        const protectedEnv = this.protectEnvironment(text(id),env)
        this.transaction('BEGIN IMMEDIATE', () => {
          const result = this.db.prepare(`UPDATE environments SET definition=?, protected_values=?, ciphertext=NULL
            WHERE id=? AND definition=? AND ciphertext IS ? AND protected_values IS NULL`)
            .run(protectedEnv.definition,protectedEnv.protectedValues,id,definition,ciphertext)
          if (result.changes) this.clearProtectedApprovals(text(id),env.secretNames)
        })
      } catch {
        // Read the original row as locked, and retry it independently on the next load.
      }
    }
  }

  private readEnvironment(row:Row):PrEnv {
    const id = text(row.id)
    const env = envDefinition(JSON.parse(text(row.definition)))
    const passwordMigrationPending = row.ciphertext !== null
    if (passwordMigrationPending) {
      env.variables.password = ''
      env.secretNames = secretNames(env)
    }
    const names = env.secretNames ?? []
    const pending = passwordMigrationPending || names.some(name=>env.variables[name] !== '')
    const result = {...env,id,passwordMigrationPending}
    if (!pending && row.protected_values === null) return result
    if (!pending) {
      try {
        this.requireProtection()
        const payload = JSON.parse(this.protector.decryptString(Buffer.from(row.protected_values as Uint8Array)))
        const values = stringMap(payload.values)
        if (payload.id !== id || Object.keys(values).length !== names.length ||
            names.some(name=>!Object.hasOwn(values,name))) throw Error()
        return {...result,variables:{...env.variables,...values}}
      } catch {
        // Never expose diagnostics or return a partially decrypted environment.
      }
    }
    for (const name of names) env.variables[name] = ''
    return {...result,secretsLocked:true}
  }

  read(environmentId?:string): PrLibrary {
    this.migrateSecrets()
    return this.transaction('BEGIN', () => this.readSnapshot(environmentId))
  }

  private selectedEnvironment() {
    const id = this.db.prepare('SELECT environment_id FROM selection WHERE singleton = 1').get()!.environment_id
    return id === null ? null : text(id)
  }

  private readSnapshot(environmentId:string|null=this.selectedEnvironment()): PrLibrary {
    const groups = this.db.prepare('SELECT id, name FROM groups ORDER BY position').all()
      .map(row => ({id:text(row.id),name:text(row.name)}))
    const requests = this.db.prepare('SELECT * FROM requests ORDER BY rowid').all().map(readRequest)
    const environments = this.db.prepare('SELECT * FROM environments ORDER BY rowid').all()
      .map(row=>this.readEnvironment(row))
    if (environmentId !== null) {
      const byId = new Map(requests.map(request=>[request.id,request]))
      for (const row of this.db.prepare('SELECT * FROM request_counters WHERE environment_id=?').all(environmentId)) {
        applyCounter(byId.get(text(row.request_id))!,row)
      }
    }
    return {groups, requests, environments, environmentId}
  }

  mutate(cmd: PrMutation): PrLibrary {
    this.migrateSecrets()
    const {library, afterCommit} = this.transaction('BEGIN IMMEDIATE', () => {
      const afterCommit = this.apply(cmd)
      return {library:this.readSnapshot(), afterCommit}
    })
    afterCommit?.()
    return library
  }

  private transferSnapshot():PortableLibrary {
    const library = this.readSnapshot(null)
    library.environmentId=this.selectedEnvironment()
    const byId=new Map(library.requests.map(request=>[request.id,request]))
    const paths = new Map<string,Map<string,string|null>>()
    for (const row of this.db.prepare('SELECT request_id, id, path FROM request_files').all()) {
      const requestId = text(row.request_id)
      const files = paths.get(requestId) ?? new Map<string,string|null>()
      files.set(text(row.id),row.path === null ? null : text(row.path))
      paths.set(requestId,files)
    }
    // The active environment stays in the original fields for older JSON readers.
    const counters=new Map<string,NonNullable<PortableRequest['counters']>>()
    for (const row of this.db.prepare('SELECT * FROM request_counters ORDER BY environment_id,name').all()) {
      const requestId=text(row.request_id)
      const environmentId=text(row.environment_id)
      const name=text(row.name)
      const entries=counters.get(requestId) ?? []
      if (environmentId===library.environmentId) {
        const request=byId.get(requestId)!
        const start=request.repeatVariables?.find(item=>item.name===name)
        if (start && name!=='index' && start.next!==row.next_value) {
          entries.push({environmentId:null,name,next:start.next})
        }
        applyCounter(request,row)
      } else {
        entries.push({environmentId,name,next:decimal(row.next_value)})
      }
      if (entries.length) counters.set(requestId,entries)
    }
    const requests:PortableRequest[] = library.requests.map(request => {
      const files = [request.binaryFile,...(request.parts ?? []).map(part=>part.file)].filter((f):f is PrFile=>!!f)
      const distinct = new Map(files.map(file=>[file.id,file]))
      const attachments = Array.from(distinct.values(),file=>{
        const path = paths.get(request.id)?.get(file.id)
        return path === null ? {...file} : {...file,path:text(path)}
      })
      const entries=counters.get(request.id) ?? []
      return {...request,attachments,...(entries.length && {counters:entries})}
    })
    return {...library,requests}
  }

  readTransfer():PortableLibrary {
    this.migrateSecrets()
    return this.transaction('BEGIN',()=>this.transferSnapshot())
  }

  importLibrary(select:(current:PortableLibrary)=>PortableLibrary) {
    this.migrateSecrets()
    const changes = this.transaction('BEGIN IMMEDIATE',()=>{
      const current = this.transferSnapshot()
      const locked = new Set(current.environments.filter(env=>env.secretsLocked).map(env=>env.id))
      const changes = select(current)
      const group = this.db.prepare(insertGroup + ' ON CONFLICT(id) DO UPDATE SET name=excluded.name')
      for (const item of changes.groups) group.run(item.id,item.name)
      for (const item of changes.environments) {
        if (locked.has(item.id) || item.secretsLocked) throw new PostRailStoreError(lockedSecretsMessage)
        this.writeEnvironment(item.id,envDefinition(item))
        this.db.prepare('DELETE FROM import_approvals WHERE environment_id=?').run(item.id)
      }
      const request = this.db.prepare(`INSERT INTO requests (id,group_id,definition,next_index) VALUES (?,?,?,?)
        ON CONFLICT(id) DO UPDATE SET group_id=excluded.group_id, definition=excluded.definition, next_index=excluded.next_index`)
      const clearFiles = this.db.prepare('DELETE FROM request_files WHERE request_id=?')
      const saveFile = this.db.prepare('INSERT INTO request_files (request_id,id,path,imported_name) VALUES (?,?,?,?)')
      for (const item of changes.requests) {
        const active=changes.environmentId
        const starts=new Map((item.counters ?? []).filter(row=>row.environmentId===null).map(row=>[row.name,row.next]))
        if (active) starts.set('index','1')
        const repeatVariables=item.repeatVariables?.map(row=>({...row,next:starts.get(row.name) ?? row.next}))
        request.run(item.id,item.groupId,JSON.stringify(requestDefinition({...item,repeatVariables})),active ? '1' : item.nextIndex)
        this.db.prepare('DELETE FROM request_counters WHERE request_id=?').run(item.id)
        if (active) {
          for (const row of postRailRepeatVariables(item)) {
            if (!row.values && starts.has(row.name)) this.setCounter(item.id,active,row.name,row.next)
          }
        }
        for (const row of item.counters ?? []) {
          if (row.environmentId) this.setCounter(item.id,row.environmentId,row.name,row.next)
        }
        this.db.prepare('INSERT OR IGNORE INTO imported_requests VALUES (?)').run(item.id)
        this.db.prepare('DELETE FROM import_approvals WHERE request_id=?').run(item.id)
        clearFiles.run(item.id)
        for (const file of item.attachments) saveFile.run(item.id,file.id,file.path ?? null,file.name)
      }
      if (changes.environmentId !== null) {
        this.db.prepare('UPDATE selection SET environment_id=? WHERE environment_id IS NULL').run(changes.environmentId)
      }
      return changes
    })
    for (const request of changes.requests) this.pickedFiles.delete(request.id)
    return changes
  }

  importApproval(requestId:string, environmentId:string, scope:string):'local'|'approved'|'required' {
    const row = this.db.prepare(`SELECT a.scope FROM imported_requests i
      LEFT JOIN import_approvals a ON a.request_id=i.request_id AND a.environment_id=?
      WHERE i.request_id=?`).get(environmentId,requestId)
    if (!row) return 'local'
    return row.scope===scope ? 'approved' : 'required'
  }

  approveImportSend(requestId:string, environmentId:string, scope:string) {
    this.db.prepare(`INSERT INTO import_approvals (request_id,environment_id,scope) VALUES (?,?,?)
      ON CONFLICT(request_id,environment_id) DO UPDATE SET scope=excluded.scope`).run(requestId,environmentId,scope)
  }

  private apply(cmd: PrMutation): (() => void) | undefined {
    switch (cmd.type) {
      case 'group.save': {
        const name = required(cmd.name)
        if (cmd.id === undefined || cmd.id === '') {
          this.db.prepare(insertGroup).run(randomUUID(), name)
        } else {
          requireRow(this.db.prepare('UPDATE groups SET name = ? WHERE id = ? RETURNING id').get(name, text(cmd.id)))
        }
        break
      }
      case 'group.move': {
        const rows = this.db.prepare('SELECT id, position FROM groups ORDER BY position').all()
        const ids = rows.map(row => text(row.id))
        const from = ids.indexOf(text(cmd.id))
        const to = ids.indexOf(text(cmd.targetId))
        if (from < 0 || to < 0) throw new PostRailStoreError('저장된 항목을 찾을 수 없습니다.')
        if (from === to) break
        ids.splice(from, 1)
        ids.splice(to, 0, cmd.id)
        const update = this.db.prepare('UPDATE groups SET position = ? WHERE id = ?')
        for (let i = Math.min(from, to); i <= Math.max(from, to); i++) update.run(rows[i].position, ids[i])
        break
      }
      case 'group.delete':
        requireRow(this.db.prepare('DELETE FROM groups WHERE id = ? RETURNING id').get(text(cmd.id)))
        break
      case 'request.save':
        return this.saveRequest(cmd.request, cmd.request.id === '' ? cmd.copyFilesFrom : undefined)
      case 'request.repeat':
        this.editRepeatVariables(cmd.id,cmd.variables,cmd.baseRepeatVariables)
        break
      case 'request.content': {
        if (cmd.baseRepeatVariables!==undefined) this.editRepeatVariables(cmd.request.id,cmd.request.repeatVariables!,cmd.baseRepeatVariables)
        const current = this.storedRequest(cmd.request.id)
        const edited = {...cmd.request, name:current.name, groupId:current.groupId}
        // A metadata URL edit supersedes the editor's older address and its parameter rows.
        if (current.url !== text(cmd.baseUrl)) {
          edited.url = current.url
          edited.queryRows = current.queryRows
          edited.pathValues = current.pathValues
        }
        return this.saveRequest(edited)
      }
      case 'request.metadata': {
        const current = this.storedRequest(cmd.id)
        if (cmd.name !== undefined) current.name = cmd.name
        if (cmd.groupId !== undefined) current.groupId = cmd.groupId
        if (cmd.address !== undefined) {
          current.url = cmd.address.url
          current.queryRows = cmd.address.queryRows
          current.pathValues = cmd.address.pathValues
        }
        return this.saveRequest(current)
      }
      case 'request.move': {
        const groupId = cmd.groupId === null ? null : text(cmd.groupId)
        if (groupId !== null) requireRow(this.db.prepare('SELECT id FROM groups WHERE id = ?').get(groupId))
        requireRow(this.db.prepare('UPDATE requests SET group_id = ? WHERE id = ? RETURNING id').get(groupId, text(cmd.id)))
        break
      }
      case 'request.favorite':
        requireRow(this.db.prepare("UPDATE requests SET definition = json_set(definition, '$.favorite', json(?)) WHERE id = ? RETURNING id")
          .get(JSON.stringify(bool(cmd.favorite)), text(cmd.id)))
        break
      case 'request.delete':
        requireRow(this.db.prepare('DELETE FROM requests WHERE id = ? RETURNING id').get(text(cmd.id)))
        return () => {this.pickedFiles.delete(cmd.id)}
      case 'request.duplicate': {
        const original = this.storedRequest(cmd.id,this.selectedEnvironment())
        const names = this.db.prepare("SELECT json_extract(definition, '$.name') AS name FROM requests WHERE group_id IS ?")
          .all(cmd.groupId).map(row => text(row.name))
        this.saveRequest({...original, groupId:cmd.groupId, name:postRailCopyName(original.name, names), id:'', favorite:false},original.id)
        break
      }
      case 'env.batch': {
        if (!Array.isArray(cmd.saves) || !Array.isArray(cmd.deletedIds)) throw new PostRailStoreError('환경 변경 목록을 확인하세요.')
        const ids = [...cmd.deletedIds.map(required), ...cmd.saves.map(item => text(item.environment.id)).filter(Boolean)]
        if (new Set(ids).size !== ids.length) throw new PostRailStoreError('같은 환경에 중복 변경이 있습니다.')
        for (const id of cmd.deletedIds) this.deleteEnvironment(id)
        for (const save of cmd.saves) this.saveEnvironment(save, false)
        this.db.exec('UPDATE selection SET environment_id = (SELECT id FROM environments ORDER BY rowid LIMIT 1) WHERE environment_id IS NULL')
        break
      }
      case 'env.save':
        this.saveEnvironment(cmd)
        break
      case 'env.delete':
        this.deleteEnvironment(text(cmd.id))
        this.db.exec('UPDATE selection SET environment_id = (SELECT id FROM environments ORDER BY rowid LIMIT 1) WHERE environment_id IS NULL')
        break
      case 'env.select':
        requireRow(this.db.prepare('SELECT id FROM environments WHERE id = ?').get(text(cmd.id)))
        this.db.prepare('UPDATE selection SET environment_id = ? WHERE singleton = 1').run(cmd.id)
        break
      default:
        throw new PostRailStoreError('지원하지 않는 PostRail 변경입니다.')
    }
    return undefined
  }

  private storedRequest(id:string,environmentId?:string|null):PrRequest {
    const request=readRequest(requireRow(this.db.prepare('SELECT * FROM requests WHERE id = ?').get(text(id))))
    if (environmentId) {
      const rows=this.db.prepare('SELECT name,next_value FROM request_counters WHERE environment_id=? AND request_id=?')
      for (const row of rows.all(environmentId,id)) applyCounter(request,row)
    }
    return request
  }

  private setCounter(id:string,environmentId:string,name:string,next:string) {
    this.db.prepare(`INSERT INTO request_counters(request_id,environment_id,name,next_value) VALUES (?,?,?,?)
      ON CONFLICT(environment_id,request_id,name) DO UPDATE SET next_value=excluded.next_value`)
      .run(id,environmentId,name,next)
  }

  private saveRequest(request: PrRequest, copyFrom?:string) {
    const id = text(request.id)
    // The runner owns committed counters. Only explicit counter edits can replace them.
    let repeatVariables=id ? this.storedRequest(id).repeatVariables : request.repeatVariables
    if (copyFrom) repeatVariables=repeatVariables?.map(row=>row.name==='index' ? {...row,next:'1'} : row)
    const data=requestDefinition({...request,repeatVariables})
    if (data.savedRepeatCount!=null && data.repeatVariables) {
      const size=repeatListSize(data.repeatVariables)
      if (typeof size==='string') throw new PostRailStoreError('목록 개수 불일치')
      if (size!==null) data.savedRepeatCount=String(size)
    }
    const definition = JSON.stringify(data)
    const groupId = request.groupId === null ? null : text(request.groupId)
    if (groupId !== null) requireRow(this.db.prepare('SELECT id FROM groups WHERE id = ?').get(groupId))
    const destination = id || randomUUID()
    if (id === '') {
      const nextIndex=repeatVariables?.find(row=>row.name==='index')?.next ?? '1'
      const environmentId=this.selectedEnvironment()
      this.db.prepare('INSERT INTO requests (id, group_id, definition, next_index) VALUES (?, ?, ?, ?)').run(destination, groupId, definition, environmentId ? '1' : nextIndex)
      if (environmentId && nextIndex!=='1') this.setCounter(destination,environmentId,'index',nextIndex)
      if (copyFrom) {
        // A clipboard snapshot may outlive its source. Only an existing local source can skip review.
        this.db.prepare(`INSERT INTO imported_requests SELECT ? WHERE
          NOT EXISTS (SELECT 1 FROM requests WHERE id=?) OR
          EXISTS (SELECT 1 FROM imported_requests WHERE request_id=?)`).run(destination,copyFrom,copyFrom)
      }
    } else {
      // The sidebar owns the star; a stale editor snapshot cannot undo that change.
      requireRow(this.db.prepare("UPDATE requests SET group_id = ?, definition = json_set(?, '$.favorite', definition -> '$.favorite') WHERE id = ? RETURNING id")
        .get(groupId, definition, id))
    }
    const files=[request.binaryFile,...(request.parts ?? []).map(p=>p.file)].filter((f):f is PrFile=>!!f)
    const bindings = new Map(files.map(file=>[file.id, this.fileBinding(copyFrom ?? id,file)]))
    this.db.prepare('DELETE FROM request_files WHERE request_id = ?').run(destination)
    const insert=this.db.prepare('INSERT INTO request_files (request_id,id,path,imported_name) VALUES (?,?,?,?)')
    for (const [fileId,binding] of bindings) insert.run(destination,fileId,binding.path,binding.importedName)
    return () => {
      const pending = this.pickedFiles.get(destination)
      if (!pending) return
      for (const id of bindings.keys()) pending.delete(id)
      if (!pending.size) this.pickedFiles.delete(destination)
    }
  }

  private requireFileOwner(id:string) {
    const owner = this.db.prepare('SELECT id FROM requests WHERE id = ?').get(id)
    if (!owner) this.pickedFiles.delete(id)
    requireRow(owner)
  }

  selectFile(requestId:string, path:string, retainedIds:string[]=[]):PrFile {
    this.requireFileOwner(requestId)
    // Keep picks still referenced in other draft slots, including inactive body modes.
    // Saved grants live in SQLite and are independent of the current editor draft.
    const retained = new Set(retainedIds)
    const pending = this.pickedFiles.get(requestId) ?? new Map<string,string>()
    for (const id of pending.keys()) {
      if (!retained.has(id)) pending.delete(id)
    }
    const id = randomUUID()
    pending.set(id,path)
    this.pickedFiles.set(requestId,pending)
    return {id,name:basename(path)}
  }

  private fileBinding(requestId:string, file:PrFile):{path:string|null;importedName:string|null} {
    this.requireFileOwner(requestId)
    const row = this.db.prepare('SELECT path, imported_name FROM request_files WHERE request_id=? AND id=?').get(requestId,file.id)
    if (row && row.imported_name !== null) {
      if (row.imported_name !== file.name) throw new PostRailStoreError('요청의 첨부 파일을 다시 선택하세요.')
      return {path:row.path === null ? null : text(row.path),importedName:file.name}
    }
    const path = row ? row.path : this.pickedFiles.get(requestId)?.get(file.id)
    if (typeof path !== 'string' || (basename(path) !== file.name && portableFileName(path) !== file.name)) {
      throw new PostRailStoreError('요청의 첨부 파일을 다시 선택하세요.')
    }
    return {path,importedName:null}
  }

  openFile(requestId:string, file:PrFile):()=>Promise<Blob> {
    const selectedPath = () => {
      const {path,importedName} = this.fileBinding(requestId,file)
      if (importedName !== null || !path || !isAbsolute(path) || (process.platform === 'win32' && path.startsWith('/'))) {
        throw new PostRailStoreError('첨부 파일을 다시 선택하세요.')
      }
      checkRegularFile(path)
      return path
    }
    selectedPath()
    return () => openAsBlob(selectedPath())
  }

  private editableEnvironment(id:string) {
    const row = requireRow(this.db.prepare('SELECT * FROM environments WHERE id = ?').get(id))
    const env = this.readEnvironment(row)
    if (env.secretsLocked) throw new PostRailStoreError(lockedSecretsMessage)
    return env
  }

  private deleteEnvironment(id: string) {
    this.editableEnvironment(id)
    this.db.prepare('DELETE FROM environments WHERE id = ?').run(id)
  }

  private clearProtectedApprovals(id:string, names:string[] = []) {
    if (!names.length) return
    // Old approval scopes may contain a resolved origin built from a newly protected variable.
    this.db.prepare(`DELETE FROM import_approvals WHERE environment_id=? AND EXISTS (
      SELECT 1 FROM json_each(scope) AS destination, json_each(destination.value,'$.variables') AS variable
      WHERE variable.value IN (SELECT value FROM json_each(?))
    )`).run(id,JSON.stringify(names))
  }

  private writeEnvironment(id:string, env:ReturnType<typeof envDefinition>) {
    const {definition,protectedValues} = this.protectEnvironment(id,env)
    this.db.prepare(`INSERT INTO environments (id,definition,protected_values) VALUES (?,?,?)
      ON CONFLICT(id) DO UPDATE SET definition=excluded.definition, protected_values=excluded.protected_values, ciphertext=NULL`)
      .run(id,definition,protectedValues)
  }

  private saveEnvironment({environment:input, keepSecrets=[]}: PrEnvSave, selectNew = true) {
    if (input.secretsLocked || input.passwordMigrationPending) throw new PostRailStoreError(lockedSecretsMessage)
    const existingId = text(input.id)
    const environment = envDefinition(input)
    const id = existingId || randomUUID()
    const stored = existingId ? this.editableEnvironment(id) : undefined
    validateNames(keepSecrets,environment.variables)
    const before = new Set(stored?.secretNames)
    const after = new Set(environment.secretNames)
    for (const name of keepSecrets) {
      if (environment.variables[name] !== '' || !after.has(name) || !before.has(name) || !stored?.variables[name]) {
        throw new PostRailStoreError('이름과 값을 확인하세요.')
      }
      environment.variables[name] = stored.variables[name]
    }
    const error = Object.values(environmentLoginErrors(environment))[0]
    if (error) throw new PostRailStoreError(error)
    this.writeEnvironment(id,environment)
    const promoted = environment.secretNames?.filter(name=>!before.has(name))
    if (stored && promoted?.length) {
      // Renaming a variable can also make it sensitive. Scopes still refer to the old name.
      const values = new Set(promoted.map(name=>environment.variables[name]).filter(Boolean))
      const renamed = Object.keys(stored.variables).filter(name=>
        !Object.hasOwn(environment.variables,name) && values.has(stored.variables[name]))
      this.clearProtectedApprovals(id,[...promoted,...renamed])
    }
    if (selectNew && !existingId) this.db.prepare('UPDATE selection SET environment_id = ? WHERE singleton = 1').run(id)
  }

  private editRepeatVariables(id:string,rows:PrRepeatVariable[],base:PrRepeatVariable[]) {
    const error=repeatVariablesError(rows) || repeatVariablesError(base)
    if (error) throw new PostRailStoreError(error)
    const environmentId=this.selectedEnvironment()
    const current=postRailRepeatVariables(this.storedRequest(id,environmentId))
    const before=new Map(base.map(row=>[row.name,repeatVariable(row)]))
    const after=new Map(rows.map(row=>[row.name,repeatVariable(row)]))
    const latest=new Map(current.map(row=>[row.name,row]))
    for (const key of new Set([...before.keys(),...after.keys()])) {
      if (isDeepStrictEqual(before.get(key),after.get(key))) continue
      if (!isDeepStrictEqual(before.get(key),latest.get(key))) throw new PostRailStoreError('다음 번호가 변경되었습니다. 최신 값을 확인한 뒤 다시 편집하세요.')
      if (after.has(key)) latest.set(key,after.get(key)!)
      else latest.delete(key)
    }
    if (environmentId) {
      const defaults=postRailRepeatVariables(this.storedRequest(id))
      for (const start of defaults) {
        const edited=latest.get(start.name)
        if (!edited || edited.values) {
          this.db.prepare('DELETE FROM request_counters WHERE request_id=? AND name=?').run(id,start.name)
        } else if (!start.values) {
          // Changing a next number only affects this environment. New keys define a shared start.
          this.setCounter(id,environmentId,start.name,edited.next)
          latest.set(start.name,start)
        }
      }
    }
    this.writeRepeatVariables(id,[...latest.values()])
  }

  private writeRepeatVariables(id:string,rows:PrRepeatVariable[]) {
    const nextIndex=rows.find(row=>row.name==='index')!.next
    this.db.prepare("UPDATE requests SET next_index=?, definition=json_set(definition,'$.repeatVariables',json(?)) WHERE id=?")
      .run(nextIndex,JSON.stringify(rows),id)
  }

  reserveVariables(id:string,names:string[],runEnvironmentId?:string):Record<string,string> {
    return this.transaction('BEGIN IMMEDIATE', () => {
      const environmentId=runEnvironmentId ?? this.selectedEnvironment()
      const request=this.storedRequest(id,environmentId)
      const rows=postRailRepeatVariables(request)
      const wanted=new Set(names)
      const reserved=rows.filter(row=>!row.values && wanted.has(row.name))
      if (reserved.length!==wanted.size) throw new PostRailStoreError('요청의 반복 키가 변경되었습니다.')
      const advance=(row:PrRepeatVariable)=>String(BigInt(row.next)+1n)
      if (environmentId) {
        for (const row of reserved) this.setCounter(id,environmentId,row.name,advance(row))
      } else if (request.repeatVariables) {
        this.writeRepeatVariables(id,rows.map(row=>wanted.has(row.name) ? {...row,next:advance(row)} : row))
      } else if (reserved.length) {
        this.db.prepare('UPDATE requests SET next_index=? WHERE id=?').run(advance(reserved[0]),id)
      }
      return Object.fromEntries(reserved.map(row=>[row.name,row.next]))
    })
  }

  reserveIndex(id:string):string {return this.reserveVariables(id,['index']).index}

  close() {
    this.pickedFiles.clear()
    if (this.db.isOpen) this.db.close()
  }
}
