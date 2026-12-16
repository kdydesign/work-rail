import {contextBridge, ipcRenderer} from 'electron'
import {deviceRailChanged, deviceRailChannel, type DeviceRailApi} from '../shared/device-rail'

const deviceRail: DeviceRailApi = {
  exportDevices: (ids,options) => ipcRenderer.invoke(deviceRailChannel,'exportDevices',ids,options),
  previewDeviceImport: () => ipcRenderer.invoke(deviceRailChannel,'previewDeviceImport'),
  unlockDeviceImport: (token,password) => ipcRenderer.invoke(deviceRailChannel,'unlockDeviceImport',token,password),
  applyDeviceImport: (token,replacements) => ipcRenderer.invoke(deviceRailChannel,'applyDeviceImport',token,replacements),
  cancelDeviceImport: token => ipcRenderer.invoke(deviceRailChannel,'cancelDeviceImport',token),
  snapshot: () => ipcRenderer.invoke(deviceRailChannel,'snapshot'),
  pickStartup: (id,macroId,editorId) => ipcRenderer.invoke(deviceRailChannel,'pickStartup',id,macroId,editorId),
  finishStartup: editorId => ipcRenderer.invoke(deviceRailChannel,'finishStartup',editorId),
  save: (device,selection) => selection
    ? ipcRenderer.invoke(deviceRailChannel,'saveWithStartup',device,selection.macroId,selection.editorId)
    : ipcRenderer.invoke(deviceRailChannel,'save',device),
  setFavorite: (id,favorite) => ipcRenderer.invoke(deviceRailChannel,'setFavorite',id,favorite),
  moveMacro: (id,macroId,targetId) => ipcRenderer.invoke(deviceRailChannel,'moveMacro',id,macroId,targetId),
  moveDevice: (id,targetId) => ipcRenderer.invoke(deviceRailChannel,'moveDevice',id,targetId),
  remove: id => ipcRenderer.invoke(deviceRailChannel,'remove',id),
  refresh: id => id === undefined ? ipcRenderer.invoke(deviceRailChannel,'refresh') : ipcRenderer.invoke(deviceRailChannel,'refresh',id),
  runMacro: (id,macroId) => ipcRenderer.invoke(deviceRailChannel,'runMacro',id,macroId),
  trust: (id,runId,fingerprint) => ipcRenderer.invoke(deviceRailChannel,'trust',id,runId,fingerprint),
  login: (id,runId,username,password) => ipcRenderer.invoke(deviceRailChannel,'login',id,runId,username,password),
  macroInput: (id,runId,token,action,value) => ipcRenderer.invoke(deviceRailChannel,'macroInput',id,runId,token,action,value),
  clearConsole: () => ipcRenderer.invoke(deviceRailChannel,'clearConsole'),
  consoleSince: after => ipcRenderer.invoke(deviceRailChannel,'consoleSince',after),
  disconnect: id => ipcRenderer.invoke(deviceRailChannel,'disconnect',id),
  onChange(listener) {
    const changed = () => listener()
    ipcRenderer.on(deviceRailChanged,changed)
    return () => { ipcRenderer.off(deviceRailChanged,changed) }
  },
}
contextBridge.exposeInMainWorld('deviceRail',deviceRail)
