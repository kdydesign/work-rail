import {randomUUID} from 'node:crypto'

// Only the test process can resolve these opaque handles. Keep the same instance across store restarts.
export function createPostRailProtector() {
  return {
    available:true,
    backend:'gnome_libsecret',
    values:new Map<string,string>(),
    isEncryptionAvailable() {return this.available},
    getSelectedStorageBackend() {return this.backend},
    encryptString(value:string) {
      const handle = randomUUID()
      this.values.set(handle,value)
      return Buffer.from(handle)
    },
    decryptString(blob:Buffer) {
      const value = this.values.get(blob.toString())
      if (value === undefined) throw Error('private keyring diagnostics')
      return value
    },
  }
}
