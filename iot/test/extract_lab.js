// Extract a lab sketch from iotLabs.ts into a real .ino file (unescapes \\n etc).
// Usage: node extract_lab.js <labId> <outDir>
const fs = require('fs')
const path = require('path')
const src = fs.readFileSync(path.join(__dirname, '../../frontend/src/pages/iot/iotLabs.ts'), 'utf8')
const labId = process.argv[2] || 'dht-oled'
const i = src.indexOf(`id: '${labId}'`)
if (i < 0) { console.error('lab not found'); process.exit(1) }
const j = src.indexOf('sketch: `', i)
const k = src.indexOf('`,', j)
let s = src.slice(j + 9, k)
// Unescape template-literal escapes: protect \\ first with a sentinel token
s = s.replace(/\\\\/g, '@@BS@@')
     .replace(/\\n/g, '\n').replace(/\\r/g, '\r').replace(/\\t/g, '\t')
     .replace(/\\`/g, '`').replace(/\\"/g, '"')
     .replace(/@@BS@@/g, '\\')
const out = path.join(__dirname, process.argv[3] || 'lab10')
fs.mkdirSync(out, { recursive: true })
fs.writeFileSync(path.join(out, 'sketch.ino'), s)
console.log('wrote', s.length, 'bytes ->', out)
