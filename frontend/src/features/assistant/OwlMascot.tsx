import { useEffect, useRef, useState } from 'react'
import { cx } from '../../components/ui'
import type { MascotMood } from './assistant.types'

export type AiAvatarSkin = 'CLASSIC_OWL' | 'CYBER_OWL' | 'MINIMAL_ORB'

export type SpriteClipKey =
  | 'idle'
  | 'greet'
  | 'browser_control'
  | 'reading'
  | 'listening'
  | 'thinking'
  | 'searching'
  | 'speaking'
  | 'laughing'
  | 'celebrating'
  | 'sad'
  | 'sleeping'
  | 'refusal'

interface ClipMeta {
  frames: number
  fps: number
  loop: boolean
  next?: SpriteClipKey
}

const FRAME_SIZE = 384

const CLIP_DEFS: Record<SpriteClipKey, ClipMeta> = {
  idle: { frames: 16, fps: 12, loop: true },
  greet: { frames: 12, fps: 15, loop: false, next: 'idle' },
  browser_control: { frames: 14, fps: 16, loop: true },
  reading: { frames: 14, fps: 13, loop: true },
  listening: { frames: 10, fps: 12, loop: true },
  thinking: { frames: 16, fps: 14, loop: true },
  searching: { frames: 16, fps: 15, loop: true },
  speaking: { frames: 14, fps: 16, loop: true },
  laughing: { frames: 14, fps: 16, loop: false, next: 'idle' },
  celebrating: { frames: 14, fps: 16, loop: false, next: 'idle' },
  sad: { frames: 14, fps: 10, loop: true },
  sleeping: { frames: 12, fps: 8, loop: true },
  refusal: { frames: 10, fps: 14, loop: false, next: 'idle' },
}

function normalizeSkin(raw?: string | null): AiAvatarSkin {
  if (raw === 'CYBER_OWL') return 'CYBER_OWL'
  if (raw === 'MINIMAL_ORB') return 'MINIMAL_ORB'
  return 'CLASSIC_OWL'
}

export function moodToSpriteClip(mood?: string | null): SpriteClipKey {
  switch (mood) {
    case 'nudge_peek':
    case 'greet':
      return 'greet'
    case 'browser_control':
    case 'flying_guide':
    case 'flying':
      return 'browser_control'
    case 'reading_message':
    case 'reading':
      return 'reading'
    case 'listening_typing':
    case 'listening_voice':
    case 'listening':
      return 'listening'
    case 'thinking':
      return 'thinking'
    case 'searching':
      return 'searching'
    case 'speaking':
      return 'speaking'
    case 'laughing':
      return 'laughing'
    case 'happy':
    case 'celebrating':
      return 'celebrating'
    case 'sad':
      return 'sad'
    case 'warning':
    case 'guardrail_refusal':
    case 'refusal':
      return 'refusal'
    case 'sleeping_dnd':
    case 'sleeping':
      return 'sleeping'
    default:
      return 'idle'
  }
}

function getClipSrc(skin: AiAvatarSkin, clip: SpriteClipKey): string {
  const prefix = skin === 'CYBER_OWL' ? 'cyber' : 'owl'
  return `/assets/ai-mascot/sprites/${prefix}-${clip}.webp?v=5`
}

const decodedSheets = new Map<string, HTMLImageElement>()
const inflightSheets = new Map<string, Promise<HTMLImageElement | null>>()
const preloadedSkins = new Set<string>()
const preloadedActiveChatSkins = new Set<string>()

function loadSpriteSheet(src: string): Promise<HTMLImageElement | null> {
  const cached = decodedSheets.get(src)
  if (cached) return Promise.resolve(cached)

  const pending = inflightSheets.get(src)
  if (pending) return pending

  if (typeof window === 'undefined') return Promise.resolve(null)

  const promise = new Promise<HTMLImageElement | null>(resolve => {
    const img = new window.Image()
    img.decoding = 'async'
    img.onload = () => {
      decodedSheets.set(src, img)
      inflightSheets.delete(src)
      resolve(img)
    }
    img.onerror = () => {
      inflightSheets.delete(src)
      resolve(null)
    }
    img.src = src
  })

  inflightSheets.set(src, promise)
  return promise
}

