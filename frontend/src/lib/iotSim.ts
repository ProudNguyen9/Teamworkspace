// Kết nối SignalR tới /hubs/iot-sim — nhận pin/serial/build/status, gửi inject pin + ghi serial.
import * as signalR from '@microsoft/signalr'
import { loadTokens } from './api'

export type SimEventKind = 'status' | 'build' | 'serial' | 'pin' | 'state' | 'mqtt' | 'dev'
export type SimEventHandler = (kind: SimEventKind, payload: any) => void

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
