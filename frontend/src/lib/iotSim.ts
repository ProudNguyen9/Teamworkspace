// Kết nối SignalR tới /hubs/iot-sim — nhận pin/serial/build/status, gửi inject pin + ghi serial.
import * as signalR from '@microsoft/signalr'
import { loadTokens } from './api'

export type SimEventKind = 'status' | 'build' | 'serial' | 'pin' | 'state' | 'mqtt' | 'dev'
export type SimEventHandler = (kind: SimEventKind, payload: any) => void
export interface BlynkFrame { server: string; values: Record<number, number> }

export class IotSimClient {
  private conn: signalR.HubConnection | null = null

  async connect(sessionId: string, onEvent: SimEventHandler): Promise<boolean> {
    const token = loadTokens()?.accessToken
    if (!token) return false
    const c = new signalR.HubConnectionBuilder()
      .withUrl(`/hubs/iot-sim?access_token=${encodeURIComponent(token)}`)
      .withAutomaticReconnect()
      .build()
    c.on('event', (kind: SimEventKind, payload: any) => onEvent(kind, payload))
    c.onreconnected(async () => {
      const joined = await c.invoke<boolean>('JoinSession', sessionId).catch(() => false)
      if (!joined) onEvent('status', { s: 'stopped', msg: 'Phiên mô phỏng đã đóng.' })
    })
    this.conn = c
    try {
      await c.start()
      const ok = await c.invoke<boolean>('JoinSession', sessionId)
      if (!ok) { await c.stop(); return false }
      return true
    } catch { return false }
  }

  async setPin(sessionId: string, pin: number, level: number | null) {
    if (this.conn?.state === signalR.HubConnectionState.Connected)
      await this.conn.invoke('SetPin', sessionId, pin, level).catch(() => {})
  }

  async pinCommand(sessionId: string, command: string) {
    if (this.conn?.state === signalR.HubConnectionState.Connected)
      await this.conn.invoke('PinCommand', sessionId, command).catch(() => {})
  }

  async publishMqtt(sessionId: string, topic: string, payload: string, retain = false) {
    if (this.conn?.state === signalR.HubConnectionState.Connected)
      await this.conn.invoke('PublishMqtt', sessionId, topic, payload, retain).catch(() => {})
  }

  watchBlynk(sessionId: string, projectId: string, inputs: Record<number, number>,
    sample: () => Record<number, number>, onFrame: (frame: BlynkFrame) => void, onEnd: (message?: string) => void) {
    const c = this.conn
    if (c?.state !== signalR.HubConnectionState.Connected) {
      onEnd('Chưa kết nối được phiên mô phỏng. Hãy chạy lại mạch.')
      return
    }
    // Backend điều tiết nhịp đọc. Chỉ gửi mẫu tiếp theo khi đã nhận kết quả trước.
    const readings = new signalR.Subject<Record<number, number>>()
    const sub = c.stream<BlynkFrame>('WatchBlynk', sessionId, projectId, inputs, readings).subscribe({
      next: frame => {
        onFrame(frame)
        if (c.state === signalR.HubConnectionState.Connected) readings.next(sample())
      },
      error: (e: Error) => onEnd(e.message.split('HubException: ')[1] ?? 'Mất kết nối mô phỏng. Hãy kết nối lại Blynk.'),
      complete: () => onEnd(),
    })
    readings.next(sample())
    return () => sub.dispose()
  }

  async writeSerial(sessionId: string, data: string) {
    if (this.conn?.state === signalR.HubConnectionState.Connected)
      await this.conn.invoke('WriteSerial', sessionId, data).catch(() => {})
  }

  async leave(sessionId: string) {
    try { await this.conn?.invoke('LeaveSession', sessionId) } catch { /* ignore */ }
    try { await this.conn?.stop() } catch { /* ignore */ }
    this.conn = null
  }
}