function preloadCoreClips(skin: AiAvatarSkin) {
  if (skin === 'MINIMAL_ORB' || preloadedSkins.has(skin)) return
  preloadedSkins.add(skin)
  void loadSpriteSheet(getClipSrc(skin, 'idle'))
}

export function preloadActiveChatClips(rawSkin?: string | null) {
  const skin = normalizeSkin(rawSkin)
  if (skin === 'MINIMAL_ORB' || preloadedActiveChatSkins.has(skin)) return
  preloadedActiveChatSkins.add(skin)
  ;(['reading', 'listening', 'thinking', 'speaking'] as SpriteClipKey[]).forEach(clip => {
    void loadSpriteSheet(getClipSrc(skin, clip))
  })
}

function renderMinimalOrbFrame(
  ctx: CanvasRenderingContext2D,
  size: number,
  tSec: number,
  clip: SpriteClipKey,
) {
  ctx.clearRect(0, 0, size, size)
  const cx = size / 2
  const cy = size / 2
  const baseR = size * 0.28
  const energy =
    clip === 'speaking' || clip === 'celebrating'
      ? 1 + Math.sin(tSec * 7.5) * 0.06
      : clip === 'thinking' || clip === 'searching'
        ? 1 + Math.sin(tSec * 4.2) * 0.05
        : clip === 'sleeping'
          ? 0.92 + Math.sin(tSec * 1.4) * 0.03
          : 1 + Math.sin(tSec * 2.4) * 0.04

  const r = baseR * energy

  const aura = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, size * 0.46)
  if (clip === 'searching') {
    aura.addColorStop(0, 'rgba(245, 158, 11, 0.35)')
    aura.addColorStop(1, 'rgba(245, 158, 11, 0)')
  } else {
    aura.addColorStop(0, 'rgba(171, 31, 36, 0.32)')
    aura.addColorStop(1, 'rgba(171, 31, 36, 0)')
  }
  ctx.fillStyle = aura
  ctx.beginPath()
  ctx.arc(cx, cy, size * 0.46, 0, Math.PI * 2)
  ctx.fill()

  const orbitSpeed = clip === 'thinking' || clip === 'searching' ? 2.8 : 0.9
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(tSec * orbitSpeed)
  ctx.strokeStyle = clip === 'sleeping' ? 'rgba(148,163,184,0.45)' : 'rgba(171,31,36,0.55)'
  ctx.lineWidth = Math.max(1.5, size * 0.035)
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(0, 0, size * 0.39, 0, Math.PI * 1.15)
  ctx.stroke()
  ctx.rotate(Math.PI)
  ctx.strokeStyle = clip === 'searching' ? 'rgba(245,158,11,0.7)' : 'rgba(225,29,72,0.35)'
  ctx.beginPath()
  ctx.arc(0, 0, size * 0.39, 0, Math.PI * 0.65)
  ctx.stroke()
  ctx.restore()

  const core = ctx.createRadialGradient(cx - r * 0.28, cy - r * 0.28, r * 0.1, cx, cy, r)
  core.addColorStop(0, '#FDA4AF')
  core.addColorStop(0.55, '#AB1F24')
  core.addColorStop(1, '#6E1115')
  ctx.fillStyle = core
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = 'rgba(255,255,255,0.65)'
  ctx.beginPath()
  ctx.ellipse(cx - r * 0.32, cy - r * 0.32, r * 0.22, r * 0.14, -Math.PI / 4, 0, Math.PI * 2)
  ctx.fill()
}

interface Props {
  mood?: MascotMood | string | null
  skin?: string | null
  size?: number
  trackCursor?: boolean
  triggerGreetOnHover?: boolean
  className?: string
}

/**
 * Linh vật Cú Trí Tuệ DNTU dùng đúng bộ Sprite Sheet 2D WebP đồng bộ từ SkillBridge.
 */
