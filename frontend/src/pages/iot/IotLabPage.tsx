// Không gian thực hành IoT: editor sketch + mạch ảo + serial/pins qua QEMU thật.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Activity, ArrowLeft, BookOpen, Bug, Cable, ClipboardCheck, Cpu, Download, FilePlus, Gauge, Globe, LayoutDashboard, Link2, Loader2, Play, Plus, Radio, Redo2, Rss, Save, Share2, Square, TerminalSquare, Trash2, Undo2, Usb, Waves, X } from 'lucide-react'
import { tw } from '../../api'
import { Spinner, toast, cx } from '../../components/ui'
import { useProject } from '../ProjectPage'
import { IotSimClient, type SimEventKind } from '../../lib/iotSim'
import { CircuitCanvas } from './CircuitCanvas'
import { SketchEditor } from './SketchEditor'
import { LogicAnalyzer, type PinTrace } from './LogicAnalyzer'
import { Board3D } from './Board3D'
import { RealBoard, realBoardSupported } from './realBoard'
import { downloadFirmware, flashEsp32 } from './espFlash'
import { fetchFileBytes } from '../../lib/api'
import { UnoRunner } from './unoRunner'
import { boardGpioFor, buildNets, netOf, newId, parseCircuit, adcChannelOf, PART_DEFS, type CircuitDoc, type CircuitPin, type DashWidget } from './iotModel'
import { solveCircuit } from './circuitSim'
import { buildSimSpec, type SimSpecOut } from './simSpec'
import { IOT_LABS } from './iotLabs'

type SimStatus = 'idle' | 'building' | 'running' | 'failed' | 'stopped'
interface HeldKey { part: string; rowGpio: number; colGpio: number }
interface MqttMsg { t: string; p: string; ts: number; self?: boolean }

const PALETTE: { type: string; name: string; badge?: string; sep?: string }[] = [
  { type: '', name: '', sep: 'Board & cơ bản' },
  { type: 'esp32-devkit', name: 'ESP32 DevKit' },
  { type: 'arduino-uno', name: 'Arduino Uno' },
  { type: 'led', name: 'LED' },
  { type: 'rgb-led', name: 'LED RGB' },
  { type: 'seg7', name: 'LED 7 đoạn' },
  { type: 'button', name: 'Nút bấm' },
  { type: 'keypad', name: 'Keypad 4×4' },
  { type: 'slide-switch', name: 'Công tắc trượt' },
  { type: 'dip4', name: 'DIP ×4' },
  { type: 'rotary', name: 'Rotary encoder' },
  { type: '', name: '', sep: 'Hiển thị' },
  { type: 'ssd1306', name: 'OLED SSD1306' },
  { type: 'lcd1602', name: 'LCD 16×2 I2C' },
  { type: 'max7219', name: 'Matrix MAX7219' },
  { type: '', name: '', sep: 'Cảm biến' },
  { type: 'dht22', name: 'DHT22' },
  { type: 'ultrasonic', name: 'Siêu âm HC-SR04' },
  { type: 'pir', name: 'PIR chuyển động' },
  { type: 'ir-receiver', name: 'Đầu thu IR' },
  { type: 'ir-remote', name: 'Remote IR' },
  { type: 'tmp36', name: 'TMP36' },
  { type: 'mq2', name: 'MQ-2 khí gas' },
  { type: 'soil', name: 'Độ ẩm đất' },
  { type: 'ldr', name: 'Quang trở' },
  { type: 'ntc', name: 'NTC 10k' },
  { type: 'pot', name: 'Biến trở' },
  { type: 'joystick', name: 'Joystick' },
  { type: 'mpu6050', name: 'MPU6050 IMU' },
  { type: '', name: '', sep: 'Truyền động & năng lượng' },
  { type: 'servo', name: 'Servo' },
  { type: 'stepper', name: 'Stepper 28BYJ' },
  { type: 'dc-motor', name: 'Động cơ DC' },
  { type: 'buzzer', name: 'Còi' },
  { type: 'relay', name: 'Relay' },
  { type: '', name: '', sep: 'Giao tiếp & lưu trữ' },
  { type: 'rfid-reader', name: 'RFID RC522' },
  { type: 'rfid-card', name: 'Thẻ RFID', badge: 'hành vi' },
  { type: 'rtc', name: 'RTC DS1307' },
  { type: 'eeprom', name: 'EEPROM 24C256' },
  { type: '', name: '', sep: 'Rời & IC' },
  { type: 'resistor', name: 'Điện trở' },
  { type: 'capacitor', name: 'Tụ điện', badge: 'hành vi' },
  { type: 'transistor-npn', name: 'S8050 NPN' },
  { type: 'transistor-pnp', name: 'S8550 PNP' },
  { type: 'diode', name: 'Diode' },
  { type: 'hc595', name: '74HC595' },
  { type: 'l293d', name: 'L293D' },
]

