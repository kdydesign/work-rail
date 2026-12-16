import type {PrEnv} from './postrail'

export const sensitiveName = /password|passwd|passphrase|authorization|cookie|credential|secret|token|(?:api|private)[-_ ]?key|session[-_ ]?id|(?:^|[-_ ])(?:pw|pwd)(?:$|[-_ ])|^auth$/i
export const lockedSecretsMessage = '운영체제의 보호 저장소를 잠금 해제한 뒤 다시 시도하세요.'

export function isSensitiveVariable(name:string):boolean {
  return sensitiveName.test(name)
}

export function secretNames(env:Pick<PrEnv,'variables'|'secretNames'>):string[] {
  const manual = new Set(env.secretNames)
  return Object.keys(env.variables).filter(name=>isSensitiveVariable(name) || manual.has(name))
}
