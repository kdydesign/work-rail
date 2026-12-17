import {mkdtemp, readdir, readFile, rm, writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {afterEach, beforeEach, expect, it, vi} from 'vitest'
import {CaptureSession} from '../../src/main/area-capture/session'
import {defaultCaptureSettings} from '../../src/main/area-capture/settings'
import {openCaptureOutput} from '../../src/main/area-capture/output'
import type {CaptureSettings} from '../../src/shared/area-capture'

let folder: string
let settings: CaptureSettings
beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'workrail-capture-'))
  settings = {...defaultCaptureSettings(folder), folder}
})
afterEach(async () => rm(folder, {recursive:true, force:true}))

function deferred<T>() {
  let resolve!: (value:T | PromiseLike<T>) => void
  let reject!: (error:Error) => void
  const promise = new Promise<T>((accept, fail) => { resolve = accept; reject = fail })
  return {promise, resolve, reject}
}

function device() {
  const selection = deferred<number|null>()
  const finish = deferred<void>()
  let fail = (_error: Error) => {}
  const engine = {
    select: vi.fn(() => selection.promise), reveal: vi.fn(), screenshot: vi.fn(async () => Uint8Array.of(1,2,3)),
    record: vi.fn(async (_region:number, _options:unknown, write:(bytes:Uint8Array)=>Promise<void>, _stop:()=>void, onError:(error:Error)=>void) => {
      fail = onError
      await write(Uint8Array.of(4,5))
      return {stop:async () => {await finish.promise; await write(Uint8Array.of(6))}}
    })
  }
  return {engine, selection, finish, fail:(error:Error)=>fail(error)}
}

it('shares selection and recording across entry points and publishes only after encoder completion', async () => {
  const {engine, selection, finish} = device()
  const session = new CaptureSession(engine, () => settings, () => {}, () => {})
  session.dispatch('record')
  session.dispatch('screenshot')
  expect(engine.select).toHaveBeenCalledTimes(1)
  selection.resolve(1)
  await vi.waitFor(() => expect(session.read().phase).toBe('recording'))
  session.dispatch('screenshot')
  expect(session.read().phase).toBe('recording')
  session.dispatch('record')
  session.dispatch('record')
  expect(session.read().phase).toBe('saving')
  expect((await readdir(folder)).filter(file => file.endsWith('.mp4'))).toEqual([])
  finish.resolve()
  await vi.waitFor(() => expect(session.read().result?.status).toBe('saved'))
  expect(await readFile(session.read().result!.file!)).toEqual(Buffer.from([4,5,6]))
  expect(await readdir(folder)).toHaveLength(1)
})
it('discards partial recording when the capture display disappears',async () => {
  const {engine, selection, fail} = device()
  const session = new CaptureSession(engine, () => settings, () => {}, () => {})
  session.dispatch('record')
  selection.resolve(1)
  await vi.waitFor(() => expect(session.read().phase).toBe('recording'))
  fail(new Error('Display removed'))
  await vi.waitFor(() => expect(session.read().result?.status).toBe('failed'))
  expect(await readdir(folder)).toEqual([])
})
it('reports clipboard success even if the destination cannot be written', async () => {
  const {engine, selection} = device()
  const copied:Uint8Array[] = []
  settings = {...settings, png:'both', folder:join(folder,'occupied')}
  await writeFile(settings.folder,'existing')
  const session = new CaptureSession(engine, () => settings, bytes=>{copied.push(bytes)}, () => {})
  session.dispatch('screenshot')
  selection.resolve(1)
  await vi.waitFor(() => expect(session.read().result).toMatchObject({status:'partial',file:null,copied:true}))
  expect(copied).toEqual([Uint8Array.of(1,2,3)])
})
it('cancels selection without a completion event or file', async () => {
  const {engine, selection} = device()
  const session = new CaptureSession(engine, () => settings, () => {}, () => {})
  session.dispatch('record')
  selection.resolve(null)
  await vi.waitFor(() => expect(session.read().phase).toBe('idle'))
  expect(session.read().result).toBeNull()
  expect(await readdir(folder)).toEqual([])
})
it('publishes simultaneous names without replacing either file',async () => {
  const date = new Date('2026-12-11T01:01:01Z')
  const files = await Promise.all([openCaptureOutput(folder,'png',date),openCaptureOutput(folder,'png',date)])
  const paths = await Promise.all(files.map(async (file,i) => {await file.write(Uint8Array.of(i)); return file.commit()}))
  expect(new Set(paths).size).toBe(2)
  expect(await Promise.all(paths.map(p=>readFile(p)))).toEqual([Buffer.from([0]),Buffer.from([1])])
})

