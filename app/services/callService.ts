import { getWsUrl } from '../utils/api_url';
import { getAuthToken } from '../utils/auth-storage';
import AuthService from './axiosApi';
import type { Call, LiveKitTokenData } from './types'; // AgoraTokenData → LiveKitTokenData

const WS_URL = getWsUrl();
const MAX_RETRIES = 10;
const BASE_DELAY = 1000;

let retries = 0;

type CallNotificationCallback = (data: any) => void;

class CallService {
  private ws: WebSocket | null = null;
  private listeners: Map<string, CallNotificationCallback> = new Map();
  private shouldReconnect = true;

  async connectWebSocket(): Promise<void> {
    const token = await getAuthToken();

    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) return;
    this.shouldReconnect = true;

    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(`${WS_URL}/ws/calls/?token=${token}`);

      this.ws.onopen = () => {
        console.log('WebSocket connected');
        retries = 0;
        resolve();
      };

      this.ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        reject(error);
      };

      this.ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        this.notifyListeners(data);
      };

      this.ws.onclose = () => {
        console.log('WebSocket disconnected');
        this.ws = null;
        if (!this.shouldReconnect || retries >= MAX_RETRIES){
          console.warn("Websocket disabled as retry limit has been exceeded.");
          return;
        }
        const delay = BASE_DELAY * 2 ** retries++;
        setTimeout(() => this.connectWebSocket().catch(() => {}), delay);
      };
    });
  }

  addListener(id: string, callback: CallNotificationCallback): void {
    this.listeners.set(id, callback);
  }

  removeListener(id: string): void {
    this.listeners.delete(id);
  }

  private notifyListeners(data: any): void {
    this.listeners.forEach(callback => callback(data));
  }

  async initiateCall(receiverId: string): Promise<Call> {
    const response = await AuthService.post(
      `/api/comms/calls/initiate/`,
      {
        receiver_id: receiverId,
      }
    );

    return await response.data;
  }

  async acceptCall(callId: number): Promise<Call> {
    const response = await AuthService.post(
      `/api/comms/calls/${callId}/accept/`,
    );

    return await response.data;
  }

  async declineCall(callId: number): Promise<Call> {
    const response = await AuthService.post(
      `/api/comms/calls/${callId}/decline/`,
    );

    return await response.data;
  }

  async endCall(callId: number): Promise<Call> {
    const response = await AuthService.post(
      `/api/comms/calls/${callId}/end/`,
    );

    return await response.data;
  }

  // Renamed from getAgoraToken — URL updated to match new backend endpoint
  async getLiveKitToken(callId: number): Promise<LiveKitTokenData> {
    const response = await AuthService.post(
      `/api/livekit/token/`,
      {
        call_id: callId,
      }
    );

    return await response.data;
  }

  async getCallHistory(): Promise<Call[]> {
    const response = await AuthService.get(
      `/api/comms/calls/history/`
    );

    return await response.data;
  }

  disconnect(): void {
    if (this.ws) {
      this.shouldReconnect = false;
      this.ws?.close();
      this.ws = null;
    }
  }
}

export default new CallService();