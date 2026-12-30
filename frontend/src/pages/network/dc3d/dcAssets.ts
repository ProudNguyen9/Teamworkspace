// Procedural textures, high-DPI 3D labels, and universal non-overlapping 2D->3D layout mapper for DcStudio.
// Supports ALL 21 device models across Data Center Racks, Floor Tower, Back-Wall ISP, Ceiling APs, and Office Desks.
import * as THREE from 'three'
import type { NetDevice, NetDoc, Vec3 } from '../model/netTypes'

const textureCache = new Map<string, THREE.CanvasTexture>()

function cachedTexture(
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  opts?: { repeat?: [number, number]; srgb?: boolean },
): THREE.CanvasTexture {
  const hit = textureCache.get(key)
  if (hit) return hit
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  draw(ctx, w, h)
  const tex = new THREE.CanvasTexture(canvas)
  if (opts?.srgb !== false) tex.colorSpace = THREE.SRGBColorSpace
  if (opts?.repeat) {
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(opts.repeat[0], opts.repeat[1])
  }
  tex.anisotropy = 4
  tex.needsUpdate = true
  textureCache.set(key, tex)
  return tex
}

export function getRaisedFloorTexture(): THREE.CanvasTexture {
  return cachedTexture('raised-floor', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#dde3ec'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = 'rgba(100,116,139,0.06)'
    for (let i = 0; i < 60; i++) ctx.fillRect((i * 47) % w, (i * 83) % h, 2, 2)
    ctx.strokeStyle = '#b4bfce'
    ctx.lineWidth = 3
    ctx.strokeRect(1.5, 1.5, w - 3, h - 3)
    ctx.beginPath()
    ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h)
    ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'
    ctx.lineWidth = 1.5
    ctx.strokeRect(4, 4, w / 2 - 8, h / 2 - 8)
    ctx.strokeRect(w / 2 + 4, 4, w / 2 - 8, h / 2 - 8)
    ctx.strokeRect(4, h / 2 + 4, w / 2 - 8, h / 2 - 8)
    ctx.strokeRect(w / 2 + 4, h / 2 + 4, w / 2 - 8, h / 2 - 8)
  }, { repeat: [6, 3] })
}

export function getWoodFloorTexture(): THREE.CanvasTexture {
  return cachedTexture('wood-floor', 256, 256, (ctx, w, h) => {
    const planks = ['#d8c3a5', '#d1b997', '#dfcca8', '#cbb28e']
    const rowH = h / 4
    for (let r = 0; r < 4; r++) {
      ctx.fillStyle = planks[r % planks.length]
      ctx.fillRect(0, r * rowH, w, rowH)
      ctx.strokeStyle = 'rgba(120,86,52,0.08)'
      ctx.lineWidth = 1
      for (let g = 0; g < 6; g++) {
        ctx.beginPath()
        ctx.moveTo(0, r * rowH + 6 + g * 10)
        ctx.lineTo(w, r * rowH + 8 + g * 10)
        ctx.stroke()
      }
      ctx.strokeStyle = 'rgba(110,78,46,0.22)'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(0, r * rowH); ctx.lineTo(w, r * rowH)
      const joint = (r * 97 + 64) % w
      ctx.moveTo(joint, r * rowH); ctx.lineTo(joint, (r + 1) * rowH)
      ctx.stroke()
    }
  }, { repeat: [5, 2.5] })
}

