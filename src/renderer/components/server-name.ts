import {tr} from '../../shared/locale'

export const serverNameLimit = 60

export function serverCopyName(name: string, profiles: readonly {name: string}[], maxLength = serverNameLimit) {
  const taken = new Set(profiles.map(profile => profile.name))
  const label = tr(' 복사본')
  for (let n = 1; ; n++) {
    const suffix = n === 1 ? label : label + ' ' + n
    // Input maxLength counts UTF-16 units. Avoid splitting a surrogate pair.
    const prefix = name.slice(0, maxLength - suffix.length).replace(/[\uD800-\uDBFF]$/, '').trimEnd()
    const candidate = prefix + suffix
    if (!taken.has(candidate)) return candidate
  }
}
