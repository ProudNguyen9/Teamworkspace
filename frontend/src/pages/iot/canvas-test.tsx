// Harness tạm để chụp ảnh artwork linh kiện — xóa sau khi verify.
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { CircuitCanvas } from './CircuitCanvas'
import { snapToBreadboard, type CircuitDoc, type CircuitPart } from './iotModel'

const p = (id: string, type: string, x: number, y: number, props: Record<string, unknown> = {}): CircuitPart =>
  ({ id, type, x, y, props })

// Doc 1: board + linh kiện lớn + một số dây nối thật
const doc1: CircuitDoc = {
  version: 1,
  parts: [
    p('esp', 'esp32-devkit', 16, 12),
    p('uno', 'arduino-uno', 216, 12),
    p('led1', 'led', 140, 440),
    p('buz', 'buzzer', 52, 430),
    p('seg', 'seg7', 250, 430),
    p('dcm', 'dc-motor', 380, 430),
    p('key', 'keypad', 460, 12),
    p('lcd', 'lcd1602', 660, 14),
    p('oled', 'ssd1306', 660, 100),
    p('rl', 'relay', 660, 210),
    p('us', 'ultrasonic', 660, 290),
    p('st', 'stepper', 660, 380),
    p('ic', 'hc595', 660, 490),
    p('rfid', 'rfid-reader', 850, 14),
    p('card', 'rfid-card', 950, 60),
    p('joy', 'joystick', 850, 140),
    p('pir', 'pir', 850, 270),
    p('sv', 'servo', 850, 360),
    p('dht', 'dht22', 850, 450),
    p('mq', 'mq2', 850, 545),
    p('irm', 'ir-remote', 1030, 14),
    p('irr', 'ir-receiver', 1030, 160),
    p('ssw', 'slide-switch', 1030, 220),
    p('dip', 'dip4', 1030, 265),
    p('rot', 'rotary', 1030, 330),
    p('rtc', 'rtc', 1030, 415),
    p('mpu', 'mpu6050', 1030, 490),
    p('e2', 'eeprom', 1030, 560),
    p('l29', 'l293d', 1030, 620),
  ],
  wires: [
    { id: 'w1', a: { part: 'esp', pin: 'GPIO2' }, b: { part: 'led1', pin: 'A' }, color: '#e5484d' },
    { id: 'w1b', a: { part: 'esp', pin: 'GND2' }, b: { part: 'led1', pin: 'K' }, color: '#24262b' },
    { id: 'w2', a: { part: 'esp', pin: 'GPIO4' }, b: { part: 'buz', pin: '+' }, color: '#f5a524' },
    { id: 'w2b', a: { part: 'esp', pin: 'GND3' }, b: { part: 'buz', pin: '−' }, color: '#24262b' },
    { id: 'w3', a: { part: 'esp', pin: 'GPIO14' }, b: { part: 'seg', pin: 'A' }, color: '#22c55e' },
    { id: 'w4', a: { part: 'esp', pin: 'GPIO12' }, b: { part: 'seg', pin: 'B' }, color: '#22c55e' },
    { id: 'w5', a: { part: 'esp', pin: 'GPIO27' }, b: { part: 'seg', pin: 'C' }, color: '#22c55e' },
    { id: 'w6', a: { part: 'esp', pin: 'GND2' }, b: { part: 'seg', pin: 'COM' }, color: '#24262b' },
    { id: 'w7', a: { part: 'esp', pin: 'GPIO32' }, b: { part: 'dcm', pin: 'IN1' }, color: '#5d9cec' },
    { id: 'w8', a: { part: 'esp', pin: 'GPIO33' }, b: { part: 'dcm', pin: 'IN2' }, color: '#5d9cec' },
    { id: 'w9', a: { part: 'esp', pin: 'GPIO25' }, b: { part: 'dcm', pin: 'EN' }, color: '#f5a524' },
    { id: 'w10', a: { part: 'esp', pin: 'GPIO21' }, b: { part: 'oled', pin: 'SDA' }, color: '#a855f7' },
    { id: 'w11', a: { part: 'esp', pin: 'GPIO22' }, b: { part: 'oled', pin: 'SCL' }, color: '#a855f7' },
    { id: 'w12', a: { part: 'esp', pin: '3V3' }, b: { part: 'oled', pin: 'VCC' }, color: '#e5484d' },
  ],
}

// Doc 2: linh kiện rời nhỏ
const small: [string, string, number, Record<string, unknown>?][] = [
  ['ledg', 'led', 30, { color: 'green' }],
  ['ledb', 'led', 90, { color: 'blue' }],
  ['ledy', 'led', 150, { color: 'yellow' }],
  ['btn', 'button', 230],
  ['rgb', 'rgb-led', 320],
  ['ldr', 'ldr', 430, { lux: 60 }],
  ['pot', 'pot', 520, { pos: 40 }],
  ['res', 'resistor', 620, { v: 330 }],
  ['cap', 'capacitor', 720],
  ['npn', 'transistor-npn', 780],
  ['pnp', 'transistor-pnp', 850],
  ['dio', 'diode', 950],
  ['ntc', 'ntc', 1040, { t: 45 }],
  ['tmp', 'tmp36', 30, { t: 28 }],
  ['soil', 'soil', 130, { moist: 55 }],
]
const doc2: CircuitDoc = {
  version: 1,
  parts: small.map(([id, type, x, props], i) => p(id, type, x, 30 + (i >= 13 ? 140 : 0), props ?? {})),
  wires: [],
}

function bbDoc(): CircuitDoc {
  const d: CircuitDoc = { version: 2, parts: [p('bb', 'breadboard', 40, 20)], wires: [] }
  const place = (part: CircuitPart, x: number, y: number) => {
    const s = snapToBreadboard(d, part, x, y, 40) ?? { x, y }
    d.parts.push({ ...part, ...s })
  }
  place(p('esp', 'esp32-devkit', 0, 0), 70, 40)
  place(p('led', 'led', 0, 0), 120, 330)
  place(p('res', 'resistor', 0, 0), 120, 400)
  d.wires.push({ id: 'w1', a: { part: 'bb', pin: 'A3' }, b: { part: 'esp', pin: 'GND3' }, color: '#24262b' })
  return d
}

function App() {
  const [d1, setD1] = useState(doc1)
  const [d2, setD2] = useState(doc2)
  const [d3, setD3] = useState(bbDoc)
  const nop = () => {}
  return (
    <div>
      <div style={{ width: 1280, height: 770 }}>
        <CircuitCanvas doc={d3} onChange={setD3} running={false} pinStates={{}} onInjectPin={nop} onKeypad={nop} />
      </div>
      <div style={{ width: 1280, height: 770 }}>
        <CircuitCanvas doc={d1} onChange={setD1} running pinStates={{ 2: 1, 4: 1, 14: 1, 12: 1, 27: 1, 32: 1, 33: 0, 25: 1 }}
          onInjectPin={nop} onKeypad={nop} />
      </div>
      <div style={{ width: 1280, height: 770 }}>
        <CircuitCanvas doc={d2} onChange={setD2} running={false} pinStates={{}}
          onInjectPin={nop} onKeypad={nop} />
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