/** Dynamic light-theme DNTU OS screen texture driven by real device IP/Gateway/status (NO hardcoded demo strings). */
export function getMonitorScreenTexture(
  name: string,
  ip: string,
  gateway: string,
  subtitle: string,
  online: boolean,
): THREE.CanvasTexture {
  const key = `mon-v2-${name}-${ip}-${gateway}-${subtitle}-${online ? 1 : 0}`
  return cachedTexture(key, 384, 240, (ctx, w, h) => {
    if (!online) {
      ctx.fillStyle = '#0f172a'
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = '#64748b'
      ctx.font = 'bold 22px sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText('NO SIGNAL', w / 2, h / 2 - 4)
      ctx.font = '13px monospace'
      ctx.fillText(name, w / 2, h / 2 + 20)
      return
    }
    // Light-theme DNTU OS wavy sky wallpaper (matches VirtualPcDesktop.tsx)
    const grad = ctx.createLinearGradient(0, 0, w, h)
    grad.addColorStop(0, '#dbeafe')
    grad.addColorStop(0.55, '#e0f2fe')
    grad.addColorStop(1, '#ede9fe')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, w, h)
    // Soft wave shapes
    ctx.fillStyle = 'rgba(56, 189, 248, 0.22)'
    ctx.beginPath()
    ctx.moveTo(0, 150)
    ctx.quadraticCurveTo(w * 0.35, 110, w * 0.7, 160)
    ctx.quadraticCurveTo(w * 0.9, 185, w, 150)
    ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath()
    ctx.fill()
    // Frosted card window
    ctx.fillStyle = 'rgba(255,255,255,0.92)'
    roundRect(ctx, 24, 22, w - 48, h - 62, 10)
    ctx.fill()
    ctx.strokeStyle = 'rgba(148,163,184,0.5)'
    ctx.lineWidth = 1.5
    roundRect(ctx, 24, 22, w - 48, h - 62, 10)
    ctx.stroke()
    // Window header
    ctx.fillStyle = '#f1f5f9'
    ctx.fillRect(26, 24, w - 52, 24)
    ctx.fillStyle = '#0f172a'
    ctx.font = 'bold 12px sans-serif'
    ctx.textAlign = 'left'
    ctx.fillText(`DNTU OS — ${name.slice(0, 18)}`, 36, 40)
    // Status pill
    ctx.fillStyle = '#dcfce7'
    roundRect(ctx, w - 96, 28, 60, 16, 8)
    ctx.fill()
    ctx.fillStyle = '#15803d'
    ctx.font = 'bold 10px sans-serif'
    ctx.fillText('ONLINE', w - 85, 39)
    // Real telemetry rows
    ctx.fillStyle = '#0369a1'
    ctx.font = 'bold 14px monospace'
    ctx.fillText(`IP: ${ip || 'DHCP...'}`, 38, 76)
    ctx.fillStyle = '#334155'
    ctx.font = '12px monospace'
    ctx.fillText(`GW: ${gateway || '—'}`, 38, 100)
    ctx.fillStyle = '#475569'
    ctx.font = '12px sans-serif'
    ctx.fillText(subtitle.slice(0, 32), 38, 128)
    // Task icons hint row
    const icColors = ['#2563eb', '#0f172a', '#7c3aed', '#0d9488', '#ea580c']
    icColors.forEach((c, i) => {
      ctx.fillStyle = c
      roundRect(ctx, 38 + i * 32, 146, 22, 18, 4)
      ctx.fill()
    })
    // Frosted taskbar
    ctx.fillStyle = 'rgba(255,255,255,0.88)'
    ctx.fillRect(0, h - 26, w, 26)
    ctx.fillStyle = '#ab1f24'
    roundRect(ctx, 10, h - 20, 14, 14, 3)
    ctx.fill()
    ctx.fillStyle = '#1e293b'
    ctx.font = 'bold 10px monospace'
    ctx.fillText(ip || 'No IP', 34, h - 9)
    ctx.fillStyle = '#22c55e'
    ctx.beginPath(); ctx.arc(w - 18, h - 13, 5, 0, Math.PI * 2); ctx.fill()
  })
}

export type FaceKind = 'router' | 'switch' | 'server' | 'server-1u' | 'firewall' | 'wlc' | 'patch' | 'modem' | 'isp' | 'pdu' | 'ups' | 'crac'

