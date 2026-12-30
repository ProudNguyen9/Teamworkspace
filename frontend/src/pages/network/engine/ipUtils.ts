// Tiện ích toán học địa chỉ IPv4 / CIDR / Wildcard / Subnet / VLAN range cho Network Engine.

export function ipToInt(ip: string | null | undefined): number | null {
  if (!ip) return null
  const parts = ip.trim().split('.')
  if (parts.length !== 4) return null
  let out = 0
  for (const p of parts) {
    if (!/^\d+$/.test(p)) return null
    const n = Number(p)
    if (n < 0 || n > 255) return null
    out = ((out << 8) | n) >>> 0
  }
  return out
}

export function intToIp(n: number): string {
  return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.')
}

export function maskToPrefix(mask: string | null | undefined): number | null {
  const m = ipToInt(mask)
  if (m === null) return null
  let bits = 0
  let seenZero = false
  for (let i = 31; i >= 0; i--) {
    const b = (m >>> i) & 1
    if (b === 1) {
      if (seenZero) return null // mask không liên tiếp
      bits++
    } else {
      seenZero = true
    }
  }
  return bits
}

export function prefixToMask(prefix: number): string {
  if (prefix <= 0) return '0.0.0.0'
  if (prefix >= 32) return '255.255.255.255'
  return intToIp((0xffffffff << (32 - prefix)) >>> 0)
}

export function networkOf(ip: string, mask: string): string | null {
  const a = ipToInt(ip)
  const m = ipToInt(mask)
  if (a === null || m === null) return null
  return intToIp((a & m) >>> 0)
}

export function sameSubnet(ipA: string | null | undefined, ipB: string | null | undefined, mask: string | null | undefined): boolean {
  const a = ipToInt(ipA)
  const b = ipToInt(ipB)
  const m = ipToInt(mask)
  if (a === null || b === null || m === null) return false
  return ((a & m) >>> 0) === ((b & m) >>> 0)
}

export function ipInPrefix(ip: string, prefix: string, mask: string): boolean {
  const a = ipToInt(ip)
  const p = ipToInt(prefix)
  const m = ipToInt(mask)
  if (a === null || p === null || m === null) return false
  return ((a & m) >>> 0) === ((p & m) >>> 0)
}

export function wildcardToMask(wildcard: string): string {
  const w = ipToInt(wildcard)
  if (w === null) return '255.255.255.0'
  return intToIp((~w) >>> 0)
}

export function maskToWildcard(mask: string): string {
  const m = ipToInt(mask)
  if (m === null) return '0.0.0.255'
  return intToIp((~m) >>> 0)
}

export function ipMatchesWildcard(ip: string, targetNet: string, wildcard: string): boolean {
  const a = ipToInt(ip)
  const t = ipToInt(targetNet)
  const w = ipToInt(wildcard)
  if (a === null || t === null || w === null) return false
  const mask = (~w) >>> 0
  return ((a & mask) >>> 0) === ((t & mask) >>> 0)
}

export function parseVlanList(raw: string | undefined): number[] {
  if (!raw || raw.trim() === 'all' || raw.trim() === '1-4094') {
    return Array.from({ length: 4094 }, (_, i) => i + 1)
  }
  const set = new Set<number>()
  for (const part of raw.split(',')) {
    const t = part.trim()
    if (!t) continue
    const range = t.match(/^(\d+)\s*-\s*(\d+)$/)
    if (range) {
      const a = Math.max(1, Number(range[1]))
      const b = Math.min(4094, Number(range[2]))
      for (let v = a; v <= b; v++) set.add(v)
    } else if (/^\d+$/.test(t)) {
      const v = Number(t)
      if (v >= 1 && v <= 4094) set.add(v)
    }
  }
  return Array.from(set).sort((a, b) => a - b)
}

export function vlanAllowedOnTrunk(vlan: number, allowedSpec: string | undefined): boolean {
  if (!allowedSpec || allowedSpec.trim() === 'all' || allowedSpec.trim() === '1-4094') return true
  for (const part of allowedSpec.split(',')) {
    const t = part.trim()
    const range = t.match(/^(\d+)\s*-\s*(\d+)$/)
    if (range) {
      if (vlan >= Number(range[1]) && vlan <= Number(range[2])) return true
    } else if (/^\d+$/.test(t) && Number(t) === vlan) {
      return true
    }
  }
  return false
}

export function macToCisco(mac: string): string {
  const clean = mac.replace(/[^a-fA-F0-9]/g, '').toLowerCase().padStart(12, '0').slice(0, 12)
  return `${clean.slice(0, 4)}.${clean.slice(4, 8)}.${clean.slice(8, 12)}`
}

export function nextFreeIpInPool(
  network: string,
  mask: string,
  startIp: string | undefined,
  used: Set<string>,
  excluded: { start: string; end: string }[] = [],
  defaultRouter?: string,
): string | null {
  const net = ipToInt(network)
  const m = ipToInt(mask)
  if (net === null || m === null) return null
  const bcast = (net | (~m >>> 0)) >>> 0
  const start = startIp && ipToInt(startIp) !== null ? ipToInt(startIp)! : (net + 2) >>> 0
  const isExcluded = (val: number) => {
    for (const ex of excluded) {
      const s = ipToInt(ex.start)
      const e = ipToInt(ex.end)
      if (s !== null && e !== null && val >= s && val <= e) return true
    }
    return false
  }
  for (let cand = Math.max(start, net + 1); cand < bcast; cand++) {
    const ip = intToIp(cand)
    if (ip === defaultRouter || used.has(ip) || isExcluded(cand)) continue
    return ip
  }
  return null
}

/** Đánh giá một ACL rule (IPv4 standard/extended). */
export function matchAclEndpoint(ip: string, spec: string | undefined): boolean {
  if (!spec || spec.trim() === 'any') return true
  const s = spec.trim()
  const hostMatch = s.match(/^host\s+(\d+\.\d+\.\d+\.\d+)$/i)
  if (hostMatch) return ip === hostMatch[1]
  const netMatch = s.match(/^(\d+\.\d+\.\d+\.\d+)\s+(\d+\.\d+\.\d+\.\d+)$/)
  if (netMatch) return ipMatchesWildcard(ip, netMatch[1], netMatch[2])
  if (/^\d+\.\d+\.\d+\.\d+$/.test(s)) return ip === s
  return false
}
