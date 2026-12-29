// Không gian thực hành IoT: editor sketch + mạch ảo + serial/pins qua QEMU thật.
import { lazy, memo, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Activity, BookOpen, Bug, Cable, ClipboardCheck, Cloud, Download, FilePlus, Gauge, Globe, LayoutDashboard, Link2, Loader2, Maximize2, Minimize2, MoreVertical, Play, Plus, Radio, Redo2, Rss, Save, Share2, Square, TerminalSquare, Trash2, Undo2, Usb, Waves, X, ChevronDown, ChevronUp, Code2, Keyboard, PanelLeftClose, PanelRightClose } from 'lucide-react'
import { tw } from '../../api'
import { Confirm, Dropdown, Modal, ModalFooter, PresenceStack, Spinner, toast, cx } from '../../components/ui'
import { useAuth } from '../../stores/auth'
import { useAbility } from '../../lib/ability'
import { subscribeRealtime, useBoardPresence } from '../../lib/realtime'
import { useProject } from '../ProjectPage'
import { IotSimClient, type SimEventKind } from '../../lib/iotSim'
import { BlynkPanel } from './BlynkPanel'
import { CircuitCanvas } from './CircuitCanvas'
import { IotPartThumb, IotPartThumbDefs } from './PartThumb'
import { SketchEditor } from './SketchEditor'
import { LogicAnalyzer, type PinTrace } from './LogicAnalyzer'
import { RealBoard, realBoardSupported } from './realBoard'
import { downloadFirmware, flashEsp32 } from './espFlash'
import { ApiError, fetchFileBytes } from '../../lib/api'
import { UnoRunner } from './unoRunner'
import { buildAvrDevs, buildQemuDevs, type QemuDevs } from './avrDevs'
import { boardGpioFor, buildNets, externalPulls, freeSpot, isBoardPart, snapToBreadboard, netOf, newId, parseCircuit, adcChannelOf, analogInits, analogMv, solvedAdc, PART_DEFS, ANALOG_FEEDS, I2C_SENSOR_ADDR, I2C_FEEDS, type CircuitDoc, type CircuitPart, type CircuitPin, type DashWidget } from './iotModel'
import { solveCircuit } from './circuitSim'
import { buildSimSpec, type SimSpecOut } from './simSpec'
import { IOT_LABS } from './iotLabs'
import { IotTasks } from './IotTasks'
import { MODEL_LABS } from './modelLabs'
import { PwmMeter, samePwm, sensorCommands, type PartEnv } from './partIO'
import { pruneModel, type ModelDoc } from './model3d/modelDoc'
import { mountPart } from './model3d/modelOps'
import { useModelWorld, type Sensed } from './model3d/useModelWorld'
import { newLive } from './model3d/world'
import { PagesTab } from '../PagesTab'
import { useAssistantRun } from '../../features/assistant/agent/run-store'
import { registerIotAgentSurface, setIotPaletteNames, useIotAgentState, type IotAgentStage, type IotLabHandles, type IotRestorePoint } from './agentBridge'

// Three.js nặng → chỉ tải khi mở khung mô hình
const ModelStudio = lazy(() => import('./model3d/ModelStudio'))
const loadGallery = () => import('./model3d/TemplateGallery')
const TemplateGallery = lazy(loadGallery)
const ModelPalette = lazy(() => import('./model3d/ModelPalette'))
/** Đang ẩn (chỉ xem mô hình 3D) thì khỏi vẽ lại; hiện ra là vẽ theo trạng thái mới nhất. */
const CircuitPane = memo(function CircuitPane({ active: _, ...p }: ComponentProps<typeof CircuitCanvas> & { active: boolean }) {
  return <CircuitCanvas {...p} />
}, (_, next) => !next.active)
/** Linh kiện do CircuitCanvas giả lập theo từng cạnh xung: khung mạch đang ẩn vẫn phải chạy. */
const EDGE_PARTS = new Set(['a4988', 'stepper', 'hc165', 'clock-gen'])
/** Tín hiệu mô phỏng dồn lại và vẽ tối đa một lần mỗi chừng này ms. */
const FLUSH_MS = 75
const LABS = [...IOT_LABS, ...MODEL_LABS]
type BenchView = 'circuit' | 'model' | 'both'

type SimStatus = 'idle' | 'building' | 'running' | 'failed' | 'stopped'
interface HeldKey { part: string; rowGpio: number; colGpio: number }
interface MqttMsg { t: string; p: string; ts: number; self?: boolean }

const PALETTE: { type: string; name: string; badge?: string; sep?: string }[] = [
  { type: '', name: '', sep: 'Board & cơ bản' },
  { type: 'esp32-devkit', name: 'ESP32 DevKit' },
  { type: 'arduino-uno', name: 'Arduino Uno' },
  { type: 'breadboard', name: 'Breadboard' },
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
  { type: '', name: '', sep: 'Board khác' },
  { type: 'arduino-nano', name: 'Arduino Nano' },
  { type: '', name: '', sep: 'Nhập liệu +' },
  { type: 'button-6', name: 'Nút 6mm' },
  { type: 'dip8', name: 'DIP ×8' },
  { type: 'keypad-3x4', name: 'Keypad 3×4' },
  { type: 'slide-pot', name: 'Biến trở trượt' },
  { type: 'touch', name: 'Chạm TTP223' },
  { type: 'tilt', name: 'Nghiêng' },
  { type: 'reed', name: 'Công tắc từ' },
  { type: 'hall', name: 'Hall A3144' },
  { type: 'clock-gen', name: 'Phát xung' },
  { type: '', name: '', sep: 'Cảm biến +' },
  { type: 'lm35', name: 'LM35' },
  { type: 'flame', name: 'Lửa IR' },
  { type: 'rain', name: 'Mưa' },
  { type: 'sound', name: 'Âm thanh' },
  { type: 'mq3', name: 'MQ-3 cồn' },
  { type: 'mq5', name: 'MQ-5 gas' },
  { type: 'mq7', name: 'MQ-7 CO' },
  { type: 'mq9', name: 'MQ-9' },
  { type: 'mq135', name: 'MQ-135 KK' },
  { type: 'water', name: 'Mực nước' },
  { type: 'soil-cap', name: 'Đất điện dung' },
  { type: 'turbidity', name: 'Độ đục' },
  { type: 'ph', name: 'Độ pH' },
  { type: 'uv', name: 'UV GUVA' },
  { type: 'ir-obstacle', name: 'Vật cản IR' },
  { type: 'track', name: 'Cảm biến vạch' },
  { type: 'ir-rx38', name: 'Đầu thu VS1838B' },
  { type: 'ir-led', name: 'LED hồng ngoại' },
  { type: 'flex', name: 'Uốn flex' },
  { type: 'force', name: 'Lực FSR' },
  { type: 'pulse', name: 'Nhịp tim' },
  { type: 'mic', name: 'Mic MAX9814' },
  { type: 'mic4466', name: 'Mic MAX4466' },
  { type: 'acs712', name: 'Dòng ACS712' },
  { type: 'volt-div', name: 'Đo áp 25V' },
  { type: '', name: '', sep: 'Cảm biến I2C' },
  { type: 'bh1750', name: 'BH1750 lux' },
  { type: 'tsl2561', name: 'TSL2561 lux' },
  { type: 'sht31', name: 'SHT31' },
  { type: 'aht20', name: 'AHT20' },
  { type: 'hdc1080', name: 'HDC1080' },
  { type: 'bmp280', name: 'BMP280' },
  { type: 'bmp180', name: 'BMP180' },
  { type: 'ds3231', name: 'RTC DS3231' },
  { type: 'pcf8563', name: 'RTC PCF8563' },
  { type: 'ads1115', name: 'ADS1115 ADC' },
  { type: 'adxl345', name: 'ADXL345' },
  { type: 'lsm6ds3', name: 'LSM6DS3' },
  { type: 'hmc5883', name: 'HMC5883' },
  { type: 'qmc5883', name: 'QMC5883' },
  { type: 'ina219', name: 'INA219' },
  { type: 'ina226', name: 'INA226' },
  { type: 'mlx90614', name: 'MLX90614' },
  { type: 'vl53l0x', name: 'VL53L0X ToF' },
  { type: 'max30102', name: 'MAX30102' },
  { type: 'sgp30', name: 'SGP30 khí' },
  { type: 'as5600', name: 'AS5600 góc' },
  { type: 'mcp23017', name: 'MCP23017 I/O' },
  { type: '', name: '', sep: 'Truyền động & driver' },
  { type: 'servo-mg996', name: 'Servo MG996R' },
  { type: 'nema17', name: 'NEMA17' },
  { type: 'fan', name: 'Quạt DC' },
  { type: 'pump', name: 'Bơm mini' },
  { type: 'vibro', name: 'Motor rung' },
  { type: 'solenoid', name: 'Solenoid' },
  { type: 'speaker', name: 'Loa 8Ω' },
  { type: 'relay-2', name: 'Relay 2 kênh' },
  { type: 'relay-4', name: 'Relay 4 kênh' },
  { type: 'l298n', name: 'L298N' },
  { type: 'uln2003', name: 'ULN2003' },
  { type: 'a4988', name: 'A4988' },
  { type: 'hc165', name: '74HC165' },
  { type: '', name: '', sep: 'Hiển thị +' },
  { type: 'led-bar', name: 'Thanh LED ×10' },
  { type: 'seg7-4', name: '7 đoạn ×4' },
  { type: 'ws2812', name: 'NeoPixel WS2812', badge: 'AVR+QEMU' },
  { type: 'led-ring', name: 'Vòng NeoPixel', badge: 'AVR+QEMU' },
  { type: 'led-matrix-ws', name: 'Ma trận WS2812', badge: 'AVR+QEMU' },
  { type: 'tm1637', name: 'Đồng hồ TM1637', badge: 'AVR+QEMU' },
  { type: 'nokia5110', name: 'LCD Nokia 5110', badge: 'AVR+QEMU' },
  { type: 'st7735', name: 'TFT ST7735', badge: 'AVR+QEMU' },
  { type: 'ili9341', name: 'TFT ILI9341', badge: 'AVR+QEMU' },
  { type: '', name: '', sep: 'Cảm biến giao thức' },
  { type: 'ds18b20', name: 'DS18B20 1-wire', badge: 'AVR+QEMU' },
  { type: 'hx711', name: 'Cân HX711', badge: 'AVR+QEMU' },
  { type: 'ds1302', name: 'RTC DS1302', badge: 'QEMU' },
  { type: '', name: '', sep: 'Truyền thông' },
  { type: 'gps-neo6m', name: 'GPS NEO-6M', badge: 'QEMU' },
  { type: 'hc05', name: 'Bluetooth HC-05', badge: 'QEMU' },
  { type: 'microsd', name: 'Thẻ nhớ microSD', badge: 'QEMU' },
  { type: 'epaper-29', name: 'E-paper 2.9"', badge: 'QEMU' },
  { type: '', name: '', sep: 'Nguồn' },
  { type: 'bat9v', name: 'Pin 9V' },
  { type: 'holder-aa', name: 'Khay 4×AA' },
  { type: 'solar', name: 'Pin mặt trời' },
  { type: 'buck2596', name: 'Hạ áp LM2596' },
]
setIotPaletteNames(Object.fromEntries(PALETTE.filter(p => p.type).map(p => [p.type, p.name])))

