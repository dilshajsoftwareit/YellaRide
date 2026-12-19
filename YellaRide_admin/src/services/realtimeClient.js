// Real-Time WebSocket Client for Live GPS Tracking & SOS Alerts
// Connects to Java Spring Boot WebSocket endpoint (e.g., wss://api.yellaride.com/ws/live)
// Automatically stays inactive in Demo Mode when VITE_WS_URL / VITE_API_BASE_URL is not set.

import { API_BASE_URL, getAuthToken, isLiveApiEnabled } from './apiClient';

export function getRealtimeWsUrl() {
  const explicit = (import.meta.env.VITE_WS_URL || '').trim();
  if (explicit) return explicit;
  if (!API_BASE_URL) return '';
  return `${API_BASE_URL.replace(/^http/i, 'ws')}/ws/live`;
}

/**
 * Subscribe to live backend events:
 *   - DRIVER_LOCATION: { driverId, lat, lng, availability, rideId }
 *   - RIDE_UPDATED: { rideId, status, driverId }
 *   - SOS_ALERT: { id, rideId, location, position, severity }
 */
export function connectLiveStream({ onMessage, onStatus } = {}) {
  const wsUrl = getRealtimeWsUrl();
  if (!isLiveApiEnabled() || !wsUrl) {
    onStatus?.('demo');
    return () => {};
  }

  let closed = false;
  let socket = null;
  let reconnectTimer = null;

  const connect = () => {
    if (closed) return;
    const token = getAuthToken();
    const urlWithToken = token
      ? `${wsUrl}${wsUrl.includes('?') ? '&' : '?'}token=${encodeURIComponent(token)}`
      : wsUrl;

    socket = new WebSocket(urlWithToken);
    socket.onopen = () => onStatus?.('connected');
    socket.onmessage = event => {
      try {
        const parsed = JSON.parse(event.data);
        onMessage?.(parsed);
      } catch {
        // ignore non-JSON frames
      }
    };
    socket.onerror = () => onStatus?.('error');
    socket.onclose = () => {
      onStatus?.('disconnected');
      if (!closed) {
        reconnectTimer = setTimeout(connect, 4000);
      }
    };
  };

  connect();

  return () => {
    closed = true;
    clearTimeout(reconnectTimer);
    if (socket && socket.readyState <= WebSocket.OPEN) {
      socket.close();
    }
  };
}
