import { screen, type BaseWindow, type BrowserWindow } from 'electron'
import type { CaptureEncoding, CaptureRegion, CaptureView } from '../../shared/capture-engine'
import { authorizeWorker, captureThumbnail, denyCapturePermissions, captureError, checkRegion, handle, makeWindow, type EngineOptions } from './engine-window'

import { prepareRecordingHud, RecordingIndicators } from './recording-indicators'
import { afterSelectorPaint, CaptureSelectors } from './selectors'

export type { CaptureRegion } from '../../shared/capture-engine'
type Action = 'record' | 'screenshot'
const aborted = () => new Error('Capture cancelled')
const destroy = (win: BaseWindow) => { if (!win.isDestroyed()) win.destroy() }
const timeout = (milliseconds: number, onTimeout: () => void) => setTimeout(onTimeout, milliseconds)

// Hiding the full-display selector can expose a window before it repaints.
// Allow two display refreshes, using 60 Hz if the platform reports no frequency.
function repaintDelay(region: CaptureRegion) {
  const hz = screen.getAllDisplays().find(d => d.id === region.displayId)?.displayFrequency || 60
  return Math.ceil(2000 / Math.max(30, hz))
}

function workerWindow(options: EngineOptions) {
  type Config = Extract<CaptureView, {view:'worker'}>
  let activate!: (value: Config | undefined) => void
  const config = new Promise<Config | undefined>(resolve => { activate = resolve })
  const win = makeWindow(options, () => config, undefined, 'worker')
  win.once('closed', () => activate(undefined))
  const discard = () => destroy(win)
  win.webContents.once('preload-error', discard)
  win.webContents.once('render-process-gone', discard)
  const loaded = win.loadURL(options.rendererUrl)
  void loaded.catch(discard)
  return {win, activate, loaded}
}

