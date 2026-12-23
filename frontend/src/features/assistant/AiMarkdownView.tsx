import { Check, Copy } from 'lucide-react'
import { Fragment, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cx } from '../../components/ui'
import { resolveAppLink } from '../../lib/nav'

type MdBlock =
  | { kind: 'code'; lang: string; code: string; streaming?: boolean }
  | { kind: 'table'; headers: string[]; alignments: ('left' | 'center' | 'right')[]; rows: string[][] }
  | { kind: 'blockquote'; lines: string[] }
  | { kind: 'hr' }
  | { kind: 'heading'; level: 2 | 3 | 4; text: string }
  | { kind: 'ul'; items: string[] }
  | { kind: 'ol'; items: { num: string; text: string }[] }
  | { kind: 'paragraph'; text: string }

function renderInlineMarkdown(text: string): ReactNode[] {
  const pattern = /(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g
  const parts = text.split(pattern)
  const slug = typeof window !== 'undefined' ? window.location.pathname.split('/').filter(Boolean)[0] : ''

  return parts.map((part, idx) => {
    if (!part) return null

    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#181C23] dark:text-slate-100">
          {part.slice(2, -2)}
        </strong>
      )
    }

    if (part.startsWith('*') && part.endsWith('*') && !part.startsWith('**') && part.length > 2) {
      return (
        <em key={idx} className="italic text-[#181C23]/90 dark:text-slate-200">
          {part.slice(1, -1)}
        </em>
      )
    }

    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded-md border border-[#ECEEF2] bg-[#F1F3F5] px-1.5 py-0.5 font-mono text-[11.5px] text-[#AB1F24] dark:border-slate-700/80 dark:bg-slate-800/90 dark:text-rose-300"
        >
          {part.slice(1, -1)}
        </code>
      )
    }

    if (part.startsWith('[') && part.includes('](') && part.endsWith(')')) {
      const mid = part.indexOf('](')
      const label = part.slice(1, mid)
      const href = part.slice(mid + 2, -1).trim()
      const isInternal = href.startsWith('/') && !href.startsWith('//') && !href.includes('\\')
      if (isInternal) {
        const resolved = resolveAppLink(href, slug)
        if (resolved.external) {
          return (
            <a
              key={idx}
              href={resolved.href}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#AB1F24] underline decoration-[#AB1F24]/40 underline-offset-2 transition hover:decoration-[#AB1F24] dark:text-rose-300 dark:decoration-rose-300/40"
            >
              {label}
            </a>
          )
        }
        return (
          <Link
            key={idx}
            to={resolved.href}
            className="font-semibold text-[#AB1F24] underline decoration-[#AB1F24]/40 underline-offset-2 transition hover:decoration-[#AB1F24] dark:text-rose-300 dark:decoration-rose-300/40"
          >
            {label}
          </Link>
        )
      }
      const isSafeExternal = /^(https?:\/\/|mailto:)/i.test(href)
      if (!isSafeExternal) {
        return <Fragment key={idx}>{label}</Fragment>
      }
      return (
        <a
          key={idx}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-[#AB1F24] underline decoration-[#AB1F24]/40 underline-offset-2 transition hover:opacity-80 dark:text-sky-300"
        >
          {label}
        </a>
      )
    }

    return <Fragment key={idx}>{part}</Fragment>
  })
}

function splitTableCells(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '')
  return trimmed.split('|').map(c => c.trim())
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim()
  if (!trimmed.includes('|') || !trimmed.includes('-')) return false
  const cells = splitTableCells(trimmed)
  return cells.length > 0 && cells.every(c => /^:?-{2,}:?$/.test(c))
}

function parseAlignments(line: string): ('left' | 'center' | 'right')[] {
  return splitTableCells(line).map(c => {
    if (c.startsWith(':') && c.endsWith(':')) return 'center'
    if (c.endsWith(':')) return 'right'
    return 'left'
  })
}

function parseMarkdownBlocks(raw: string): MdBlock[] {
  const lines = raw.split(/\r?\n/)
  const blocks: MdBlock[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]
    const trimmed = line.trim()

    if (!trimmed) {
      i += 1
      continue
    }

    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim()
      const codeLines: string[] = []
      let closed = false
      i += 1
      while (i < lines.length) {
        if (lines[i].trim().startsWith('```')) {
          closed = true
          i += 1
          break
        }
        codeLines.push(lines[i])
        i += 1
      }
      blocks.push({ kind: 'code', lang, code: codeLines.join('\n'), streaming: !closed })
      continue
    }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ kind: 'hr' })
      i += 1
      continue
    }

    if (trimmed.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = splitTableCells(trimmed)
      const alignments = parseAlignments(lines[i + 1])
      const rows: string[][] = []
      i += 2
      while (i < lines.length) {
        const rowTrimmed = lines[i].trim()
        if (!rowTrimmed || !rowTrimmed.includes('|')) break
        rows.push(splitTableCells(rowTrimmed))
        i += 1
      }
      blocks.push({ kind: 'table', headers, alignments, rows })
      continue
    }

    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/)
    if (headingMatch) {
      const hashes = headingMatch[1].length
      const level: 2 | 3 | 4 = hashes <= 2 ? 2 : hashes === 3 ? 3 : 4
      blocks.push({ kind: 'heading', level, text: headingMatch[2] })
      i += 1
      continue
    }

    if (trimmed.startsWith('>')) {
      const qLines: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        qLines.push(lines[i].trim().replace(/^>\s?/, ''))
        i += 1
      }
      blocks.push({ kind: 'blockquote', lines: qLines })
      continue
    }

    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = []
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*+]\s+/, ''))
        i += 1
      }
      blocks.push({ kind: 'ul', items })
      continue
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items: { num: string; text: string }[] = []
      while (i < lines.length) {
        const m = lines[i].trim().match(/^(\d+)\.\s+(.+)$/)
        if (!m) break
        items.push({ num: m[1], text: m[2] })
        i += 1
      }
      blocks.push({ kind: 'ol', items })
      continue
    }

    const pLines: string[] = [trimmed]
    i += 1
    while (i < lines.length) {
      const next = lines[i].trim()
      if (
        !next ||
        next.startsWith('```') ||
        next.startsWith('#') ||
        next.startsWith('>') ||
        /^[-*+]\s+/.test(next) ||
        /^\d+\.\s+/.test(next) ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(next) ||
        (next.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
      ) {
        break
      }
      pLines.push(next)
      i += 1
    }
    blocks.push({ kind: 'paragraph', text: pLines.join(' ') })
  }

  return blocks
}

