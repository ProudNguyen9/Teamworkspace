import { useEffect, useRef, useState } from 'react'
import Quill from 'quill'
import * as Y from 'yjs'
import { QuillBinding } from 'y-quill'
import 'quill/dist/quill.snow.css'
import { ApiError } from '../lib/api'
import { tw } from '../api'
import { requestPageSync, sendPageCursor, sendPageSync, sendPageUpdate, subscribeRealtime } from '../lib/realtime'
import { cx } from './ui'
import { registerEditor } from '../features/assistant/agent/registry'

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  return btoa(binary)
}

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

type SaveState = 'idle' | 'dirty' | 'saving' | 'saved' | 'syncing' | 'error'

// Editor collaborative của Wiki: Quill là surface, Yjs là CRDT document, SignalR chỉ relay binary updates.
export function CollaborativePageEditor({ slug, pid, page, onDone }: {
  slug: string
  pid: string
  page: { id: string; title: string; contentHtml: string; collabState?: string | null; collabRevision?: number | null; isLocked?: boolean }
  onDone: () => void
}) {
  const hostRef = useRef<HTMLDivElement>(null)
  const quillRef = useRef<Quill | null>(null)
  const docRef = useRef<Y.Doc | null>(null)
  const revisionRef = useRef(page.collabRevision ?? 0)
  const saveTimer = useRef<number | null>(null)
  const savingRef = useRef(false)
  const retryRef = useRef(0)
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [canonicalPage, setCanonicalPage] = useState(page)
  const [bootKey, setBootKey] = useState(0)

  async function persist(createVersion: boolean = false): Promise<void> {
    const doc = docRef.current
    const quill = quillRef.current
    if (!doc || !quill || savingRef.current) return
    savingRef.current = true
    setSaveState('saving')
    try {
      const state = bytesToBase64(Y.encodeStateAsUpdate(doc))
      const res = await tw.putApiV1WorkspacesSlugProjectsPidPagesPgidCollabState(slug, pid, page.id, {
        collabState: state,
        baseRevision: revisionRef.current,
        contentHtml: quill.root.innerHTML,
        createVersion,
      }) as { revision: number }
      revisionRef.current = res.revision
      retryRef.current = 0
      setSaveState('saved')
    } catch (err) {
      if (err instanceof ApiError && err.status === 409 && retryRef.current < 5) {
        retryRef.current += 1
        setSaveState('syncing')
        try {
          const fresh = await tw.getApiV1WorkspacesSlugProjectsPidPagesPgid(slug, pid, page.id)
          if (fresh.collabState) Y.applyUpdate(doc, base64ToBytes(fresh.collabState), 'remote')
          revisionRef.current = fresh.collabRevision ?? revisionRef.current
        } finally {
          savingRef.current = false
          window.setTimeout((): void => { void persist(createVersion) }, 120 + retryRef.current * 180)
        }
        return
      }
      setSaveState('error')
    } finally {
      savingRef.current = false
    }
  }

  function schedulePersist() {
    setSaveState('dirty')
    if (saveTimer.current) window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout((): void => { void persist(false) }, 1100)
  }

  useEffect(() => {
    if (!hostRef.current) return
    const host = hostRef.current
    const editorEl = document.createElement('div')
    host.appendChild(editorEl)

    const quill = new Quill(editorEl, {
      theme: 'snow',
      placeholder: 'Viết tài liệu, quy ước hoặc biên bản họp…',
      modules: {
        toolbar: [
          [{ header: [false, 1, 2, 3] }, { size: ['small', false, 'large', 'huge'] }],
          ['bold', 'italic', 'underline', 'strike'],
          [{ color: [] }, { background: [] }],
          [{ align: [] }],
          [{ list: 'ordered' }, { list: 'bullet' }, { list: 'check' }, { indent: '-1' }, { indent: '+1' }],
          ['blockquote', 'code-block', 'link'],
          [{ script: 'sub' }, { script: 'super' }],
          ['clean'],
        ],
        history: { userOnly: true },
      },
    })
    quillRef.current = quill
    const unregisterAgentEditor = registerEditor(host, {
      kind: 'trình soạn thảo wiki',
      label: () => page.title || 'Trang wiki',
      getText: () => quill.getText(),
      writable: () => quill.isEnabled(),
      hint: 'cộng tác realtime — nhập bằng ui_type',
      setText: (text, { clearFirst }) => {
        // source 'user' để y-quill phát thay đổi cho người đang cùng sửa và Ctrl+Z hoàn tác được
        if (clearFirst && quill.getLength() > 1) quill.deleteText(0, quill.getLength() - 1, 'user')
        quill.insertText(Math.max(0, quill.getLength() - 1), text, 'user')
        quill.setSelection(quill.getLength() - 1, 0, 'silent')
      },
    })

    const doc = new Y.Doc()
    docRef.current = doc
    revisionRef.current = canonicalPage.collabRevision ?? 0
    if (canonicalPage.collabState) {
      try { Y.applyUpdate(doc, base64ToBytes(canonicalPage.collabState), 'remote') } catch { /* state lỗi thì fallback HTML */ }
    }
    const ytext = doc.getText('quill')
    if (!canonicalPage.collabState && ytext.length === 0 && canonicalPage.contentHtml) {
      const delta = quill.clipboard.convert({ html: canonicalPage.contentHtml })
      doc.transact(() => ytext.applyDelta(delta.ops), 'seed')
    }
    const binding = new QuillBinding(ytext, quill)
    // Legacy HTML cần một canonical CRDT state trước khi cho gõ; nếu không hai client cùng mở page cũ
    // có thể seed hai bản copy giống nhau thành hai CRDT operations khác nhau và bị duplicate.
    const needsBootstrap = !canonicalPage.collabState && ytext.length > 0
    let collaborationReady = !needsBootstrap
    let cancelled = false
    if (needsBootstrap) {
      quill.enable(false)
      setSaveState('syncing')
    }

    const updateHandler = (update: Uint8Array, origin: unknown) => {
      if (!collaborationReady || origin === 'remote' || origin === 'seed') return
      void sendPageUpdate(page.id, bytesToBase64(update))
      schedulePersist()
    }
    doc.on('update', updateHandler)

    // ----- con trỏ & vùng chọn của người khác (kiểu Google Docs) -----
    const layer = document.createElement('div')
    layer.className = 'collab-cursors'
    quill.container.appendChild(layer)
    const remotes = new Map<string, { name: string; color: string; anchor: Y.RelativePosition; head: Y.RelativePosition }>()
    const toIndex = (rel: Y.RelativePosition): number | null => {
      const a = Y.createAbsolutePositionFromRelativePosition(rel, doc)
      return a && a.type === ytext ? a.index : null
    }
    let renderQueued = false
    const renderCursors = () => {
      renderQueued = false
      layer.replaceChildren()
      const max = quill.getLength() - 1
      remotes.forEach(c => {
        const ai = toIndex(c.anchor), hi = toIndex(c.head)
        if (ai == null || hi == null) return
        const head = Math.min(hi, max)
        const from = Math.min(ai, hi), to = Math.min(Math.max(ai, hi), max)
        if (to > from) {
          for (const line of quill.getLines(from, to - from)) {
            const start = quill.getIndex(line)
            const s = Math.max(from, start), e = Math.min(to, start + line.length() - 1)
            if (e <= s) continue
            const b = quill.getBounds(s, e - s)
            if (!b) continue
            const el = document.createElement('div')
            el.className = 'collab-sel'
            el.style.cssText = `left:${b.left}px;top:${b.top}px;width:${b.width}px;height:${b.height}px;background:${c.color}`
            layer.appendChild(el)
          }
        }
        const b = quill.getBounds(head, 0)
        if (!b) return
        const caret = document.createElement('div')
        caret.className = 'collab-caret'
        caret.style.cssText = `left:${b.left}px;top:${b.top}px;height:${b.height}px;background:${c.color}`
        const flag = document.createElement('span')
        flag.className = 'collab-flag'
        flag.style.background = c.color
        flag.textContent = c.name
        if (b.left > quill.container.clientWidth - 160) { flag.style.left = 'auto'; flag.style.right = '-1px'; flag.style.borderRadius = '3px 3px 0 3px' }
        caret.appendChild(flag)
        layer.appendChild(caret)
      })
    }
    const scheduleRender = () => { if (!renderQueued) { renderQueued = true; requestAnimationFrame(renderCursors) } }

    let cursorTimer: number | undefined
    const pushCursor = () => {
      window.clearTimeout(cursorTimer)
      cursorTimer = window.setTimeout(() => {
        if (!collaborationReady || cancelled) return
        const range = quill.hasFocus() ? quill.getSelection() : null
        if (!range) { void sendPageCursor(page.id, null, null); return }
        const rel = (i: number) => JSON.stringify(Y.relativePositionToJSON(Y.createRelativePositionFromTypeIndex(ytext, i)))
        void sendPageCursor(page.id, rel(range.index), rel(range.index + range.length))
      }, 60)
    }
    quill.on('selection-change', pushCursor)
    quill.on('text-change', () => { pushCursor(); scheduleRender() })
    window.addEventListener('resize', scheduleRender)

    const unsubscribe = subscribeRealtime((kind, payload) => {
      if (payload?.pageId === page.id) {
        if (kind === 'page-cursor') {
          if (!payload.anchor || !payload.head) remotes.delete(payload.userId)
          else {
            try {
              remotes.set(payload.userId, { name: payload.displayName, color: payload.color, anchor: Y.createRelativePositionFromJSON(JSON.parse(payload.anchor)), head: Y.createRelativePositionFromJSON(JSON.parse(payload.head)) })
            } catch { /* bỏ cursor malformed */ }
          }
          scheduleRender()
        } else if (kind === 'page-presence') {
          const ids = new Set<string>((payload.users ?? []).map((u: { userId: string }) => u.userId))
          let changed = false
          remotes.forEach((_, id) => { if (!ids.has(id)) { remotes.delete(id); changed = true } })
          if (changed) scheduleRender()
          pushCursor()
        }
      }
      if (!collaborationReady || payload?.pageId !== page.id) return
      if ((kind === 'page-update' || kind === 'page-sync-response') && typeof payload.update === 'string') {
        try {
          Y.applyUpdate(doc, base64ToBytes(payload.update), 'remote')
          schedulePersist()
          scheduleRender()
        } catch { /* bỏ update malformed */ }
      } else if (kind === 'page-sync-request' && typeof payload.stateVector === 'string') {
        try {
          const diff = Y.encodeStateAsUpdate(doc, base64ToBytes(payload.stateVector))
          if (diff.length > 2) void sendPageSync(page.id, bytesToBase64(diff))
        } catch { /* bỏ state vector malformed */ }
      }
    })

    async function requestSyncNow() {
      if (collaborationReady && !cancelled) await requestPageSync(page.id, bytesToBase64(Y.encodeStateVector(doc)))
    }

    async function bootstrapLegacyState(attempt = 0): Promise<void> {
      if (!needsBootstrap) return
      try {
        const res = await tw.putApiV1WorkspacesSlugProjectsPidPagesPgidCollabState(slug, pid, page.id, {
          collabState: bytesToBase64(Y.encodeStateAsUpdate(doc)),
          baseRevision: revisionRef.current,
          contentHtml: quill.root.innerHTML,
          createVersion: false,
        }) as { revision: number }
        if (cancelled) return
        revisionRef.current = res.revision
        collaborationReady = true
        quill.enable(true)
        setSaveState('saved')
        void requestSyncNow()
      } catch (err) {
        if (cancelled) return
        if (err instanceof ApiError && err.status === 409) {
          try {
            const fresh = await tw.getApiV1WorkspacesSlugProjectsPidPagesPgid(slug, pid, page.id)
            if (fresh.collabState) {
              setCanonicalPage(prev => ({ ...prev, contentHtml: fresh.contentHtml ?? prev.contentHtml, collabState: fresh.collabState, collabRevision: fresh.collabRevision }))
              setBootKey(v => v + 1)
              return
            }
          } catch { /* rơi xuống retry */ }
        }
        if (attempt < 3) window.setTimeout((): void => { void bootstrapLegacyState(attempt + 1) }, 700 + attempt * 500)
        else {
          collaborationReady = true
          quill.enable(true)
          setSaveState('error')
        }
      }
    }
    if (needsBootstrap) void bootstrapLegacyState()

    // Retry vì JoinPage của presence có thể hoàn tất sau khi editor mount.
    const syncTimers = [500, 1400, 2800].map(delay => window.setTimeout(() => {
      void requestSyncNow()
    }, delay))

    return () => {
      cancelled = true
      unregisterAgentEditor()
      window.clearTimeout(cursorTimer)
      window.removeEventListener('resize', scheduleRender)
      void sendPageCursor(page.id, null, null)
      syncTimers.forEach(t => window.clearTimeout(t))
      unsubscribe()
      doc.off('update', updateHandler)
      binding.destroy()
      doc.destroy()
      host.innerHTML = ''
      quillRef.current = null
      docRef.current = null
    }
  }, [page.id, bootKey]) // eslint-disable-line react-hooks/exhaustive-deps

  async function flushSave(createVersion = false) {
    if (saveTimer.current) window.clearTimeout(saveTimer.current)
    for (let i = 0; i < 20 && savingRef.current; i++) await new Promise(r => setTimeout(r, 100))
    await persist(createVersion)
  }

  const label = {
    idle: 'Sẵn sàng', dirty: 'Chưa lưu', saving: 'Đang lưu…', saved: 'Đã lưu tự động', syncing: 'Đang hợp nhất đồng bộ…', error: 'Chưa lưu được — sẽ thử lại khi thao tác tiếp',
  }[saveState]

  return (
    <div className="collab-editor">
      <div ref={hostRef} className="collab-editor-host" />
      <div className="collab-editor-bar flex flex-wrap items-center gap-2 px-3 py-1.5">
        <span className={cx('text-[11px] font-medium', saveState === 'error' ? 'text-dntu-600' : saveState === 'saved' ? 'text-mint-600' : 'text-3')}>{label}</span>
        <span className="ml-auto flex items-center gap-2">
          <button type="button" className="btn btn-outline btn-sm" onClick={async () => { await flushSave(true); }}>Lưu phiên bản</button>
          <button type="button" className="btn btn-primary btn-sm" onClick={async () => { await flushSave(false); onDone() }}>Hoàn tất</button>
        </span>
      </div>
    </div>
  )
}
