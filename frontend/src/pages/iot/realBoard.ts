// Kết nối board ESP32 thật qua Web Serial (Chrome/Edge): đọc UART → serial monitor,
// ghi chuỗi lên board, và parse dòng "PIN:<gpio>:<0|1>" để phản chiếu trạng thái chân lên mạch ảo.

export interface SerialPortLike {
  open(opts: { baudRate: number }): Promise<void>
  close(): Promise<void>
  readable: { getReader(): { read(): Promise<{ value?: Uint8Array; done: boolean }>; releaseLock(): void; cancel(): Promise<void> } } | null
  writable: { getWriter(): { write(d: Uint8Array): Promise<void>; releaseLock(): void; close(): Promise<void> } } | null
}
interface SerialLike { requestPort(): Promise<SerialPortLike> }

export function realBoardSupported(): boolean {
  return typeof navigator !== 'undefined' && 'serial' in navigator
}

export class RealBoard {
  private port: SerialPortLike | null = null
  private reading = false

  get connected() { return !!this.port }

  async connect(onData: (text: string) => void): Promise<boolean> {
    const serial = (navigator as unknown as { serial?: SerialLike }).serial
    if (!serial) return false
    try {
      this.port = await serial.requestPort()
      await this.port.open({ baudRate: 115200 })
    } catch { this.port = null; return false }
    this.reading = true
    const reader = this.port.readable?.getReader()
    if (!reader) return true
    const dec = new TextDecoder()
    void (async () => {
      try {
        while (this.reading) {
          const { value, done } = await reader.read()
          if (done) break
          if (value) onData(dec.decode(value, { stream: true }))
        }
      } catch { /* cổng bị rút/đóng */ } finally { reader.releaseLock() }
    })()
    return true
  }

  async write(text: string): Promise<void> {
    const w = this.port?.writable?.getWriter()
    if (!w) return
    try { await w.write(new TextEncoder().encode(text)) } finally { w.releaseLock() }
  }

  async disconnect(): Promise<void> {
    this.reading = false
    try { await this.port?.close() } catch { /* ignore */ }
    this.port = null
  }
}
