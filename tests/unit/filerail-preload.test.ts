import {beforeAll, expect, it, vi} from 'vitest'
import {fileRailChannel, fileRailProgressChannel, type FileRailApi} from '../../src/shared/filerail'

const electron = vi.hoisted(() => ({
  contextBridge: {exposeInMainWorld: vi.fn()},
  ipcRenderer: {on: vi.fn(), removeListener: vi.fn(), invoke: vi.fn<(...args: unknown[]) => Promise<{ok: boolean; message?: string; value?: unknown}>>(async () => ({ok: true}))},
  webUtils: {getPathForFile: vi.fn<(file: File) => string>()},
}))
vi.mock('electron', () => electron)
let api: FileRailApi
const destination = {side: 'remote' as const, tabId: 'tab', path: '/incoming'}
beforeAll(async () => {
  await import('../../src/preload/filerail')
  api = electron.contextBridge.exposeInMainWorld.mock.lastCall![1]
})

it('resolves each dropped file with Electron without calling a method on the supplied array', async () => {
  const file = new File([], 'report.txt')
  const files = [file]
  Object.defineProperty(files, 'map', {value: undefined})
  electron.webUtils.getPathForFile.mockReturnValue('/fixture/report.txt')
  await api.dropFiles(destination, files)
  expect(electron.webUtils.getPathForFile).toHaveBeenCalledWith(file)
  expect(electron.ipcRenderer.invoke).toHaveBeenCalledWith(fileRailChannel, 'dropFiles', destination, ['/fixture/report.txt'])
})

it('rejects the entire drop if an entry has no native path', async () => {
  electron.webUtils.getPathForFile.mockReturnValueOnce('/fixture/report.txt').mockReturnValueOnce('')
  electron.ipcRenderer.invoke.mockResolvedValueOnce({ok:false, message:'Invalid selection'})
  await expect(api.dropFiles(destination, [new File([], 'report.txt'), new File([], 'draft.txt')])).rejects.toThrow('Invalid selection')
  expect(electron.ipcRenderer.invoke).toHaveBeenCalledWith(fileRailChannel, 'dropFiles', destination, [])
})

it('never restores a completed transfer from a late initial snapshot', async () => {
  const {ipcRenderer} = electron
  const update = vi.fn()
  ipcRenderer.invoke.mockResolvedValueOnce({ok:true, value:[{transferId:'old'}]})
  const unsubscribe = api.onTransferProgress(update)
  expect(ipcRenderer.invoke).toHaveBeenCalledWith(fileRailChannel, 'activeTransfers')
  const [channel, notify] = ipcRenderer.on.mock.lastCall!
  expect(channel).toBe(fileRailProgressChannel)
  notify({}, [])
  await Promise.resolve()
  expect(update).toHaveBeenCalledExactlyOnceWith([])
  unsubscribe()
  expect(ipcRenderer.removeListener).toHaveBeenCalledWith(fileRailProgressChannel, notify)
  ipcRenderer.invoke.mockResolvedValueOnce({ok:true, value:[{transferId:'home-job'}]})
  const next = api.onTransferProgress(update)
  await Promise.resolve()
  expect(update).toHaveBeenLastCalledWith([{transferId:'home-job'}])
  next()
})