export class AreaCaptureEngine {
  private readonly selectors: CaptureSelectors
  private indicators?: RecordingIndicators
  private worker?: ReturnType<typeof workerWindow>
  private hud?: ReturnType<typeof prepareRecordingHud>
  prepare(action?: Action) { this.selectors.prepare(action) }
  discardStandby() { this.selectors.discardStandby() }
  private prepareWorker(action: Action) {
    try {
      if (action === 'record') this.hud = prepareRecordingHud(this.options)
      this.worker = workerWindow(this.options)
    } catch { this.clearIndicators() } // Confirmation retries any failed speculative load.
  }
  private showIndicators(region: CaptureRegion) {
    const hud = this.hud
    this.hud = undefined
    this.indicators = new RecordingIndicators(this.options, region, hud)
  }
  clearIndicators() {
    if (this.worker) destroy(this.worker.win)
    this.worker = undefined
    if (this.hud) destroy(this.hud.win)
    this.hud = undefined
    this.indicators?.close()
    this.indicators = undefined
  }
  constructor(private options: EngineOptions) {
    this.selectors = new CaptureSelectors(options)
    denyCapturePermissions()
  }
  reveal() {
    if (!this.selectors.reveal()) this.indicators?.reveal()
  }
  async select(action: Action, signal: AbortSignal, includeCursor = false) {
    let region: CaptureRegion | null = null
    try {
      const preload = action === 'record' || includeCursor ? () => this.prepareWorker(action) : undefined
      region = await this.selectors.select(action, signal, preload, async (selection, win) => {
        this.showIndicators(selection)
        await afterSelectorPaint(win)
      })
      return region
    } finally {
      if (!region) this.clearIndicators()
    }
  }
  async screenshot(region: CaptureRegion, options: {includeCursor:boolean}, signal: AbortSignal) {
    let png: Uint8Array | undefined
    if (options.includeCursor) {
      await this.run('screenshot', region, {...options, format:'mp4', preset:'standard'}, async bytes => { png = bytes },
        () => {}, () => {}, signal)
    } else png = await this.snapshot(region, signal)
    if (!png || png.length < 8 || png[0] !== 137 || png[1] !== 80) throw new Error('PNG encoding failed')
    return png
  }
  private async snapshot(region: CaptureRegion, signal: AbortSignal) {
    signal.throwIfAborted()
    let cancel!: (error: Error) => void
    let repaint!: ReturnType<typeof setTimeout>
    const screenshot = new Promise<Uint8Array>((resolve,reject) => {
      cancel = reject
      repaint = setTimeout(() => {
        void captureThumbnail(region).then(resolve, error => reject(captureError(error)))
      }, repaintDelay(region))
    })
    const abort = () => cancel(aborted())
    const changed = () => { try { checkRegion(region) } catch (error) { cancel(error as Error) } }
    const timer = timeout(45000, () => cancel(captureError('Capture timed out')))
    signal.addEventListener('abort', abort, {once:true})
    screen.on('display-removed', changed)
    screen.on('display-metrics-changed', changed)
    try {
      return await screenshot
    } finally {
      clearTimeout(repaint)
      clearTimeout(timer)
      signal.removeEventListener('abort', abort)
      screen.off('display-removed', changed)
      screen.off('display-metrics-changed', changed)
    }
  }
  async record(region: CaptureRegion, encoding: CaptureEncoding, write: (bytes: Uint8Array) => Promise<void>,
    onStop: () => void, onError: (e: Error) => void, signal: AbortSignal) {
    try {
      if (!this.indicators) this.showIndicators(region)
      return await this.run('record', region, encoding, write, onStop, onError, signal)
    } catch (error) { this.clearIndicators(); throw error }
  }
  private async run(action: Action, region: CaptureRegion, encoding: CaptureEncoding, write: (bytes: Uint8Array) => Promise<void>,
    onStop: () => void, onError: (e: Error) => void, signal: AbortSignal) {
    signal.throwIfAborted()
    checkRegion(region)
    const readyAt = action === 'screenshot' ? performance.now() + repaintDelay(region) : 0
    const worker = this.worker && !this.worker.win.isDestroyed() ? this.worker : workerWindow(this.options)
    this.worker = undefined
    const {win} = worker
    let revoke: () => void
    try { revoke = authorizeWorker(win, this.options, region, encoding.includeCursor) }
    catch (error) { denyCapturePermissions(); destroy(win); throw error }
    const indicators = this.indicators
    let started = false, closed = false, writing = false
    let fault: Error | undefined
    const cleanup = () => {
      if (closed) return
      closed = true
      signal.removeEventListener('abort', abort)
      screen.off('display-removed', changed)
      screen.off('display-metrics-changed', changed)
      revoke()
      this.clearIndicators()
      destroy(win)
    }
    const fail = (error: Error) => {
      if (closed) return
      fault = error
      cleanup()
      if (started) onError(error)
    }
    const abort = () => fail(aborted())
    const changed = () => { try { checkRegion(region) } catch (e) { fail(e as Error) } }
    signal.addEventListener('abort', abort, {once:true})
    screen.on('display-removed', changed)
    screen.on('display-metrics-changed', changed)
    win.once('closed', () => fail(new Error('Capture worker closed')))
    win.webContents.once('render-process-gone', () => fail(new Error('Capture worker exited')))
    handle(win, this.options, 'failed', () => fail(captureError('Screen capture interrupted')))
    handle(win, this.options, 'chunk', async value => {
      if (closed || writing || !(value instanceof Uint8Array) || !value.length || value.length > (action === 'record' ? 16 : 256) * 1024 * 1024) {
        throw new Error('Invalid capture data')
      }
      writing = true
      try { await write(value) } catch (e) { fail(e as Error); throw e }
      finally { writing = false }
    })
    // Destroying the window can leave an outstanding executeJavaScript promise pending.
    const closedPromise = new Promise<never>((_resolve, reject) => {
      win.once('closed', () => reject(fault ?? aborted()))
    })
    void closedPromise.catch(() => {})
    const runCommand = (name: 'start' | 'stop') =>
      Promise.race([win.webContents.executeJavaScript('window.captureWorker.' + name + '()', true), closedPromise])

    let repaint: ReturnType<typeof setTimeout> | undefined
    const timer = timeout(45000, () => fail(captureError('Capture timed out')))
    try {
      worker.activate({view:'worker', action, region, encoding})
      await Promise.race([worker.loaded, closedPromise])
      await Promise.race([win.webContents.executeJavaScript('window.captureViewReady'), closedPromise])
      // Loading and configuring the worker counts towards the repaint interval.
      const remaining = readyAt - performance.now()
      if (remaining > 0) {
        await Promise.race([new Promise<void>(resolve => { repaint = setTimeout(resolve, Math.ceil(remaining)) }), closedPromise])
      }
      await runCommand('start')
      if (fault) throw fault
      if (action === 'screenshot') cleanup()
      else {
        indicators?.start(onStop)
        started = true
      }
    } catch (e) { cleanup(); throw fault ?? captureError(e) }
    finally { clearTimeout(timer); clearTimeout(repaint) }
    let stopping: Promise<void> | undefined
    const stop = async () => {
      const timer = timeout(30000, () => fail(new Error('Encoder finalization timed out')))
      try {
        if (fault) throw fault
        await runCommand('stop')
        if (fault) throw fault
      } finally { clearTimeout(timer); cleanup() }
    }
    return {stop: () => stopping ??= stop()}
  }
}
