import {randomBytes,randomInt} from 'node:crypto'
import {numberRange} from '../../shared/postrail-builtins'

function mac() {
  const bytes=randomBytes(6)
  bytes[0]=(bytes[0] & 0xfc) | 0x02 // locally administered, unicast
  return bytes.toString('hex').toUpperCase().match(/../g)!.join(':')
}

export function bodyGenerator(key:string): (()=>string) | undefined {
  switch (key) {
    case 'env_ipv4': return ()=>randomBytes(4).join('.')
    case 'env_ipv6': return ()=>randomBytes(16).toString('hex').match(/.{4}/g)!.join(':')
    case 'env_mac': return mac
  }
  const range=numberRange(key)
  if (!range) return
  const {min,max}=range
  const size=max-min+1
  if (size < 2**48) return ()=>String(min+randomInt(size))
  // randomInt limits a range to 48 bits. Sample the larger safe integer
  // ranges without bias by discarding an incomplete interval.
  const limit=2**53-(2**53 % size)
  return ()=>{
    let sample:number
    do { sample=randomInt(2**26)*2**27+randomInt(2**27) } while (sample>=limit)
    return String(min+sample%size)
  }
}
