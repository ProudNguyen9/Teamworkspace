// Monaco editor cho Arduino sketch — C++ language, theme theo dark mode.
import { useEffect, useRef } from 'react'
import * as monaco from 'monaco-editor'
import editorWorker from 'monaco-editor/editor/editor.worker?worker'
import jsonWorker from 'monaco-editor/language/json/json.worker?worker'
import { useAuth } from '../../stores/auth'

self.MonacoEnvironment = {
  getWorker(_workerId: string, label: string) {
    if (label === 'json') return new jsonWorker()
    return new editorWorker()
  },
}

const DNTU_DARK: monaco.editor.IStandaloneThemeData = {
  base: 'vs-dark',
  inherit: true,
  rules: [
    { token: 'keyword', foreground: 'e8833a' },
    { token: 'number', foreground: 'f5a524' },
    { token: 'string', foreground: 'a8c5a0' },
    { token: 'comment', foreground: '6b7280', fontStyle: 'italic' },
    { token: 'type', foreground: '7fb4d9' },
  ],
  colors: {
    'editor.background': '#1a1d23',
    'editor.lineHighlightBackground': '#24262b',
    'editorLineNumber.foreground': '#4a4f57',
  },
}

export function SketchEditor({ value, onChange, readOnly, fileName }: { value: string; onChange: (v: string) => void; readOnly?: boolean; fileName?: string }) {
  const host = useRef<HTMLDivElement>(null)
  const ed = useRef<monaco.editor.IStandaloneCodeEditor | null>(null)
  const theme = useAuth(s => s.me?.theme)
  const changeRef = useRef(onChange)
  changeRef.current = onChange
  // các giá trị chính editor vừa phát ra — React có thể render trễ vài phím, không được setValue ngược lại làm nhảy con trỏ
  const emitted = useRef<string[]>([])

  useEffect(() => {
    monaco.editor.defineTheme('dntu-dark', DNTU_DARK)
    const dark = theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
    const ext = fileName?.split('.').pop()?.toLowerCase()
    const lang = ext === 'json' ? 'json' : 'cpp'
    const e = monaco.editor.create(host.current!, {
      value,
      language: lang,
      theme: dark ? 'dntu-dark' : 'vs',
      readOnly,
      fontSize: 13,
      fontFamily: '"JetBrains Mono", "Cascadia Code", Consolas, monospace',
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      automaticLayout: true,
      tabSize: 2,
      renderWhitespace: 'selection',
      padding: { top: 10 },
    })
    ed.current = e
    e.onDidChangeModelContent(() => {
      const v = e.getValue()
      emitted.current = [...emitted.current.slice(-30), v]
      changeRef.current(v)
    })
    return () => { e.dispose() }
  }, [theme === 'dark', theme === 'system']) // eslint-disable-line

  // đồng bộ khi doc đổi từ ngoài (load lần đầu / reset)
  useEffect(() => {
    const e = ed.current
    if (e && e.getValue() !== value && !emitted.current.includes(value)) { emitted.current = []; e.setValue(value) }
  }, [value])

  return <div ref={host} className="h-full w-full" />
}
