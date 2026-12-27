import type { ReactNode } from 'react'

// Trình hiển thị markdown tối giản cho câu trả lời của Cú: đậm, nghiêng, code, liên kết, danh sách, tiêu đề, khối code.
// Dựng thẳng thành React node (không dùng innerHTML) nên văn bản từ model không thể chèn HTML.

function inline(text: string, keyPrefix: string): ReactNode[] {
  const out: ReactNode[] = []
  const re = /(\*\*([^*]+)\*\*|`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]*)\)|(?<![*\w])[*_]([^*_\n]+)[*_](?![*\w]))/g
  let last = 0
  let m: RegExpExecArray | null
  let i = 0
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const key = `${keyPrefix}-${i++}`
    if (m[2] !== undefined) out.push(<strong key={key} className="font-semibold">{m[2]}</strong>)
    else if (m[3] !== undefined) out.push(<code key={key} className="rounded bg-ink-100 px-1 py-px font-mono text-[0.92em] dark:bg-ink-800">{m[3]}</code>)
    else if (m[4] !== undefined) {
      const external = /^https?:/i.test(m[5])
      out.push(<a key={key} href={m[5]} className="text-dntu-600 underline underline-offset-2" {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}>{m[4]}</a>)
    } else if (m[6] !== undefined) out.push(<em key={key}>{m[6]}</em>)
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

export function MarkdownLite({ text }: { text: string }) {
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  const blocks: ReactNode[] = []
  let i = 0
  let key = 0

  while (i < lines.length) {
    const line = lines[i]

    if (line.trim().startsWith('```')) {
      const code: string[] = []
      i += 1
      while (i < lines.length && !lines[i].trim().startsWith('```')) { code.push(lines[i]); i += 1 }
      i += 1
      blocks.push(
        <pre key={key++} className="my-1.5 overflow-x-auto rounded-md bg-ink-900 px-3 py-2 font-mono text-[12px] leading-relaxed text-ink-50">
          <code>{code.join('\n')}</code>
        </pre>,
      )
      continue
    }

    const heading = /^(#{1,4})\s+(.*)$/.exec(line)
    if (heading) {
      blocks.push(<div key={key++} className="mb-1 mt-2 text-[13.5px] font-semibold first:mt-0">{inline(heading[2], `h${key}`)}</div>)
      i += 1
      continue
    }

    if (/^\s*([-*•]|\d+[.)])\s+/.test(line)) {
      const ordered = /^\s*\d+[.)]\s+/.test(line)
      const items: string[] = []
      while (i < lines.length && /^\s*([-*•]|\d+[.)])\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*([-*•]|\d+[.)])\s+/, ''))
        i += 1
      }
      const cls = 'my-1 space-y-0.5 pl-5'
      blocks.push(ordered
        ? <ol key={key++} className={`${cls} list-decimal`}>{items.map((it, n) => <li key={n}>{inline(it, `o${key}-${n}`)}</li>)}</ol>
        : <ul key={key++} className={`${cls} list-disc`}>{items.map((it, n) => <li key={n}>{inline(it, `u${key}-${n}`)}</li>)}</ul>)
      continue
    }

    if (!line.trim()) { i += 1; continue }

    const para: string[] = []
    while (i < lines.length && lines[i].trim() && !lines[i].trim().startsWith('```') && !/^(#{1,4})\s+/.test(lines[i]) && !/^\s*([-*•]|\d+[.)])\s+/.test(lines[i])) {
      para.push(lines[i])
      i += 1
    }
    blocks.push(
      <p key={key++} className="my-1 first:mt-0 last:mb-0">
        {para.map((l, n) => <span key={n}>{inline(l, `p${key}-${n}`)}{n < para.length - 1 && <br />}</span>)}
      </p>,
    )
  }

  return <div className="break-words leading-relaxed">{blocks}</div>
}