it('waits for native clipboard acknowledgement and preserves a saved PNG when the clipboard refuses it', async () => {
  const {engine, selection} = device()
  const clipboard = deferred<void>()
  const session = new CaptureSession(engine, () => ({...settings,png:'both'}), () => clipboard.promise, () => {})
  session.dispatch('screenshot')
  selection.resolve(1)
  await vi.waitFor(async () => expect((await readdir(folder)).some(file =>file.endsWith('.png'))).toBe(true))
  expect(session.read().phase).toBe('saving')
  clipboard.reject(new Error('Clipboard busy'))
  await vi.waitFor(() => expect(session.read().result).toMatchObject({status:'partial',copied:false,error:'Clipboard busy'}))
  expect(await readFile(session.read().result!.file!)).toEqual(Buffer.from([1,2,3]))
})

it('drains an active recording before shutdown and rejects new capture requests', async () => {
  const {engine, selection, finish} = device()
  const session = new CaptureSession(engine, () => settings, () => {}, () => {})
  session.dispatch('record')
  selection.resolve(1)
  await vi.waitFor(() => expect(session.read().phase).toBe('recording'))
  const drain = session.shutdown()
  expect(session.read().phase).toBe('saving')
  session.dispatch('record')
  finish.resolve()
  await drain
  expect(session.read().result?.status).toBe('saved')
  session.dispatch('screenshot')
  expect(session.read().phase).toBe('idle')
  expect(engine.select).toHaveBeenCalledTimes(1)
})

it.each(['record','screenshot'] as const)('cancels %s while the capture worker awaits a display grant on shutdown', async action => {
  const {engine, selection} = device()
  const waiting = deferred<void>()
  let workerSignal: AbortSignal | undefined
  function prepare(signal: AbortSignal) {
    workerSignal = signal
    waiting.resolve()
    return new Promise<never>((_,reject) => signal.addEventListener('abort', () => reject(signal.reason), {once:true}))
  }
  const deviceUnderTest = {
    ...engine,
    screenshot:(_region:number, _options:unknown, signal:AbortSignal)=>prepare(signal),
    record:(_region:number, _options:unknown, _write:unknown, _stop:unknown, _error:unknown, signal:AbortSignal)=>prepare(signal),
  }
  const session = new CaptureSession(deviceUnderTest, () => settings, () => {}, () => {})
  session.dispatch(action)
  selection.resolve(1)
  await waiting.promise
  if (action === 'record') expect(session.read()).toMatchObject({phase:'preparing', startedAt:null})
  const drain = session.shutdown()
  expect(workerSignal?.aborted).toBe(true)
  await drain
  expect(session.read()).toMatchObject({phase:'idle',result:null})
  expect(await readdir(folder)).toEqual([])
})

