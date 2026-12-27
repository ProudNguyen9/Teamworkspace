import { useEffect, useRef, useState } from 'react'

function caretOffset(root: HTMLElement): number | null {
  const sel = window.getSelection()
  if (!sel?.rangeCount) return null
  const range = sel.getRangeAt(0)
  if (!root.contains(range.startContainer)) return null
  const pre = range.cloneRange()
  pre.selectNodeContents(root)
  pre.setEnd(range.startContainer, range.startOffset)
  return pre.toString().length
}

function restoreCaret(root: HTMLElement, offset: number) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let remaining = offset
  let node = walker.nextNode() as Text | null
  while (node) {
    if (remaining <= node.data.length) {
      const range = document.createRange()
      range.setStart(node, remaining)
      range.collapse(true)
      const sel = window.getSelection()
      sel?.removeAllRanges()
      sel?.addRange(range)
      return
    }
    remaining -= node.data.length
    node = walker.nextNode() as Text | null
  }
}

// Rich text editor nội bộ của DNTU — contentEditable có toolbar tối thiểu, dùng cho Wiki và mô tả công việc.
export function RichTextEditor({ initialHtml, onSave, onCancel, minHeight = 180, saveLabel = 'Lưu', onLiveChange, remoteHtml, remoteVersion }: {
  initialHtml: string; onSave: (html: string) => void; onCancel: () => void; minHeight?: number; saveLabel?: string; onLiveChange?: (html: string) => void; remoteHtml?: string; remoteVersion?: number
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [linkUrl, setLinkUrl] = useState<string | null>(null)
  const savedRange = useRef<Range | null>(null)
  function openLinkInput() {
    const sel = window.getSelection()
    savedRange.current = sel?.rangeCount && ref.current?.contains(sel.anchorNode) ? sel.getRangeAt(0).cloneRange() : null
    setLinkUrl('')
  }
  function applyLink() {
    const url = (linkUrl ?? '').trim()
    setLinkUrl(null)
    if (!/^(https?:\/\/|mailto:|\/)/i.test(url)) return
    ref.current?.focus()
    if (savedRange.current) { const sel = window.getSelection(); sel?.removeAllRanges(); sel?.addRange(savedRange.current) }
    document.execCommand('createLink', false, url)
    onLiveChange?.(ref.current?.innerHTML ?? '')
  }
  useEffect(() => {
    if (ref.current) {
      ref.current.innerHTML = initialHtml || '<p><br></p>'
      ref.current.focus()
    }
  }, [initialHtml])

  useEffect(() => {
    if (remoteVersion === undefined || remoteHtml === undefined || !ref.current) return
    const offset = caretOffset(ref.current)
    ref.current.innerHTML = remoteHtml || '<p><br></p>'
    if (offset !== null) restoreCaret(ref.current, offset)
  }, [remoteVersion]) // eslint-disable-line react-hooks/exhaustive-deps

  function exec(command: string, value?: string) {
    ref.current?.focus()
    document.execCommand(command, false, value)
  }

  const tools: { label: string; title: string; run: () => void }[] = [
    { label: 'B', title: 'Đậm', run: () => exec('bold') },
    { label: 'I', title: 'Nghiêng', run: () => exec('italic') },
    { label: 'U', title: 'Gạch chân', run: () => exec('underline') },
    { label: 'H2', title: 'Tiêu đề', run: () => exec('formatBlock', 'h2') },
    { label: 'H3', title: 'Tiêu đề nhỏ', run: () => exec('formatBlock', 'h3') },
    { label: '• List', title: 'Danh sách chấm', run: () => exec('insertUnorderedList') },
    { label: '1. List', title: 'Danh sách số', run: () => exec('insertOrderedList') },
    { label: 'Link', title: 'Chèn liên kết', run: openLinkInput },
    { label: 'Clear', title: 'Bỏ định dạng', run: () => exec('removeFormat') },
  ]

  return (
    <div className="rounded-xl border border-app bg-surface">
      <div className="flex flex-wrap gap-1 border-b border-app p-1.5">
        {tools.map(t => (
          <button type="button" key={t.label} title={t.title} onMouseDown={e => e.preventDefault()} onClick={t.run}
            className="rounded-md px-2 py-1 text-[11px] font-semibold text-2 hover:bg-ink-100 hover:text-1 dark:hover:bg-ink-800">
            {t.label}
          </button>
        ))}
      </div>
      {linkUrl !== null && (
        <div className="flex items-center gap-2 border-b border-app p-1.5">
          <input className="input input-sm flex-1" autoFocus aria-label="URL liên kết" placeholder="https://…" value={linkUrl}
            onChange={e => setLinkUrl(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); applyLink() } else if (e.key === 'Escape') { e.stopPropagation(); setLinkUrl(null) } }} />
          <button type="button" className="btn btn-primary btn-sm" onClick={applyLink}>Chèn</button>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setLinkUrl(null)}>Hủy</button>
        </div>
      )}
      <div ref={ref} contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label="Nội dung văn bản"
        className="rich-text no-focus-ring px-4 py-3 text-[14px] leading-relaxed text-1 outline-none" style={{ minHeight }}
        onInput={() => onLiveChange?.(ref.current?.innerHTML ?? '')} />
      <div className="flex justify-end gap-2 border-t border-app p-2">
        <button type="button" className="btn btn-outline btn-sm" onClick={onCancel}>Hủy</button>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => onSave(ref.current?.innerHTML ?? '')}>{saveLabel}</button>
      </div>
    </div>
  )
}
