// Suy ra cấu hình slave QEMU (SimSpec) từ sơ đồ mạch + nets.
// - I2CDEVx: "type:addr;type:addr…" theo bus mà chân SDA nối vào
// - SPIDEV:  "type:bus:cs_gpio[:devin_idx];…" — bus suy ra từ chân MOSI (23→VSPI=3, 13→HSPI=2)
// - DEVIN:   "idx:gpio;…" — map đường IRQ của slave vào GPIO guest
// Đồng thời xuất devMap để gán event `dev` (disp/lcd/mtx/rfid…) về đúng linh kiện trên canvas.
import { boardGpioFor, partDef, I2C_SENSOR_ADDR, type CircuitDoc, type Net } from './iotModel'

export interface DevTarget {
  /** kind của dev event: QEMU (disp/lcd/mtx/rfid) + AVR JS-slave (ws/tm/hx/pcd/tft/i2c/ds18). */
  kind: 'disp' | 'lcd' | 'mtx' | 'rfid' | 'ws' | 'tm' | 'hx' | 'pcd' | 'tft' | 'i2c' | 'ds18' | 'epd'
  idx: number
}

export interface SimSpecOut {
  i2cDev0?: string
  i2cDev1?: string
  spiDev?: string
  devIn?: string
  /** partId → vị trí slave trong danh sách tương ứng (idx = thứ tự trong chuỗi ;). */
  devMap: Map<string, DevTarget>
  /** dht22 parts đã nối chân DATA → cần lệnh `dht <pin> <t10> <h10>` khi chạy. */
  dhtParts: { partId: string; gpio: number }[]
  /** ds18b20 parts đã nối DAT → lệnh `ds18 <pin> <mdeg>`; hx711 → `hx711 <sck> <dt> <grams>`. */
  ds18Parts: { partId: string; gpio: number }[]
  hxParts: { partId: string; sck: number; dt: number }[]
  /** ds1302 → `ds1302 <clk> <io> <ce> <yr> <mo> <dy> <hr> <mi> <ss>` (datetime từ props). */
  rtParts: { partId: string; clk: number; io: number; ce: number }[]
  /** gps-neo6m → `gps <pin>` (chân TX của module phát NMEA). */
  gpsParts: { partId: string; tx: number }[]
  /** hc05 → `hc05 <rx_gpio> <tx_gpio>` (rx=chân RXD module, tx=chân TXD module). */
  btParts: { partId: string; rxd: number; txd: number }[]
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
  // Cảm biến/module I2C mới: đi qua slave generic dntu.regfile,
  // giá trị thanh ghi nạp bằng lệnh `i2cset <addr> <reg> <val>` (xem I2C_FEEDS).
  ...Object.fromEntries(
    Object.keys(I2C_SENSOR_ADDR).map(t => [t, { dev: 'dntu.regfile', addr: () => I2C_SENSOR_ADDR[t] }])
  ),
}

/** Part type → QEMU spi slave type + tên chân MOSI/CS/IRQ/DC trên part. */
const SPI_PARTS: Record<string, { dev: string; mosi: string; cs: string; irq?: string; dc?: string }> = {
  max7219: { dev: 'dntu.max7219', mosi: 'DIN', cs: 'CS' },
  'rfid-reader': { dev: 'dntu.rc522', mosi: 'MOSI', cs: 'SDA', irq: 'IRQ' },
  nokia5110: { dev: 'dntu.pcd8544', mosi: 'DIN', cs: 'CE', dc: 'DC' },
  st7735: { dev: 'dntu.st7735', mosi: 'MOSI', cs: 'CS', dc: 'DC' },
  ili9341: { dev: 'dntu.ili9341', mosi: 'MOSI', cs: 'CS', dc: 'DC' },
  microsd: { dev: 'dntu.microsd', mosi: 'MOSI', cs: 'CS' },
  'epaper-29': { dev: 'dntu.epd29', mosi: 'DIN', cs: 'CS', dc: 'DC' },
}