const STATUS_LABEL: Record<SimStatus, { text: string; cls: string }> = {
  idle: { text: 'Chưa chạy', cls: 'bg-ink-100 text-2 dark:bg-ink-800' },
  building: { text: 'Đang biên dịch…', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' },
  running: { text: 'QEMU đang chạy', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' },
  failed: { text: 'Lỗi', cls: 'bg-dntu-100 text-dntu-700 dark:bg-dntu-950 dark:text-dntu-300' },
  stopped: { text: 'Đã dừng', cls: 'bg-ink-100 text-2 dark:bg-ink-800' },
}

const AGENT_STAGE_LABEL: Record<Exclude<IotAgentStage, null>, string> = {
  '2d-circuit': '1/2 · Zoom Mạch 2D: Xóa & Lắp ghép',
  '2d-code': '1/2 · Mạch 2D: Lập trình Arduino',
  '2d-run': '1/2 · Mạch 2D: Biên dịch & Chạy thử',
  '3d-build': '2/2 · Mô hình 3D: Dựng cảnh & Gắn thiết bị',
  '3d-run': '2/2 · Mô hình 3D: Vận hành & Kiểm thử',
}

function compute2DSignature(doc: CircuitDoc, filesMap: Record<string, string>, libsText: string): string {
  const parts = doc.parts.map(p => `${p.id}:${p.type}`).join('|')
  const wires = doc.wires.map(w => `${w.a.part}.${w.a.pin}-${w.b.part}.${w.b.pin}`).join('|')
  const code = Object.keys(filesMap).sort().map(k => `${k}===${filesMap[k] ?? ''}`).join('\0')
  return `${parts}#${wires}#${libsText.trim()}#${code}`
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
  'arduino-nano': 'Arduino Nano — cùng ATmega328P với Uno, chạy avr8js; thêm A6/A7 chỉ-đọc analog.',
  'button-6': 'Nút nhấn 6mm — nhấn giữ nối 1↔2.',
  dip8: 'DIP switch ×8 — click từng kênh để ON/OFF.',
  'keypad-3x4': 'Keypad 3×4 — quét R1-R4/C1-C3.',
  'slide-pot': 'Biến trở trượt — kéo đổi áp W 0-3.3V (ADC).',
  touch: 'TTP223 — nhấn giữ pad tròn để OUT=HIGH.',
  tilt: 'Cảm biến nghiêng — click đảo trạng thái DO.',
  reed: 'Công tắc lưỡi gà — click để nam châm đóng tiếp điểm.',
  hall: 'Hall A3144 — click đưa nam châm lại gần, OUT đảo.',
  'clock-gen': 'Phát xung — OUT dao động theo props.hz (1-1000Hz).',
  lm35: 'LM35 — 10mV/°C trên OUT; inject ADC.',
  flame: 'Cảm biến lửa IR — slider % lửa → A0; D0 quá ngưỡng.',
  rain: 'Cảm biến mưa — ướt → A0 giảm; inject ADC.',
  sound: 'Mic + LM393 — slider dB → A0.',
  mq3: 'MQ-3 cồn — áp A0 tỉ lệ ppm.',
  mq5: 'MQ-5 LPG — áp A0 tỉ lệ ppm.',
  mq7: 'MQ-7 CO — áp A0 tỉ lệ ppm.',
  mq9: 'MQ-9 CO/dễ cháy — áp A0 tỉ lệ ppm.',
  mq135: 'MQ-135 chất lượng không khí — áp A0.',
  water: 'Cảm biến mực nước — ngập → S tăng.',
  'soil-cap': 'Độ ẩm đất điện dung — bền hơn loại điện trở.',
  turbidity: 'Độ đục — NTU cao → A0 giảm.',
  ph: 'Đo pH 0-14 — áp ra tuyến tính quanh pH7.',
  uv: 'GUVA-S12SD — UV index → áp OUT.',
  'ir-obstacle': 'E18-D80NK — click đặt vật → OUT đảo.',
  track: 'TCRT5000 — vạch đen/trắng → A0/D0.',
  'ir-rx38': 'VS1838B — đầu thu IR nhỏ, OUT nhận khung NEC.',
  'ir-led': 'LED phát IR — sáng tối khi được cấp.',
  flex: 'Cảm biến uốn — cong → trở đổi → áp SIG.',
  force: 'FSR402 — lực ấn → áp SIG.',
  pulse: 'Cảm biến nhịp tim — SIG xung theo BPM.',
  mic: 'MAX9814 — AGC mic → áp OUT theo dB.',
  mic4466: 'MAX4466 — mic + trim → áp OUT.',
  acs712: 'ACS712 — dòng ±30A → OUT = 1650mV + dấu.',
  'volt-div': 'Cầu chia 25V → S = Vin/7.57.',
  bh1750: 'BH1750 I2C @0x23 — lux trong thanh ghi qua regfile.',
  tsl2561: 'TSL2561 I2C @0x39 — lux kênh 0/1.',
  sht31: 'SHT31 I2C @0x44 — nhiệt/ẩm 16-bit.',
  aht20: 'AHT20 I2C @0x38 — nhiệt/ẩm.',
  hdc1080: 'HDC1080 I2C @0x43 — nhiệt/ẩm.',
  bmp280: 'BMP280 I2C @0x76 — áp suất + nhiệt.',
  bmp180: 'BMP180 I2C @0x77 — áp suất + nhiệt.',
  ds3231: 'DS3231 I2C @0x68 — RTC chính xác + nhiệt.',
  pcf8563: 'PCF8563 I2C @0x51 — RTC pin tiết kiệm.',
  ads1115: 'ADS1115 I2C @0x48 — ADC 16-bit 4 kênh.',
  adxl345: 'ADXL345 I2C @0x53 — gia tốc 3 trục ±16g.',
  lsm6ds3: 'LSM6DS3 I2C @0x6a — IMU 6 trục.',
  hmc5883: 'HMC5883 I2C @0x1e — la bàn 3 trục.',
  qmc5883: 'QMC5883 I2C @0x0d — la bàn 3 trục.',
  ina219: 'INA219 I2C @0x40 — đo áp bus + dòng shunt.',
  ina226: 'INA226 I2C @0x41 — đo áp + dòng + công suất.',
  mlx90614: 'MLX90614 I2C @0x5a — nhiệt IR không chạm.',
  vl53l0x: 'VL53L0X I2C @0x29 — laser ToF mm.',
  max30102: 'MAX30102 I2C @0x57 — nhịp tim + SpO2.',
  sgp30: 'SGP30 I2C @0x58 — CO2 tương đương + TVOC.',
  as5600: 'AS5600 I2C @0x36 — encoder từ góc 12-bit.',
  mcp23017: 'MCP23017 I2C @0x20 — mở rộng 16 GPIO.',
  'servo-mg996': 'MG996R — servo bánh răng kim loại, lực lớn hơn SG90.',
  nema17: 'Stepper NEMA17 — 4 dây cuộn A/B.',
  fan: 'Quạt DC 5V — quay khi + có mức/PWM.',
  pump: 'Bơm nước mini — chạy khi cấp nguồn.',
  vibro: 'Motor rung đồng xu — rung khi cấp nguồn.',
  solenoid: 'Solenoid — hút trục khi cấp nguồn.',
  speaker: 'Loa 8Ω — kêu theo PWM (hiện tần số).',
  'relay-2': 'Module relay 2 kênh — INx kéo relay x.',
  'relay-4': 'Module relay 4 kênh — INx kéo relay x.',
  l298n: 'L298N — H-bridge kép: EN PWM + IN1-4 → OUT.',
  uln2003: 'ULN2003 — 4 kênh sink dòng, LED theo kênh.',
  a4988: 'A4988 — driver stepper: đếm cạnh STEP, DIR chiều.',
  hc165: '74HC165 — shift-in: PL latch 8 ngõ vào (gạt trên chip), CP dịch ra Q7.',
  'led-bar': 'Thanh 10 LED — mỗi vạch sáng khi An=1.',
  'seg7-4': 'LED 7 đoạn 4 số — quét D1-D4 + a-g.',
  bat9v: 'Pin 9V — nguồn +/−.',
  'holder-aa': 'Khay 4×AA — nguồn 6V.',
  solar: 'Pin mặt trời — nguồn 5V.',
  buck2596: 'LM2596 — hạ áp DC-DC, Vout chỉnh được.',
  ws2812: 'NeoPixel WS2812 — DIN nhận khung 24-bit/LED (GRB); chạy trên cả AVR và ESP32/QEMU.',
  'led-ring': 'Vòng NeoPixel ×12 — như WS2812, 12 LED xếp vòng tròn.',
  'led-matrix-ws': 'Ma trận WS2812 8×8 — 64 LED địa chỉ, zigzag từ góc trái trên.',
  ds18b20: 'DS18B20 — nhiệt độ 1-wire (chân DQ cần trở kéo lên 4.7k); chạy trên cả AVR và ESP32/QEMU.',
  tm1637: 'TM1637 — đồng hồ 4 số 7 đoạn, giao thức 2 dây CLK/DIO; chạy trên cả AVR và ESP32/QEMU.',
  hx711: 'HX711 — loadcell 24-bit: SCK/DOUT; kéo slider "weight" đổi khối lượng.',
  nokia5110: 'LCD Nokia 5110 (PCD8544) SPI 84×48 — CE/DC/DIN/CLK; chạy trên cả AVR và ESP32/QEMU.',
  st7735: 'TFT ST7735 SPI 128×160 RGB565 — CS/DC/MOSI/SCK; chạy trên cả AVR và ESP32/QEMU.',
  ili9341: 'TFT ILI9341 SPI 240×320 RGB565 — CS/DC/MOSI/SCK; chạy trên cả AVR và ESP32/QEMU.',
  ds1302: 'RTC DS1302 3-wire (CLK/IO/CE) — đọc/ghi giờ BCD; props year/month/day/hour/min/sec (mặc định = giờ hiện tại). Chạy trên ESP32/QEMU.',
  'gps-neo6m': 'GPS NEO-6M — phát chuỗi NMEA (GNRMC/GNGGA) 9600 baud trên chân TX; board đọc bằng Serial/SoftwareSerial. Chạy trên ESP32/QEMU.',
  hc05: 'Bluetooth HC-05 — cầu UART 9600 8N1: nhận byte trên RXD, trả "OK" cho lệnh AT trên TXD. Chạy trên ESP32/QEMU.',
  microsd: 'Thẻ nhớ microSD SPI — CS/MOSI/MISO/SCK; hỗ trợ init (CMD0/8/ACMD41) và đọc/ghi block 512B (CMD17/24). Chạy trên ESP32/QEMU.',
  'epaper-29': 'E-paper 2.9" SSD1680 128×296 mono — SPI + DC (DIN/CLK/CS/DC/RST/BUSY); ghi RAM 0x24 rồi refresh. Chạy trên ESP32/QEMU.',
}

const LAYOUT_KEY = 'tw.iot.layout'
const LAYOUT_DEFAULT = { pal: 200, circ: 0.46, bot: 0, palC: false, edC: false, circC: false, botC: false }
type Layout = typeof LAYOUT_DEFAULT
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** Dải mỏng khi một khung được thu gọn — bấm để mở lại. */
function Rail({ label, icon, shortcut, onExpand }: { label: string; icon: ReactNode; shortcut: string; onExpand: () => void }) {
  return (
    <button type="button" onClick={onExpand} title={`Mở ${label} (${shortcut})`} aria-label={`Mở ${label}`}
      className="flex w-8 shrink-0 flex-col items-center gap-2.5 border-x border-app bg-app py-2.5 text-3 transition-colors hover:text-dntu-600">
      {icon}
      <span className="text-[11.5px] font-semibold tracking-wide [writing-mode:vertical-rl]">{label}</span>
    </button>
  )
}

const SHORTCUTS: [string, string][] = [
  ['Ctrl + S', 'Lưu sketch + mạch'],
  ['F5', 'Biên dịch & chạy'],
  ['Shift + F5', 'Dừng mô phỏng'],
  ['Ctrl + J', 'Ẩn/hiện bảng terminal'],
  ['Ctrl + `', 'Chuyển con trỏ xuống terminal'],
  ['Alt + 1', 'Thu gọn/mở thư viện linh kiện'],
  ['Alt + 2', 'Thu gọn/mở editor code'],
  ['Alt + 3', 'Thu gọn/mở khung mạch'],
  ['Alt + 4', 'Thu gọn/mở bảng terminal'],
  ['Alt + M', 'Chuyển mạch / mô hình 3D'],
  ['Ctrl + Shift + F', 'Chế độ toàn trang'],
]
const MODEL_SHORTCUTS: [string, string][] = [
  ['R', 'Xoay vật 90° (Shift: 15°)'],
  ['T', 'Dựng đứng / đặt nằm'],
  ['G', 'Hạ xuống vật bên dưới'],
  ['PgUp / PgDn', 'Nâng / hạ 0,5 cm'],
  ['H', 'Ẩn vật để nhìn bên trong'],
  ['Ctrl + D', 'Nhân bản'],
  ['Ctrl + G', 'Dán thành khối (Shift: tách)'],
  ['F', 'Phóng tới vật đang chọn'],
]
const TERMINAL_SHORTCUTS: [string, string][] = [
  ['Enter', 'Gửi chuỗi vào UART'],
  ['↑ / ↓', 'Duyệt lệnh đã gửi'],
  ['Ctrl + L', 'Xóa màn hình terminal'],
  ['Esc', 'Rời terminal'],
]

/** Thanh kéo đổi kích thước giữa hai khung (như Arduino IDE / VS Code): kéo chuột, phím mũi tên, nhấp đúp để về mặc định. */
function Splitter({ dir, onStart, onDrag, onNudge, onReset, label }: {
  dir: 'col' | 'row'; onStart: () => void; onDrag: (delta: number) => void; onNudge: (step: number) => void; onReset: () => void; label: string
}) {
  const origin = useRef<number | null>(null)
  const [active, setActive] = useState(false)
  const horizontal = dir === 'col'
  return (
    <div role="separator" aria-orientation={horizontal ? 'vertical' : 'horizontal'} aria-label={label} tabIndex={0} title={`${label} — kéo để đổi kích thước, nhấp đúp để đặt lại`}
      onPointerDown={e => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); origin.current = horizontal ? e.clientX : e.clientY; onStart(); setActive(true) }}
      onPointerMove={e => { if (origin.current != null) onDrag((horizontal ? e.clientX : e.clientY) - origin.current) }}
      onPointerUp={() => { origin.current = null; setActive(false) }}
      onPointerCancel={() => { origin.current = null; setActive(false) }}
      onDoubleClick={onReset}
      onKeyDown={e => {
        const k = horizontal ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown']
        if (e.key === k[0] || e.key === k[1]) { e.preventDefault(); onNudge((e.key === k[0] ? -1 : 1) * (e.shiftKey ? 48 : 16)) }
        else if (e.key === 'Home' || e.key === 'Enter') onReset()
      }}
      className={cx('group relative z-10 shrink-0 touch-none select-none outline-none', horizontal ? 'w-[5px] cursor-col-resize' : 'h-[5px] cursor-row-resize')}>
      <span className={cx('absolute transition-colors', horizontal ? 'inset-y-0 left-[2px] w-px' : 'inset-x-0 top-[2px] h-px',
        active ? 'bg-dntu-600' : 'bg-(--tw-border) group-hover:bg-dntu-500 group-focus-visible:bg-dntu-600')} />
      <span className={cx('absolute rounded-full transition-opacity', horizontal ? 'left-[1px] top-1/2 h-8 w-[3px] -translate-y-1/2' : 'left-1/2 top-[1px] h-[3px] w-8 -translate-x-1/2',
        active ? 'bg-dntu-600 opacity-100' : 'bg-dntu-500 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100')} />
      {active && <span className="fixed inset-0 z-50" style={{ cursor: horizontal ? 'col-resize' : 'row-resize' }} />}
    </div>
  )
}