const STATUS_LABEL: Record<SimStatus, { text: string; cls: string }> = {
  idle: { text: 'Chưa chạy', cls: 'bg-ink-100 text-2 dark:bg-ink-800' },
  building: { text: 'Đang biên dịch…', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' },
  running: { text: 'QEMU đang chạy', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' },
  failed: { text: 'Lỗi', cls: 'bg-dntu-100 text-dntu-700 dark:bg-dntu-950 dark:text-dntu-300' },
  stopped: { text: 'Đã dừng', cls: 'bg-ink-100 text-2 dark:bg-ink-800' },
}

const BOARD_GPIOS = [0, 1, 2, 3, 4, 5, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 23, 25, 26, 27, 32, 33, 34, 35, 36, 39]

/** Tài liệu nhanh về linh kiện — hiển thị trong tab "Linh kiện". */
const PART_DOCS: Record<string, string> = {
  'esp32-devkit': 'Board ESP32 chạy trong QEMU thật — firmware .ino biên dịch bằng arduino-cli rồi nạp vào máy ảo. Mọi chân GPIO/I2C/SPI/ADC/PWM là thật.',
  'arduino-uno': 'Arduino Uno (ATmega328P) chạy bằng avr8js ngay trong trình duyệt — chọn board này thay ESP32 thì firmware build ra .hex.',
  led: 'LED đơn sắc — sáng khi net anode có mức HIGH (GPIO hoặc áp giải). Nhớ trở hạn dòng ~330Ω.',
  'rgb-led': 'LED RGB 3 kênh R/G/B — mỗi kênh là 1 LED độc lập.',
  seg7: 'LED 7 đoạn cathode chung — các chân a-g nối GPIO qua trở.',
  button: 'Nút bấm — khi nhấn nối chân 1↔2; inject mức của net đối diện vào GPIO.',
  keypad: 'Keypad ma trận 4×4 — firmware quét cột, đọc hàng (hành vi inject).',
  'slide-switch': 'Công tắc trượt 3 vị trí — nối C với L (vị trí 1) hoặc R (vị trí 2).',
  dip4: 'DIP 4 kênh độc lập — mỗi kênh nối xA↔xB khi ON.',
  rotary: 'Encoder quay — bấm trái/phải phát chuỗi quadrature trên A/B, SW là nút nhấn.',
  ssd1306: 'OLED 128×64 I2C @0x3C — slave QEMU thật; framebuffer hiển thị trên canvas.',
  lcd1602: 'LCD 16×2 qua PCF8574 @0x27 — slave QEMU giải mã DDRAM, hiển thị 2 dòng trên canvas.',
  max7219: 'LED matrix 8×8 qua SPI — slave QEMU nhận frame (reg,data), hiển thị trên canvas.',
  dht22: 'DHT22 1-wire — QEMU phát đúng timing µs; kéo slider °C/% để đổi giá trị.',
  ultrasonic: 'HC-SR04 — firmware phát TRIG, QEMU trả ECHO đúng µs theo khoảng cách (props.distance).',
  pir: 'PIR — bấm "motion" kéo OUT HIGH ~2s (hành vi).',
  'ir-receiver': 'Đầu thu IR — idle HIGH (pull-up); QEMU phát khung NEC timing thật khi bấm remote.',
  'ir-remote': 'Remote IR — mỗi nút phát mã NEC 32-bit qua đầu thu trên mạch.',
  tmp36: 'TMP36 — áp ra = 500mV + 10mV/°C; inject vào ADC thật của QEMU.',
  mq2: 'MQ-2 khí gas — áp A0 tỉ lệ ppm; inject ADC.',
  soil: 'Cảm biến độ ẩm đất — khô → áp cao; inject ADC.',
  ldr: 'Quang trở — sáng → áp thấp (với trở kéo xuống); inject ADC.',
  ntc: 'NTC 10k — nhiệt → trở giảm; mô phỏng qua solver điện.',
  pot: 'Biến trở — wiper W ra áp 0-3.3V theo %; inject ADC.',
  joystick: 'Joystick — kéo gật đổi VRX/VRY (ADC), bấm SW inject mức.',
  mpu6050: 'IMU I2C @0x68 — regs accel/gyro qua slave thật; slider g đổi gia tốc.',
  servo: 'Servo SG90 — PWM 50Hz duty 0.5-2.5ms → góc 0-180° (đọc từ LEDC thật).',
  stepper: 'Stepper 28BYJ — quay theo chuỗi kích IN1-IN4.',
  'dc-motor': 'Động cơ DC — IN1/IN2 đổi chiều, EN (PWM) đổi tốc độ.',
  buzzer: 'Còi — kêu khi + có mức 1 hoặc PWM (hiện tần số).',
  relay: 'Relay — IN kéo lên đóng tiếp điểm COM↔NO.',
  'rfid-reader': 'RC522 SPI thật — PICC protocol đầy đủ (REQA/ANTICOLL/SELECT/MIFARE).',
  'rfid-card': 'Thẻ MIFARE — kéo lại gần đầu đọc để quẹt; đổi UID trong props.',
  rtc: 'RTC DS1307 I2C @0x68 — giữ giờ thật của host.',
  eeprom: 'AT24C256 I2C @0x50 — 32KB NVRAM bền trong phiên.',
  resistor: 'Điện trở — tham số ohms; vào mô phỏng điện.',
  capacitor: 'Tụ điện — hành vi (lọc/RC) trong solver.',
  'transistor-npn': 'NPN S8050 — C/E thông khi B có dòng.',
  'transistor-pnp': 'PNP S8550 — C/E thông khi B kéo xuống.',
  diode: 'Diode 1N4007 — dẫn 1 chiều, sụt ~0.7V.',
  hc595: '74HC595 — thanh ghi dịch 8 bit: SH đẩy DS, ST latch ra Q0-Q7.',
  l293d: 'L293D — driver động cơ 2 kênh, EN/IN điều khiển OUT.',
}

export function IotLabPage() {
  const { slug = '', pid = '' } = useParams()
  const { data: project, isLoading: projLoading } = useProject(slug, pid)
  const [sketch, setSketch] = useState('')
  const [files, setFiles] = useState<Record<string, string>>({ 'sketch.ino': '' })
  const [activeFile, setActiveFile] = useState('sketch.ino')
  const [libs, setLibs] = useState('')
  const [circuit, setCircuit] = useState<CircuitDoc>({ version: 1, parts: [], wires: [] })
  const [loaded, setLoaded] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [status, setStatus] = useState<SimStatus>('idle')
  const [engine, setEngine] = useState<'qemu' | 'avr'>('qemu')
  const [httpPort, setHttpPort] = useState(0)
  const [shareToken, setShareToken] = useState<string | null>(null)
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [serial, setSerial] = useState('')
  const [buildLog, setBuildLog] = useState('')
  const [dev, setDev] = useState<Record<string, unknown>>({})
  const [pwm, setPwm] = useState<Record<number, { freq: number; duty: number }>>({})
  const [canUndo, setCanUndo] = useState(false)
  const [canRedo, setCanRedo] = useState(false)
  const [pinStates, setPinStates] = useState<Record<number, number>>({})
  const [panel, setPanel] = useState<'serial' | 'build' | 'pins' | 'mqtt' | 'dash' | 'meter' | 'scope' | 'grade' | 'docs' | 'perf'>('serial')
  const [traces, setTraces] = useState<PinTrace[]>([])
  const [probeMode, setProbeMode] = useState(false)
  const [probeA, setProbeA] = useState<CircuitPin | null>(null)
  const [probeB, setProbeB] = useState<CircuitPin | null>(null)
  const [boardMode, setBoardMode] = useState<'sim' | 'real'>('sim')
  const [realOn, setRealOn] = useState(false)
  const [flashPct, setFlashPct] = useState<number | null>(null)
  const [view3d, setView3d] = useState(false)
  const [mqttLog, setMqttLog] = useState<MqttMsg[]>([])
  const [mqttHist, setMqttHist] = useState<Record<string, { t: number; v: number }[]>>({})
  const [mqttForm, setMqttForm] = useState({ topic: 'dntu/iot/led', payload: '1' })
  const [widgetForm, setWidgetForm] = useState<{ type: DashWidget['type']; topic: string; label: string }>({ type: 'gauge', topic: '', label: '' })
  const [serialIn, setSerialIn] = useState('')
  const [sr595, setSr595] = useState<Map<string, number>>(new Map())
  const [lat595, setLat595] = useState<Map<string, number>>(new Map())
  const [busy, setBusy] = useState(false)
  const circuitRef = useRef<CircuitDoc>(circuit)
  circuitRef.current = circuit

  const sim = useRef(new IotSimClient())
  const sidRef = useRef<string | null>(null)
  const heldKeys = useRef<HeldKey[]>([])
  const pinsRef = useRef<Record<number, number>>({})
  const serialEnd = useRef<HTMLDivElement>(null)
  const real = useRef(new RealBoard())
  const realBuf = useRef('')
  const specRef = useRef<SimSpecOut | null>(null)
  const routeRef = useRef(new Map<number, number>())   // gpio → ledc channel (route events)
  const undoRef = useRef<CircuitDoc[]>([])
  const redoRef = useRef<CircuitDoc[]>([])
  const unoRef = useRef<UnoRunner | null>(null)
  const sketchRef = useRef(sketch)
  sketchRef.current = sketch
  const filesRef = useRef(files)
  filesRef.current = files
  const activeFileRef = useRef(activeFile)
  activeFileRef.current = activeFile

  const nets = useMemo(() => buildNets(circuit), [circuit])
  const netsRef = useRef(nets)
  netsRef.current = nets
  const sr595Ref = useRef(sr595)
  sr595Ref.current = sr595

  // ---- Mô phỏng điện (GĐ4): giải áp/dòng nets; nguồn phụ từ 595 Q + L293D OUT ----
  const elec = useMemo(() => {
    if (status !== 'running') return null
    const extra = new Map<string, number>()
    const setNet = (partId: string, pinId: string, v: number | null) => {
      const n = netOf(nets, { part: partId, pin: pinId })
      if (n && v != null) extra.set(n.key, v)
    }
    for (const p of circuit.parts) {
      if (p.type === 'hc595') {
        const q = lat595.get(p.id) ?? 0
        for (let i = 0; i < 8; i++) setNet(p.id, `Q${i}`, (q >> i) & 1 ? 3.3 : 0)
      } else if (p.type === 'l293d') {
        const lv = (pinId: string) => { const g = boardGpioFor(nets, { part: p.id, pin: pinId }); return g != null ? (pinStates[g] ?? 0) : 0 }
        const out = (pinId: string, en: string, inp: string) => { if (lv(en)) setNet(p.id, pinId, lv(inp) ? 3.3 : 0) }
        out('OUT1', 'EN1', 'IN1'); out('OUT2', 'EN1', 'IN2'); out('OUT3', 'EN2', 'IN3'); out('OUT4', 'EN2', 'IN4')
      }
    }
    return solveCircuit(circuit, pinStates, extra)
  }, [status, circuit, pinStates, lat595, nets])

  // ---------- tải tài liệu IoT ----------
  const { data: doc, isLoading } = useQuery({
    queryKey: ['iot-doc', slug, pid],
    queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidIot(slug, pid),
    enabled: !!slug && !!pid && project?.kind === 'Iot',
    retry: false,
  })
  useEffect(() => {
    if (doc && !loaded) {
      let f: Record<string, string> | null = null
      try { if (doc.sketchFilesJson) f = JSON.parse(doc.sketchFilesJson) } catch { /* ignore */ }
      if (!f || typeof f['sketch.ino'] !== 'string') f = { 'sketch.ino': doc.sketchSource ?? '' }
      setFiles(f)
      setSketch(f['sketch.ino'])
      setActiveFile('sketch.ino')
      setCircuit(parseCircuit(doc.circuitJson ?? ''))
      setShareToken(doc.shareToken ?? null)
      setLoaded(true)
    }
  }, [doc, loaded])

  // ---------- sự kiện sim ----------
  const onSimEvent = useCallback((kind: SimEventKind, p: any) => {
    if (kind === 'status') {
      const s = String(p?.s ?? '') as SimStatus
      if (s in STATUS_LABEL) setStatus(s)
      if (p?.msg) setBuildLog(l => l + `[status] ${p.msg}\n`)
      if (typeof p?.http === 'number' && p.http > 0) setHttpPort(p.http)
    } else if (kind === 'build') {
      setBuildLog(l => (l + (p?.d ?? '')).slice(-60_000))
    } else if (kind === 'dev' && typeof p?.raw === 'string') {
      // Sự kiện ngoại vi QEMU: route/pwm/disp/lcd/mtx/mtxc/ipin/in/rfid/dht/usonic/ir/i2cset
      const f = (p.raw as string).trim().split(/\s+/)
      if (f[0] === 'route' && f.length >= 3) {
        const g = +f[1], sig = +f[2]
        // sig 71-78 = LEDC HS ch0-7, 79-86 = LS ch0-7 (theo esp32_gpio.c)
        const ch = sig >= 79 && sig <= 86 ? sig - 79 : sig >= 71 && sig <= 78 ? sig - 71 : -1
        if (ch >= 0) routeRef.current.set(g, ch)
      } else if (f[0] === 'pwm' && f.length >= 4) {
        const ch = +f[1], freq = +f[2], duty = +f[3] / 1000
        setPwm(m => {
          const nx = { ...m }
          for (const [g, c] of routeRef.current) if (c === ch) nx[g] = { freq, duty }
          return nx
        })
      } else if (f[0] === 'disp' && f.length >= 3) {
        setDev(d => ({ ...d, [`disp:${f[1]}`]: f[2] }))
      } else if (f[0] === 'lcd' && f.length >= 4) {
        setDev(d => ({ ...d, [`lcd:${f[1]}`]: { l0: f[2], l1: f[3] } }))
      } else if (f[0] === 'mtx' && f.length >= 4) {
        const row = +f[2], byte = parseInt(f[3], 16)
        setDev(d => {
          const key = `mtx:${f[1]}`
          const arr = [...((d[key] as number[] | undefined) ?? new Array(8).fill(0))]
          if (row >= 0 && row < 8) arr[row] = byte
          return { ...d, [key]: arr }
        })
      } else if (f[0] === 'ipin' && f.length >= 3) {
        const g = +f[1], v = +f[2]
        const prev = pinsRef.current[g]
        setPinStates(m => { const nx = { ...m, [g]: v }; pinsRef.current = nx; return nx })
        if (prev !== v) setTraces(t => [...t.slice(-2999), { t: performance.now(), gpio: g, v }])
      } else if (f[0] === 'in' && f.length >= 3) {
        const g = +f[1], v = +f[2]
        setPinStates(m => { const nx = { ...m, [g]: v }; pinsRef.current = nx; return nx })
      } else if (f[0] === 'rfid' && f[1] === 'uid' && f[2]) {
        setDev(d => ({ ...d, 'rfid:0': f[2] }))
      } else if (f[0] === 'i2cset' && f.length >= 4) {
        // i2cset <addr> <reg> <val> — nhớ giá trị slave (rtc/eeprom/mpu…) theo key
        setDev(d => ({ ...d, [`i2c:${f[1]}:${f[2]}`]: f[3] }))
      }
    } else if (kind === 'serial') {
      setSerial(l => (l + (p?.d ?? '')).slice(-80_000))
    } else if (kind === 'pin') {
      const n = Number(p?.p), v = Number(p?.v)
      const prev = pinsRef.current[n]
      setPinStates(m => { const nx = { ...m, [n]: v }; pinsRef.current = nx; return nx })
      if (prev !== v) setTraces(t => [...t.slice(-2999), { t: performance.now(), gpio: n, v }])
      // keypad: khi firmware đảo chân cột → phản chiếu vào chân hàng của phím đang giữ
      for (const hk of heldKeys.current) if (hk.colGpio === n) void sim.current.setPin(sidRef.current!, hk.rowGpio, v)
      // 74HC595 (thật logic): cạnh lên SH đẩy DS vào thanh ghi; cạnh lên ST latch ra Q
      if (prev === 0 && v === 1) {
        const cur = circuitRef.current
        for (const ic of cur.parts) {
          if (ic.type !== 'hc595') continue
          const gp = (pinId: string) => boardGpioFor(netsRef.current, { part: ic.id, pin: pinId })
          const sh = gp('SH'), st = gp('ST'), ds = gp('DS')
          if (n === sh && ds != null) {
            setSr595(m => {
              const reg = ((m.get(ic.id) ?? 0) << 1 | (pinsRef.current[ds] ? 1 : 0)) & 0xff
              const nx = new Map(m); nx.set(ic.id, reg); sr595Ref.current = nx; return nx
            })
          } else if (n === st) {
            // latch: dùng reg hiện tại — lưu riêng để renderer đọc
            setLat595(m => { const nx = new Map(m); nx.set(ic.id, sr595Ref.current.get(ic.id) ?? 0); return nx })
          }
        }
      }
    } else if (kind === 'mqtt') {
      const msg: MqttMsg = { t: String(p?.t ?? ''), p: String(p?.p ?? ''), ts: Date.now() }
      setMqttLog(l => [...l.slice(-199), msg])
      const v = parseFloat(msg.p)
      if (Number.isFinite(v))
        setMqttHist(h => ({ ...h, [msg.t]: [...(h[msg.t] ?? []).slice(-119), { t: msg.ts, v }] }))
    } else if (kind === 'state' && typeof p?.raw === 'string') {
      // "state out %llx en %llx in %llx" → khôi phục mức output ban đầu
      const m = /out\s+([0-9a-f]+)/i.exec(p.raw)
      if (m) {
        const out = BigInt('0x' + m[1])
        const init: Record<number, number> = {}
        for (let g = 0; g < 40; g++) init[g] = Number((out >> BigInt(g)) & 1n)
        setPinStates(init); pinsRef.current = init
      }
    }
  }, [])

  const attach = useCallback(async (sid: string) => {
    sidRef.current = sid
    setSessionId(sid)
    const ok = await sim.current.connect(sid, onSimEvent)
    if (!ok) toast.err('Không kết nối được hub mô phỏng.')
  }, [onSimEvent])

  // re-attach nếu đã có phiên (F5 giữa chừng)
  useQuery({
    queryKey: ['iot-sim-current', slug, pid],
    queryFn: async () => {
      const s = await tw.getApiV1WorkspacesSlugProjectsPidIotSim(slug, pid).catch(() => null)
      if (s && (s.status === 'running' || s.status === 'building') && s.sessionId !== sidRef.current) {
        setStatus(s.status as SimStatus)
        if (s.engine === 'avr') setEngine('avr')
        if (s.httpPort) setHttpPort(s.httpPort)
        void attach(s.sessionId!)
      }
      return s
    },
    enabled: !!slug && !!pid && loaded,
    refetchInterval: 30_000,
  })

  useEffect(() => () => {
    const sid = sidRef.current
    if (sid) void sim.current.leave(sid)
  }, [])

  useEffect(() => { serialEnd.current?.scrollIntoView({ behavior: 'auto' }) }, [serial])

  // HC-SR04: khi sim chạy, cấu hình QEMU bắt TRIG rơi → phát ECHO đúng µs ảo
  // (lệnh "usonic <trig> <echo> <pulse_us>" — pulse_us = khoảng cách cm × 58).
  // QEMU chỉ theo 1 cặp TRIG/ECHO → cảm biến đầu tiên trong mạch được dùng.
  useEffect(() => {
    const sid = sidRef.current
    if (status !== 'running' || !sid || engine !== 'qemu') return
    const us = circuit.parts.find(p => p.type === 'ultrasonic')
    if (!us) { void sim.current.pinCommand(sid, 'usonic off'); return }
    const trig = boardGpioFor(nets, { part: us.id, pin: 'TRIG' })
    const echo = boardGpioFor(nets, { part: us.id, pin: 'ECHO' })
    if (trig == null || echo == null) return
    const us2 = Math.round(Math.max(1, Number(us.props.distance ?? 40)) * 58)
    void sim.current.pinCommand(sid, `usonic ${trig} ${echo} ${us2}`)
  }, [status, circuit, nets, engine])

  // Khi sim 'running': arm DHT22 + inject giá trị analog ban đầu + UID thẻ RFID.
  // (sliders trong canvas gửi lệnh tiếp khi người dùng kéo — đây chỉ là giá trị khởi đầu)
  useEffect(() => {
    const sid = sidRef.current
    if (status !== 'running' || !sid || engine !== 'qemu') return
    const cmd = (c: string) => void sim.current.pinCommand(sid, c)
    const spec = specRef.current
    for (const d of spec?.dhtParts ?? []) {
      const p = circuit.parts.find(x => x.id === d.partId)
      const t = Math.round(Number(p?.props.temp ?? 23.5) * 10)
      const h = Math.round(Number(p?.props.hum ?? 60) * 10)
      cmd(`dht ${d.gpio} ${t} ${h}`)
    }
    const adc = (ref: CircuitPin, mv: number) => {
      const g = boardGpioFor(nets, ref)
      const ch = g != null ? adcChannelOf(g) : null
      if (ch) cmd(`adc ${ch.unit} ${ch.ch} ${Math.round(Math.max(0, Math.min(3300, mv)))}`)
    }
    for (const p of circuit.parts) {
      const pr = p.props
      if (p.type === 'pot') adc({ part: p.id, pin: 'W' }, (Number(pr.value ?? 50) / 100) * 3300)
      else if (p.type === 'ldr') adc({ part: p.id, pin: '2' }, 3300 * Math.exp(-Number(pr.lux ?? 500) / 300))
      else if (p.type === 'tmp36') adc({ part: p.id, pin: 'OUT' }, 500 + Number(pr.temp ?? 25) * 10)
      else if (p.type === 'mq2') adc({ part: p.id, pin: 'A0' }, 300 + (Number(pr.ppm ?? 200) / 2000) * 3000)
      else if (p.type === 'soil') adc({ part: p.id, pin: 'A0' }, 3300 - (Number(pr.moist ?? 40) / 100) * 2100)
      else if (p.type === 'joystick') {
        adc({ part: p.id, pin: 'VRX' }, (Number(pr.jx ?? 50) / 100) * 3300)
        adc({ part: p.id, pin: 'VRY' }, (Number(pr.jy ?? 50) / 100) * 3300)
      } else if (p.type === 'rfid-reader') {
        const card = circuit.parts.find(c => c.type === 'rfid-card')
        if (card?.props.uid) cmd(`rfid uid ${String(card.props.uid).replace(/[^0-9a-f]/gi, '').padStart(8, '0').slice(-8)}`)
      } else if (p.type === 'mpu6050') {
        // accel regs 0x3B..0x40 (int16 BE, ±16384/g) từ props ax/ay/az (-100..100 → -1g..1g)
        const g16 = (v: unknown) => Math.round(Number(v ?? 0) * 163.84) & 0xffff
        ;[['ax', 0x3b], ['ay', 0x3d], ['az', 0x3f]] .forEach(([k, reg]) => {
          const v = k === 'az' && pr.az == null ? g16(100) : g16(pr[k as string])
          cmd(`i2cset 68 ${(reg as number).toString(16)} ${((v >> 8) & 0xff).toString(16)}`)
          cmd(`i2cset 68 ${((reg as number) + 1).toString(16)} ${(v & 0xff).toString(16)}`)
        })
      }
    }
  }, [status, engine]) // eslint-disable-line react-hooks/exhaustive-deps

  // AVR engine: khi backend báo firmware sẵn sàng → tải firmware.hex → chạy avr8js trong tab này.
  useEffect(() => {
    const sid = sidRef.current
    if (status !== 'running' || !sid || engine !== 'avr') return
    let dead = false
    ;(async () => {
      try {
        const buf = await fetchFileBytes(`/api/v1/iot/sim/${sid}/firmware`)
        const hex = new TextDecoder().decode(buf)
        if (dead) return
        unoRef.current?.dispose()
        const u = new UnoRunner()
        unoRef.current = u
        u.onPin = (g, v) => {
          const prev = pinsRef.current[g]
          setPinStates(m => { const nx = { ...m, [g]: v }; pinsRef.current = nx; return nx })
          if (prev !== v) setTraces(t => [...t.slice(-2999), { t: performance.now(), gpio: g, v }])
        }
        u.onSerial = d => setSerial(s => (s + d).slice(-80_000))
        await u.start(hex)
        setSerial(s => s + '[avr8js] Uno đang chạy trong trình duyệt.\n')
      } catch (e) {
        setSerial(s => s + `[avr8js] Không nạp được firmware: ${(e as Error).message}\n`)
      }
    })()
    return () => { dead = true; unoRef.current?.dispose(); unoRef.current = null }
  }, [status, engine]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- hành động ----------
  /** Bộ file đầy đủ = files map + nội dung file đang mở trong editor. */
  function allFiles(): Record<string, string> {
    const f = { ...filesRef.current, [activeFileRef.current]: sketchRef.current }
    if (typeof f['sketch.ino'] !== 'string') f['sketch.ino'] = ''
    return f
  }

  async function save() {
    setBusy(true)
    try {
      const f = allFiles()
      await tw.putApiV1WorkspacesSlugProjectsPidIot(slug, pid, {
        sketchSource: f['sketch.ino'], circuitJson: JSON.stringify(circuit),
        sketchFilesJson: JSON.stringify(f),
      })
      setFiles(f)
      setDirty(false)
      toast.ok('Đã lưu sketch + mạch.')
    } catch (e) { toast.err(e instanceof Error ? e.message : 'Không lưu được.') }
    finally { setBusy(false) }
  }

  async function run() {
    setBusy(true)
    setSerial(''); setBuildLog(''); setPinStates({}); pinsRef.current = {}; heldKeys.current = []; setTraces([])
    setSr595(new Map()); setLat595(new Map()); setDev({}); setPwm({}); routeRef.current.clear(); setHttpPort(0)
    try {
      const spec = buildSimSpec(circuit, nets)
      specRef.current = spec
      if (spec.warnings.length)
        setBuildLog(l => l + spec.warnings.map(w => `⚠ ${w}\n`).join(''))
      const isUno = circuit.parts.some(p => p.type === 'arduino-uno') &&
        !circuit.parts.some(p => p.type === 'esp32-devkit')
      const fqbn = isUno ? 'arduino:avr:uno' : 'esp32:esp32:esp32'
      const f = allFiles()
      const r = await tw.postApiV1WorkspacesSlugProjectsPidIotSim(slug, pid, {
        sketchSource: f['sketch.ino'], circuitJson: JSON.stringify(circuit),
        sketchFilesJson: JSON.stringify(f),
        fqbn, libs: libs.trim() || undefined,
        i2cDev0: spec.i2cDev0, i2cDev1: spec.i2cDev1, spiDev: spec.spiDev, devIn: spec.devIn,
      })
      setFiles(f)
      setDirty(false)
      setEngine(r.engine === 'avr' ? 'avr' : 'qemu')
      setStatus('building')
      setPanel('build')
      await attach(r.sessionId!)
    } catch (e) { toast.err(e instanceof Error ? e.message : 'Không khởi động được mô phỏng.') }
    finally { setBusy(false) }
  }

  async function stop() {
    const sid = sidRef.current
    if (!sid) return
    setBusy(true)
    try { await tw.deleteApiV1IotSimSid(sid) } catch { /* phiên có thể đã đóng */ }
    await sim.current.leave(sid)
    sidRef.current = null; setSessionId(null)
    setStatus('stopped')
    setBusy(false)
  }

  function injectPin(gpio: number, level: number | null) {
    if (engine === 'avr') { unoRef.current?.setPin(gpio, level); return }
    if (sidRef.current) void sim.current.setPin(sidRef.current, gpio, level)
  }

  // ---------- undo/redo mạch ----------
  function commitCircuit(d: CircuitDoc) {
    undoRef.current.push(circuitRef.current)
    if (undoRef.current.length > 100) undoRef.current.shift()
    redoRef.current = []
    setCanUndo(true); setCanRedo(false)
    setCircuit(d); setDirty(true)
  }
  function undo() {
    const prev = undoRef.current.pop()
    if (prev == null) return
    redoRef.current.push(circuitRef.current)
    setCanUndo(undoRef.current.length > 0); setCanRedo(true)
    setCircuit(prev); setDirty(true)
  }
  function redo() {
    const nx = redoRef.current.pop()
    if (nx == null) return
    undoRef.current.push(circuitRef.current)
    setCanRedo(redoRef.current.length > 0); setCanUndo(true)
    setCircuit(nx); setDirty(true)
  }
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z') return
      const t = e.target as HTMLElement
      if (t.closest('.monaco-editor, input, textarea')) return // Monaco tự undo
      e.preventDefault()
      if (e.shiftKey) redo(); else undo()
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])

  // ---------- chia sẻ read-only ----------
  async function toggleShare() {
    setBusy(true)
    try {
      const r = await tw.postApiV1WorkspacesSlugProjectsPidIotShare(slug, pid, { enable: !shareToken })
      const tok = r.token ?? null
      setShareToken(tok)
      if (tok) {
        const url = `${location.origin}/iot/shared/${tok}`
        try { await navigator.clipboard.writeText(url); toast.ok('Đã bật share — link đã copy.') }
        catch { toast.ok(`Share: ${url}`) }
      } else toast.ok('Đã tắt share link.')
    } catch (e) { toast.err(e instanceof Error ? e.message : 'Không đổi được share.') }
    finally { setBusy(false) }
  }

  // ---------- multi-file sketch ----------
  function switchFile(name: string) {
    if (name === activeFile) return
    const cur = sketchRef.current
    setFiles(f => ({ ...f, [activeFile]: cur }))
    setSketch(files[name] ?? '')
    setActiveFile(name)
  }
  function addFile() {
    const name = window.prompt('Tên file mới (vd: utils.h, config.cpp):', '')
    if (!name) return
    const clean = name.trim()
    if (!/^[\w.\-]{1,64}$/.test(clean) || clean === 'sketch.ino' || files[clean] != null) {
      toast.err('Tên file không hợp lệ hoặc đã tồn tại.')
      return
    }
    setFiles(f => ({ ...f, [activeFile]: sketchRef.current, [clean]: clean.endsWith('.h') ? '#pragma once\n' : '' }))
    setSketch(clean.endsWith('.h') ? '#pragma once\n' : '')
    setActiveFile(clean)
    setDirty(true)
  }
  function removeFile(name: string) {
    if (name === 'sketch.ino') { toast.err('Không xóa được file chính sketch.ino.'); return }
    const nx = { ...files }
    delete nx[name]
    setFiles(nx)
    if (activeFile === name) { setActiveFile('sketch.ino'); setSketch(nx['sketch.ino'] ?? '') }
    setDirty(true)
  }

  /** Remote IR: phát khung NEC qua lệnh `ir` của QEMU (timing thật trên chân OUT). */
  function onIrRemote(code: number) {
    if (!sidRef.current || status !== 'running') { toast.err('Mô phỏng chưa chạy.'); return }
    const rx = circuit.parts.find(p => p.type === 'ir-receiver')
    if (!rx) { toast.err('Chưa có đầu thu IR trên mạch — thêm "Đầu thu IR".'); return }
    const gpio = boardGpioFor(nets, { part: rx.id, pin: 'OUT' })
    if (gpio == null) { toast.err('Chưa nối chân OUT của đầu thu IR vào GPIO.'); return }
    // Đầu thu thật (VS1838B) có pull-up nội → idle HIGH; QEMU input trôi LOW
    // nên bias chân lên HIGH trước, rồi mới phát khung NEC.
    void sim.current.pinCommand(sidRef.current, `set ${gpio} 1`)
    void sim.current.pinCommand(sidRef.current, `ir ${gpio} ${code.toString(16)}`)
  }

  /** RFID: thẻ chạm đầu đọc → nạp UID vào slave RC522 thật (SPI), fallback UART. */
  function onRfidTap(_cardId: string, uid: string) {
    if (!sidRef.current || status !== 'running') { toast.err('Mô phỏng chưa chạy.'); return }
    const hasReal = circuit.parts.some(p => p.type === 'rfid-reader')
    const hex = uid.replace(/[^0-9a-f]/gi, '').padStart(8, '0').slice(-8)
    if (hasReal && engine === 'qemu') void sim.current.pinCommand(sidRef.current, `rfid uid ${hex}`)
    else void sim.current.writeSerial(sidRef.current, `RFID:${uid}\n`)
    toast.ok(`Đã quẹt thẻ ${uid}`)
  }

  function mqttPublish(topic: string, payload: string, retain = false) {
    if (!sidRef.current) return
    setMqttLog(l => [...l.slice(-199), { t: topic, p: payload, ts: Date.now(), self: true }])
    void sim.current.publishMqtt(sidRef.current, topic, payload, retain)
  }

  function addWidget() {
    if (!widgetForm.topic.trim()) { toast.err('Nhập topic MQTT cho widget.'); return }
    const w: DashWidget = { id: newId('wd'), type: widgetForm.type, topic: widgetForm.topic.trim(), label: widgetForm.label.trim() || widgetForm.topic.trim() }
    commitCircuit({ ...circuitRef.current, dashboard: [...(circuitRef.current.dashboard ?? []), w] })
    setWidgetForm(f => ({ ...f, topic: '', label: '' }))
  }
  function removeWidget(id: string) {
    commitCircuit({ ...circuitRef.current, dashboard: (circuitRef.current.dashboard ?? []).filter(w => w.id !== id) })
  }

  /** Keypad: nhấn phím → nối hàng với cột (theo dõi mức cột, inject vào hàng). */
  function onKeypad(ref: { part: string; row: string; col: string }, down: boolean) {
    const rowGpio = boardGpioFor(nets, { part: ref.part, pin: ref.row })
    const colGpio = boardGpioFor(nets, { part: ref.part, pin: ref.col })
    if (rowGpio == null || colGpio == null) return
    if (down) {
      heldKeys.current = [...heldKeys.current.filter(k => !(k.part === ref.part && k.rowGpio === rowGpio && k.colGpio === colGpio)),
        { part: ref.part, rowGpio, colGpio }]
      injectPin(rowGpio, pinsRef.current[colGpio] ?? 1)
    } else {
      heldKeys.current = heldKeys.current.filter(k => !(k.part === ref.part && k.rowGpio === rowGpio && k.colGpio === colGpio))
      injectPin(rowGpio, null)
    }
  }

  const [labId, setLabId] = useState<string | null>(null)
  const [grade, setGrade] = useState<{ desc: string; pass: boolean }[] | null>(null)

  function loadLab(id: string) {
    const lab = IOT_LABS.find(l => l.id === id)
    if (!lab) return
    setFiles({ 'sketch.ino': lab.sketch })
    setActiveFile('sketch.ino')
    setSketch(lab.sketch)
    setLibs(lab.libs ?? '')
    commitCircuit(parseCircuit(lab.circuit))
    setLabId(id); setGrade(null)
    setDirty(true)
    toast.ok(`Đã nạp ${lab.name}.`)
  }

  /** Chấm bài: đánh giá checks của preset theo log serial / trace chân / MQTT. */
  function runGrade() {
    const lab = IOT_LABS.find(l => l.id === labId)
    if (!lab?.checks?.length) { toast.err('Bài này không có tiêu chí chấm — nạp từ "Bài lab mẫu".'); return }
    const seen = (gpio: number, v: number) => pinStates[gpio] === v || traces.some(e => e.gpio === gpio && e.v === v)
    const res = lab.checks.map(c => {
      let pass = false
      if (c.type === 'serial') pass = !!c.pattern && new RegExp(c.pattern).test(serial)
      else if (c.type === 'mqtt') pass = !!c.topic && mqttLog.some(m => m.t === c.topic && (!c.pattern || new RegExp(c.pattern).test(m.p)))
      else if (c.type === 'pin' && c.gpio != null) {
        if (c.expect === 'toggle') pass = traces.filter(e => e.gpio === c.gpio).length >= 2
        else if (c.expect === 'saw0') pass = seen(c.gpio, 0)
        else pass = seen(c.gpio, 1)
      }
      return { desc: c.desc, pass }
    })
    setGrade(res); setPanel('grade')
  }

  function addPart(type: string) {
    const cx = 60 + Math.random() * 400, cy = 60 + Math.random() * 200
    commitCircuit({ ...circuitRef.current, parts: [...circuitRef.current.parts, { id: newId(type.slice(0, 3)), type, x: Math.round(cx / 8) * 8, y: Math.round(cy / 8) * 8, props: type === 'led' ? { color: 'red' } : {} }] })
  }

  function onCircuit(d: CircuitDoc) { commitCircuit(d) }
  function onProbePin(ref: CircuitPin) {
    // que đỏ A → que đen B → reset về A
    if (!probeA || (probeA && probeB)) { setProbeA(ref); setProbeB(null); setPanel('meter') }
    else { setProbeB(ref); setPanel('meter') }
  }
  function onSketch(v: string) { setSketch(v); setDirty(true) }

  async function sendSerial() {
    if (!serialIn.trim()) return
    if (boardMode === 'real') {
      if (!realOn) return
      await real.current.write(serialIn + '\n')
    } else {
      if (!sidRef.current) return
      await sim.current.writeSerial(sidRef.current, serialIn)
    }
    setSerialIn('')
  }

  /** Dữ liệu UART từ board thật — gom dòng, parse "PIN:<g>:<0|1>" để phản chiếu chân lên mạch. */
  const onRealData = useCallback((chunk: string) => {
    realBuf.current += chunk
    const lines = realBuf.current.split(/\r?\n/)
    realBuf.current = lines.pop() ?? ''
    for (const line of lines) {
      const m = /^PIN:(\d+):([01])\s*$/.exec(line)
      if (m) {
        const g = Number(m[1]), v = Number(m[2])
        const prev = pinsRef.current[g]
        setPinStates(s => { const nx = { ...s, [g]: v }; pinsRef.current = nx; return nx })
        if (prev !== v) setTraces(t => [...t.slice(-2999), { t: performance.now(), gpio: g, v }])
      } else {
        setSerial(s => (s + line + '\n').slice(-80_000))
      }
    }
  }, [])

  async function connectReal() {
    if (!realBoardSupported()) { toast.err('Trình duyệt không hỗ trợ Web Serial — dùng Chrome/Edge.'); return }
    const ok = await real.current.connect(onRealData)
    if (ok) { setRealOn(true); setStatus('running'); toast.ok('Đã kết nối board thật qua Serial.') }
    else toast.err('Không kết nối được board.')
  }
  async function disconnectReal() {
    await real.current.disconnect()
    setRealOn(false); setStatus('idle')
  }

  async function flashReal() {
    if (!sessionId) { toast.err('Chưa có firmware — nhấn "Biên dịch & chạy" (chế độ Sim) một lần để build trước.'); return }
    if (realOn) await disconnectReal()
    setPanel('serial')
    setFlashPct(0)
    try {
      setSerial(s => s + '[esp] Đang tải flash_image.bin…\n')
      const image = await downloadFirmware(sessionId)
      setSerial(s => s + `[esp] Firmware ${(image.byteLength / 1024).toFixed(0)} KB — chọn cổng COM của board…\n`)
      await flashEsp32(image, l => setSerial(s => (s + l + '\n').slice(-80_000)), setFlashPct)
      toast.ok('Đã nạp firmware vào board thật.')
    } catch (e) {
      if ((e as Error).name === 'NotFoundError') setSerial(s => s + '[esp] Đã huỷ chọn cổng.\n')
      else { toast.err(`Nạp thất bại: ${(e as Error).message}`); setSerial(s => s + `[esp] Lỗi: ${(e as Error).message}\n`) }
    } finally { setFlashPct(null) }
  }

  function clearSerial() { setSerial('') }

  if (projLoading || isLoading || !project) return <div className="flex h-dvh items-center justify-center"><Spinner size={26} /></div>
  if (project.kind !== 'Iot')
    return <div className="p-10 text-sm text-2">Project này không phải loại IoT. <Link className="text-dntu-600 underline" to={`/${slug}/projects/${pid}`}>Về trang project</Link></div>

  const st = STATUS_LABEL[status]
  const running = status === 'running' || status === 'building'

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      {/* ---- thanh công cụ ---- */}
      <div className="flex items-center gap-3 border-b border-app px-4 py-2.5">
        <Link to={`/${slug}/projects`} className="flex items-center gap-1.5 text-[13px] text-3 hover:text-1">
          <ArrowLeft size={15} /> Projects
        </Link>
        <span className="text-3">/</span>
        <span className="flex items-center gap-2 text-[14px] font-semibold text-1">
          <Cpu size={16} className="text-dntu-600" /> {project.name}
        </span>
        <span className="rounded-md border border-dntu-200 bg-dntu-50 px-1.5 py-0.5 text-[11px] font-medium text-dntu-700 dark:border-dntu-800 dark:bg-dntu-950 dark:text-dntu-300">IoT Lab</span>
        <span className={cx('rounded-md px-2 py-0.5 text-[11.5px] font-medium', st.cls)}>{st.text}</span>
        {engine === 'avr' && <span className="rounded-md border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10.5px] font-medium text-amber-700 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300">avr8js</span>}
        {httpPort > 0 && status === 'running' && (
          <a href={`http://localhost:${httpPort}`} target="_blank" rel="noreferrer"
            className="btn btn-outline btn-sm" title={`Web server trong firmware — localhost:${httpPort} → guest:80`}>
            <Globe size={13} /> :{httpPort}
          </a>
        )}
        <div className="ml-auto flex items-center gap-2">
          <button className="btn btn-outline btn-sm" onClick={undo} disabled={!canUndo} title="Hoàn tác mạch (Ctrl+Z)">
            <Undo2 size={14} />
          </button>
          <button className="btn btn-outline btn-sm" onClick={redo} disabled={!canRedo} title="Làm lại (Ctrl+Shift+Z)">
            <Redo2 size={14} />
          </button>
          <input className="input input-sm w-36 font-mono text-[11px]" placeholder="libs (vd: Servo)"
            value={libs} onChange={e => setLibs(e.target.value)}
            title="Thư viện Arduino cài kèm khi biên dịch (tên@ver, cách nhau bởi dấu phẩy)" />
          <select className="input input-sm w-auto text-[12px]" defaultValue=""
            onChange={e => { if (e.target.value) loadLab(e.target.value); e.target.value = '' }}
            title="Nạp bài lab mẫu (sketch + mạch)">
            <option value="" disabled>Bài lab mẫu…</option>
            {IOT_LABS.map(l => <option key={l.id} value={l.id} title={l.desc}>{l.name}</option>)}
          </select>
          <button className="btn btn-outline btn-sm" onClick={save} disabled={busy || !dirty}>
            <Save size={14} /> Lưu{dirty ? ' •' : ''}
          </button>
          <button className={cx('btn btn-sm', shareToken ? 'btn-outline text-dntu-600' : 'btn-outline')}
            onClick={toggleShare} disabled={busy}
            title={shareToken ? 'Share đang bật — bấm để tắt (link read-only /iot/shared/<token>)' : 'Chia sẻ sketch+mạch qua link read-only'}>
            {shareToken ? <Link2 size={14} /> : <Share2 size={14} />} Share
          </button>
          <button className="btn btn-outline btn-sm" onClick={runGrade} disabled={status !== 'running'}
            title="Chấm bài theo tiêu chí của lab preset đang nạp">
            <ClipboardCheck size={14} /> Chấm bài
          </button>
          <button className={cx('btn btn-sm', boardMode === 'real' ? 'btn-primary' : 'btn-outline')}
            onClick={() => setBoardMode(m => m === 'sim' ? 'real' : 'sim')}
            title="Chuyển chế độ mô phỏng QEMU ↔ board ESP32 thật (Web Serial)">
            <Usb size={14} /> {boardMode === 'sim' ? 'Sim' : 'Board thật'}
          </button>
          {boardMode === 'real' && (<>
            <button className="btn btn-outline btn-sm" onClick={flashReal} disabled={flashPct != null}
              title="Nạp firmware đã biên dịch vào board ESP32 thật (esptool qua Web Serial)">
              {flashPct != null ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
              Nạp firmware{flashPct != null ? ` ${flashPct}%` : ''}
            </button>
            {!realOn
              ? <button className="btn btn-primary btn-sm" onClick={connectReal} disabled={flashPct != null}><Cable size={14} /> Kết nối board</button>
              : <button className="btn btn-outline btn-sm text-dntu-600" onClick={disconnectReal}><Square size={13} /> Ngắt board</button>}
          </>)}
          {boardMode === 'sim' && (!running ? (
            <button className="btn btn-primary btn-sm" onClick={run} disabled={busy}>
              {busy ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />} Biên dịch &amp; chạy
            </button>
          ) : (
            <button className="btn btn-outline btn-sm text-dntu-600" onClick={stop} disabled={busy}>
              <Square size={13} /> Dừng
            </button>
          ))}
        </div>
      </div>

      {/* ---- 3 cột: palette | editor | mạch ---- */}
      <div className="flex min-h-0 flex-1">
        <div className="w-[168px] shrink-0 space-y-1 overflow-y-auto border-r border-app p-2.5">
          <div className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wide text-3">Linh kiện</div>
          {PALETTE.map((p, i) => p.sep ? (
            <div key={`sep${i}`} className="px-1 pb-0.5 pt-2 text-[10px] font-semibold uppercase tracking-wide text-4 first:pt-0">{p.sep}</div>
          ) : (
            <button key={p.type} onClick={() => addPart(p.type)}
              className="flex w-full items-center gap-2 rounded-lg border border-app px-2.5 py-2 text-left text-[12.5px] text-1 hover:border-dntu-400 hover:bg-dntu-50 dark:hover:bg-dntu-950">
              <Plus size={13} className="text-3" /> {p.name}
              {p.badge && <span className="ml-auto rounded bg-amber-100 px-1 text-[9.5px] text-amber-700 dark:bg-amber-950 dark:text-amber-300">{p.badge}</span>}
            </button>
          ))}
          <div className="mt-3 rounded-lg border border-dashed border-app p-2 text-[11px] leading-relaxed text-3">
            Nhấp chân linh kiện → nhấp chân kia để nối dây. Chuột phải để xóa. Kéo để di chuyển.
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* tab multi-file sketch */}
          <div className="flex shrink-0 items-center gap-0.5 overflow-x-auto border-b border-app bg-app px-1.5 py-1">
            {Object.keys(files).map(name => (
              <div key={name}
                className={cx('group flex items-center gap-1 rounded-md border px-2 py-1 font-mono text-[11px]',
                  name === activeFile ? 'border-dntu-300 bg-dntu-50 text-dntu-700 dark:border-dntu-800 dark:bg-dntu-950 dark:text-dntu-300' : 'border-transparent text-3 hover:bg-ink-100 dark:hover:bg-ink-800')}
                onClick={() => switchFile(name)}>
                {name}
                {name !== 'sketch.ino' && (
                  <button className="hidden text-3 hover:text-dntu-600 group-hover:block" title="Xóa file"
                    onClick={e => { e.stopPropagation(); removeFile(name) }}>
                    <X size={11} />
                  </button>
                )}
              </div>
            ))}
            <button className="ml-1 flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] text-3 hover:bg-ink-100 hover:text-1 dark:hover:bg-ink-800"
              onClick={addFile} title="Thêm file sketch (.h/.cpp/.ino)">
              <FilePlus size={12} /> File
            </button>
          </div>
          <div className="flex-1 min-h-0"><SketchEditor key={activeFile} value={sketch} onChange={onSketch} fileName={activeFile} /></div>
        </div>

        <div className="flex w-[46%] min-w-0 flex-col border-l border-app">
          {!!elec?.warnings.length && (
            <div className="shrink-0 border-b border-amber-300 bg-amber-50 px-3 py-1.5 text-[11.5px] text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
              {elec.warnings.map((w, i) => <div key={i}>⚠ {w}</div>)}
            </div>
          )}
          <div className="flex shrink-0 items-center justify-end gap-1 border-b border-app px-2 py-1">
            <button onClick={() => setView3d(false)}
              className={cx('rounded-md px-2 py-0.5 text-[11px] font-medium', !view3d ? 'bg-ink-100 text-1 dark:bg-ink-800' : 'text-3 hover:text-1')}>2D</button>
            <button onClick={() => setView3d(true)}
              className={cx('rounded-md px-2 py-0.5 text-[11px] font-medium', view3d ? 'bg-ink-100 text-1 dark:bg-ink-800' : 'text-3 hover:text-1')}>3D</button>
          </div>
          <div className="flex-1 min-h-0 overflow-auto">
            {view3d ? (
              <Board3D doc={circuit} pinStates={pinStates} elec={elec} running={status === 'running'} />
            ) : (
              <CircuitCanvas doc={circuit} pinStates={pinStates} running={status === 'running'}
                onChange={onCircuit} onInjectPin={injectPin} onKeypad={onKeypad}
                onIrRemote={onIrRemote} onRfidTap={onRfidTap} elec={elec} ic595={lat595}
                onPinCommand={cmd => { if (sidRef.current) void sim.current.pinCommand(sidRef.current, cmd) }}
                dev={dev} pwm={pwm} devMap={specRef.current?.devMap}
                probeMode={probeMode} probeA={probeA} probeB={probeB} onProbePin={onProbePin} />
            )}
          </div>
        </div>
      </div>

      {/* ---- panel dưới: serial / build / pins ---- */}
      <div className="flex h-[216px] shrink-0 flex-col border-t border-app">
        <div className="flex items-center gap-1 border-b border-app px-3 py-1.5">
          {([
            ['serial', 'Serial monitor', <TerminalSquare key="i" size={14} />],
            ['build', 'Build log', <Bug key="i" size={14} />],
            ['pins', 'Chân GPIO', <Cable key="i" size={14} />],
            ['mqtt', 'MQTT', <Rss key="i" size={14} />],
            ['dash', 'Dashboard', <LayoutDashboard key="i" size={14} />],
            ['meter', 'Đồng hồ', <Gauge key="i" size={14} />],
            ['scope', 'Logic', <Waves key="i" size={14} />],
            ['grade', 'Chấm bài', <ClipboardCheck key="i" size={14} />],
            ['docs', 'Linh kiện', <BookOpen key="i" size={14} />],
            ['perf', 'Hiệu năng', <Activity key="i" size={14} />],
          ] as const).map(([k, label, icon]) => (
            <button key={k} onClick={() => setPanel(k)}
              className={cx('flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[12px] font-medium',
                panel === k ? 'bg-ink-100 text-1 dark:bg-ink-800' : 'text-3 hover:text-1')}>
              {icon} {label}
            </button>
          ))}
          {panel === 'meter' && (
            <button onClick={() => { setProbeMode(m => !m); setProbeA(null); setProbeB(null) }}
              className={cx('ml-2 rounded-md px-2.5 py-1 text-[12px] font-medium',
                probeMode ? 'bg-dntu-100 text-dntu-700 dark:bg-dntu-950 dark:text-dntu-300' : 'text-3 hover:text-1')}>
              {probeMode ? '● Đang đo — bấm chân trên mạch' : 'Bật que đo'}
            </button>
          )}
          {sessionId && <span className="ml-auto flex items-center gap-1.5 font-mono text-[10.5px] text-3"><Radio size={11} className="text-emerald-500" />{sessionId.slice(0, 8)}</span>}
        </div>

        {panel === 'serial' && (
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 overflow-y-auto bg-[#14161b] px-3 py-2 font-mono text-[12px] leading-relaxed text-[#c9d1d9]">
              {serial ? <pre className="whitespace-pre-wrap">{serial}</pre> : <span className="text-[#4a4f57]">Chưa có dữ liệu — serial UART0 của firmware sẽ hiện ở đây…</span>}
              <div ref={serialEnd} />
            </div>
            <div className="flex gap-2 border-t border-app p-2">
              <input className="input input-sm flex-1 font-mono" placeholder="Gửi chuỗi vào UART firmware…" value={serialIn}
                onChange={e => setSerialIn(e.target.value)} onKeyDown={e => e.key === 'Enter' && void sendSerial()}
                disabled={status !== 'running'} />
              <button className="btn btn-outline btn-sm" onClick={sendSerial} disabled={status !== 'running' || !serialIn}>Gửi</button>
              <button className="btn btn-outline btn-sm" onClick={clearSerial} title="Xóa màn hình"><Trash2 size={13} /></button>
            </div>
          </div>
        )}

        {panel === 'build' && (
          <div className="min-h-0 flex-1 overflow-y-auto bg-[#14161b] px-3 py-2 font-mono text-[12px] leading-relaxed text-[#c9d1d9]">
            {buildLog ? <pre className="whitespace-pre-wrap">{buildLog}</pre> : <span className="text-[#4a4f57]">Log biên dịch arduino-cli sẽ hiện ở đây khi bấm “Biên dịch &amp; chạy”…</span>}
          </div>
        )}

        {panel === 'mqtt' && (
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 overflow-y-auto bg-[#14161b] px-3 py-2 font-mono text-[12px] leading-relaxed">
              {mqttLog.length ? mqttLog.map((m, i) => (
                <div key={i} className="flex gap-2">
                  <span className="text-[#4a4f57]">{new Date(m.ts).toLocaleTimeString('vi-VN')}</span>
                  <span className={m.self ? 'text-[#5d9cec]' : 'text-[#00a57d]'}>{m.self ? '→' : '←'}</span>
                  <span className="text-[#f5a524]">{m.t}</span>
                  <span className="text-[#c9d1d9]">{m.p}</span>
                </div>
              )) : <span className="text-[#4a4f57]">Chưa có message — firmware publish sẽ hiện ở đây (broker trong container, 10.0.2.2:1883)…</span>}
            </div>
            <div className="flex gap-2 border-t border-app p-2">
              <input className="input input-sm w-56 font-mono" placeholder="topic (vd: dntu/iot/led)" value={mqttForm.topic}
                onChange={e => setMqttForm(f => ({ ...f, topic: e.target.value }))} disabled={status !== 'running'} />
              <input className="input input-sm flex-1 font-mono" placeholder="payload" value={mqttForm.payload}
                onChange={e => setMqttForm(f => ({ ...f, payload: e.target.value }))} disabled={status !== 'running'}
                onKeyDown={e => e.key === 'Enter' && mqttForm.topic && mqttPublish(mqttForm.topic, mqttForm.payload)} />
              <button className="btn btn-outline btn-sm" disabled={status !== 'running' || !mqttForm.topic}
                onClick={() => mqttPublish(mqttForm.topic, mqttForm.payload)}>Publish</button>
            </div>
          </div>
        )}

        {panel === 'dash' && (
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex items-center gap-2 border-b border-app px-3 py-1.5">
              <select className="input input-sm w-auto text-[12px]" value={widgetForm.type}
                onChange={e => setWidgetForm(f => ({ ...f, type: e.target.value as DashWidget['type'] }))}>
                <option value="gauge">Gauge</option><option value="switch">Công tắc</option>
                <option value="chart">Biểu đồ</option><option value="text">Text</option>
              </select>
              <input className="input input-sm w-48 font-mono" placeholder="topic (vd: dntu/iot/temp)" value={widgetForm.topic}
                onChange={e => setWidgetForm(f => ({ ...f, topic: e.target.value }))} />
              <input className="input input-sm w-36" placeholder="nhãn" value={widgetForm.label}
                onChange={e => setWidgetForm(f => ({ ...f, label: e.target.value }))} />
              <button className="btn btn-outline btn-sm" onClick={addWidget}><Plus size={13} /> Thêm widget</button>
              {status !== 'running' && <span className="ml-auto text-[11px] text-3">chạy mô phỏng để dữ liệu cập nhật</span>}
            </div>
            <div className="grid min-h-0 flex-1 auto-rows-min grid-cols-4 gap-3 overflow-y-auto p-3">
              {(circuit.dashboard ?? []).map(w => {
                const last = mqttLog.filter(m => m.t === w.topic).at(-1)
                const v = last ? parseFloat(last.p) : NaN
                const hist = mqttHist[w.topic] ?? []
                const min = w.min ?? 0, max = w.max ?? 100
                const frac = Number.isFinite(v) ? Math.min(1, Math.max(0, (v - min) / (max - min))) : 0
                return (
                  <div key={w.id} className="rounded-lg border border-app bg-card p-3">
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="text-[12px] font-medium text-1">{w.label}</span>
                      <button className="text-3 hover:text-dntu-600" onClick={() => removeWidget(w.id)} title="Xóa widget"><Trash2 size={12} /></button>
                    </div>
                    <div className="font-mono text-[10px] text-3 mb-2 truncate">{w.topic}</div>
                    {w.type === 'gauge' && (
                      <div>
                        <svg viewBox="0 0 100 54" className="w-full">
                          <path d="M 10 50 A 40 40 0 0 1 90 50" fill="none" stroke="#e5e2da" strokeWidth="9" strokeLinecap="round" />
                          <path d="M 10 50 A 40 40 0 0 1 90 50" fill="none" stroke="#ab1f24" strokeWidth="9" strokeLinecap="round"
                            strokeDasharray={`${frac * 125.6} 125.6`} />
                        </svg>
                        <div className="text-center font-mono text-[16px] font-semibold text-1">{Number.isFinite(v) ? v.toFixed(1) : '—'}</div>
                        <div className="text-center font-mono text-[9px] text-3">{min} – {max}</div>
                      </div>
                    )}
                    {w.type === 'switch' && (
                      <button className={cx('w-full rounded-md border px-3 py-2 font-mono text-[13px] font-semibold',
                        last?.p === '1' || last?.p === 'on' ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' : 'border-app bg-app text-3')}
                        disabled={status !== 'running'}
                        onClick={() => mqttPublish(w.topic, last?.p === '1' || last?.p === 'on' ? '0' : '1')}>
                        {last?.p === '1' || last?.p === 'on' ? 'ON' : 'OFF'}
                      </button>
                    )}
                    {w.type === 'chart' && (
                      <svg viewBox="0 0 120 40" className="w-full" preserveAspectRatio="none">
                        {hist.length > 1 && (() => {
                          const vs = hist.map(h => h.v)
                          const lo = Math.min(...vs), hi = Math.max(...vs), span = hi - lo || 1
                          const pts = hist.map((h, i) => `${(i / (hist.length - 1)) * 118 + 1},${37 - ((h.v - lo) / span) * 34}`).join(' ')
                          return <polyline points={pts} fill="none" stroke="#ab1f24" strokeWidth="1.4" />
                        })()}
                        {hist.length <= 1 && <text x="60" y="24" textAnchor="middle" fontSize="8" fill="#8a8f98">chưa có dữ liệu</text>}
                      </svg>
                    )}
                    {w.type === 'text' && <div className="rounded bg-app px-2 py-1.5 font-mono text-[13px] text-1">{last?.p ?? '—'}</div>}
                  </div>
                )
              })}
              {!(circuit.dashboard ?? []).length && (
                <div className="col-span-4 rounded-lg border border-dashed border-app p-6 text-center text-[12px] text-3">
                  Chưa có widget — thêm gauge/công tắc/biểu đồ gắn với topic MQTT của firmware ở thanh trên.
                </div>
              )}
            </div>
          </div>
        )}

        {panel === 'meter' && (
          <div className="flex min-h-0 flex-1 items-center gap-6 overflow-x-auto p-4">
            {(() => {
              const vn = (ref: CircuitPin | null) => {
                if (!ref) return null
                const n = netOf(nets, ref)
                return n ? (elec?.netV.get(n.key) ?? null) : null
              }
              const va = vn(probeA), vb = vn(probeB)
              const sameNet = probeA && probeB && netOf(nets, probeA)?.key === netOf(nets, probeB)?.key
              const elemI = probeA ? [...(elec?.elemI.entries() ?? [])].filter(([k]) => k.split(':')[0] === probeA.part) : []
              return (<>
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-dntu-600 font-mono text-[12px] font-bold text-white">A</span>
                  <div>
                    <div className="font-mono text-[11px] text-3">{probeA ? `${probeA.part}:${probeA.pin}` : 'chưa chạm'}</div>
                    <div className="font-mono text-[18px] font-semibold text-1">{va != null ? `${va.toFixed(3)} V` : '—'}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink-800 font-mono text-[12px] font-bold text-white dark:bg-ink-200 dark:text-ink-900">B</span>
                  <div>
                    <div className="font-mono text-[11px] text-3">{probeB ? `${probeB.part}:${probeB.pin}` : 'chưa chạm'}</div>
                    <div className="font-mono text-[18px] font-semibold text-1">{vb != null ? `${vb.toFixed(3)} V` : '—'}</div>
                  </div>
                </div>
                <div className="rounded-lg border border-app px-3 py-2">
                  <div className="text-[10.5px] uppercase tracking-wide text-3">ΔV (A−B)</div>
                  <div className="font-mono text-[16px] font-semibold text-1">{va != null && vb != null ? `${(va - vb).toFixed(3)} V` : '—'}</div>
                </div>
                {probeA && probeB && (
                  <div className={cx('rounded-lg border px-3 py-2', sameNet ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-950/40' : 'border-app')}>
                    <div className="text-[10.5px] uppercase tracking-wide text-3">Thông mạch</div>
                    <div className={cx('font-mono text-[16px] font-semibold', sameNet ? 'text-emerald-600 dark:text-emerald-300' : 'text-1')}>{sameNet ? 'THÔNG' : 'HỞ'}</div>
                  </div>
                )}
                {elemI.length > 0 && (
                  <div className="rounded-lg border border-app px-3 py-2">
                    <div className="text-[10.5px] uppercase tracking-wide text-3">Dòng qua {probeA?.part}</div>
                    {elemI.map(([k, i]) => <div key={k} className="font-mono text-[13px] text-1">{k}: {i.toFixed(2)} mA</div>)}
                  </div>
                )}
                {!probeMode && <span className="text-[12px] text-3">Bấm “Bật que đo” rồi chạm vào chân linh kiện trên mạch.</span>}
                {probeMode && !elec && <span className="text-[12px] text-amber-600">Chạy mô phỏng để có số đo.</span>}
              </>)
            })()}
          </div>
        )}

        {panel === 'scope' && (
          <div className="min-h-0 flex-1 overflow-hidden p-2">
            <LogicAnalyzer traces={traces} running={status === 'running'} />
          </div>
        )}

        {panel === 'grade' && (
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {!grade ? (
              <div className="text-[12.5px] text-3">Nạp một "Bài lab mẫu" rồi bấm <b>Chấm bài</b> — hệ thống kiểm tra serial, mức chân GPIO và message MQTT theo tiêu chí của lab.</div>
            ) : (
              <div className="max-w-xl space-y-2">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[13px] font-semibold text-1">Kết quả chấm — {IOT_LABS.find(l => l.id === labId)?.name}</span>
                  <span className={cx('rounded-md px-2 py-0.5 font-mono text-[12px] font-semibold',
                    grade.every(g => g.pass) ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300')}>
                    {grade.filter(g => g.pass).length}/{grade.length} đạt
                  </span>
                </div>
                {grade.map((g, i) => (
                  <div key={i} className={cx('flex items-center gap-2.5 rounded-lg border px-3 py-2 text-[12.5px]',
                    g.pass ? 'border-emerald-400/50 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300' : 'border-app bg-card text-2')}>
                    <span className={cx('flex h-5 w-5 items-center justify-center rounded-full font-mono text-[10px] font-bold text-white',
                      g.pass ? 'bg-emerald-500' : 'bg-ink-300 dark:bg-ink-600')}>{g.pass ? '✓' : '·'}</span>
                    {g.desc}
                  </div>
                ))}
                {!grade.every(g => g.pass) && <div className="pt-1 text-[11.5px] text-3">Gợi ý: bấm lại <b>Chấm bài</b> sau khi mạch/firmware đáp ứng thêm tiêu chí (ví dụ nhấn nút, quẹt thẻ, gửi MQTT).</div>}
              </div>
            )}
          </div>
        )}

        {panel === 'docs' && (
          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            <div className="grid grid-cols-2 gap-1.5 lg:grid-cols-3">
              {Object.entries(PART_DEFS).map(([t, d]) => (
                <div key={t} className="rounded-lg border border-app px-2.5 py-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11.5px] font-semibold text-1">{d.name}</span>
                    <span className={cx('rounded px-1.5 py-px text-[9px] font-semibold',
                      d.fidelity === 'real' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                        : 'bg-ink-100 text-3 dark:bg-ink-800')}>
                      {d.fidelity === 'real' ? 'thật' : 'hành vi'}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] leading-snug text-3">{PART_DOCS[t] ?? ''}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {panel === 'perf' && (
          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            {(() => {
              const watched = new Set(traces.map(t => t.gpio)).size
              const devs = Object.keys(dev)
              return (
                <div className="grid max-w-3xl grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {[
                    ['Engine', engine === 'avr' ? 'AVR (avr8js)' : 'ESP32 (QEMU)'],
                    ['Trạng thái', status],
                    ['Phiên', sessionId ? sessionId.slice(0, 8) : '—'],
                    ['HTTP port', httpPort ? `:${httpPort}` : '—'],
                    ['Chân có tín hiệu', String(watched)],
                    ['Cạnh tín hiệu', String(traces.length)],
                    ['Serial (ký tự)', String(serial.length)],
                    ['Thiết bị I2C/SPI', devs.length ? devs.join(', ') : '—'],
                    ['Linh kiện', String(circuit.parts.length)],
                    ['Dây', String(circuit.wires.length)],
                  ].map(([k, v]) => (
                    <div key={k} className="rounded-lg border border-app px-3 py-2">
                      <div className="text-[10px] uppercase tracking-wide text-3">{k}</div>
                      <div className="truncate font-mono text-[13px] font-semibold text-1">{v}</div>
                    </div>
                  ))}
                </div>
              )
            })()}
          </div>
        )}

        {panel === 'pins' && (
          <div className="grid min-h-0 flex-1 auto-rows-min grid-cols-13 gap-1.5 overflow-y-auto p-3">
            {BOARD_GPIOS.map(g => {
              const v = pinStates[g]
              return (
                <div key={g} className={cx('flex items-center justify-between rounded-md border px-2 py-1.5 font-mono text-[11px]',
                  v === 1 ? 'border-emerald-500/40 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : v === 0 ? 'border-app bg-app text-3' : 'border-dashed border-app text-3')}>
                  <span>GPIO{g}</span>
                  <span className={cx('h-2 w-2 rounded-full', v === 1 ? 'bg-emerald-500' : v === 0 ? 'bg-ink-300 dark:bg-ink-600' : 'bg-transparent border border-ink-300 dark:border-ink-600')} />
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