const DEV_KIND: Record<string, DevTarget['kind']> = {
  'dntu.ssd1306': 'disp', 'dntu.pcflcd': 'lcd', 'dntu.max7219': 'mtx', 'dntu.rc522': 'rfid',
  'dntu.pcd8544': 'pcd', 'dntu.st7735': 'tft', 'dntu.ili9341': 'tft', 'dntu.epd29': 'epd',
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
  const ds18Parts: SimSpecOut['ds18Parts'] = []
  const hxParts: SimSpecOut['hxParts'] = []
  const rtParts: SimSpecOut['rtParts'] = []
  const gpsParts: SimSpecOut['gpsParts'] = []
  const btParts: SimSpecOut['btParts'] = []
  const warnings: string[] = []
  const i2cSeen = new Set<string>()
  let devinIdx = 0
  let wsIdx = 0, tmIdx = 0, hxIdx = 0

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
      const addrKey = `${bus}:${i2cDef.addr(p.props)}`
      if (i2cSeen.has(addrKey)) warnings.push(`${partDef(p).name} (${p.id}) trùng địa chỉ I2C 0x${i2cDef.addr(p.props).toString(16)} với thiết bị khác trên cùng bus — ngoài đời sẽ xung đột.`)
      i2cSeen.add(addrKey)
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
      if (spiDef.dc) {
        const dcG = boardGpioFor(nets, { part: p.id, pin: spiDef.dc })
        if (dcG == null) {
          warnings.push(`${partDef(p).name} (${p.id}) chưa nối chân ${spiDef.dc} — màn hình sẽ trống.`)
        } else entry += `:-1:${dcG}`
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
    } else if (p.type === 'ds18b20') {
      const g = boardGpioFor(nets, { part: p.id, pin: 'DAT' })
      if (g != null) { ds18Parts.push({ partId: p.id, gpio: g }); devMap.set(p.id, { kind: 'ds18', idx: g }) }
      else warnings.push(`DS18B20 (${p.id}) chưa nối chân DAT.`)
    } else if (p.type === 'hx711') {
      const sck = boardGpioFor(nets, { part: p.id, pin: 'SCK' })
      const dt = boardGpioFor(nets, { part: p.id, pin: 'DT' })
      if (sck != null && dt != null) {
        hxParts.push({ partId: p.id, sck, dt })
        devMap.set(p.id, { kind: 'hx', idx: hxIdx++ })
      } else warnings.push(`HX711 (${p.id}) chưa nối chân SCK/DT.`)
    } else if (p.type === 'ds1302') {
      const clk = boardGpioFor(nets, { part: p.id, pin: 'CLK' })
      const io = boardGpioFor(nets, { part: p.id, pin: 'DAT' })
      const ce = boardGpioFor(nets, { part: p.id, pin: 'RST' })
      if (clk != null && io != null && ce != null) rtParts.push({ partId: p.id, clk, io, ce })
      else warnings.push(`DS1302 (${p.id}) chưa nối đủ CLK/IO/CE.`)
    } else if (p.type === 'gps-neo6m') {
      const tx = boardGpioFor(nets, { part: p.id, pin: 'TX' })
      if (tx != null) gpsParts.push({ partId: p.id, tx })
      else warnings.push(`GPS NEO-6M (${p.id}) chưa nối chân TX.`)
    } else if (p.type === 'hc05') {
      const rxd = boardGpioFor(nets, { part: p.id, pin: 'RXD' })
      const txd = boardGpioFor(nets, { part: p.id, pin: 'TXD' })
      if (rxd != null && txd != null) btParts.push({ partId: p.id, rxd, txd })
      else warnings.push(`HC-05 (${p.id}) chưa nối chân TXD/RXD.`)
    } else if (p.type === 'ws2812' || p.type === 'led-ring' || p.type === 'led-matrix-ws') {
      // JS decoder đọc luồng `pin` event kèm timestamp — không cần slave QEMU.
      const din = boardGpioFor(nets, { part: p.id, pin: 'DIN' }) ?? boardGpioFor(nets, { part: p.id, pin: 'DI' })
      if (din != null) devMap.set(p.id, { kind: 'ws', idx: wsIdx++ })
    } else if (p.type === 'tm1637') {
      const clk = boardGpioFor(nets, { part: p.id, pin: 'CLK' })
      const dio = boardGpioFor(nets, { part: p.id, pin: 'DIO' })
      if (clk != null && dio != null) devMap.set(p.id, { kind: 'tm', idx: tmIdx++ })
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
    ds18Parts,
    hxParts,
    rtParts,
    gpsParts,
    btParts,
    warnings,
  }
}
