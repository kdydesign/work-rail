import {randomUUID} from 'node:crypto'
import type {FileRailTransferProgress} from '../../shared/filerail'
import {tr} from '../../shared/locale'
import {FileRailServiceError} from './errors'
import {invalid, type DirectoryScope} from './scope'
import type {TransferProgress} from './transfer'

const idleMs = 60_000
const cleanupMs = 3_000

// Two tabs (including Home) may have independent sessions to the same account.
function sameEndpoint(a: DirectoryScope, b: DirectoryScope) {
  return a === b || (a.server && b.server && a.server.host.toLowerCase() === b.server.host.toLowerCase()
    && a.server.port === b.server.port && a.server.username === b.server.username)
}

export interface TransferJob {
  id: string
  signal: AbortSignal
  claimSource(scope: DirectoryScope): void
  activity(): void
  report(progress: TransferProgress): void
}

interface Active {
  scopes: Set<DirectoryScope>
  progress: FileRailTransferProgress
  abort(error?: Error): void
  finished: Promise<void>
}

export class TransferJobs {
  private readonly jobs = new Map<string, Active>()

  constructor(private changed: (items: FileRailTransferProgress[]) => void,
    private interrupt: (scope: DirectoryScope) => void) {}

  list() { return Array.from(this.jobs.values(), job => job.progress) }

  private notify(retry = true) {
    // A closing renderer can disappear between isDestroyed() and send().
    // The progress channel must never decide the outcome of a file operation.
    try { this.changed(this.list()) }
    catch {
      // Retry once with current state, never re-send progress for a finished job.
      if (retry) queueMicrotask(() => this.notify(false))
    }
  }

  cancel(id: string) {
    const job = this.jobs.get(id)
    if (!job) throw invalid()
    job.abort()
  }

  cancelScope(scope: DirectoryScope) {
    for (const job of this.jobs.values()) {
      if (!job.scopes.has(scope)) continue
      job.abort()
      return job.finished
    }
  }

  cancelAll() {
    for (const job of this.jobs.values()) job.abort()
  }

  async run(destination: DirectoryScope, workspaceId: string | undefined, initialSource: DirectoryScope,
    execute: (job: TransferJob) => Promise<void>) {
    const id = randomUUID()
    const controller = new AbortController()
    const {signal} = controller
    const scopes = new Set<DirectoryScope>()
    function addRemote(scope: DirectoryScope) {
      if (scope.side.side === 'remote') scopes.add(scope)
    }
    addRemote(destination)
    addRemote(initialSource)
    const check = () => {
      for (const [otherId, other] of this.jobs) {
        if (otherId === id) continue
        if ((workspaceId && workspaceId === other.progress.workspaceId) ||
            (!scopes.size && !other.scopes.size) ||
            [...scopes].some(scope => [...other.scopes].some(s => sameEndpoint(scope, s)))) {
          throw new FileRailServiceError(tr('이 위치에서 이미 전송 중입니다. 진행 중인 전송을 확인하세요.'))
        }
      }
    }
    check()
    let finish!: () => void
    const finished = new Promise<void>(resolve => {finish = resolve})
    let deadline: ReturnType<typeof setTimeout> | undefined
    let grace: ReturnType<typeof setTimeout> | undefined
    let expire!: () => void
    const interrupted = new Promise<void>(resolve => {expire = resolve})
    const abort = (reason = new FileRailServiceError(tr('전송을 취소했습니다.'))) => {
      if (signal.aborted) return
      clearTimeout(deadline)
      controller.abort(reason)
      active.progress = {...active.progress, phase:'cancelling'}
      this.notify()
      // Give .part cleanup a chance. A server may never answer OPEN, CLOSE or RENAME.
      grace = setTimeout(() => {
        expire()
        for (const scope of scopes) this.interrupt(scope)
      }, cleanupMs)
    }
    const active: Active = {
      scopes, finished, abort,
      progress:{transferId:id, workspaceId, source:initialSource.side, destination:destination.side,
        sourceName:initialSource.server?.name, destinationName:destination.server?.name,
        phase:'preparing', name:'', transferredBytes:0, totalBytes:null}
    }
    const activity = () => {
      if (signal.aborted || active.progress.phase === 'waiting') return
      if (deadline) deadline.refresh()
      else deadline = setTimeout(() => abort(new FileRailServiceError(
        tr('60초 동안 응답이 없어 전송을 중단했습니다. 연결과 대상 파일을 확인하세요.'))), idleMs)
    }
    const job: TransferJob = {
      id, signal, activity,
      claimSource: scope => {
        signal.throwIfAborted()
        addRemote(scope)
        check()
        active.progress = {...active.progress, source:scope.side, sourceName:scope.server?.name}
        activity()
        this.notify()
      },
      report: value => {
        if (signal.aborted || !this.jobs.has(id)) return
        active.progress = {...active.progress, ...value}
        if (value.phase === 'waiting') {
          clearTimeout(deadline)
          deadline = undefined
        } else activity()
        this.notify()
      },
    }
    this.jobs.set(id, active)
    activity()
    this.notify()
    try {
      await Promise.race([execute(job), interrupted])
      signal.throwIfAborted()
    } catch (error) {
      if (signal.aborted && !(error instanceof FileRailServiceError)) throw signal.reason
      throw error
    } finally {
      clearTimeout(deadline)
      clearTimeout(grace)
      this.jobs.delete(id)
      finish()
      this.notify()
    }
  }
}
