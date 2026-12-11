// Nạp firmware đã biên dịch (flash_image.bin) vào board ESP32 thật qua Web Serial + esptool-js.
// Image là merged bin (bootloader+partition+app bắt đầu từ offset 0) → ghi tại address 0.
// esptool-js nặng → dynamic import, chỉ tải khi người dùng thật sự nạp board.
import { fetchFileBytes } from '../../lib/api'

export async function downloadFirmware(sid: string): Promise<ArrayBuffer> {
  try {
    return await fetchFileBytes(`/api/v1/iot/sim/${sid}/firmware`)
  } catch (e) {
    throw new Error(`${(e as Error).message} — hãy "Biên dịch & chạy" trước.`)
  }
}

export async function flashEsp32(
  image: ArrayBuffer,
  onLine: (s: string) => void,
  onPct: (p: number | null) => void,
): Promise<void> {
  const serial = (navigator as unknown as { serial?: { requestPort(): Promise<SerialPort> } }).serial
  if (!serial) throw new Error('Trình duyệt không hỗ trợ Web Serial.')
  const { ESPLoader, Transport } = await import('esptool-js')
  const device = await serial.requestPort()
  const transport = new Transport(device, false)
  const loader = new ESPLoader({
    transport,
    baudrate: 921600,
    romBaudrate: 115200,
    terminal: {
      writeLine: (d: string) => onLine(d),
      write: (d: string) => onLine(d),
      clean: () => {},
    },
  })
  try {
    onLine('Đang đồng bộ bootloader ESP32…')
    const chip = await loader.main()
    onLine(`Chip: ${chip}`)

    // esptool-js nhận image dạng chuỗi byte (không phải base64).
    const bytes = new Uint8Array(image)
    let bin = ''
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))

    await loader.writeFlash({
      fileArray: [{ data: bin, address: 0 }],
      flashSize: 'keep',
      flashMode: 'keep',
      flashFreq: 'keep',
      eraseAll: false,
      compress: true,
      reportProgress: (_fi, written, total) => onPct(total ? Math.round((written / total) * 100) : null),
    })
    await loader.after('hard_reset')
    onLine('✔ Nạp xong — board đã reset, firmware đang chạy.')
  } finally {
    onPct(null)
    try { await transport.disconnect() } catch { /* cổng đã đóng */ }
  }
}
