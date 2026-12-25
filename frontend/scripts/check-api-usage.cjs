// Guard: cấm endpoint string /api/v1/ trong frontend code — mọi call phải qua generated client (api/generated.ts).
// Ngoại lệ hạ tầng: download binary (downloadFile), href file tĩnh, refresh token trong mutator, comment/doc.
const fs = require('fs'), path = require('path')
const src = path.join(__dirname, '..', 'src')
const files = []
function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name)
    if (e.isDirectory()) walk(p)
    else if (/\.tsx?$/.test(e.name)) files.push(p)
  }
}
walk(src)

const ALLOWED_FILES = new Set([
  'api/generated.ts',                // chính generated client
  'api/instance.ts',                 // refresh token transport
  'api/sb-generated.ts',             // generated SkillBridge client
  'api/sb-instance.ts',              // SkillBridge axios mutator + refresh
  'api/sb-stream.ts',                // SkillBridge SSE + binary upload
  'api/sb-mode.ts',                  // integration mode detection
  'api/auth.ts',                     // auth facade routing between Standalone & SkillBridge
  'features/chat/chat.api.ts',       // SkillBridge chat client facade
  'features/assistant/assistant.api.ts', // SkillBridge AI assistant client facade
  'api/sb-profile.ts',               // SkillBridge profile & catalog client facade
  'api/meetings.ts',                 // SkillBridge project meetings client facade
  'features/assistant/agent-safety.ts',  // Forbidden API prefix mirror
  'api/skillbridge-link.generated.ts', // Orval client for integrated mode
  'lib/api.ts',                      // downloadFile binary transport
])
const ALLOWED_LINE = /downloadFile\(|fetchFileBytes\(|href=\{`\/api\/v1\/files\/|api\/v1\/files\/\$\{|\/\/ |\/\*|\* |`\/api\/v1<\/code>|thiết kế riêng/

const violations = []
for (const f of files) {
  const rel = path.relative(src, f).replace(/\\/g, '/')
  if (ALLOWED_FILES.has(rel)) continue
  const lines = fs.readFileSync(f, 'utf8').split(/\r?\n/)
  lines.forEach((line, i) => {
    if (!line.includes('/api/v1/')) return
    if (ALLOWED_LINE.test(line)) return
    violations.push(`${rel}:${i + 1}: ${line.trim().slice(0, 100)}`)
  })
}
if (violations.length) {
  console.error('API endpoint strings ngoài generated client:\n' + violations.join('\n'))
  process.exit(1)
}
console.log('api-usage guard: OK')