export function OwlMascot({
  mood = 'idle',
  skin: rawSkin = 'CLASSIC_OWL',
  size = 44,
  trackCursor = true,
  triggerGreetOnHover = false,
  className = '',
}: Props) {
  const skin = normalizeSkin(rawSkin)
  const [hoverGreetNonce, setHoverGreetNonce] = useState(0)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rectCacheRef = useRef({ cx: 0, cy: 0, dirty: true })

  const stateRef = useRef({
    targetClip: moodToSpriteClip(mood),
    activeClip: moodToSpriteClip(mood),
    frameIndex: 0,
    frameAccumulatorMs: 0,
    totalSec: 0,
    skin,
    size,
    trackCursor,
    inView: true,
    reducedMotion: false,
    hasPointer: false,
    pointerClientX: 0,
    pointerClientY: 0,
    pointerDx: 0,
    pointerDy: 0,
    smoothDx: 0,
    smoothDy: 0,
  })

  useEffect(() => {
    preloadCoreClips(skin)
  }, [skin])

  useEffect(() => {
    const nextClip = moodToSpriteClip(mood)
    const st = stateRef.current
    st.skin = skin
    st.size = size
    st.trackCursor = trackCursor

    if (st.targetClip !== nextClip) {
      st.targetClip = nextClip
      st.activeClip = nextClip
      st.frameIndex = 0
      st.frameAccumulatorMs = 0
    }

    if (skin !== 'MINIMAL_ORB') {
      void loadSpriteSheet(getClipSrc(skin, nextClip))
      if (!CLIP_DEFS[nextClip].loop) {
        void loadSpriteSheet(getClipSrc(skin, 'idle'))
      }
    }
  }, [mood, skin, size, trackCursor])

  useEffect(() => {
    if (hoverGreetNonce <= 0) return
    const st = stateRef.current
    if (st.activeClip === 'idle' || st.activeClip === 'greet') {
      st.activeClip = 'greet'
      st.frameIndex = 0
      st.frameAccumulatorMs = 0
      if (st.skin !== 'MINIMAL_ORB') {
        void loadSpriteSheet(getClipSrc(st.skin, 'greet'))
      }
    }
  }, [hoverGreetNonce])

  useEffect(() => {
    if (!trackCursor || typeof window === 'undefined') {
      stateRef.current.hasPointer = false
      stateRef.current.pointerDx = 0
      stateRef.current.pointerDy = 0
      return
    }
    const markRectDirty = () => { rectCacheRef.current.dirty = true }
    const onMove = (e: PointerEvent) => {
      stateRef.current.pointerClientX = e.clientX
      stateRef.current.pointerClientY = e.clientY
      stateRef.current.hasPointer = true
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('resize', markRectDirty, { passive: true })
    window.addEventListener('scroll', markRectDirty, { passive: true, capture: true })
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('resize', markRectDirty)
      window.removeEventListener('scroll', markRectDirty, { capture: true })
    }
  }, [trackCursor])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || typeof window === 'undefined') return

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    stateRef.current.reducedMotion = mq.matches
    const onMqChange = (ev: MediaQueryListEvent) => { stateRef.current.reducedMotion = ev.matches }
    mq.addEventListener('change', onMqChange)

    let observer: IntersectionObserver | null = null
    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(
        entries => { stateRef.current.inView = entries[0]?.isIntersecting ?? true },
        { threshold: 0.01 },
      )
      observer.observe(canvas)
    }

    let rafId = 0
    let lastTs = performance.now()
    let lastPaintedKey = ''

    const drawFrame = (now: number) => {
      rafId = window.requestAnimationFrame(drawFrame)
      const dtMs = Math.min(80, Math.max(0, now - lastTs))
      lastTs = now

      const st = stateRef.current
      if (!st.inView || document.hidden) return

      const isStaticFrame = st.reducedMotion
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const pixelW = Math.max(1, Math.round(st.size * dpr))
      const pixelH = Math.max(1, Math.round(st.size * dpr))
      if (canvas.width !== pixelW || canvas.height !== pixelH) {
        canvas.width = pixelW
        canvas.height = pixelH
        rectCacheRef.current.dirty = true
        lastPaintedKey = ''
      }

      if (!isStaticFrame) {
        st.totalSec += dtMs / 1000
        const clipMeta = CLIP_DEFS[st.activeClip]
        const stepMs = 1000 / clipMeta.fps
        st.frameAccumulatorMs += dtMs
        while (st.frameAccumulatorMs >= stepMs) {
          st.frameAccumulatorMs -= stepMs
          if (st.frameIndex + 1 < clipMeta.frames) {
            st.frameIndex += 1
          } else if (clipMeta.loop) {
            st.frameIndex = 0
          } else {
            st.activeClip = clipMeta.next ?? 'idle'
            st.frameIndex = 0
          }
        }
      } else {
        st.frameIndex = 0
      }

      if (st.skin === 'MINIMAL_ORB') {
        const staticOrbKey = `${st.skin}:${st.activeClip}:${pixelW}`
        if (isStaticFrame && lastPaintedKey === staticOrbKey) return
        const ctx = canvas.getContext('2d')
        if (!ctx) return
        ctx.save()
        ctx.scale(dpr, dpr)
        renderMinimalOrbFrame(ctx, st.size, isStaticFrame ? 0 : st.totalSec, st.activeClip)
        ctx.restore()
        if (isStaticFrame) lastPaintedKey = staticOrbKey
        return
      }

      const src = getClipSrc(st.skin, st.activeClip)
      const img = decodedSheets.get(src) ?? decodedSheets.get(getClipSrc(st.skin, 'idle'))
      if (!img) {
        void loadSpriteSheet(src)
        return
      }

      const activeMeta = CLIP_DEFS[st.activeClip]
      const maxFrames = Math.max(1, Math.floor(img.naturalWidth / FRAME_SIZE) || activeMeta.frames)
      const safeFrame = Math.min(st.frameIndex, maxFrames - 1)

      const allowCursor =
        st.trackCursor &&
        !st.reducedMotion &&
        st.activeClip !== 'sleeping' &&
        st.activeClip !== 'browser_control'
      if (allowCursor && st.hasPointer) {
        if (rectCacheRef.current.dirty) {
          const rect = canvas.getBoundingClientRect()
          rectCacheRef.current = { cx: rect.left + rect.width / 2, cy: rect.top + rect.height / 2, dirty: false }
        }
        st.pointerDx = Math.max(-1, Math.min(1, (st.pointerClientX - rectCacheRef.current.cx) / 360))
        st.pointerDy = Math.max(-1, Math.min(1, (st.pointerClientY - rectCacheRef.current.cy) / 360))
      }

      const lerp = 1 - Math.exp(-dtMs / 120)
      st.smoothDx += ((allowCursor ? st.pointerDx : 0) - st.smoothDx) * lerp
      st.smoothDy += ((allowCursor ? st.pointerDy : 0) - st.smoothDy) * lerp

      const paintKey = `${st.skin}:${st.activeClip}:${safeFrame}:${pixelW}:${Math.round(st.smoothDx * 32)}:${Math.round(st.smoothDy * 32)}`
      if (paintKey === lastPaintedKey) return

      const ctx = canvas.getContext('2d')
      if (!ctx) return

      lastPaintedKey = paintKey
      ctx.save()
      ctx.scale(dpr, dpr)
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'medium'
      ctx.clearRect(0, 0, st.size, st.size)
      ctx.translate(st.size / 2 + st.smoothDx * 2.0, st.size / 2 + st.smoothDy * 1.4)
      ctx.drawImage(
        img,
        safeFrame * FRAME_SIZE,
        0,
        FRAME_SIZE,
        FRAME_SIZE,
        -st.size / 2,
        -st.size / 2,
        st.size,
        st.size,
      )
      ctx.restore()
    }

    rafId = window.requestAnimationFrame(drawFrame)
    return () => {
      window.cancelAnimationFrame(rafId)
      mq.removeEventListener('change', onMqChange)
      observer?.disconnect()
    }
  }, [])

  return (
    <span
      className={cx('inline-flex shrink-0 items-center justify-center select-none', className)}
      style={{ width: size, height: size }}
      aria-label="Cú Trí Tuệ"
      onPointerEnter={triggerGreetOnHover ? () => setHoverGreetNonce(n => n + 1) : undefined}
    >
      <canvas
        ref={canvasRef}
        width={size}
        height={size}
        style={{ width: size, height: size }}
        aria-hidden="true"
        className="pointer-events-none block shrink-0 select-none"
      />
    </span>
  )
}
