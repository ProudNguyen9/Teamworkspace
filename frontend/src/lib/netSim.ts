// SignalR client cho phiên Docker Linux NetLab (/hubs/net-sim).
import * as signalR from '@microsoft/signalr'
import { loadTokens } from './api'

export type NetSimEventKind = 'status' | 'terminal' | 'packet' | 'linkState' | 'sniffer' | 'syslog'

export class NetSimClient {
  private conn: signalR.HubConnection | null = null
  private sid: string | null = null

  async connect(sessionId: string, onEvent: (kind: NetSimEventKind, payload: unknown) => void): Promise<void> {
    await this.disconnect()
    this.sid = sessionId
    const token = loadTokens()?.accessToken ?? ''
    const conn = new signalR.HubConnectionBuilder()
      .withUrl('/hubs/net-sim', { accessTokenFactory: () => token })
      .withAutomaticReconnect()
      .build()
    conn.on('event', (kind: NetSimEventKind, payload: unknown) => onEvent(kind, payload))
    await conn.start()
    await conn.invoke('JoinSession', sessionId)
    this.conn = conn
  }

  async sendTerminal(deviceId: string, data: string): Promise<void> {
    if (!this.conn || !this.sid) return
    await this.conn.invoke('SendTerminalInput', this.sid, deviceId, data)
  }

  async toggleSniffer(linkId: string, enable: boolean): Promise<void> {
    if (!this.conn || !this.sid) return
    await this.conn.invoke('ToggleSniffer', this.sid, linkId, enable)
  }

  async disconnect(): Promise<void> {
    if (this.conn) {
      const c = this.conn
      this.conn = null
      this.sid = null
      await c.stop().catch(() => {})
    }
  }
}