export function getEquipmentFaceTexture(kind: FaceKind, label: string, online: boolean): THREE.CanvasTexture {
  const key = `face-v2-${kind}-${label}-${online ? 1 : 0}`
  return cachedTexture(key, 512, 128, (ctx, w, h) => {
    const drawRackEars = () => {
      ctx.fillStyle = '#cbd5e1'
      ctx.fillRect(0, 0, 14, h)
      ctx.fillRect(w - 14, 0, 14, h)
      ctx.fillStyle = '#475569'
      ctx.beginPath(); ctx.arc(7, 22, 3, 0, Math.PI * 2); ctx.arc(7, h - 22, 3, 0, Math.PI * 2); ctx.fill()
      ctx.beginPath(); ctx.arc(w - 7, 22, 3, 0, Math.PI * 2); ctx.arc(w - 7, h - 22, 3, 0, Math.PI * 2); ctx.fill()
    }
    if (kind === 'crac') {
      ctx.fillStyle = '#e2e8f0'
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = '#cbd5e1'
      for (let y = 16; y < h - 16; y += 12) ctx.fillRect(28, y, w - 56, 5)
      ctx.fillStyle = '#0f172a'
      ctx.fillRect(w - 140, 18, 108, 42)
      ctx.fillStyle = '#38bdf8'
      ctx.font = 'bold 20px monospace'
      ctx.fillText('20.5°C', w - 128, 46)
      return
    }
    if (kind === 'ups') {
      ctx.fillStyle = '#18181b'
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = '#27272a'
      for (let y = 18; y < h - 18; y += 14) ctx.fillRect(22, y, w - 190, 6)
      ctx.fillStyle = '#064e3b'
      ctx.fillRect(w - 150, 26, 124, 58)
      ctx.strokeStyle = '#10b981'
      ctx.lineWidth = 2
      ctx.strokeRect(w - 150, 26, 124, 58)
      ctx.fillStyle = '#6ee7b7'
      ctx.font = 'bold 17px monospace'
      ctx.fillText('ONLINE 99%', w - 140, 60)
      return
    }
    if (kind === 'server' || kind === 'server-1u') {
      ctx.fillStyle = '#181c24'
      ctx.fillRect(0, 0, w, h)
      const count = kind === 'server-1u' ? 4 : 8
      const bayW = kind === 'server-1u' ? 98 : 50
      const gap = kind === 'server-1u' ? 106 : 54
      for (let i = 0; i < count; i++) {
        const bx = 26 + i * gap
        ctx.fillStyle = '#262d38'
        ctx.fillRect(bx, 18, bayW, h - 36)
        ctx.strokeStyle = '#475569'
        ctx.lineWidth = 2
        ctx.strokeRect(bx, 18, bayW, h - 36)
        ctx.fillStyle = '#11161d'
        for (let vy = 32; vy < h - 42; vy += 11) ctx.fillRect(bx + 8, vy, bayW - 20, 5)
        ctx.fillStyle = kind === 'server-1u' ? '#a855f7' : '#38bdf8'
        ctx.fillRect(bx + 4, h - 28, bayW - 8, 6)
        ctx.fillStyle = online ? '#22c55e' : '#ef4444'
        ctx.beginPath(); ctx.arc(bx + bayW - 10, 28, 4, 0, Math.PI * 2); ctx.fill()
      }
      drawRackEars()
      ctx.fillStyle = online ? '#22c55e' : '#f59e0b'
      ctx.beginPath(); ctx.arc(w - 30, h / 2, 7, 0, Math.PI * 2); ctx.fill()
      return
    }
    if (kind === 'wlc') {
      ctx.fillStyle = '#0f3f4a'
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = '#135766'
      ctx.fillRect(16, 12, w - 32, h - 24)
      ctx.fillStyle = '#2dd4bf'
      ctx.fillRect(16, 12, w - 32, 6)
      for (let i = 0; i < 4; i++) {
        const px = 42 + i * 44
        ctx.fillStyle = '#0b1220'
        ctx.fillRect(px, 44, 30, 34)
        ctx.strokeStyle = '#5eead4'
        ctx.lineWidth = 2
        ctx.strokeRect(px, 44, 30, 34)
        ctx.fillStyle = online ? '#22c55e' : '#ef4444'
        ctx.fillRect(px + 9, 30, 12, 6)
      }
      ctx.fillStyle = '#99f6e4'
      ctx.font = 'bold 20px monospace'
      ctx.fillText('WLC 2504', 260, 60)
      ctx.fillStyle = '#cbd5e1'
      ctx.font = '14px monospace'
      ctx.fillText(label.slice(0, 14), 260, 88)
      drawRackEars()
      return
    }
    if (kind === 'patch') {
      ctx.fillStyle = '#18181b'
      ctx.fillRect(0, 0, w, h)
      // White labeling strip across top
      ctx.fillStyle = '#f8fafc'
      ctx.fillRect(24, 14, w - 48, 22)
      ctx.fillStyle = '#0f172a'
      ctx.font = 'bold 11px monospace'
      ctx.fillText('CAT6A PATCH PANEL 24P • ' + label.slice(0, 12), 34, 29)
      for (let i = 0; i < 12; i++) {
        const px = 28 + i * 38
        ctx.fillStyle = '#09090b'
        ctx.fillRect(px, 46, 26, 28)
        ctx.fillRect(px, 84, 26, 28)
        ctx.strokeStyle = '#52525b'
        ctx.lineWidth = 1.5
        ctx.strokeRect(px, 46, 26, 28)
        ctx.strokeRect(px, 84, 26, 28)
      }
      drawRackEars()
      return
    }
    if (kind === 'modem') {
      ctx.fillStyle = '#111827'
      ctx.fillRect(0, 0, w, h)
      const leds = ['PWR', 'DS', 'US', 'ONL', 'LAN']
      leds.forEach((l, i) => {
        ctx.fillStyle = online ? (i === 4 ? '#38bdf8' : '#22c55e') : '#475569'
        ctx.beginPath(); ctx.arc(64 + i * 74, 52, 10, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = '#cbd5e1'
        ctx.font = 'bold 14px monospace'
        ctx.fillText(l, 48 + i * 74, 92)
      })
      return
    }
    if (kind === 'isp') {
      ctx.fillStyle = '#0c4a6e'
      ctx.fillRect(0, 0, w, h)
      ctx.strokeStyle = '#38bdf8'
      ctx.lineWidth = 4
      ctx.strokeRect(8, 8, w - 16, h - 16)
      ctx.fillStyle = '#e0f2fe'
      ctx.font = 'bold 26px sans-serif'
      ctx.fillText('ISP FIBER DEMARC', 30, 56)
      ctx.fillStyle = '#7dd3fc'
      ctx.font = '18px monospace'
      ctx.fillText(label.slice(0, 18), 30, 92)
      ctx.fillStyle = online ? '#22c55e' : '#ef4444'
      ctx.beginPath(); ctx.arc(w - 50, h / 2, 14, 0, Math.PI * 2); ctx.fill()
      return
    }
    if (kind === 'switch') {
      ctx.fillStyle = '#0f3344'
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = '#155e75'
      ctx.fillRect(14, 10, w - 28, h - 20)
      for (let col = 0; col < 12; col++) {
        for (let row = 0; row < 2; row++) {
          const px = 38 + col * 27
          const py = row === 0 ? 28 : 68
          ctx.fillStyle = '#0b1220'
          ctx.fillRect(px, py, 20, 24)
          ctx.fillStyle = online ? '#22c55e' : '#475569'
          ctx.fillRect(px + 2, py - 6, 6, 4)
        }
      }
      for (let s = 0; s < 4; s++) {
        ctx.fillStyle = '#0f172a'
        ctx.fillRect(378 + s * 22, 34, 16, 26)
        ctx.strokeStyle = '#94a3b8'
        ctx.lineWidth = 1.5
        ctx.strokeRect(378 + s * 22, 34, 16, 26)
        ctx.fillStyle = online ? '#38bdf8' : '#475569'
        ctx.fillRect(382 + s * 22, 24, 8, 5)
      }
      ctx.fillStyle = '#bae6fd'
      ctx.font = 'bold 13px monospace'
      ctx.fillText(label.slice(0, 12), 378, 92)
      drawRackEars()
      return
    }
    if (kind === 'router') {
      ctx.fillStyle = '#1e2f4d'
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = '#253b61'
      ctx.fillRect(16, 12, w - 32, h - 24)
      ctx.fillStyle = '#3b82f6'
      ctx.fillRect(16, 12, w - 32, 6)
      for (let i = 0; i < 4; i++) {
        const px = 42 + i * 44
        ctx.fillStyle = '#0b1220'
        ctx.fillRect(px, 42, 32, 36)
        ctx.strokeStyle = i === 3 ? '#38bdf8' : '#eab308'
        ctx.lineWidth = 2
        ctx.strokeRect(px, 42, 32, 36)
        ctx.fillStyle = online ? '#22c55e' : '#ef4444'
        ctx.fillRect(px + 10, 28, 12, 6)
      }
      ctx.fillStyle = '#0f172a'
      for (let i = 0; i < 12; i++) ctx.fillRect(256 + i * 16, 36, 8, 56)
      ctx.fillStyle = '#93c5fd'
      ctx.font = 'bold 16px monospace'
      ctx.fillText(label.slice(0, 12), 258, 108)
      drawRackEars()
      return
    }
    if (kind === 'firewall') {
      ctx.fillStyle = '#7f1d1d'
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = '#ef4444'
      ctx.fillRect(16, 10, w - 32, 6)
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = '#0b1220'
        ctx.fillRect(36 + i * 34, 42, 24, 30)
        ctx.fillStyle = online ? '#22c55e' : '#ef4444'
        ctx.fillRect(42 + i * 34, 28, 10, 6)
      }
      ctx.fillStyle = '#fecaca'
      ctx.font = 'bold 16px monospace'
      ctx.fillText('ASA 5506-X', 330, 56)
      ctx.fillStyle = '#fca5a5'
      ctx.font = '13px monospace'
      ctx.fillText(label.slice(0, 12), 330, 82)
      drawRackEars()
      return
    }
    // PDU
    ctx.fillStyle = '#18181b'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = '#27272a'
      ctx.fillRect(28 + i * 44, 32, 32, 64)
      ctx.fillStyle = '#f59e0b'
      ctx.fillRect(34 + i * 44, 46, 20, 10)
      ctx.fillRect(38 + i * 44, 66, 12, 10)
    }
    ctx.fillStyle = '#0f172a'
    ctx.fillRect(390, 26, 98, 76)
    ctx.fillStyle = '#f97316'
    ctx.font = 'bold 24px monospace'
    ctx.fillText('12.4A', 402, 74)
  })
}