export function IotLabPage() {
  const { slug = '', pid = '' } = useParams()
  const { data: project, isLoading: projLoading } = useProject(slug, pid)
  const ability = useAbility(project?.myRole)
  const canSync = ability.can('manage', 'Project') || project?.myRole === 'Member'
  const [sketch, setSketch] = useState('')
  const [files, setFiles] = useState<Record<string, string>>({ 'sketch.ino': '' })
  const [activeFile, setActiveFile] = useState('sketch.ino')
  const [libs, setLibs] = useState('')
  const libsRef = useRef(libs)
  libsRef.current = libs
  const [circuit, setCircuit] = useState<CircuitDoc>({ version: 1, parts: [], wires: [] })
  const [loaded, setLoaded] = useState(false)
  const [dirty, setDirty] = useState(false)
  const { me } = useAuth()
  const [sp, setSp] = useSearchParams()
  const full = sp.get('full') === '1'
  const setFull = (v: boolean) => setSp(p => { const n = new URLSearchParams(p); if (v) n.set('full', '1'); else n.delete('full'); return n }, { replace: true })
  const view = sp.get('view') === 'wiki' ? 'wiki' : sp.get('view') === 'tasks' ? 'tasks' : 'lab'
    const board = useBoardPresence(pid && project?.kind === 'Iot' ? pid : null, me)
  const baseAtRef = useRef<string | null>(null)
  const rowRef = useRef<HTMLDivElement>(null)
  const circPaneRef = useRef<HTMLDivElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const [layout, setLayout] = useState<Layout>(() => {
    try { return { ...LAYOUT_DEFAULT, ...JSON.parse(localStorage.getItem(LAYOUT_KEY) ?? '{}') } } catch { return LAYOUT_DEFAULT }
  })
  const [zen, setZen] = useState(false), [zenLog, setZenLog] = useState(true)   // phóng to khu test: chỉ còn mô hình/mạch + serial nổi
  const [agentStage, setAgentStage] = useState<IotAgentStage>(null)
  const compiled2DSigRef = useRef<string | null>(null)
  const dragStart = useRef<Layout>(layout)
  useEffect(() => { localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout)) }, [layout])
  const rowW = () => rowRef.current?.clientWidth ?? 1000
  const wrapH = () => wrapRef.current?.clientHeight ?? 700
  const setPal = (px: number) => setLayout(l => ({ ...l, pal: clamp(px, 140, 340) }))
  const setCirc = (px: number) => setLayout(l => ({ ...l, circ: clamp(px / rowW(), 0.2, 0.75) }))
  const setBot = (px: number) => setLayout(l => ({ ...l, bot: clamp(px, 90, wrapH() * 0.7) }))
  const botPx = layout.bot || clamp(wrapH() * 0.26, 150, 216)
  const togglePane = (k: 'palC' | 'edC' | 'circC' | 'botC') => setLayout(l => {
    const next = { ...l, [k]: !l[k] }
    if (k === 'edC' && next.edC) next.circC = false
    if (k === 'circC' && next.circC) next.edC = false
    return next
  })
  const termRef = useRef<HTMLInputElement>(null)
  const termHist = useRef<string[]>([])
  const termIdx = useRef(-1)
  const focusTerminal = () => {
    setPanel('serial'); setLayout(l => ({ ...l, botC: false }))
    window.setTimeout(() => termRef.current?.focus(), 60)
  }
  const dirtyRef = useRef(false)
  const [conflict, setConflict] = useState<{ byName?: string } | null>(null)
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
  const [panel, setPanel] = useState<'serial' | 'build' | 'pins' | 'mqtt' | 'blynk' | 'dash' | 'meter' | 'scope' | 'grade' | 'docs' | 'perf'>('serial')
  const [blynkLinked, setBlynkLinked] = useState(false)
  const [traces, setTraces] = useState<PinTrace[]>([])
  const [probeMode, setProbeMode] = useState(false)
  const [probeA, setProbeA] = useState<CircuitPin | null>(null)
  const [probeB, setProbeB] = useState<CircuitPin | null>(null)
  const [boardMode, setBoardMode] = useState<'sim' | 'real'>('sim')
  const [realOn, setRealOn] = useState(false)
  const [flashPct, setFlashPct] = useState<number | null>(null)
  const [addOpen, setAddOpen] = useState(false)
  const [addQuery, setAddQuery] = useState('')
  const [simMenu, setSimMenu] = useState(false)
  const [mqttLog, setMqttLog] = useState<MqttMsg[]>([])
  const [mqttHist, setMqttHist] = useState<Record<string, { t: number; v: number }[]>>({})
  const [mqttForm, setMqttForm] = useState({ topic: 'dntu/iot/led', payload: '1' })
  const [widgetForm, setWidgetForm] = useState<{ type: DashWidget['type']; topic: string; label: string }>({ type: 'gauge', topic: '', label: '' })
  const [serialIn, setSerialIn] = useState('')
  const [lat595, setLat595] = useState<Map<string, number>>(new Map())
  const [busy, setBusy] = useState(false)
  const [newFileName, setNewFileName] = useState<string | null>(null)
  const agentRestore = useIotAgentState(s => s.restorePoint)
  const agentChanges = useIotAgentState(s => s.changes)
  const undoKeyRef = useRef<() => void>(() => {})
  const redoKeyRef = useRef<() => void>(() => {})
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
  const avrDevsRef = useRef<ReturnType<typeof buildAvrDevs> | null>(null)
  const qemuDevsRef = useRef<QemuDevs | null>(null)
  const qemuTsRef = useRef(0)
  const qemuFlushRef = useRef<number | null>(null)
  const sketchRef = useRef(sketch)
  sketchRef.current = sketch
  const filesRef = useRef(files)
  filesRef.current = files
  const activeFileRef = useRef(activeFile)
  activeFileRef.current = activeFile

  const nets = useMemo(() => buildNets(circuit), [circuit])
  // Điện trở kéo ngoài (pull-up/pull-down) trên chân vào: nút nhả ra thì chân về mức kéo thay vì trôi
  const pulls = useMemo(() => externalPulls(circuit, nets), [circuit, nets])
  const pullsRef = useRef(pulls)
  pullsRef.current = pulls
  const netsRef = useRef(nets)
  netsRef.current = nets
  const [bench, setBenchRaw] = useState<BenchView>(() => { const v = localStorage.getItem('tw.iot.bench'); return v === 'model' || v === 'both' ? v : 'circuit' })
  const [palTab, setPalTab] = useState<'part' | 'model'>('part')
  const [operate, setOperateRaw] = useState(false)
  const [modelSel, setModelSel] = useState<string[]>([])
  const sr595Ref = useRef<Map<string, number>>(new Map())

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
      } else if (p.type === 'l298n') {
        // OUT theo áp nuôi motor (net V12 nếu có nguồn, ngược lại ~5V) — sụt ~2V trên cầu H
        const lv = (pinId: string) => { const g = boardGpioFor(nets, { part: p.id, pin: pinId }); return g != null ? (pinStates[g] ?? 0) : 0 }
        const vm = (() => {
          const n = netOf(nets, { part: p.id, pin: 'V12' })
          if (!n) return 5
          for (const ref of n.pins) {
            const q = circuit.parts.find(x => x.id === ref.part)
            if (q?.type === 'bat9v' && ref.pin === 'VP') return 9
            if (q?.type === 'holder-aa' && ref.pin === 'VP') return 6
            if (q?.type === 'solar' && ref.pin === 'VP') return 5
            if (q && ['esp32-devkit', 'arduino-uno', 'arduino-nano'].includes(q.type) && (ref.pin === 'VIN' || ref.pin === '5V')) return 5
          }
          return 5
        })()
        const vo = Math.max(0, vm - 2)
        const out = (pinId: string, en: string, inp: string) => { if (lv(en)) setNet(p.id, pinId, lv(inp) ? vo : 0) }
        out('OUT1', 'EN1', 'IN1'); out('OUT2', 'EN1', 'IN2'); out('OUT3', 'EN2', 'IN3'); out('OUT4', 'EN2', 'IN4')
      } else if (p.type === 'uln2003') {
        // open-collector: IN cao → OUT hút về 0; IN thấp → thả nổi (không đặt nguồn)
        for (let i = 1; i <= 4; i++) {
          const g = boardGpioFor(nets, { part: p.id, pin: `IN${i}` })
          if (g != null && pinStates[g] === 1) setNet(p.id, `OUT${i}`, 0)
        }
      }
    }
    return solveCircuit(circuit, pinStates, extra)
  }, [status, circuit, pinStates, lat595, nets])

  // ---- mô hình 3D: cùng đọc trạng thái mạch, và đẩy số đo của cảm biến ngược về firmware ----
  const partEnv = useMemo<PartEnv>(() => ({ nets, pinStates, pwm, elec, running: status === 'running', parts: circuit.parts }), [nets, pinStates, pwm, elec, status, circuit.parts])
  const { world, onPin } = useModelWorld({
    circuit, env: partEnv, operate: operate && bench !== 'circuit',
    ready: () => boardMode === 'sim' && (engine === 'avr' ? !!avrDevsRef.current : !!sidRef.current),
    onSensed,
  })
  const lastSensedUiRef = useRef(0)
  function onSensed(list: Sensed[]) {
    const map = new Map(list.map(x => [x.part.id, x.props])), cur = circuitRef.current
    const next = { ...cur, parts: cur.parts.map(q => map.has(q.id) ? { ...q, props: { ...q.props, ...map.get(q.id) } } : q) }
    circuitRef.current = next
    const now = performance.now()
    if (now - lastSensedUiRef.current >= 400) {
      lastSensedUiRef.current = now
      setCircuit(next)   // throttle UI re-render; pinCommand/injectPin vẫn chạy tức thì bên dưới
    }
    for (const q of next.parts) {
      const v = map.get(q.id)
      if (!v) continue
      for (const c of sensorCommands(next, netsRef.current, q)) pinCommand(c)
      const lv = q.type === 'pir' ? v.motion : q.type === 'ir-obstacle' ? v.on : null
      const g = lv == null ? null : boardGpioFor(netsRef.current, { part: q.id, pin: 'OUT' })
      if (g != null) injectPin(g, lv ? 1 : 0)
    }
  }
  const autoEd = useRef(localStorage.getItem('tw.iot.autoEd') === '1')
  function setBench(v: BenchView) {
    setBenchRaw(v); localStorage.setItem('tw.iot.bench', v)
    setPalTab(v === 'model' ? 'model' : 'part')
    // khung 3D cần chỗ: tạm thu gọn code, quay lại mạch thì trả như cũ
    const shrink = v === 'model' && !layout.edC, back = v !== 'model' && autoEd.current
    if (v !== bench) { autoEd.current = shrink; localStorage.setItem('tw.iot.autoEd', shrink ? '1' : '0') }
    setLayout(l => ({ ...l, circC: false, ...(shrink ? { edC: true } : back ? { edC: false } : {}) }))
  }
  function setOperate(v: boolean) {
    setOperateRaw(v)
    if (!v) world.reset()
  }
  function setStage(s: IotAgentStage) {
    setAgentStage(s)
    if (!s) {
      setZen(false)
      return
    }
    if (view !== 'lab') setSp(p => { const n = new URLSearchParams(p); n.delete('view'); return n }, { replace: true })
    if (s === '2d-circuit') {
      setZen(false)
      setBenchRaw('circuit'); localStorage.setItem('tw.iot.bench', 'circuit')
      setPalTab('part')
      setLayout(l => ({ ...l, palC: false, edC: true, circC: false, botC: true }))
    } else if (s === '2d-code') {
      setZen(false)
      setBenchRaw('circuit'); localStorage.setItem('tw.iot.bench', 'circuit')
      setPalTab('part')
      setLayout(l => ({ ...l, palC: true, edC: false, circC: false, botC: true, circ: 0.48 }))
    } else if (s === '2d-run') {
      setZen(false)
      setBenchRaw('circuit'); localStorage.setItem('tw.iot.bench', 'circuit')
      setPalTab('part')
      setPanel(status === 'running' ? 'serial' : 'build')
      setLayout(l => ({ ...l, palC: true, edC: false, circC: false, botC: false, circ: 0.5 }))
    } else if (s === '3d-build') {
      setZen(false)
      setBenchRaw('model'); localStorage.setItem('tw.iot.bench', 'model')
      setPalTab('model')
      if (status !== 'running') setOperateRaw(false)
      setLayout(l => ({ ...l, palC: false, edC: true, circC: false, botC: true }))
    } else if (s === '3d-run') {
      setBenchRaw('model'); localStorage.setItem('tw.iot.bench', 'model')
      setPalTab('model')
      setOperateRaw(true)
      setZenLog(true)
      setZen(true)
    }
  }
  // chạy mạch thì chuyển sang vận hành để thấy mô hình hoạt động ngay
  // và mở Serial — nơi firmware báo trạng thái (đang xem bảng khác ngoài Build log thì giữ nguyên)
  useEffect(() => { if (status === 'running') { setOperateRaw(true); setPanel(k => k === 'build' ? 'serial' : k) } }, [status])
  useEffect(() => { if (bench === 'model') setPalTab('model') }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const devStateRef = useRef({ engine, dev })
  devStateRef.current = { engine, dev }
  const devOf = useCallback((part: CircuitPart, kind: string) => {
    const { engine: eng, dev: d } = devStateRef.current
    const t = (eng === 'avr' ? avrDevsRef.current?.devMap : specRef.current?.devMap)?.get(part.id)
    return t?.kind === kind ? d[`${kind}:${t.idx}`] : undefined
  }, [])
  function onModel(m: ModelDoc) { commitCircuit({ ...circuitRef.current, model: m }) }
  // hàm cố định cho cột thư viện: trang vẽ lại theo tín hiệu mạch thì cột này không phải vẽ theo
  const palRef = useRef({ onModel, onSel: (_: string[]) => {} })
  palRef.current = { onModel, onSel: ids => { setModelSel(ids); if (operate && status !== 'running') setOperate(false) } }
  const palModel = useCallback((m: ModelDoc) => palRef.current.onModel(m), [])
  const palSel = useCallback((ids: string[]) => palRef.current.onSel(ids), [])
  const openGallery = useCallback(() => setGallery(true), [])
  /** Bấm linh kiện ngay trên mô hình — cùng đường với bấm trên sơ đồ mạch. */
  const onPartPressImpl = (part: CircuitPart, down: boolean, key?: string) => {
    if (part.type === 'rfid-card') { if (down) onRfidTap(part.id, String(part.props.uid ?? 'DEADBEEF')); return }
    if (status !== 'running') { if (down) toast.err('Mạch chưa chạy — bấm “Biên dịch & chạy” trước.'); return }
    if (key) {
      const nc = part.type === 'keypad' ? 4 : 3, i = (nc === 4 ? '123A456B789C*0#D' : '123456789*0#').indexOf(key)
      onKeypad({ part: part.id, row: `R${Math.floor(i / nc) + 1}`, col: `C${i % nc + 1}` }, down); return
    }
    const g = boardGpioFor(nets, { part: part.id, pin: part.type === 'touch' ? 'OUT' : '1' })
    if (g != null) injectPin(g, part.type === 'touch' ? (down ? 1 : 0) : down ? 0 : null)
  }
  const pressRef = useRef(onPartPressImpl)
  pressRef.current = onPartPressImpl
  const onPartPress = useCallback((part: CircuitPart, down: boolean, key?: string) => pressRef.current(part, down, key), [])

  // ---------- tải tài liệu IoT ----------
  const { data: doc, isLoading } = useQuery({
    queryKey: ['iot-doc', slug, pid],
    queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidIot(slug, pid),
    enabled: !!slug && !!pid && project?.kind === 'Iot',
    retry: false,
  })
  function applyDoc(d: { sketchFilesJson?: string | null; sketchSource?: string | null; circuitJson?: string | null; shareToken?: string | null; updatedAt: string }) {
    let f: Record<string, string> | null = null
    try { if (d.sketchFilesJson) f = JSON.parse(d.sketchFilesJson) } catch { /* ignore */ }
    if (!f || typeof f['sketch.ino'] !== 'string') f = { 'sketch.ino': d.sketchSource ?? '' }
    const parsedCircuit = parseCircuit(d.circuitJson ?? '')
    setFiles(f)
    setSketch(f['sketch.ino'])
    setActiveFile('sketch.ino')
    setCircuit(parsedCircuit)
    compiled2DSigRef.current = compute2DSignature(parsedCircuit, f, libsRef.current)
    setShareToken(d.shareToken ?? null)
    baseAtRef.current = d.updatedAt
    setDirty(false); setConflict(null)
  }
  useEffect(() => {
    if (doc && !loaded) { applyDoc(doc); setLoaded(true) }
  }, [doc, loaded]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { dirtyRef.current = dirty }, [dirty])

  // phím tắt toàn lab (kiểu IDE): lưu / chạy / dừng / thu gọn khung / terminal
  const benchRef = useRef(() => {})
  benchRef.current = () => setBench(bench === 'circuit' ? 'model' : bench === 'model' ? 'both' : 'circuit')
  const actRef = useRef({ save: () => {}, run: () => {}, stop: () => {}, running: false, busy: false })
  actRef.current = { save: () => void save(), run: () => void run(), stop: () => void stop(), running: status === 'running' || status === 'building', busy }
  useEffect(() => {
    if (view !== 'lab') return
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest?.('[role=dialog]')) return
      const a = actRef.current
      const mod = e.ctrlKey || e.metaKey
      const k = e.key.toLowerCase()
      if (mod && !e.shiftKey && !e.altKey && k === 's') { e.preventDefault(); if (dirtyRef.current && !a.busy) a.save(); return }
      if (e.key === 'F5' && !mod) { e.preventDefault(); if (e.shiftKey) { if (a.running) a.stop() } else if (!a.running && !a.busy) a.run(); return }
      if (e.altKey && !mod && !e.shiftKey) {
        const pane = ({ Digit1: 'palC', Digit2: 'edC', Digit3: 'circC', Digit4: 'botC' } as const)[e.code as 'Digit1']
        if (pane) { e.preventDefault(); togglePane(pane); return }
      }
      if (e.altKey && !mod && !e.shiftKey && e.code === 'KeyZ') { e.preventDefault(); setZen(z => !z); return }
      if (e.altKey && !mod && !e.shiftKey && e.code === 'KeyM') { e.preventDefault(); benchRef.current(); return }
      if (mod && !e.shiftKey && !e.altKey && k === 'j') { e.preventDefault(); togglePane('botC'); return }
      if (mod && !e.altKey && e.key === '`') { e.preventDefault(); focusTerminal(); return }
      if (mod && e.shiftKey && !e.altKey && k === 'f') { e.preventDefault(); setFull(!full) }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [view, full]) // eslint-disable-line react-hooks/exhaustive-deps

  // chế độ toàn trang: Esc để thoát (bỏ qua khi đang ở trong Monaco để không phá Esc của editor)
  useEffect(() => {
    if (!full && !zen && !agentStage) return
    const h = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || (e.target as HTMLElement | null)?.closest?.('.monaco-editor, [role=dialog], [data-floating]')) return
      if (zen) setZen(false)
      else if (agentStage) setStage(null)
      else setFull(false)
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [full, zen, agentStage]) // eslint-disable-line react-hooks/exhaustive-deps

  // đồng bộ làm việc nhóm: thành viên khác vừa lưu → tự tải bản mới nếu mình chưa sửa, ngược lại hỏi người dùng
  useEffect(() => {
    if (!pid || !loaded) return
    return subscribeRealtime((kind, payload) => {
      if (kind !== 'iot-changed' || payload?.projectId !== pid || payload?.by === me?.id) return
      if (dirtyRef.current) { setConflict({ byName: payload.byName }); return }
      tw.getApiV1WorkspacesSlugProjectsPidIot(slug, pid).then(d => {
        applyDoc(d)
        toast.ok(`${payload.byName ?? 'Thành viên khác'} vừa cập nhật mạch/code — đã tải bản mới.`)
      }).catch(() => {})
    })
  }, [pid, slug, loaded, me?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  async function reloadLatest() {
    try { applyDoc(await tw.getApiV1WorkspacesSlugProjectsPidIot(slug, pid)); toast.ok('Đã tải bản mới nhất.') }
    catch (e) { toast.err(e instanceof Error ? e.message : 'Không tải được bản mới.') }
  }

  // ---------- gom tín hiệu mô phỏng ----------
  // Firmware đổi chân hàng trăm lần mỗi giây. Ref cập nhật ngay cho phần logic, còn React vẽ theo nhịp.
  const edgeParts = useMemo(() => circuit.parts.some(p => EDGE_PARTS.has(p.type)), [circuit.parts])
  const pend = useRef({ pins: false, traces: [] as PinTrace[], serial: '', jobs: [] as (() => void)[], timer: 0, last: 0 })
  const flushSim = useCallback(() => {
    const q = pend.current
    window.clearTimeout(q.timer); q.timer = 0; q.last = performance.now()
    const { traces: tr, serial: sr, jobs } = q
    if (q.pins) { q.pins = false; setPinStates(pinsRef.current) }
    if (tr.length) { q.traces = []; setTraces(t => [...t, ...tr].slice(-3000)) }
    if (sr) { q.serial = ''; setSerial(l => (l + sr).slice(-80_000)) }
    if (jobs.length) { q.jobs = []; for (const f of jobs) f() }
  }, [])
  const soon = useCallback(() => {
    const q = pend.current
    if (!q.timer) q.timer = window.setTimeout(flushSim, Math.max(0, FLUSH_MS - (performance.now() - q.last)))
  }, [flushSim])
  const later = useCallback((job: () => void) => { pend.current.jobs.push(job); soon() }, [soon])
  const pushSerial = useCallback((d: string) => { const q = pend.current; q.serial = (q.serial + d).slice(-80_000); soon() }, [soon])
  /** CircuitCanvas nghe từng cạnh xung tại đây (đếm bước, dịch bit) — không phụ thuộc nhịp vẽ. */
  const edgeSubs = useRef(new Set<(g: number, v: number) => void>())
  const onEdges = useCallback((f: (g: number, v: number) => void) => { edgeSubs.current.add(f); return () => { edgeSubs.current.delete(f) } }, [])
  /** Ghi mức chân; trả về mức trước đó. */
  const pushPin = useCallback((g: number, v: number, trace = true) => {
    const q = pend.current, prev = pinsRef.current[g]
    if (prev === v) return prev
    pinsRef.current = { ...pinsRef.current, [g]: v }
    q.pins = true
    if (trace) { q.traces.push({ t: performance.now(), gpio: g, v }); if (q.traces.length > 3000) q.traces.shift() }
    for (const f of edgeSubs.current) f(g, v)
    soon()
    return prev
  }, [soon])
  const dropPending = () => { const q = pend.current; window.clearTimeout(q.timer); Object.assign(q, { pins: false, traces: [], serial: '', jobs: [], timer: 0 }) }
  useEffect(() => () => { const q = pend.current; window.clearTimeout(q.timer); q.timer = 0 }, [])

  // ---------- sự kiện sim ----------
  const onSimEvent = useCallback((kind: SimEventKind, p: any) => {
    if (kind === 'status') {
      const s = String(p?.s ?? '') as SimStatus
      if (s in STATUS_LABEL) setStatus(s)
      if (s === 'running' && circuitRef.current.blynk?.length)
        setPanel(prev => prev === 'build' ? 'blynk' : prev)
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
        later(() => setPwm(m => {
          const nx = { ...m }
          for (const [g, c] of routeRef.current) if (c === ch) nx[g] = { freq, duty }
          return nx
        }))
      } else if (f[0] === 'disp' && f.length >= 3) {
        later(() => setDev(d => ({ ...d, [`disp:${f[1]}`]: f[2] })))
      } else if (f[0] === 'lcd' && f.length >= 4) {
        later(() => setDev(d => ({ ...d, [`lcd:${f[1]}`]: { l0: f[2], l1: f[3] } })))
      } else if (f[0] === 'mtx' && f.length >= 4) {
        const row = +f[2], byte = parseInt(f[3], 16)
        later(() => setDev(d => {
          const key = `mtx:${f[1]}`
          const arr = [...((d[key] as number[] | undefined) ?? new Array(8).fill(0))]
          if (row >= 0 && row < 8) arr[row] = byte
          return { ...d, [key]: arr }
        }))
      } else if (f[0] === 'ipin' && f.length >= 3) {
        const g = +f[1], v = +f[2]
        pushPin(g, v)
        qemuDevsRef.current?.onEdge(g, v, qemuTsRef.current / 62.5)
      } else if (f[0] === 'in' && f.length >= 3) {
        const g = +f[1], v = +f[2]
        pushPin(g, v, false)
        qemuDevsRef.current?.onEdge(g, v, qemuTsRef.current / 62.5)
      } else if (f[0] === 'rfid' && f[1] === 'uid' && f[2]) {
        later(() => setDev(d => ({ ...d, 'rfid:0': f[2] })))
      } else if (f[0] === 'pcd' && f.length >= 3) {
        later(() => setDev(d => ({ ...d, [`pcd:${f[1]}`]: f[2] })))
      } else if (f[0] === 'tft' && f.length >= 3) {
        later(() => setDev(d => ({ ...d, [`tft:${f[1]}`]: f[2] })))
      } else if (f[0] === 'epd' && f.length >= 3) {
        later(() => setDev(d => ({ ...d, [`epd:${f[1]}`]: f[2] })))
      } else if (f[0] === 'ds18' && f.length >= 3) {
        later(() => setDev(d => ({ ...d, [`ds18:${f[1]}`]: +f[2] / 1000 })))
      } else if (f[0] === 'hx711' && f.length >= 4) {
        later(() => setDev(d => ({ ...d, 'hx:ack': f[3] })))
      } else if (f[0] === 'i2cset' && f.length >= 4) {
        // i2cset <addr> <reg> <val> — nhớ giá trị slave (rtc/eeprom/mpu…) theo key
        later(() => setDev(d => ({ ...d, [`i2c:${f[1]}:${f[2]}`]: f[3] })))
      }
    } else if (kind === 'serial') {
      pushSerial(String(p?.d ?? ''))
    } else if (kind === 'pin') {
      const n = Number(p?.p), v = Number(p?.v)
      const ts = Number(p?.ts ?? qemuTsRef.current)
      qemuTsRef.current = ts
      const prev = pushPin(n, v)
      // Decoders giao thức timing (WS2812/TM1637/HX711) — QEMU slave trả lời trong emulator.
      qemuDevsRef.current?.onEdge(n, v, ts / 62.5)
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
            const reg = ((sr595Ref.current.get(ic.id) ?? 0) << 1 | (pinsRef.current[ds] ? 1 : 0)) & 0xff
            sr595Ref.current = new Map(sr595Ref.current).set(ic.id, reg)
          } else if (n === st) {
            // latch: dùng reg hiện tại — lưu riêng để renderer đọc
            const q = sr595Ref.current.get(ic.id) ?? 0
            later(() => setLat595(m => new Map(m).set(ic.id, q)))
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
        pinsRef.current = init; pend.current.pins = true; soon()
      }
    }
  }, [pushPin, pushSerial, later, soon])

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

  // Bộ giải mạch → ADC: biến trở/NTC/LDR/cầu phân áp nối vào chân analog nhận đúng áp của mạch thật.
  const elecRef = useRef(elec)
  elecRef.current = elec
  const adcSent = useRef(new Map<number, number>())
  const pushSolvedAdc = useCallback(() => {
    const e = elecRef.current
    if (!e) return
    for (const [g, v] of solvedAdc(circuitRef.current, netsRef.current, e.netV)) {
      const mv = Math.round(v * 1000)
      if (adcSent.current.get(g) === mv) continue
      if (engine === 'avr') {
        if (g < 14 || g > 19 || !unoRef.current) continue
        unoRef.current.setAdcVolts(g - 14, v)
      } else {
        const ch = adcChannelOf(g), sid = sidRef.current
        if (!ch || !sid) continue
        void sim.current.pinCommand(sid, `adc ${ch.unit} ${ch.ch} ${Math.max(0, Math.min(3300, mv))}`)
      }
      adcSent.current.set(g, mv)
    }
  }, [engine])
  useEffect(() => { adcSent.current.clear() }, [status])
  useEffect(() => { if (status === 'running') pushSolvedAdc() }, [elec, status, pushSolvedAdc])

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

  // QEMU engine: decoder thụ động cho WS2812/TM1637/HX711 (slave timing nằm trong QEMU).
  useEffect(() => {
    if (status !== 'running' || engine !== 'qemu') return
    const emit = (key: string, value: unknown) => setDev(d => ({ ...d, [key]: value }))
    qemuDevsRef.current = buildQemuDevs(circuitRef.current, netsRef.current, emit)
    qemuFlushRef.current = setInterval(() => qemuDevsRef.current?.flush(qemuTsRef.current / 62.5), 200) as unknown as number
    return () => {
      if (qemuFlushRef.current != null) clearInterval(qemuFlushRef.current)
      qemuFlushRef.current = null
      qemuDevsRef.current = null
    }
  }, [status, engine]) // eslint-disable-line react-hooks/exhaustive-deps

  // Khi sim 'running': arm DHT22 + inject giá trị analog ban đầu + UID thẻ RFID.
  // (sliders trong canvas gửi lệnh tiếp khi người dùng kéo — đây chỉ là giá trị khởi đầu)
  useEffect(() => {
    const sid = sidRef.current
    if (status !== 'running' || !sid || engine !== 'qemu') return
    const cmd = (c: string) => { void sim.current.pinCommand(sid, c) }
    const spec = specRef.current
    for (const d of spec?.dhtParts ?? []) {
      const p = circuit.parts.find(x => x.id === d.partId)
      const t = Math.round(Number(p?.props.temp ?? 23.5) * 10)
      const h = Math.round(Number(p?.props.hum ?? 60) * 10)
      cmd(`dht ${d.gpio} ${t} ${h}`)
    }
    // Slave 1-wire/HX711 trong QEMU: arm với giá trị props khởi đầu.
    for (const d of spec?.ds18Parts ?? []) {
      const p = circuit.parts.find(x => x.id === d.partId)
      cmd(`ds18 ${d.gpio} ${Math.round(Number(p?.props.temp ?? 25) * 1000)}`)
    }
    for (const h of spec?.hxParts ?? []) {
      const p = circuit.parts.find(x => x.id === h.partId)
      cmd(`hx711 ${h.sck} ${h.dt} ${Math.round(Number(p?.props.weight ?? 0) * 1000)}`)
    }
    // RTC DS1302: arm 3-wire slave với datetime từ props (mặc định = giờ hiện tại).
    for (const r of spec?.rtParts ?? []) {
      const p = circuit.parts.find(x => x.id === r.partId)
      const d = new Date()
      const yr = Math.round(Number(p?.props.year ?? d.getFullYear() % 100))
      const mo = Math.round(Number(p?.props.month ?? d.getMonth() + 1))
      const dy = Math.round(Number(p?.props.day ?? d.getDate()))
      const hr = Math.round(Number(p?.props.hour ?? d.getHours()))
      const mi = Math.round(Number(p?.props.min ?? d.getMinutes()))
      const ss = Math.round(Number(p?.props.sec ?? d.getSeconds()))
      cmd(`ds1302 ${r.clk} ${r.io} ${r.ce} ${yr} ${mo} ${dy} ${hr} ${mi} ${ss}`)
    }
    // GPS NEO-6M: phát NMEA trên chân TX; HC-05: cầu UART (rx=RXD module, tx=TXD module).
    for (const g of spec?.gpsParts ?? []) cmd(`gps ${g.tx}`)
    for (const b of spec?.btParts ?? []) cmd(`hc05 ${b.rxd} ${b.txd}`)
    const adc = (ref: CircuitPin, mv3v3: number) => {
      const g = boardGpioFor(nets, ref)
      const ch = g != null ? adcChannelOf(g) : null
      const mv = analogMv(circuit, nets, ref.part, mv3v3)
      if (ch) cmd(`adc ${ch.unit} ${ch.ch} ${Math.round(Math.max(0, Math.min(3300, mv)))}`)
    }
    //  net ：vcc→1，gnd→0， gpio→ pinStates， null
    const netHigh = (ref: CircuitPin): number | null => {
      const n = netOf(nets, ref)
      if (!n) return null
      if (n.vcc) return 1
      if (n.gnd) return 0
      const g = n.gpios[0]
      return g != null ? (pinsRef.current[g] ?? null) : null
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
      // Linh kiện mới: ANALOG_FEEDS (adc) + I2C_FEEDS (i2cset qua dntu.regfile)
      const af = ANALOG_FEEDS[p.type]
      if (af) adc({ part: p.id, pin: af.pin }, af.mv(pr))
      const ia = I2C_SENSOR_ADDR[p.type]
      const i2fn = I2C_FEEDS[p.type]
      if (ia != null && i2fn)
        for (const [reg, val] of i2fn(pr))
          cmd(`i2cset ${ia.toString(16)} ${reg.toString(16)} ${(val & 0xff).toString(16)}`)
      // Cảm biến digital có trạng thái: inject mức ban đầu lên net OUT/DO.
      if (['touch', 'tilt', 'hall', 'ir-obstacle', 'track'].includes(p.type) && p.props.on) {
        const pinId = p.type === 'tilt' ? 'DO' : 'OUT'
        const g = boardGpioFor(nets, { part: p.id, pin: pinId })
        if (g != null) void sim.current.setPin(sid, g, 1)
      }
      if (p.type === 'reed' && p.props.on) {
        const g = boardGpioFor(nets, { part: p.id, pin: '1' })
        if (g != null) void sim.current.setPin(sid, g, netHigh({ part: p.id, pin: '2' }))
      }
      if (p.type === 'dip8') {
        const sw = Number(pr.sw ?? 0)
        for (let i = 0; i < 8; i++) {
          if (!((sw >> i) & 1)) continue
          const g = boardGpioFor(nets, { part: p.id, pin: `${i + 1}A` })
          const lvl = netHigh({ part: p.id, pin: `${i + 1}B` })
          if (g != null && lvl != null) void sim.current.setPin(sid, g, lvl)
        }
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
          onPin(g, v)
          pushPin(g, v)
        }
        u.onSerial = pushSerial
        await u.start(hex)
        // Ngoại vi JS: I2C/SPI slave + decoder timing (WS2812/DS18B20/TM1637/HX711)
        const emit = (key: string, value: unknown) => setDev(d => ({ ...d, [key]: value }))
        const devs = buildAvrDevs(circuitRef.current, netsRef.current, u, emit,
          id => circuitRef.current.parts.find(q => q.id === id)?.props ?? {})
        const meter = new PwmMeter(16e6)   // Uno không báo PWM như QEMU → đo từ cạnh xung
        u.attachDevs({ onEdge: (g: number, v: number, c: number) => { meter.edge(g, v, c); devs.onEdge(g, v, c) }, spiByte: devs.spiByte, twiHandler: devs.twiHandler })
        avrDevsRef.current = devs
        if (devs.warnings.length) setSerial(s => s + devs.warnings.map(w => `[avr] ${w}\n`).join(''))
        // Nạp sẵn thanh ghi I2C theo props (tương đương i2cset phía QEMU)
        for (const p of circuitRef.current.parts) {
          const feed = I2C_FEEDS[p.type], t = devs.devMap.get(p.id)
          const rf = t?.kind === 'i2c' ? devs.regfile.get(t.idx) : null
          if (feed && rf) for (const [reg, val] of feed(p.props)) rf.set(reg, val)
        }
        // Giá trị khởi đầu: analog (A0-A5) + cảm biến digital đang bật + áp từ bộ giải mạch
        const nt = netsRef.current, doc = circuitRef.current
        for (const [ref, mv] of analogInits(doc, nt)) {
          const g = boardGpioFor(nt, ref)
          if (g != null && g >= 14 && g <= 19) u.setAdcVolts(g - 14, mv / 1000)
        }
        for (const p of doc.parts) {
          if (!['touch', 'tilt', 'hall', 'ir-obstacle', 'track'].includes(p.type) || !p.props.on) continue
          const g = boardGpioFor(nt, { part: p.id, pin: p.type === 'tilt' ? 'DO' : 'OUT' })
          if (g != null) u.setPin(g, 1)
        }
        adcSent.current.clear()
        pushSolvedAdc()
        for (const [g, l] of pullsRef.current) u.setPin(g, l)
        const iv = setInterval(() => { devs.flush(); const m = meter.read(u.cycles); setPwm(o => samePwm(o, m) ? o : m) }, 200)
        devs.flushTimer = iv
        setSerial(s => s + '[avr8js] Uno đang chạy trong trình duyệt.\n')
      } catch (e) {
        setSerial(s => s + `[avr8js] Không nạp được firmware: ${(e as Error).message}\n`)
      }
    })()
    return () => {
      dead = true
      if (avrDevsRef.current?.flushTimer) clearInterval(avrDevsRef.current.flushTimer)
      avrDevsRef.current = null
      unoRef.current?.dispose(); unoRef.current = null
    }
  }, [status, engine]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- hành động ----------
  /** Bộ file đầy đủ = files map + nội dung file đang mở trong editor. */
  function allFiles(): Record<string, string> {
    const f = activeFileRef.current === CIRCUIT_FILE
      ? { ...filesRef.current }
      : { ...filesRef.current, [activeFileRef.current]: sketchRef.current }
    if (typeof f['sketch.ino'] !== 'string') f['sketch.ino'] = ''
    return f
  }

  async function save(force = false) {
    setBusy(true)
    try {
      const f = allFiles()
      const res = await tw.putApiV1WorkspacesSlugProjectsPidIot(slug, pid, {
        sketchSource: f['sketch.ino'], circuitJson: JSON.stringify(circuitRef.current),
        sketchFilesJson: JSON.stringify(f),
        baseUpdatedAt: force ? undefined : baseAtRef.current ?? undefined,
      })
      baseAtRef.current = res.updatedAt
      filesRef.current = f
      setFiles(f)
      setDirty(false); setConflict(null)
      toast.ok('Đã lưu sketch + mạch.')
      return 'ok' as const
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) { setConflict({}); return 'conflict' as const }
      toast.err(e instanceof Error ? e.message : 'Không lưu được.')
      return 'error' as const
    }
    finally { setBusy(false) }
  }

  async function run() {
    setBusy(true)
    dropPending()
    setSerial(''); setBuildLog(''); setPinStates({}); pinsRef.current = {}; heldKeys.current = []; setTraces([])
    sr595Ref.current = new Map(); setLat595(new Map()); setDev({}); setPwm({}); routeRef.current.clear(); setHttpPort(0)
    try {
      const preview = useAssistantRun.getState().executing
      const curCircuit = circuitRef.current
      const curNets = buildNets(curCircuit)
      const spec = buildSimSpec(curCircuit, curNets)
      specRef.current = spec
      if (spec.warnings.length)
        setBuildLog(l => l + spec.warnings.map(w => `⚠ ${w}\n`).join(''))
      const hasNano = curCircuit.parts.some(p => p.type === 'arduino-nano')
      const isAvr = (hasNano || curCircuit.parts.some(p => p.type === 'arduino-uno')) &&
        !curCircuit.parts.some(p => p.type === 'esp32-devkit')
      const fqbn = !isAvr ? 'esp32:esp32:esp32' : hasNano ? 'arduino:avr:nano' : 'arduino:avr:uno'
      const f = allFiles()
      const r = await tw.postApiV1WorkspacesSlugProjectsPidIotSim(slug, pid, {
        sketchSource: f['sketch.ino'], circuitJson: JSON.stringify(curCircuit),
        sketchFilesJson: JSON.stringify(f),
        fqbn, libs: libsRef.current.trim() || undefined,
        i2cDev0: spec.i2cDev0, i2cDev1: spec.i2cDev1, spiDev: spec.spiDev, devIn: spec.devIn,
      })
      filesRef.current = f
      setFiles(f)
      compiled2DSigRef.current = compute2DSignature(curCircuit, f, libsRef.current)
      if (!preview) {
        setDirty(false)
        void tw.getApiV1WorkspacesSlugProjectsPidIot(slug, pid).then(d => { baseAtRef.current = d.updatedAt }).catch(() => {})
      }
      setEngine(r.engine === 'avr' ? 'avr' : 'qemu')
      setStatus('building')
      setPanel('build')
      await attach(r.sessionId!)
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Không khởi động được mô phỏng.'
      setBuildLog(l => l + `[error] ${msg}\n`)
      setStatus('failed')
      setPanel('build')
      toast.err(msg)
    }
    finally { setBusy(false) }
  }

  async function stop() {
    const sid = sidRef.current
    if (!sid) return
    setBusy(true)
    try { await tw.deleteApiV1IotSimSid(sid) } catch { /* phiên có thể đã đóng */ }
    await sim.current.leave(sid)
    sidRef.current = null; setSessionId(null)
    compiled2DSigRef.current = null
    setStatus('stopped')
    setBusy(false)
  }

  /** Lệnh ngoại vi → QEMU, hoặc ngoại vi JS khi chạy AVR: adc <unit> <ch> <mV>, i2cset <addr> <reg> <val>. */
  function pinCommand(cmd: string) {
    if (engine === 'avr') {
      const f = cmd.trim().split(/\s+/)
      if (f[0] === 'adc' && f.length >= 4) unoRef.current?.setAdcVolts(+f[2], +f[3] / 1000)
      else if (f[0] === 'i2cset' && f.length >= 4)
        avrDevsRef.current?.regfile.get(parseInt(f[1], 16))?.set(parseInt(f[2], 16), parseInt(f[3], 16))
      return
    }
    if (sidRef.current) void sim.current.pinCommand(sidRef.current, cmd)
  }
  function injectPin(gpio: number, level: number | null) {
    const eff = level ?? pullsRef.current.get(gpio) ?? null      // thả nút → về mức của điện trở kéo ngoài
    if (engine === 'avr') { unoRef.current?.setPin(gpio, eff); return }
    if (sidRef.current) void sim.current.setPin(sidRef.current, gpio, eff)
  }
  const applyPulls = () => { for (const [g, l] of pullsRef.current) injectPin(g, l) }
  useEffect(() => { if (status === 'running') applyPulls() }, [pulls, status]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- undo/redo mạch ----------
  function commitCircuit(d: CircuitDoc) {
    undoRef.current.push(circuitRef.current)
    if (undoRef.current.length > 100) undoRef.current.shift()
    redoRef.current = []
    setCanUndo(true); setCanRedo(false)
    // gỡ linh kiện khỏi mạch thì gỡ luôn trên mô hình
    if (d.model) { const m = pruneModel(d.model, new Set(d.parts.map(q => q.id))); if (m !== d.model) d = { ...d, model: m } }
    circuitRef.current = d
    setCircuit(d); setDirty(true)
  }
  /** Đổi mạch trong cùng bước hoàn tác hiện tại (Cú áp một lô thao tác = một bước Ctrl+Z). */
  function replaceCircuit(d: CircuitDoc) {
    if (d.model) { const m = pruneModel(d.model, new Set(d.parts.map(q => q.id))); if (m !== d.model) d = { ...d, model: m } }
    circuitRef.current = d
    setCircuit(d); setDirty(true)
  }
  function undo() {
    const prev = undoRef.current.pop()
    if (prev == null) return false
    redoRef.current.push(circuitRef.current)
    setCanUndo(undoRef.current.length > 0); setCanRedo(true)
    circuitRef.current = prev
    setCircuit(prev); setDirty(true)
    return true
  }
  function redo() {
    const nx = redoRef.current.pop()
    if (nx == null) return false
    undoRef.current.push(circuitRef.current)
    setCanRedo(redoRef.current.length > 0); setCanUndo(true)
    circuitRef.current = nx
    setCircuit(nx); setDirty(true)
    return true
  }
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z') return
      const t = e.target as HTMLElement
      if (t.closest('.monaco-editor, input, textarea')) return // Monaco tự undo
      e.preventDefault()
      if (e.shiftKey) redoKeyRef.current(); else undoKeyRef.current()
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
  const CIRCUIT_FILE = 'circuit.json'
  function switchFile(name: string) {
    const curActive = activeFileRef.current
    if (name === curActive) return
    const cur = sketchRef.current
    // Rời tab circuit.json → auto-apply nếu JSON hợp lệ (giống diagram.json của Wokwi)
    if (curActive === CIRCUIT_FILE) {
      try {
        const parsed = parseCircuit(cur)
        circuitRef.current = parsed
        setCircuit(parsed)
      } catch { /* giữ nguyên */ }
    }
    const nextFiles = curActive === CIRCUIT_FILE ? { ...filesRef.current } : { ...filesRef.current, [curActive]: cur }
    const nextContent = name === CIRCUIT_FILE ? JSON.stringify(circuitRef.current, null, 2) : (nextFiles[name] ?? '')
    filesRef.current = nextFiles
    activeFileRef.current = name
    sketchRef.current = nextContent
    setFiles(nextFiles)
    setSketch(nextContent)
    setActiveFile(name)
  }
  function applyCircuitJson() {
    try {
      const doc = parseCircuit(sketchRef.current)
      circuitRef.current = doc
      setCircuit(doc); setDirty(true)
      toast.ok('Đã áp dụng circuit.json vào mạch.')
    } catch { toast.err('circuit.json không hợp lệ — kiểm tra lại cú pháp JSON.') }
  }
  /** Tạo file mới và mở nó. Trả về thông báo lỗi, hoặc null nếu thành công. */
  function createFile(name: string): string | null {
    const clean = name.trim()
    const curFiles = filesRef.current
    const curActive = activeFileRef.current
    if (!/^[\w.-]{1,64}$/.test(clean) || clean === 'sketch.ino' || clean === CIRCUIT_FILE || curFiles[clean] != null)
      return 'Tên file không hợp lệ hoặc đã tồn tại.'
    const initial = clean.endsWith('.h') ? '#pragma once\n' : ''
    if (curActive === CIRCUIT_FILE) {
      try {
        const parsed = parseCircuit(sketchRef.current)
        circuitRef.current = parsed
        setCircuit(parsed)
      } catch { /* giữ nguyên */ }
    }
    const nextFiles = curActive === CIRCUIT_FILE
      ? { ...curFiles, [clean]: initial }
      : { ...curFiles, [curActive]: sketchRef.current, [clean]: initial }
    filesRef.current = nextFiles
    activeFileRef.current = clean
    sketchRef.current = initial
    setFiles(nextFiles)
    setSketch(initial)
    setActiveFile(clean)
    setDirty(true)
    return null
  }
  function addFile() { setNewFileName('') }
  function submitNewFile() {
    const err = createFile(newFileName ?? '')
    if (err) { toast.err(err); return }
    setNewFileName(null)
  }
  function removeFile(name: string): string | null {
    if (name === 'sketch.ino') { toast.err('Không xóa được file chính sketch.ino.'); return 'Không xóa được file chính sketch.ino.' }
    const curActive = activeFileRef.current
    const nx = curActive === CIRCUIT_FILE || curActive === name ? { ...filesRef.current } : { ...filesRef.current, [curActive]: sketchRef.current }
    delete nx[name]
    filesRef.current = nx
    setFiles(nx)
    if (curActive === name) {
      const nextContent = nx['sketch.ino'] ?? ''
      activeFileRef.current = 'sketch.ino'
      sketchRef.current = nextContent
      setActiveFile('sketch.ino')
      setSketch(nextContent)
    }
    setDirty(true)
    return null
  }

  /** Remote IR: phát khung NEC qua lệnh `ir` của QEMU (timing thật trên chân OUT). */
  function onIrRemote(code: number) {
    if (!sidRef.current || status !== 'running') { toast.err('Mô phỏng chưa chạy.'); return }
    const rx = circuit.parts.find(p => p.type === 'ir-receiver')
    if (!rx) { toast.err('Chưa có đầu thu IR trên mạch — thêm "Đầu thu IR".'); return }
    const gpio = boardGpioFor(nets, { part: rx.id, pin: 'OUT' })
    if (gpio == null) { toast.err('Chưa nối chân OUT của đầu thu IR vào GPIO.'); return }
    if (engine === 'avr') { avrDevsRef.current?.irSend(gpio, code); return }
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
    else if (engine === 'avr') unoRef.current?.writeSerial(`RFID:${uid}\n`)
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

  const [gallery, setGallery] = useState(false)
  const [labId, setLabId] = useState<string | null>(null), [askLab, setAskLab] = useState<string | null>(null)
  // khung 3D đã mở thì tải sẵn mã của thư viện (nhẹ, chưa tải ảnh) để bấm là hiện ngay
  useEffect(() => { if (bench !== 'circuit') void loadGallery().catch(() => {}) }, [bench])
  /** Code vẫn y nguyên bài lab vừa nạp thì đổi sang bài khác không mất gì. */
  const ownWork = dirty && !(labId && Object.keys(files).length === 1 && sketch === LABS.find(l => l.id === labId)?.sketch)
  const [grade, setGrade] = useState<{ desc: string; pass: boolean }[] | null>(null)

  function loadLab(id: string) {
    const lab = LABS.find(l => l.id === id)
    if (!lab) return false
    setFiles({ 'sketch.ino': lab.sketch })
    setActiveFile('sketch.ino')
    setSketch(lab.sketch)
    setLibs(lab.libs ?? '')
    const next = parseCircuit(lab.circuit), old = circuitRef.current.model
    // lab không kèm mô hình thì giữ mô hình đang dựng; lab 3D thì mở luôn khung mô hình
    commitCircuit(next.model || !old ? next : { ...next, model: old })
    world.reset(); world.setEnv(newLive().env); setOperateRaw(false); setModelSel([])
    if (next.model && bench === 'circuit') setBench('both')
    if (id === 'blynk' && canSync) { setPanel('blynk'); setLayout(l => ({ ...l, botC: false })) }
    setLabId(id); setGrade(null)
    setDirty(true)
    toast.ok(`Đã nạp ${lab.name}.`)
    return true
  }

  /** Chấm bài: đánh giá checks của preset theo log serial / trace chân / MQTT. */
  function runGrade() {
    const lab = LABS.find(l => l.id === labId)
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
    const doc = circuitRef.current
    const board = doc.parts.find(q => q.type === 'esp32-devkit' || q.type === 'arduino-uno' || q.type === 'arduino-nano')
    // đặt ngay bên phải board (hoặc góc trái nếu chưa có board), tự né linh kiện khác
    const bb = type !== 'breadboard' ? doc.parts.find(q => q.type === 'breadboard') : undefined
    let at = bb && !isBoardPart(type)
      ? freeSpot(doc, type, bb.x + 56, bb.y + 40)
      : freeSpot(doc, type, board ? board.x + PART_DEFS[board.type].w + 120 : 80, board ? board.y + 40 : 80)
    if (bb) at = snapToBreadboard(doc, { id: '_new', type, x: at.x, y: at.y, props: {} }, at.x, at.y, 40) ?? at
    const part = { id: newId(type.slice(0, 3)), type, x: at.x, y: at.y, props: type === 'led' ? { color: 'red' } : {} }
    // đang ở khung mô hình thì linh kiện mới đặt luôn lên bàn 3D
    const on = bench !== 'circuit' ? mountPart(doc.model, part) : null
    commitCircuit({ ...doc, parts: [...doc.parts, part], ...(on ? { model: on.model } : {}) })
    if (on) setModelSel(on.ids)
  }

  function onCircuit(d: CircuitDoc) { commitCircuit(d) }
  function onProbePin(ref: CircuitPin) {
    // que đỏ A → que đen B → reset về A
    if (!probeA || (probeA && probeB)) { setProbeA(ref); setProbeB(null); setPanel('meter') }
    else { setProbeB(ref); setPanel('meter') }
  }
  function onSketch(v: string) { if (v === sketchRef.current) return; setSketch(v); setDirty(true) }

  async function sendSerial() {
    if (!serialIn.trim()) return
    if (boardMode === 'real') {
      if (!realOn) return
      await real.current.write(serialIn + '\n')
    } else {
      if (!sidRef.current) return
      await sim.current.writeSerial(sidRef.current, serialIn)
    }
    termHist.current = [...termHist.current.filter(x => x !== serialIn), serialIn].slice(-50)
    termIdx.current = -1
    setSerialIn('')
  }

  function onTermKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') { void sendSerial(); return }
    if (e.key === 'Escape') { e.currentTarget.blur(); return }
    if (e.key.toLowerCase() === 'l' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); clearSerial(); return }
    const h = termHist.current
    if (e.key === 'ArrowUp' && h.length) { e.preventDefault(); termIdx.current = termIdx.current < 0 ? h.length - 1 : Math.max(0, termIdx.current - 1); setSerialIn(h[termIdx.current]) }
    else if (e.key === 'ArrowDown' && termIdx.current >= 0) { e.preventDefault(); termIdx.current += 1; if (termIdx.current >= h.length) { termIdx.current = -1; setSerialIn('') } else setSerialIn(h[termIdx.current]) }
  }

  /** Dữ liệu UART từ board thật — gom dòng, parse "PIN:<g>:<0|1>" để phản chiếu chân lên mạch. */
  const onRealData = useCallback((chunk: string) => {
    realBuf.current += chunk
    const lines = realBuf.current.split(/\r?\n/)
    realBuf.current = lines.pop() ?? ''
    for (const line of lines) {
      const m = /^PIN:(\d+):([01])\s*$/.exec(line)
      if (m) {
        pushPin(Number(m[1]), Number(m[2]))
      } else {
        pushSerial(line + '\n')
      }
    }
  }, [pushPin, pushSerial])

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

  function clearSerial() { pend.current.serial = ''; setSerial('') }

  // ---------- Cú Trí Tuệ: cầu nối công cụ iot_* (lắp mạch, viết code, chạy mô phỏng) ----------
  undoKeyRef.current = () => { undo() }
  redoKeyRef.current = () => { redo() }
  function restoreFromAgent(snap: IotRestorePoint) {
    undoRef.current.push(circuitRef.current)
    redoRef.current = []
    setCanUndo(true); setCanRedo(false)
    circuitRef.current = snap.circuit
    setCircuit(snap.circuit)
    const active = snap.files[snap.activeFile] != null ? snap.activeFile : 'sketch.ino'
    setFiles(snap.files)
    setActiveFile(active)
    setSketch(snap.files[active] ?? '')
    setLibs(snap.libs)
    setDirty(true)
    useIotAgentState.getState().clear()
    toast.ok('Đã khôi phục mạch và code về trước khi Cú thao tác.')
  }
  const agentHandles = useRef<IotLabHandles>(null as unknown as IotLabHandles)
  agentHandles.current = {
    projectName: project?.name ?? '',
    view,
    showLab: () => { if (view !== 'lab') setSp(p => { const n = new URLSearchParams(p); n.delete('view'); return n }, { replace: true }) },
    ensurePanes: () => setLayout(l => (l.palC || l.edC || l.circC ? { ...l, palC: false, edC: false, circC: false } : l)),
    showPanel: p => { setPanel(p); setLayout(l => (l.botC ? { ...l, botC: false } : l)) },
    circuit: () => circuitRef.current,
    commitCircuit,
    replaceCircuit,
    undo,
    redo,
    files: allFiles,
    activeFile: () => activeFileRef.current,
    openFile: switchFile,
    createFile,
    removeFile,
    setActiveContent: content => {
      sketchRef.current = content
      if (activeFileRef.current !== CIRCUIT_FILE) {
        filesRef.current = { ...filesRef.current, [activeFileRef.current]: content }
        setFiles(filesRef.current)
      }
      setSketch(content)
      setDirty(true)
    },
    libs: () => libsRef.current,
    setLibs: v => { libsRef.current = v; setLibs(v); setDirty(true) },
    restore: restoreFromAgent,
    status, engine, busy, dirty, conflict: !!conflict, boardMode, labId,
    run,
    stop,
    save: () => save(),
    loadLab,
    showGrade: (id, results) => { setLabId(id); setGrade(results); setPanel('grade'); setLayout(l => (l.botC ? { ...l, botC: false } : l)) },
    buildLog, serial, pinStates, traces, mqttLog,
    netVolt: ref => { const n = netOf(nets, ref); return n ? (elec?.netV.get(n.key) ?? null) : null },
    injectPin,
    pinCommand: cmd => {
      if (engine === 'avr') {
        const f = cmd.trim().split(/\s+/)
        if (f[0] === 'adc' && f.length >= 4) unoRef.current?.setAdcVolts(+f[2], +f[3] / 1000)
        else if (f[0] === 'i2cset' && f.length >= 4) avrDevsRef.current?.regfile.get(parseInt(f[1], 16))?.set(parseInt(f[2], 16), parseInt(f[3], 16))
        return
      }
      if (sidRef.current) void sim.current.pinCommand(sidRef.current, cmd)
    },
    writeSerial: async text => { if (sidRef.current) await sim.current.writeSerial(sidRef.current, text) },
    mqttPublish: (topic, payload) => mqttPublish(topic, payload),
    keypad: onKeypad,
    irRemote: onIrRemote,
    rfidTap: onRfidTap,
    bench,
    setBench,
    zen,
    setZen,
    setZenLog,
    stage: agentStage,
    setStage,
    needsRecompile: () => (status !== 'running' && status !== 'building') || compiled2DSigRef.current !== compute2DSignature(circuitRef.current, allFiles(), libsRef.current),
    operate,
    setOperate,
    modelSel,
    setModelSel,
    world,
    partEnv,
  }
  const isIotProject = project?.kind === 'Iot'
  useEffect(() => {
    if (!loaded || !isIotProject) return
    const unregister = registerIotAgentSurface(() => agentHandles.current, () => wrapRef.current)
    return () => { unregister(); useIotAgentState.getState().clear() }
  }, [loaded, isIotProject])

  if (projLoading || isLoading || !project) return <div className="flex h-full items-center justify-center"><Spinner size={26} /></div>
  if (project.kind !== 'Iot')
    return <div className="p-10 text-sm text-2">Project này không phải loại IoT. <Link className="text-dntu-600 underline" to={`/${slug}/projects/${pid}`}>Về trang project</Link></div>

  const st = status === 'running' && engine === 'avr'
    ? { ...STATUS_LABEL.running, text: 'AVR đang chạy' }
    : STATUS_LABEL[status]
  const running = status === 'running' || status === 'building'
  const zenOn = zen && view === 'lab'
  const fullOn = full || (agentStage !== null && view === 'lab')

  return (
    <div ref={wrapRef} data-iot-zen={zenOn ? 'true' : undefined} data-iot-stage={agentStage ?? undefined} className={cx('flex flex-col overflow-hidden bg-surface', fullOn || zenOn ? 'fixed inset-0 z-[55]' : 'h-full')}>
      <IotPartThumbDefs />
      {/* ---- thanh công cụ ---- */}
      <div className={cx('flex items-start gap-3 border-b border-app px-4 py-2.5 max-lg:flex-wrap max-lg:gap-y-0', zenOn && 'hidden')}>
        <nav aria-label="Vị trí" className="flex min-w-0 shrink-0 items-center gap-1.5 py-1 text-[13px] max-sm:max-w-[45%]">
          <Link to={`/${slug}/projects`} className="text-3 hover:text-1">Projects</Link>
          <span className="text-3">/</span>
          <span className="max-w-[180px] truncate font-semibold text-1" title={project.name}>{project.name}</span>
        </nav>
        <div className={cx('flex shrink-0 items-center gap-2 py-1', view !== 'lab' && 'hidden')}>
        <span className={cx('whitespace-nowrap rounded-md px-2 py-0.5 text-[11.5px] font-medium', st.cls)}>{st.text}</span>
        {engine === 'avr' && <span className="rounded-md border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10.5px] font-medium text-amber-700 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300">avr8js</span>}
        {httpPort > 0 && status === 'running' && (
          <a href={`http://localhost:${httpPort}`} target="_blank" rel="noreferrer"
            className="btn btn-outline btn-sm" title={`Web server trong firmware — localhost:${httpPort} → guest:80`}>
            <Globe size={13} /> :{httpPort}
          </a>
        )}
        </div>
        <div className={cx('ml-auto flex flex-wrap items-center justify-end gap-2 max-lg:basis-full max-lg:justify-start', view !== 'lab' && '[&>:not(:first-child):not([data-keep])]:hidden')}>
          {me && <PresenceStack users={[{ userId: me.id, displayName: me.displayName, avatarUrl: me.avatarUrl, color: board.myColor }, ...board.users]} me={me.id} />}
          <button data-keep className={cx('btn btn-sm', fullOn ? 'btn-primary' : 'btn-outline')} onClick={() => { if (agentStage) setStage(null); if (full) setFull(false); else if (!agentStage) setFull(true) }}
            title={fullOn ? 'Thoát chế độ toàn trang (Esc)' : 'Thực hành toàn trang — ẩn sidebar để có nhiều chỗ hơn'} aria-pressed={fullOn}>
            {fullOn ? <Minimize2 size={14} /> : <Maximize2 size={14} />}{fullOn && <span className="max-xl:hidden">Thoát</span>}
          </button>
          <Dropdown align="right" width={330} maxHeight={460} trigger={<button type="button" className="btn btn-outline btn-sm" title="Phím tắt" aria-label="Phím tắt"><Keyboard size={14} /></button>}>
            {() => (
              <div className="px-1.5 py-1">
                {([['Toàn lab', SHORTCUTS], ['Mô hình 3D', MODEL_SHORTCUTS], ['Terminal', TERMINAL_SHORTCUTS]] as const).map(([title, rows]) => (
                  <section key={title} className="mb-2 last:mb-0">
                    <h4 className="px-1 pb-1 pt-1 text-[10.5px] font-semibold uppercase tracking-wide text-3">{title}</h4>
                    {rows.map(([keys, label]) => (
                      <div key={keys} className="flex items-center justify-between gap-3 px-1 py-1 text-[12.5px] text-2">
                        <span>{label}</span>
                        <span className="flex shrink-0 gap-1">{keys.split(' ').filter(x => x !== '+').map((x, i) => <kbd key={i} className="rounded border border-app bg-app px-1.5 py-px font-mono text-[11px] text-1">{x}</kbd>)}</span>
                      </div>
                    ))}
                  </section>
                ))}
              </div>
            )}
          </Dropdown>
          <button className="btn btn-outline btn-sm" onClick={() => { undo() }} disabled={!canUndo} title="Hoàn tác mạch (Ctrl+Z)">
            <Undo2 size={14} />
          </button>
          <button className="btn btn-outline btn-sm" onClick={() => { redo() }} disabled={!canRedo} title="Làm lại (Ctrl+Shift+Z)">
            <Redo2 size={14} />
          </button>
          <input className="input input-sm w-24 font-mono text-[11px]" placeholder="libs (vd: Servo)"
            value={libs} onChange={e => setLibs(e.target.value)}
            title="Thư viện Arduino cài kèm khi biên dịch (tên@ver, cách nhau bởi dấu phẩy)" />
          <select className="input input-sm w-auto max-w-[130px] text-[12px]" defaultValue=""
            onChange={e => { const id = e.target.value; e.target.value = ''; if (id && ownWork) setAskLab(id); else if (id) loadLab(id) }}
            title="Nạp bài lab mẫu (sketch + mạch)">
            <option value="" disabled>Bài lab mẫu…</option>
            {LABS.map(l => <option key={l.id} value={l.id} title={l.desc}>{l.name}</option>)}
          </select>
          <button className="btn btn-outline btn-sm" onClick={() => save()} disabled={busy || !dirty}>
            <Save size={14} /> Lưu{dirty ? ' •' : ''}
          </button>
          <button className={cx('btn btn-sm', shareToken ? 'btn-outline text-dntu-600' : 'btn-outline')}
            onClick={toggleShare} disabled={busy}
            title={shareToken ? 'Share đang bật — bấm để tắt (link read-only /iot/shared/<token>)' : 'Chia sẻ sketch+mạch qua link read-only'}>
            {shareToken ? <Link2 size={14} /> : <Share2 size={14} />} <span className="max-xl:hidden">Share</span>
          </button>
          <button className="btn btn-outline btn-sm" onClick={runGrade} disabled={status !== 'running'}
            title="Chấm bài theo tiêu chí của lab preset đang nạp">
            <ClipboardCheck size={14} /> <span className="max-xl:hidden">Chấm bài</span>
          </button>
          <button className={cx('btn btn-sm', boardMode === 'real' ? 'btn-primary' : 'btn-outline')}
            onClick={() => setBoardMode(m => m === 'sim' ? 'real' : 'sim')}
            title="Chuyển chế độ mô phỏng QEMU ↔ board ESP32 thật (Web Serial)">
            <Usb size={14} /> <span className="max-xl:hidden">{boardMode === 'sim' ? 'Sim' : 'Board thật'}</span>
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

      {agentRestore && (
        <div role="status" className="flex flex-wrap items-center gap-3 border-b border-dntu-200 bg-dntu-50 px-4 py-2 text-[13px] text-1 dark:border-dntu-900 dark:bg-dntu-950/60">
          <span>Cú Trí Tuệ đã sửa mạch/code trong IoT Lab này ({agentChanges} lượt thay đổi, chưa lưu lên máy chủ).</span>
          <span className="ml-auto flex gap-2">
            <button className="btn btn-outline btn-sm" onClick={() => restoreFromAgent(agentRestore)}><Undo2 size={13} /> Khôi phục về trước khi Cú thao tác</button>
            <button className="btn btn-outline btn-sm" onClick={() => useIotAgentState.getState().clear()}>Giữ thay đổi</button>
          </span>
        </div>
      )}
      <Modal open={newFileName !== null} onClose={() => setNewFileName(null)} title="Thêm file vào sketch" size="sm"
        description="Tên file gồm chữ, số, dấu chấm, gạch; ví dụ utils.h hoặc config.cpp.">
        <input className="input" autoFocus aria-label="Tên file mới" placeholder="utils.h" value={newFileName ?? ''}
          onChange={e => setNewFileName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') submitNewFile() }} />
        <ModalFooter>
          <button type="button" className="btn btn-outline" onClick={() => setNewFileName(null)}>Hủy</button>
          <button type="button" className="btn btn-primary" disabled={!(newFileName ?? '').trim()} onClick={submitNewFile}>Tạo file</button>
        </ModalFooter>
      </Modal>
      {conflict && (
        <div role="alert" className="flex flex-wrap items-center gap-3 border-b border-amber-300 bg-amber-50 px-4 py-2 text-[13px] text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
          <span><b>{conflict.byName ?? 'Thành viên khác'}</b> vừa lưu thay đổi mới cho mạch/code này, còn bản của bạn chưa lưu.</span>
          <span className="ml-auto flex gap-2">
            <button className="btn btn-outline btn-sm" onClick={reloadLatest}>Bỏ bản của tôi, tải bản mới</button>
            <button className="btn btn-outline btn-sm" onClick={() => save(true)}>Ghi đè bằng bản của tôi</button>
          </span>
        </div>
      )}

      {view === 'wiki' && <div className="min-h-0 flex-1 overflow-hidden"><PagesTab slug={slug} pid={pid} /></div>}
      {view === 'tasks' && <div className="min-h-0 flex-1 overflow-hidden"><IotTasks slug={slug} pid={pid} /></div>}

      {/* ---- 3 cột: palette | editor | mạch ---- */}
      <div ref={rowRef} className={cx('flex min-h-0 flex-1', view !== 'lab' && 'hidden')}>
        {layout.palC && !zenOn && <Rail label="Linh kiện" shortcut="Alt+1" icon={<PanelLeftClose size={15} className="rotate-180" />} onExpand={() => togglePane('palC')} />}
        <div style={{ width: layout.pal }} className={cx('shrink-0 space-y-1 overflow-y-auto p-2.5', (layout.palC || zenOn) && 'hidden')}>
          <div className="mb-2 flex items-center gap-1">
            {([['part', 'Linh kiện'], ['model', 'Mô hình']] as const).map(([k, n]) => (
              <button key={k} type="button" aria-pressed={palTab === k} onClick={() => { setPalTab(k); if (k === 'model' && bench === 'circuit') setBench('model') }}
                className={cx('border-b-2 px-1 pb-0.5 text-[11.5px] font-semibold', palTab === k ? 'border-dntu-600 text-1' : 'border-transparent text-3 hover:text-1')}>{n}</button>))}
            <button type="button" className="ml-auto rounded p-0.5 text-3 hover:text-1" title="Thu gọn (Alt+1)" onClick={() => togglePane('palC')}><PanelLeftClose size={14} /></button>
          </div>
          {palTab === 'model' ? <Suspense fallback={<div className="flex justify-center py-8"><Spinner size={18} /></div>}>
            <ModelPalette circuit={circuit} onModel={palModel} onSel={palSel} />
          </Suspense> : <>
          {PALETTE.map((p, i) => p.sep ? (
            <div key={`sep${i}`} className="px-1 pb-0.5 pt-2 text-[10px] font-semibold uppercase tracking-wide text-4 first:pt-0">{p.sep}</div>
          ) : (
            <button key={p.type} data-iot-palette={p.type} onClick={() => addPart(p.type)}
              title={p.badge ? `${p.name} (${p.badge})` : p.name}
              className="group flex w-full items-center gap-2 rounded-lg border border-app bg-surface px-2 py-1.5 text-left transition-colors hover:border-dntu-400 hover:bg-dntu-50 dark:hover:bg-dntu-950">
              <IotPartThumb type={p.type} width={34} height={26} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12px] font-medium leading-tight text-1">{p.name}</span>
                {p.badge && <span className="mt-0.5 inline-block rounded bg-amber-100/90 px-1 py-px text-[9px] font-semibold leading-none text-amber-700 dark:bg-amber-950 dark:text-amber-300">{p.badge}</span>}
              </span>
            </button>
          ))}
          <div className="mt-3 rounded-lg border border-dashed border-app p-2 text-[11px] leading-relaxed text-3">
            Nhấp chân linh kiện → nhấp chân kia để nối dây. Chuột phải để xóa. Kéo để di chuyển.
          </div></>}
        </div>
        {!layout.palC && !zenOn && <Splitter dir="col" label="Cạnh thư viện linh kiện" onStart={() => { dragStart.current = layout }} onDrag={d => setPal(dragStart.current.pal + d)}
          onNudge={d => setPal(layout.pal + d)} onReset={() => setLayout(l => ({ ...l, pal: LAYOUT_DEFAULT.pal }))} />}

        {layout.edC && !zenOn && <Rail label="Code" shortcut="Alt+2" icon={<Code2 size={15} />} onExpand={() => togglePane('edC')} />}
        <div className={cx('flex min-w-0 flex-1 flex-col', (layout.edC || zenOn) && 'hidden')}>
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
            <div
              className={cx('group flex items-center gap-1 rounded-md border px-2 py-1 font-mono text-[11px]',
                activeFile === CIRCUIT_FILE ? 'border-dntu-300 bg-dntu-50 text-dntu-700 dark:border-dntu-800 dark:bg-dntu-950 dark:text-dntu-300' : 'border-transparent text-3 hover:bg-ink-100 dark:hover:bg-ink-800')}
              onClick={() => switchFile(CIRCUIT_FILE)}
              title="Mạch dưới dạng JSON — chỉnh xong bấm Áp dụng (tương đương diagram.json)">
              circuit.json
            </div>
            {activeFile === CIRCUIT_FILE && (
              <button className="ml-1 flex items-center gap-1 rounded-md bg-dntu-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-dntu-700"
                onClick={applyCircuitJson} title="Áp dụng JSON vào mạch">
                Áp dụng
              </button>
            )}
            <button className="ml-1 flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] text-3 hover:bg-ink-100 hover:text-1 dark:hover:bg-ink-800"
              onClick={addFile} title="Thêm file sketch (.h/.cpp/.ino)">
              <FilePlus size={12} /> File
            </button>
            <button type="button" className="ml-auto shrink-0 rounded p-1 text-3 hover:text-1" title="Thu gọn code (Alt+2)" onClick={() => togglePane('edC')}><PanelLeftClose size={14} /></button>
          </div>
          <div className="flex-1 min-h-0"><SketchEditor key={activeFile} value={sketch} onChange={onSketch} fileName={activeFile} /></div>
        </div>

        {!layout.edC && !layout.circC && !zenOn && <Splitter dir="col" label="Giữa editor và mạch" onStart={() => { dragStart.current = layout }}
          onDrag={d => setCirc(dragStart.current.circ * rowW() - d)} onNudge={d => setCirc(layout.circ * rowW() - d)}
          onReset={() => setLayout(l => ({ ...l, circ: LAYOUT_DEFAULT.circ }))} />}
        {layout.circC && !zenOn && <Rail label="Mạch" shortcut="Alt+3" icon={<PanelRightClose size={15} className="rotate-180" />} onExpand={() => togglePane('circC')} />}
        <div ref={circPaneRef} style={layout.edC || zenOn ? undefined : { width: `${layout.circ * 100}%` }} className={cx('relative flex min-w-0 flex-col bg-app', layout.edC || zenOn ? 'flex-1' : 'shrink-0', layout.circC && !zenOn && 'hidden')}>
          {!!elec?.warnings.length && (
            <div className="shrink-0 border-b border-amber-300 bg-amber-50 px-3 py-1.5 text-[11.5px] text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
              {elec.warnings.map((w, i) => <div key={i}>⚠ {w}</div>)}
            </div>
          )}
          <div className="flex shrink-0 items-center gap-1.5 border-b border-app px-2 py-1">
            <button type="button" className={cx('rounded p-1 text-3 hover:text-1', zenOn && 'hidden')} title="Thu gọn mạch (Alt+3)" onClick={() => togglePane('circC')}><PanelRightClose size={14} /></button>
            <div role="tablist" aria-label="Khung làm việc" className="flex rounded-md border border-app p-px">
              {([['circuit', 'Mạch'], ['model', 'Mô hình 3D'], ['both', 'Cả hai']] as const).map(([k, n]) => (
                <button key={k} type="button" role="tab" aria-selected={bench === k} onClick={() => setBench(k)} title={`${n} (Alt+M để chuyển)`}
                  className={cx('h-6 whitespace-nowrap rounded px-2 text-[11.5px] font-medium', bench === k ? 'bg-ink-100 text-1 dark:bg-ink-800' : 'text-3 hover:text-1')}>{n}</button>))}
            </div>
            {boardMode === 'sim' && (!running ? (
              <button data-iot-run-btn="true" onClick={run} disabled={busy} title="Biên dịch & chạy (F5)"
                className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-white shadow-sm hover:bg-emerald-600 disabled:opacity-50">
                {busy ? <Loader2 size={13} className="animate-spin" /> : <Play size={13} className="ml-0.5" fill="currentColor" />}
              </button>
            ) : (
              <button data-iot-stop-btn="true" onClick={stop} disabled={busy} title="Dừng mô phỏng (Shift+F5)"
                className="flex h-7 w-7 items-center justify-center rounded-full bg-dntu-600 text-white shadow-sm hover:bg-dntu-700 disabled:opacity-50">
                <Square size={11} fill="currentColor" />
              </button>
            ))}
            <span className="relative">
              <button onClick={() => setAddOpen(o => !o)} title="Thêm linh kiện vào mạch"
                className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-500 text-white shadow-sm hover:bg-blue-600">
                <Plus size={15} />
              </button>
              {addOpen && (
                <>
                  <button aria-hidden className="fixed inset-0 z-40 cursor-default" onClick={() => setAddOpen(false)} />
                  <div className="absolute right-0 top-9 z-50 max-h-96 w-64 max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-lg border border-app bg-surface p-1 shadow-xl">
                    <input autoFocus value={addQuery} onChange={e => setAddQuery(e.target.value)}
                      placeholder="Tìm linh kiện…" className="input input-sm mb-1 w-full" />
                    {PALETTE.map((p, i) => p.sep ? (
                      !addQuery && <div key={`sep${i}`} className="px-2 pb-0.5 pt-2 text-[10px] font-semibold uppercase tracking-wide text-4 first:pt-0">{p.sep}</div>
                    ) : (
                      (!addQuery || p.name.toLowerCase().includes(addQuery.toLowerCase()) || p.type.includes(addQuery.toLowerCase())) && (
                        <button key={p.type}
                          title={p.badge ? `${p.name} (${p.badge})` : p.name}
                          className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[12px] text-1 hover:bg-dntu-50 dark:hover:bg-dntu-950"
                          onClick={() => { addPart(p.type); setAddOpen(false); setAddQuery('') }}>
                          <IotPartThumb type={p.type} width={30} height={22} />
                          <span className="min-w-0 flex-1 truncate">{p.name}</span>
                          {p.badge && <span className="shrink-0 rounded bg-amber-100 px-1 py-px text-[9px] font-semibold leading-none text-amber-700 dark:bg-amber-950 dark:text-amber-300">{p.badge}</span>}
                        </button>
                      )
                    ))}
                  </div>
                </>
              )}
            </span>
            <span className="relative">
              <button onClick={() => setSimMenu(o => !o)} title="Tùy chọn mô phỏng"
                className="flex h-7 w-7 items-center justify-center rounded-full bg-ink-200 text-2 shadow-sm hover:bg-ink-300 dark:bg-ink-700 dark:hover:bg-ink-600">
                <MoreVertical size={14} />
              </button>
              {simMenu && (
                <>
                  <button aria-hidden className="fixed inset-0 z-40 cursor-default" onClick={() => setSimMenu(false)} />
                  <div className="absolute right-0 top-9 z-50 w-56 rounded-lg border border-app bg-surface p-1 shadow-xl">
                    <button className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[12px] text-1 hover:bg-dntu-50 dark:hover:bg-dntu-950 disabled:opacity-50"
                      disabled={!running} onClick={() => { setSimMenu(false); void (async () => { await stop(); await run() })() }}>
                      <Redo2 size={13} /> Khởi động lại mô phỏng
                    </button>
                    <button className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[12px] text-1 hover:bg-dntu-50 dark:hover:bg-dntu-950"
                      onClick={() => { setSimMenu(false); circPaneRef.current?.requestFullscreen?.() }}>
                      <Maximize2 size={13} /> Toàn màn hình
                    </button>
                  </div>
                </>
              )}
            </span>
            {zenOn && <span className={cx('ml-1 whitespace-nowrap rounded-md px-2 py-0.5 text-[11.5px] font-medium', st.cls)}>{st.text}</span>}
            {agentStage && (
              <span className="ml-1 inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-dntu-200 bg-dntu-50 px-2.5 py-0.5 text-[11px] font-semibold text-dntu-700 dark:border-dntu-800 dark:bg-dntu-950/70 dark:text-dntu-300">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-dntu-600" />
                {AGENT_STAGE_LABEL[agentStage]}
              </span>
            )}
            <button type="button" className={cx('btn btn-sm ml-auto whitespace-nowrap', zenOn ? 'btn-primary' : 'btn-outline')} aria-pressed={zenOn} onClick={() => setZen(z => !z)}
              title={zenOn ? 'Trở về màn hình đầy đủ (Esc hoặc Alt+Z)' : 'Khu test chiếm cả màn hình, Serial nổi ở góc (Alt+Z)'}>
              {zenOn ? <Minimize2 size={13} /> : <Maximize2 size={13} />}{zenOn ? 'Thu nhỏ' : 'Phóng to khu test'}
            </button>
          </div>
          {zenOn && <div className="absolute bottom-11 left-2 z-20 w-[min(400px,calc(100%-16px))] overflow-hidden rounded-lg border border-app bg-surface shadow-lg">
            <button type="button" aria-expanded={zenLog} onClick={() => setZenLog(v => !v)} className="flex w-full items-center gap-1.5 px-2.5 py-1.5 text-left text-[12px] font-medium text-1">
              <TerminalSquare size={13} /> {status === 'building' || status === 'failed' ? 'Build log' : 'Serial monitor'}<span className="ml-auto text-3">{zenLog ? <ChevronDown size={14} /> : <ChevronUp size={14} />}</span>
            </button>
            {/* cột đảo chiều: luôn đứng ở dòng mới nhất */}
            {zenLog && <div className="flex h-32 flex-col-reverse overflow-y-auto overflow-x-hidden bg-[#14161b] px-3 py-2 font-mono text-[12px] leading-relaxed text-[#c9d1d9]">
              <pre className="whitespace-pre-wrap break-words">{(status === 'building' || status === 'failed' ? buildLog : serial).slice(-3000) || (running ? 'Đang chờ firmware…' : 'Mạch chưa chạy. Bấm nút xanh phía trên để chạy.')}</pre>
            </div>}
          </div>}
          {bench !== 'circuit' && <div className={cx('min-h-0', bench === 'both' ? 'h-[56%] shrink-0 border-b border-app' : 'flex-1')}>
            <Suspense fallback={<div className="flex h-full items-center justify-center"><Spinner size={22} /></div>}>
              <ModelStudio circuit={circuit} env={partEnv} world={world} operate={operate} onOperate={setOperate} sel={modelSel} onSel={setModelSel} onModel={onModel} onCircuit={onCircuit} dev={devOf} onPress={onPartPress}
                onGallery={openGallery} />
            </Suspense>
            {/* Suspense riêng: lần đầu mở thư viện không làm khung 3D biến mất */}
            <Suspense fallback={null}>
              {gallery && <TemplateGallery open onClose={() => setGallery(false)} labs={MODEL_LABS} dirty={ownWork} onLab={loadLab}
                onModel={(m, name) => { const old = circuitRef.current.model; onModel({ ...m, ...(old?.kits ? { kits: old.kits } : {}) }); setModelSel([]); toast.ok(`Đã mở mẫu ${name}. Ctrl+Z để quay lại mô hình cũ.`) }} />}
            </Suspense>
          </div>}
          <div className={cx('min-h-0 flex-1 overflow-auto', bench === 'model' && 'hidden')}>
            <CircuitPane omitDefs active={bench !== 'model' || edgeParts} onEdges={onEdges} doc={circuit} pinStates={pinStates} running={status === 'running'}
              onChange={onCircuit} onInjectPin={injectPin} onKeypad={onKeypad}
              onIrRemote={onIrRemote} onRfidTap={onRfidTap} elec={elec} ic595={lat595}
              onPinCommand={pinCommand}
              dev={dev} pwm={pwm} devMap={engine === 'avr' ? avrDevsRef.current?.devMap : specRef.current?.devMap}
              probeMode={probeMode} probeA={probeA} probeB={probeB} onProbePin={onProbePin} />
          </div>
        </div>
      </div>

      <Confirm open={!!askLab} onClose={() => setAskLab(null)} title="Mở bài lab mẫu?" confirmLabel="Mở bài lab" danger={false}
        message={`Bạn có thay đổi chưa lưu. ${LABS.find(l => l.id === askLab)?.name ?? 'Bài lab'} sẽ thay cả code và mạch đang làm.`}
        onConfirm={() => { if (askLab) loadLab(askLab); setAskLab(null) }} />

      {/* ---- panel dưới: serial / build / pins ---- */}
      <div className={cx((view !== 'lab' || layout.botC || zenOn) && 'hidden')}>
        <Splitter dir="row" label="Giữa vùng làm việc và bảng serial" onStart={() => { dragStart.current = { ...layout, bot: botPx } }}
          onDrag={d => setBot(dragStart.current.bot - d)} onNudge={d => setBot(botPx - d)} onReset={() => setLayout(l => ({ ...l, bot: 0 }))} />
      </div>
      <div style={layout.botC ? undefined : { height: layout.bot || 'clamp(150px,26vh,216px)' }} className={cx('flex shrink-0 flex-col', layout.botC && 'border-t border-app [&>:not(:first-child)]:hidden', (view !== 'lab' || zenOn) && 'hidden')}>
        <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-app px-3 py-1.5">
          {([
            ['serial', 'Serial monitor', <TerminalSquare key="i" size={14} />],
            ['build', 'Build log', <Bug key="i" size={14} />],
            ['pins', 'Chân GPIO', <Cable key="i" size={14} />],
            ['blynk', 'Blynk', <Cloud key="i" size={14} className={cx(blynkLinked && 'text-emerald-500')} />],
            ['mqtt', 'MQTT', <Rss key="i" size={14} />],
            ['dash', 'Dashboard', <LayoutDashboard key="i" size={14} />],
            ['meter', 'Đồng hồ', <Gauge key="i" size={14} />],
            ['scope', 'Logic', <Waves key="i" size={14} />],
            ['grade', 'Chấm bài', <ClipboardCheck key="i" size={14} />],
            ['docs', 'Linh kiện', <BookOpen key="i" size={14} />],
            ['perf', 'Hiệu năng', <Activity key="i" size={14} />],
          ] as const).map(([k, label, icon]) => k === 'blynk' && !canSync ? null : (
            <button key={k} aria-label={label} aria-pressed={panel === k} onClick={() => { setPanel(k); if (layout.botC) togglePane('botC') }}
              title={label} className={cx('flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-[12px] font-medium',
                panel === k ? 'bg-ink-100 text-1 dark:bg-ink-800' : 'text-3 hover:text-1')}>
              {icon} <span className={cx(panel !== k && k !== 'blynk' && 'max-xl:hidden')}>{label}</span>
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
          <button type="button" className={cx('rounded p-1 text-3 hover:text-1', !sessionId && 'ml-auto')} title={layout.botC ? 'Mở bảng (Alt+4 / Ctrl+J)' : 'Thu gọn bảng (Alt+4 / Ctrl+J)'}
            onClick={() => togglePane('botC')}>{layout.botC ? <ChevronUp size={15} /> : <ChevronDown size={15} />}</button>
        </div>

        {panel === 'serial' && (
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 overflow-y-auto bg-[#14161b] px-3 py-2 font-mono text-[12px] leading-relaxed text-[#c9d1d9]">
              {serial ? <pre className="whitespace-pre-wrap">{serial}</pre> : <span className="text-[#4a4f57]">Chưa có dữ liệu — serial UART0 của firmware sẽ hiện ở đây…</span>}
              <div ref={serialEnd} />
            </div>
            <div className="flex gap-2 border-t border-app p-2">
              <input className="input input-sm flex-1 font-mono" placeholder="Gửi chuỗi vào UART firmware…  (↑↓ lịch sử · Ctrl+L xóa · Esc thoát)" value={serialIn}
                ref={termRef} onChange={e => { termIdx.current = -1; setSerialIn(e.target.value) }} onKeyDown={onTermKey}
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

        {canSync && (
          <BlynkPanel key={pid} visible={panel === 'blynk'} slug={slug} projectId={pid}
            sessionId={status === 'running' && boardMode === 'sim' && !realOn && view === 'lab' && (engine !== 'avr' || unoRef.current) ? sessionId : null}
            sim={sim.current} avr={engine === 'avr' ? unoRef.current : null}
            circuit={circuit} pins={pinStates} onChange={commitCircuit} onLinked={setBlynkLinked} />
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
                  <span className="text-[13px] font-semibold text-1">Kết quả chấm — {LABS.find(l => l.id === labId)?.name}</span>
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
