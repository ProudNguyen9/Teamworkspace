// Suy ra cấu hình slave QEMU (SimSpec) từ sơ đồ mạch + nets.
// - I2CDEVx: "type:addr;type:addr…" theo bus mà chân SDA nối vào
// - SPIDEV:  "type:bus:cs_gpio[:devin_idx];…" — bus suy ra từ chân MOSI (23→VSPI=3, 13→HSPI=2)
// - DEVIN:   "idx:gpio;…" — map đường IRQ của slave vào GPIO guest
// Đồng thời xuất devMap để gán event `dev` (disp/lcd/mtx/rfid…) về đúng linh kiện trên canvas.
import { boardGpioFor, partDef, type CircuitDoc, type Net } from './iotModel'

export interface DevTarget { kind: 'disp' | 'lcd' | 'mtx' | 'rfid'; idx: number }

export interface SimSpecOut {
  i2cDev0?: string
  i2cDev1?: string
  spiDev?: string
  devIn?: string
  /** partId → vị trí slave trong danh sách tương ứng (idx = thứ tự trong chuỗi ;). */
  devMap: Map<string, DevTarget>
  /** dht22 parts đã nối chân DATA → cần lệnh `dht <pin> <t10> <h10>` khi chạy. */
  dhtParts: { partId: string; gpio: number }[]
  /** Cảnh báo cho người dùng (thiếu nối dây, đụng địa chỉ…). */
  warnings: string[]
}

/** Part type → QEMU i2c slave type + địa chỉ mặc định. */
const I2C_PARTS: Record<string, { dev: string; addr: (props: Record<string, unknown>) => number }> = {
  ssd1306: { dev: 'dntu.ssd1306', addr: () => 0x3c },
  lcd1602: { dev: 'dntu.pcflcd', addr: () => 0x27 },
  rtc: { dev: 'dntu.ds1307', addr: () => 0x68 },
  mpu6050: { dev: 'dntu.mpu6050', addr: p => ((p.ad0 ?? 0) ? 0x69 : 0x68) },
  eeprom: { dev: 'dntu.eeprom', addr: () => 0x50 },
}

/** Part type → QEMU spi slave type + tên chân MOSI/CS/IRQ trên part. */
const SPI_PARTS: Record<string, { dev: string; mosi: string; cs: string; irq?: string }> = {
  max7219: { dev: 'dntu.max7219', mosi: 'DIN', cs: 'CS' },
  'rfid-reader': { dev: 'dntu.rc522', mosi: 'MOSI', cs: 'SDA', irq: 'IRQ' },
}

const DEV_KIND: Record<string, DevTarget['kind']> = {
  'dntu.ssd1306': 'disp', 'dntu.pcflcd': 'lcd', 'dntu.max7219': 'mtx', 'dntu.rc522': 'rfid',
}

/** Bus I2C theo chân SDA: SDA→GPIO21 + SCL→GPIO22 = bus0 (Wire mặc định);
 *  cặp khác (Wire.setPins) = bus1. */
function i2cBusOf(nets: Map<string, Net>, partId: string, sdaPin: string): number {
  const sda = boardGpioFor(nets, { part: partId, pin: sdaPin })
  return sda === 21 ? 0 : 1
}

/** Bus SPI theo chân MOSI: GPIO23→VSPI(spi[3]), GPIO13→HSPI(spi[2]). */
function spiBusOf(nets: Map<string, Net>, partId: string, mosiPin: string): number {
  return boardGpioFor(nets, { part: partId, pin: mosiPin }) === 13 ? 2 : 3
}

export function buildSimSpec(doc: CircuitDoc, nets: Map<string, Net>): SimSpecOut {
  const i2c: [string[], string[]] = [[], []]
  const spi: string[] = []
  const devin: string[] = []
  const devMap = new Map<string, DevTarget>()
  const dhtParts: SimSpecOut['dhtParts'] = []
  const warnings: string[] = []
  let devinIdx = 0

  for (const p of doc.parts) {
    const i2cDef = I2C_PARTS[p.type]
    if (i2cDef) {
      const sda = boardGpioFor(nets, { part: p.id, pin: 'SDA' })
      const scl = boardGpioFor(nets, { part: p.id, pin: 'SCL' })
      if (sda == null || scl == null) {
        warnings.push(`${partDef(p).name} (${p.id}) chưa nối SDA/SCL — slave I2C không được gắn.`)
        continue
      }
      const bus = i2cBusOf(nets, p.id, 'SDA')
      const idx = i2c[bus].length
      i2c[bus].push(`${i2cDef.dev}:${i2cDef.addr(p.props)}`)
      const kind = DEV_KIND[i2cDef.dev]
      if (kind) devMap.set(p.id, { kind, idx })
      // MPU6050 INT → devin
      if (p.type === 'mpu6050') {
        const intG = boardGpioFor(nets, { part: p.id, pin: 'INT' })
        if (intG != null) devin.push(`${devinIdx++}:${intG}`)
      }
      continue
    }

    const spiDef = SPI_PARTS[p.type]
    if (spiDef) {
      const mosi = boardGpioFor(nets, { part: p.id, pin: spiDef.mosi })
      const cs = boardGpioFor(nets, { part: p.id, pin: spiDef.cs })
      if (mosi == null || cs == null) {
        warnings.push(`${partDef(p).name} (${p.id}) chưa nối ${spiDef.mosi}/${spiDef.cs} — slave SPI không được gắn.`)
        continue
      }
      let entry = `${spiDef.dev}:${spiBusOf(nets, p.id, spiDef.mosi)}:${cs}`
      if (spiDef.irq) {
        const irqG = boardGpioFor(nets, { part: p.id, pin: spiDef.irq })
        if (irqG != null) { entry += `:${devinIdx}`; devin.push(`${devinIdx++}:${irqG}`) }
      }
      const kind = DEV_KIND[spiDef.dev]
      if (kind) devMap.set(p.id, { kind, idx: spi.length })
      spi.push(entry)
      continue
    }

    if (p.type === 'dht22') {
      const g = boardGpioFor(nets, { part: p.id, pin: 'DAT' })
      if (g != null) dhtParts.push({ partId: p.id, gpio: g })
      else warnings.push(`DHT22 (${p.id}) chưa nối chân DATA.`)
    }
  }

  const join = (a: string[]) => (a.length ? a.join(';') : undefined)
  return {
    i2cDev0: join(i2c[0]),
    i2cDev1: join(i2c[1]),
    spiDev: join(spi),
    devIn: join(devin),
    devMap,
    dhtParts,
    warnings,
  }
}
