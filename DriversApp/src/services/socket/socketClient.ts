import { ChatMessage, Ride, SharedJoinOffer } from '../../types';

export type SocketEventMap = {
  'ride.request': Ride;
  'ride.shared_join': SharedJoinOffer;
  'ride.cancelled': { rideId: string; reason: string };
  'ride.updated': Partial<Ride> & { id: string };
  'chat.message': ChatMessage;
};

type SocketEventName = keyof SocketEventMap;
type Listener<K extends SocketEventName> = (payload: SocketEventMap[K]) => void;

class SocketClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private reconnectAttempts = 0;
  private manuallyClosed = false;
  private url: string | null = null;
  private token: string | null = null;
  private listeners = new Map<SocketEventName, Set<Listener<SocketEventName>>>();

  connect(wsUrl: string | undefined, accessToken?: string): void {
    this.manuallyClosed = false;
    this.token = accessToken ?? null;

    if (!wsUrl?.trim()) {
      // Mock mode: keep event bus active without opening a real socket
      return;
    }

    this.url = wsUrl.trim();
    this.openSocket();
  }

  private openSocket(): void {
    if (!this.url) return;
    try {
      const target = this.token ? `${this.url}?token=${encodeURIComponent(this.token)}` : this.url;
      this.ws = new WebSocket(target);

      this.ws.onopen = () => {
        this.reconnectAttempts = 0;
        this.startHeartbeat();
      };

      this.ws.onmessage = (event) => {
        try {
          const parsed = JSON.parse(String(event.data)) as {
            event: SocketEventName;
            payload: SocketEventMap[SocketEventName];
          };
          this.emit(parsed.event, parsed.payload);
        } catch {
          // Ignore malformed frame
        }
      };

      this.ws.onclose = () => {
        this.stopHeartbeat();
        if (!this.manuallyClosed) {
          const backoff = Math.min(15000, 1000 * 2 ** this.reconnectAttempts);
          this.reconnectAttempts += 1;
          this.reconnectTimer = setTimeout(() => this.openSocket(), backoff);
        }
      };

      this.ws.onerror = () => {
        this.ws?.close();
      };
    } catch {
      // Fallback safely if WebSocket fails
    }
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.heartbeatTimer = setInterval(() => {
      this.send('driver.heartbeat', { ts: Date.now() });
    }, 15000);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  send(event: string, payload: Record<string, unknown>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ event, payload }));
    }
  }

  on<K extends SocketEventName>(event: K, listener: Listener<K>): () => void {
    const bucket = this.listeners.get(event) ?? new Set<Listener<SocketEventName>>();
    bucket.add(listener as Listener<SocketEventName>);
    this.listeners.set(event, bucket);
    return () => {
      bucket.delete(listener as Listener<SocketEventName>);
    };
  }

  emit<K extends SocketEventName>(event: K, payload: SocketEventMap[K]): void {
    const bucket = this.listeners.get(event);
    if (!bucket) return;
    bucket.forEach((fn) => {
      (fn as Listener<K>)(payload);
    });
  }

  disconnect(): void {
    this.manuallyClosed = true;
    this.stopHeartbeat();
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.ws?.close();
    this.ws = null;
  }
}

export const socketClient = new SocketClient();