function CodeBlock({ lang, code, streaming }: { lang: string; code: string; streaming?: boolean }) {
  const [copied, setCopied] = useState(false)

  return (
    <div className="my-2 overflow-hidden rounded-xl border border-slate-800 bg-[#0F141F] text-slate-100 shadow-xs">
      <div className="flex items-center justify-between border-b border-white/10 bg-[#171E2E] px-3 py-1.5">
        <span className="font-mono text-[10.5px] font-medium lowercase tracking-wide text-slate-400">
          {lang || 'code'}
          {streaming ? ' · đang viết...' : ''}
        </span>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard.writeText(code)
            setCopied(true)
            window.setTimeout(() => setCopied(false), 1600)
          }}
          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10.5px] font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
        >
          {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
          {copied ? 'Đã chép' : 'Sao chép'}
        </button>
      </div>
      <pre className="overflow-x-auto p-3 font-mono text-[11.5px] leading-relaxed text-slate-100">
        <code>{code}</code>
      </pre>
    </div>
  )
}

export function AiMarkdownView({ content, className }: { content: string; className?: string }) {
  const blocks = parseMarkdownBlocks(content)

  return (
    <div
      className={cx(
        'min-w-0 space-y-2 break-words text-[13px] leading-[1.6] text-[#181C23] dark:text-slate-200 [overflow-wrap:anywhere]',
        className,
      )}
    >
      {blocks.map((block, idx) => {
        switch (block.kind) {
          case 'code':
            return <CodeBlock key={idx} lang={block.lang} code={block.code} streaming={block.streaming} />

          case 'hr':
            return <hr key={idx} className="my-2.5 border-[#e4e7ec] dark:border-slate-700/80" />

          case 'heading':
            return (
              <h4
                key={idx}
                className={cx(
                  'pt-1 font-bold tracking-tight text-[#181C23] dark:text-white',
                  block.level === 2 ? 'text-[14.5px]' : block.level === 3 ? 'text-[13.5px]' : 'text-[13px]',
                )}
              >
                {renderInlineMarkdown(block.text)}
              </h4>
            )

          case 'blockquote':
            return (
              <blockquote
                key={idx}
                className="space-y-1 border-l-[3px] border-[#AB1F24]/70 bg-[#F1F3F5]/60 py-1.5 pl-3 pr-2 text-[12.5px] text-[#5D6779] dark:border-rose-400/60 dark:bg-slate-800/50 dark:text-slate-300"
              >
                {block.lines.map((l, li) => (
                  <p key={li}>{renderInlineMarkdown(l)}</p>
                ))}
              </blockquote>
            )

          case 'ul':
            return (
              <ul key={idx} className="space-y-1 pl-0.5">
                {block.items.map((item, li) => (
                  <li key={li} className="flex items-start gap-2">
                    <span className="mt-[8px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#AB1F24] dark:bg-rose-400" />
                    <span className="min-w-0 flex-1">{renderInlineMarkdown(item)}</span>
                  </li>
                ))}
              </ul>
            )

          case 'ol':
            return (
              <ol key={idx} className="space-y-1 pl-0.5">
                {block.items.map((item, li) => (
                  <li key={li} className="flex items-start gap-2">
                    <span className="mt-[1px] shrink-0 text-[12px] font-bold tabular-nums text-[#AB1F24] dark:text-rose-400">
                      {item.num}.
                    </span>
                    <span className="min-w-0 flex-1">{renderInlineMarkdown(item.text)}</span>
                  </li>
                ))}
              </ol>
            )

          case 'table':
            return (
              <div
                key={idx}
                className="my-2 overflow-x-auto rounded-xl border border-[#e4e7ec] bg-white dark:border-slate-700/80 dark:bg-[#0F1523]"
              >
                <table className="w-full min-w-[320px] border-collapse text-left text-[12px]">
                  <thead>
                    <tr className="border-b border-[#e4e7ec] bg-[#F1F3F5]/80 dark:border-slate-700/80 dark:bg-slate-800/70">
                      {block.headers.map((h, hi) => (
                        <th
                          key={hi}
                          style={{ textAlign: block.alignments[hi] ?? 'left' }}
                          className="px-3 py-2 font-semibold text-[#181C23] dark:text-slate-100"
                        >
                          {renderInlineMarkdown(h)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECEEF2] dark:divide-slate-800">
                    {block.rows.map((row, ri) => (
                      <tr key={ri} className="transition hover:bg-[#F1F3F5]/40 dark:hover:bg-slate-800/35">
                        {block.headers.map((_, ci) => (
                          <td
                            key={ci}
                            style={{ textAlign: block.alignments[ci] ?? 'left' }}
                            className="px-3 py-1.5 text-[#5D6779] dark:text-slate-300"
                          >
                            {renderInlineMarkdown(row[ci] ?? '')}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )

          default:
            return <p key={idx}>{renderInlineMarkdown(block.text)}</p>
        }
      })}
    </div>
  )
}