it('keeps one rapid shortcut until the previous frame is safe, then selects during clipboard publication', async () => {
  const {engine, selection} = device()
  const second = deferred<number|null>()
  const firstFrame = deferred<Uint8Array<ArrayBuffer>>()
  const clipboard = deferred<void>()
  const copied: number[] = []
  engine.select.mockReturnValueOnce(selection.promise).mockReturnValueOnce(second.promise)
  engine.screenshot.mockReturnValueOnce(firstFrame.promise).mockResolvedValueOnce(Uint8Array.of(2))
  const session = new CaptureSession(engine, () => settings, async bytes => {
    copied.push(bytes[0])
    if (bytes[0] === 1) await clipboard.promise
  }, () => {})
  session.dispatch('screenshot')
  selection.resolve(1)
  await vi.waitFor(() => expect(engine.screenshot).toHaveBeenCalledOnce())
  session.dispatch('screenshot')
  session.dispatch('screenshot')
  expect(engine.select).toHaveBeenCalledOnce()
  firstFrame.resolve(Uint8Array.of(1))
  await vi.waitFor(() => expect(copied).toEqual([1]))
  expect(engine.select).toHaveBeenCalledTimes(2)
  expect(session.read()).toMatchObject({phase:'selecting',result:null})
  second.resolve(2)
  await vi.waitFor(() => expect(engine.screenshot).toHaveBeenCalledTimes(2))
  expect(copied).toEqual([1])
  clipboard.resolve()
  await vi.waitFor(() => expect(session.read().result?.copied).toBe(true))
  expect(copied).toEqual([1,2])
  expect(engine.select).toHaveBeenCalledTimes(2)
  expect(await readdir(folder)).toEqual([])
})

it('opens immediately during a slow clipboard write and still reports the first error on cancellation', async () => {
  const {engine, selection} = device()
  const second = deferred<number|null>()
  const clipboard = deferred<void>()
  engine.select.mockReturnValueOnce(selection.promise).mockReturnValueOnce(second.promise)
  const copy = vi.fn(() => clipboard.promise)
  const session = new CaptureSession(engine, () => settings, copy, () => {})
  session.dispatch('screenshot')
  selection.resolve(1)
  await vi.waitFor(() => expect(copy).toHaveBeenCalledOnce())
  expect(session.dispatch('screenshot').phase).toBe('selecting')
  expect(engine.select).toHaveBeenCalledTimes(2)
  second.resolve(null)
  clipboard.reject(new Error('Clipboard busy'))
  await vi.waitFor(() => expect(session.read().result).toMatchObject({status:'failed',error:'Clipboard busy'}))
  expect(engine.screenshot).toHaveBeenCalledOnce()
})

it('discards a pending repeat on shutdown and does not start a new selector', async () => {
  const {engine, selection} = device()
  const frame = deferred<Uint8Array<ArrayBuffer>>()
  engine.screenshot.mockReturnValueOnce(frame.promise)
  const copy = vi.fn()
  const session = new CaptureSession(engine, () => settings, copy, () => {})
  session.dispatch('screenshot')
  selection.resolve(1)
  await vi.waitFor(() => expect(engine.screenshot).toHaveBeenCalledOnce())
  session.dispatch('screenshot')
  const closing = session.shutdown()
  frame.resolve(Uint8Array.of(1))
  await closing
  expect(engine.select).toHaveBeenCalledOnce()
  expect(copy).not.toHaveBeenCalled()
})

it('starts copying a dual-output capture without waiting for disk publication', async () => {
  const {engine, selection} = device()
  const clipboard = deferred<void>()
  const copy = vi.fn(() => clipboard.promise)
  const session = new CaptureSession(engine, () => ({...settings,png:'both'}), copy, () => {})
  session.dispatch('screenshot')
  selection.resolve(1)
  await new Promise(resolve => setImmediate(resolve))
  expect(copy).toHaveBeenCalledOnce()
  clipboard.resolve()
  await vi.waitFor(() => expect(session.read().result).toMatchObject({status:'saved',copied:true,file:expect.any(String)}))
})

it('does not hide a previous clipboard error when a queued screenshot succeeds', async () => {
  const {engine, selection} = device()
  const first = deferred<void>()
  const copy = vi.fn().mockReturnValueOnce(first.promise).mockResolvedValueOnce(undefined)
  const session = new CaptureSession(engine, () => settings, copy, () => {})
  session.dispatch('screenshot')
  selection.resolve(1)
  await vi.waitFor(() => expect(copy).toHaveBeenCalledOnce())
  session.dispatch('screenshot')
  first.reject(new Error('Clipboard busy'))
  await vi.waitFor(() => expect(copy).toHaveBeenCalledTimes(2))
  expect(session.read().result).toMatchObject({status:'partial',copied:true,error:'Clipboard busy'})
})