export function getDeviceLabelTexture(name: string, subtitle: string, dotColor: string): THREE.CanvasTexture {
  const key = `lbl-${name}-${subtitle}-${dotColor}`
  return cachedTexture(key, 320, 80, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h)
    ctx.fillStyle = 'rgba(15,23,42,0.88)'
    roundRect(ctx, 8, 8, w - 16, h - 16, 16)
    ctx.fill()
    ctx.strokeStyle = dotColor
    ctx.lineWidth = 3
    roundRect(ctx, 8, 8, w - 16, h - 16, 16)
    ctx.stroke()
    ctx.fillStyle = dotColor
    ctx.beginPath(); ctx.arc(32, h / 2, 9, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#f8fafc'
    ctx.font = 'bold 24px sans-serif'
    ctx.textAlign = 'left'
    ctx.fillText(name.slice(0, 16), 52, 38)
    ctx.fillStyle = '#94a3b8'
    ctx.font = '18px monospace'
    ctx.fillText(subtitle.slice(0, 20), 52, 60)
  })
}

export function getPacketBadgeTexture(text: string, color: string): THREE.CanvasTexture {
  const key = `pkt-${text}-${color}`
  return cachedTexture(key, 256, 64, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h)
    ctx.fillStyle = 'rgba(15,23,42,0.92)'
    roundRect(ctx, 6, 8, w - 12, h - 16, 18)
    ctx.fill()
    ctx.strokeStyle = color
    ctx.lineWidth = 4
    roundRect(ctx, 6, 8, w - 12, h - 16, 18)
    ctx.stroke()
    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 24px monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text.slice(0, 14), w / 2, h / 2 + 1)
  })
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + r)
  ctx.lineTo(x + w, y + h - r)
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  ctx.lineTo(x + r, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

export interface ExtraDesk3D {
  id: string
  pos: Vec3
  size: Vec3
}

export interface MappedDevice3D {
  pos: Vec3
  cableAnchor: Vec3
  onDesk: boolean
  inRack: boolean
  rackId?: string
  rackIndex?: number
  onCeiling?: boolean
  pulledOut: boolean
  extraDeskNeeded?: ExtraDesk3D
}

function isRackableDevice(d: NetDevice): boolean {
  if (d.modelId === 'Server-Tower') return false
  return (
    d.category === 'pdu'
    || d.category === 'patch-panel'
    || d.category === 'firewall-asa'
    || d.category === 'router'
    || d.category === 'switch-l3'
    || d.category === 'switch-l2'
    || d.category === 'wlc'
    || d.category === 'modem'
    || d.category === 'server'
  )
}

function preferredUBand(d: NetDevice): number {
  switch (d.category) {
    case 'pdu': return 40
    case 'patch-panel': return 37
    case 'firewall-asa': return 34
    case 'router': return 30
    case 'switch-l3': return 25
    case 'switch-l2': return 22
    case 'wlc': return 19
    case 'modem': return 17
    case 'server': return 12
    default: return 15
  }
}

function defaultUHeight(d: NetDevice): number {
  if (d.rackPlacement?.uHeight) return Math.max(1, d.rackPlacement.uHeight)
  if (d.modelId === 'Server-2U' || d.modelId === 'ISR-1941' || d.modelId === 'ISR-2911') return 2
  return 1
}

/** Universal non-overlapping 2D->3D world mapper for ALL 21 device models. */
export function computeDeviceWorldMap(doc: NetDoc): Map<string, MappedDevice3D> {
  const result = new Map<string, MappedDevice3D>()
  const desks = doc.dc3d.objects.filter(o => o.type === 'desk')
  const racks = doc.dc3d.objects.filter(o => o.type === 'rack-42u')
  const occupiedU = new Map<string, Set<number>>()
  for (const r of racks) occupiedU.set(r.id, new Set())

  const isFreeRange = (rackId: string, uStart: number, uH: number) => {
    const used = occupiedU.get(rackId)
    if (!used || uStart < 1 || uStart + uH - 1 > 42) return false
    for (let u = uStart; u < uStart + uH; u++) if (used.has(u)) return false
    return true
  }
  const reserveRange = (rackId: string, uStart: number, uH: number) => {
    const used = occupiedU.get(rackId)
    if (!used) return
    for (let u = uStart; u < uStart + uH; u++) used.add(u)
  }

  let rackLabelIdx = 0
  // Pass 1: Honor explicit rack placements first
  for (const d of doc.devices) {
    if (!d.rackPlacement) continue
    const rack = racks.find(o => o.id === d.rackPlacement!.rackId) ?? racks[0]
    if (!rack) continue
    const uH = defaultUHeight(d)
    reserveRange(rack.id, d.rackPlacement.uStart, uH)
    const y = 0.08 + ((d.rackPlacement.uStart + (uH - 1) * 0.5) / 42) * 1.92
    const pulledOut = Boolean(d.rackPlacement.pulledOut || (d.category === 'server' && d.serverBom?.lidOpen))
    const pos: Vec3 = [rack.p[0], y, rack.p[2] + (pulledOut ? 0.36 : 0)]
    const cableAnchor: Vec3 = [rack.p[0] + (d.category === 'pdu' ? -0.28 : 0.31), y, rack.p[2] + 0.14]
    result.set(d.id, { pos, cableAnchor, onDesk: false, inRack: true, rackId: rack.id, rackIndex: rackLabelIdx++, pulledOut })
  }

  let deskCursor = 0
  let phoneCursor = 0
  let printerCursor = 0
  let apCursor = 0
  let wrtCursor = 0
  let towerCursor = 0
  let ispCursor = 0
  let unplacedIdx = 0

  // Pass 2: Place every remaining device cleanly by category
  for (const d of doc.devices) {
    if (result.has(d.id)) continue

    // 2A. Auto-mount rackable devices into Rack #A1 FIRST, then Rack #A2
    if (isRackableDevice(d) && racks.length > 0 && !d.pos3d) {
      const uH = defaultUHeight(d)
      const pref = preferredUBand(d)
      let placed = false
      for (const rack of racks) {
        const candidates: number[] = []
        for (let delta = 0; delta <= 40; delta++) {
          const down = pref - delta
          const up = pref + delta
          if (down >= 2) candidates.push(down)
          if (delta > 0 && up + uH - 1 <= 41) candidates.push(up)
        }
        // Step by uH+1 to leave clean breathing room visually between units
        const fit = candidates.find(u => isFreeRange(rack.id, u, uH))
        if (fit !== undefined) {
          reserveRange(rack.id, fit, uH)
          // Reserve 1U breathing gap below if available (so front bezels stay crisp & separate)
          if (fit - 1 >= 1 && uH <= 2 && !occupiedU.get(rack.id)!.has(fit - 1)) reserveRange(rack.id, fit - 1, 1)
          const y = 0.08 + ((fit + (uH - 1) * 0.5) / 42) * 1.92
          const pulledOut = Boolean(d.category === 'server' && d.serverBom?.lidOpen)
          const pos: Vec3 = [rack.p[0], y, rack.p[2] + (pulledOut ? 0.36 : 0)]
          const cableAnchor: Vec3 = [rack.p[0] + (d.category === 'pdu' ? -0.28 : 0.31), y, rack.p[2] + 0.14]
          result.set(d.id, { pos, cableAnchor, onDesk: false, inRack: true, rackId: rack.id, rackIndex: rackLabelIdx++, pulledOut })
          placed = true
          break
        }
      }
      if (placed) continue
    }

    // 2B. Ceiling-mounted Enterprise Access Point (LAP-1142N)
    if (d.category === 'access-point') {
      const xs = [-1.0, 1.8, -3.5, 4.0]
      const ax = d.pos3d ? d.pos3d[0] : xs[apCursor % xs.length]
      const az = d.pos3d ? d.pos3d[2] : 2.15 + Math.floor(apCursor / xs.length) * 1.5
      apCursor++
      const pos: Vec3 = [ax, 2.94, az]
      result.set(d.id, { pos, cableAnchor: [ax, 3.01, az], onDesk: false, inRack: false, onCeiling: true, pulledOut: false })
      continue
    }

    // 2C. Standing Server-Tower on Data Center floor beside workbench
    if (d.modelId === 'Server-Tower') {
      const tx = d.pos3d ? d.pos3d[0] : 3.55 + towerCursor * 0.45
      const tz = d.pos3d ? d.pos3d[2] : -2.4
      towerCursor++
      result.set(d.id, { pos: [tx, 0, tz], cableAnchor: [tx, 0.42, tz - 0.28], onDesk: false, inRack: false, pulledOut: false })
      continue
    }

    // 2D. ISP Fiber Demarcation Box mounted high on Data Center back wall
    if (d.category === 'cloud-isp') {
      const ix = d.pos3d ? d.pos3d[0] : 0.5 + ispCursor * 1.3
      const iz = d.pos3d ? d.pos3d[2] : -4.82
      ispCursor++
      result.set(d.id, { pos: [ix, 2.25, iz], cableAnchor: [ix, 2.25, iz + 0.08], onDesk: false, inRack: false, pulledOut: false })
      continue
    }

    // 2E. Compact Desktop Wireless Router (WRT300N)
    if (d.category === 'wireless-router') {
      const desk = desks[wrtCursor % Math.max(1, desks.length)]
      const wx = d.pos3d ? d.pos3d[0] : (desk ? desk.p[0] + 0.45 : -0.6 + wrtCursor * 0.9)
      const wy = d.pos3d ? d.pos3d[1] : (desk ? desk.s[1] : 0.75)
      const wz = d.pos3d ? d.pos3d[2] : (desk ? desk.p[2] - 0.22 : 2.35)
      wrtCursor++
      result.set(d.id, { pos: [wx, wy, wz], cableAnchor: [wx, wy + 0.04, wz - 0.14], onDesk: true, inRack: false, pulledOut: false })
      continue
    }

    // 2F. Cisco IP Phone sitting neatly on the left edge of an office desk
    if (d.category === 'ip-phone') {
      const desk = desks[phoneCursor % Math.max(1, desks.length)]
      phoneCursor++
      const px = d.pos3d ? d.pos3d[0] : (desk ? desk.p[0] - 0.52 : -3.1)
      const py = d.pos3d ? d.pos3d[1] : (desk ? desk.s[1] : 0.75)
      const pz = d.pos3d ? d.pos3d[2] : (desk ? desk.p[2] - 0.08 : 2.52)
      result.set(d.id, { pos: [px, py, pz], cableAnchor: [px, py + 0.04, pz - 0.14], onDesk: true, inRack: false, pulledOut: false })
      continue
    }

    // 2G. Office Network Laser Printer on dedicated side credenza stand
    if (d.category === 'printer') {
      const px = d.pos3d ? d.pos3d[0] : 4.45
      const pz = d.pos3d ? d.pos3d[2] : 2.2 + printerCursor * 0.95
      printerCursor++
      result.set(d.id, { pos: [px, 0.62, pz], cableAnchor: [px, 0.72, pz - 0.24], onDesk: false, inRack: false, pulledOut: false })
      continue
    }

    // 2H. PC & Laptop — 1 per desk, auto-spawning extra second-row desks for 4th+ workstations
    if (d.category === 'pc' || d.category === 'laptop') {
      if (d.pos3d) {
        const p = d.pos3d
        result.set(d.id, {
          pos: [p[0], p[1] - 0.03, p[2]],
          cableAnchor: [p[0] + 0.4, p[1] + 0.16, p[2] - 0.22],
          onDesk: true,
          inRack: false,
          pulledOut: false,
        })
        continue
      }
      if (deskCursor < desks.length) {
        const desk = desks[deskCursor++]
        result.set(d.id, {
          pos: [desk.p[0] + 0.04, desk.s[1], desk.p[2]],
          cableAnchor: [desk.p[0] + 0.42, desk.s[1] + 0.18, desk.p[2] - 0.24],
          onDesk: true,
          inRack: false,
          pulledOut: false,
        })
      } else {
        const extraIdx = deskCursor - desks.length
        deskCursor++
        const colXs = [-2.6, 0.2, 3.0]
        const ex = colXs[extraIdx % colXs.length]
        const ez = 4.15 + Math.floor(extraIdx / colXs.length) * 1.45
        const extraDesk: ExtraDesk3D = { id: `extra-desk-${extraIdx}`, pos: [ex, 0, ez], size: [1.4, 0.75, 0.75] }
        result.set(d.id, {
          pos: [ex + 0.04, 0.75, ez],
          cableAnchor: [ex + 0.42, 0.93, ez - 0.24],
          onDesk: true,
          inRack: false,
          pulledOut: false,
          extraDeskNeeded: extraDesk,
        })
      }
      continue
    }

    // 2I. Fallback
    const fx = d.pos3d ? d.pos3d[0] : -0.5 + unplacedIdx * 0.9
    const fy = d.pos3d ? d.pos3d[1] : 0.85
    const fz = d.pos3d ? d.pos3d[2] : -1.0
    unplacedIdx++
    result.set(d.id, { pos: [fx, fy, fz], cableAnchor: [fx, fy + 0.08, fz - 0.2], onDesk: false, inRack: false, pulledOut: false })
  }

  return result
}

export function computeExtraDesks(worldMap: Map<string, MappedDevice3D>): ExtraDesk3D[] {
  const seen = new Set<string>()
  const out: ExtraDesk3D[] = []
  for (const m of worldMap.values()) {
    if (m.extraDeskNeeded && !seen.has(m.extraDeskNeeded.id)) {
      seen.add(m.extraDeskNeeded.id)
      out.push(m.extraDeskNeeded)
    }
  }
  return out
}

export function getPrinterStandPositions(doc: NetDoc, worldMap: Map<string, MappedDevice3D>): Vec3[] {
  const out: Vec3[] = []
  for (const d of doc.devices) {
    if (d.category !== 'printer') continue
    const m = worldMap.get(d.id)
    if (m) out.push([m.pos[0], 0, m.pos[2]])
  }
  return out
}
