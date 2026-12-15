// Keep the original counter name in SQLite and backups. Older explicit keys
// named env_index keep their meaning and can still use the legacy placeholder.
export function indexBodyName(rows:readonly {name:string}[],variables?:Record<string,string>) {
  return rows.some(row=>row.name==='env_index') || Object.hasOwn(variables ?? {},'env_index') ? 'index' : 'env_index'
}

// Concrete examples double as editable autocomplete entries. Numeric keys use the
// whole range as their identity, so different ranges can coexist in one body.
export const addressKeys = {env_ipv4:'IPv4',env_ipv6:'IPv6',env_mac:'MAC'} as const
export const numberExamples = ['env_num_100','env_num_1_10'] as const
export const generatedBodyExamples = [...Object.keys(addressKeys),...numberExamples]
export const numberConflictError = '같은 이름의 변수가 이미 있습니다. 등록된 값을 쓰려면 따옴표로 감싸세요.'
export const numberRangeError = 'env_num에 0 이상의 정수를 작은 값부터 입력하세요. 예: env_num_100, env_num_1_10'
export function numberRange(key:string) {
  const match=/^env_num_(\d+)(?:_(\d+))?$/.exec(key)
  if (!match) return
  const min=match[2]===undefined ? 0 : Number(match[1])
  const max=Number(match[2] ?? match[1])
  if (Number.isSafeInteger(max) && min<=max) return {min,max}
}

export function generatedBodyKey(key:string) {
  return Object.hasOwn(addressKeys,key) || !!numberRange(key)
}

// Only replace unquoted tokens. A JSON value (null or a marker object) keeps
// JSON.parse responsible for rejecting keys, adjacent numbers and bad syntax.
export function mapBareNumbers(source:string, replace:(key:string)=>string) {
  if (!source.includes('${env_num_')) return source
  return source.replace(/"(?:\\[\s\S]|[^"\\])*"?|\$\{(env_num_[^{}"\s]*)\}/g,
    (token,key:string|undefined)=>key===undefined ? token : replace(key))
}
