import {afterEach, expect, it, vi} from 'vitest'
import {DirectoryScope} from '../../src/main/filerail/scope'
import {TransferJobs, type TransferJob} from '../../src/main/filerail/transfer-jobs'

function deferred() {
  let resolve!: () => void
  const promise = new Promise<void>(done => {resolve = done})
  return {promise, resolve}
}

const local = new DirectoryScope({side:'local'})
function remote(tabId:string, host = 'sftp.example', username = 'tester') {
  return new DirectoryScope({side:'remote',tabId}, undefined, {name:tabId, host, port:22, username})
}
afterEach(() => { vi.useRealTimers() })

it('resets inactivity on progress and suspends it throughout a conflict decision', async () => {
  vi.useFakeTimers()
  const jobs = new TransferJobs(vi.fn(), vi.fn())
  const hold = deferred()
  let task!: TransferJob
  const sending = jobs.run(remote('a'), 'a', local, job => { task = job; return hold.promise })
  const progress = {name:'sample', transferredBytes:1, totalBytes:2}
  await vi.advanceTimersByTimeAsync(55_000)
  task.report({...progress, phase:'transferring'})
  await vi.advanceTimersByTimeAsync(55_000)
  task.report({...progress, phase:'waiting'})
  await vi.advanceTimersByTimeAsync(300_000)
  task.report({...progress, phase:'preparing'})
  await vi.advanceTimersByTimeAsync(59_999)
  expect(task.signal.aborted).toBe(false)
  hold.resolve()
  await sending
  expect(vi.getTimerCount()).toBe(0)
})

it('protects both accounts of a cross-server copy without locking unrelated sessions', async () => {
  vi.useFakeTimers()
  const interrupt = vi.fn()
  const jobs = new TransferJobs(vi.fn(), interrupt)
  const a = remote('alpha')
  const b = remote('beta','other.example')
  const hold = deferred()
  const first = jobs.run(a, 'alpha', local, job => {job.claimSource(b); return hold.promise})
  for (const host of ['SFTP.EXAMPLE','other.example']) {
    await expect(jobs.run(remote('home',host), 'home', local, async () => {})).rejects.toThrow('이미 전송 중')
  }
  await jobs.run(remote('gamma','sftp.example','another'), 'gamma', local, async () => {})
  const [{transferId}] = jobs.list()
  jobs.cancel(transferId)
  expect(jobs.list()[0].phase).toBe('cancelling')
  const cancelled = expect(first).rejects.toThrow('취소')
  await vi.advanceTimersByTimeAsync(3000)
  await cancelled
  expect(interrupt.mock.calls).toEqual([[a],[b]])
  expect(jobs.list()).toEqual([])
  hold.resolve()
  await jobs.run(remote('home'), 'home', local, async () => {})
  expect(vi.getTimerCount()).toBe(0)
})
