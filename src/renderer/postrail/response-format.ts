import {mapBareNumbers,numberRange} from '../../shared/postrail-builtins'
import { tr } from '../../shared/locale'
// Bound both parsing time and whitespace growth independently of syntax highlighting.
const maxSource = 256 * 1024
const maxFormatted = 1024 * 1024

export function formatResponseJson(source:string,postTemplate=false): {text:string, error:string} {
  const tooLarge = {text:source, error:tr("정렬할 수 있는 크기를 넘었습니다.")}
  if (source.length > maxSource) return tooLarge
  try { JSON.parse(postTemplate ? mapBareNumbers(source,key=>numberRange(key) ? 'null' : 'invalid') : source) }
  catch { return {text:source, error:tr("JSON 문법을 확인하세요.")} }

  // JSON.parse validates grammar. Copy tokens from the source to preserve duplicates,
  // key order, numeric precision/notation and string escapes.
  const tokens = /"(?:\\[\s\S]|[^"\\])*"|\$\{env_num_[0-9_]+\}|[^\s"{}\[\],:]+|[{}\[\],:]/g
  let depth = 0
  let previous = ''
  let output = ''
  for (const [token] of source.matchAll(tokens)) {
    const closing = token === '}' || token === ']'
    const afterOpen = previous === '{' || previous === '['
    if (closing) depth--
    const newLine = closing ? !afterOpen : afterOpen || previous === ','
    const padding = newLine ? 1 + depth * 2 : previous === ':' ? 1 : 0
    if (output.length + padding + token.length > maxFormatted) return tooLarge
    if (newLine) output += '\n' + '  '.repeat(depth)
    else if (previous === ':') output += ' '
    output += token
    if (token === '{' || token === '[') depth++
    previous = token
  }
  return {text:output,error:''}
}
