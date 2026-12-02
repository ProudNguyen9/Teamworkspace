import { useEffect, useRef, useState } from 'react'
import Quill from 'quill'
import * as Y from 'yjs'
import { QuillBinding } from 'y-quill'
import 'quill/dist/quill.snow.css'
import { ApiError } from '../lib/api'
import { tw } from '../api'
import { requestPageSync, sendPageSync, sendPageUpdate, subscribeRealtime } from '../lib/realtime'
import { cx } from './ui'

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
          [{ header: [false, 2, 3] }],
          ['bold', 'italic', 'underline', 'strike'],
          [{ list: 'ordered' }, { list: 'bullet' }],
          ['blockquote', 'code-block', 'link'],
          ['clean'],
        ],
        history: { userOnly: true },
      },
    })
    quillRef.current = quill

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

    const unsubscribe = subscribeRealtime((kind, payload) => {
      if (!collaborationReady || payload?.pageId !== page.id) return
      if ((kind === 'page-update' || kind === 'page-sync-response') && typeof payload.update === 'string') {
        try {
          Y.applyUpdate(doc, base64ToBytes(payload.update), 'remote')
          schedulePersist()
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
    <div className="collab-editor rounded-xl border border-app bg-surface">
      <div ref={hostRef} className="collab-editor-host" />
      <div className="flex flex-wrap items-center gap-2 border-t border-app px-3 py-2">
        <span className={cx('text-[11px] font-medium', saveState === 'error' ? 'text-dntu-600' : saveState === 'saved' ? 'text-mint-600' : 'text-3')}>{label}</span>
        <span className="ml-auto flex items-center gap-2">
          <button type="button" className="btn btn-outline btn-sm" onClick={async () => { await flushSave(true); }}>Lưu phiên bản</button>
          <button type="button" className="btn btn-primary btn-sm" onClick={async () => { await flushSave(false); onDone() }}>Hoàn tất</button>
        </span>
      </div>
    </div>
  )
}
