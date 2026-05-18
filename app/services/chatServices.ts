import { getApiUrl, getWsUrl } from '../utils/api_url';
import { getAuthToken } from '../utils/auth-storage';
import AuthService from './axiosApi';
import type { ChatNotification, ChatRoom, Message, User } from './types';

const API_URL = getApiUrl();
const WS_URL = getWsUrl();
const MAX_RETRIES = 10;
const BASE_DELAY = 1000;

let retries = 0;

type ChatListener = (data: ChatNotification) => void;

class ChatService {
  private ws: WebSocket | null = null;
  private listeners: Map<string, ChatListener> = new Map();

  async connectWebSocket(): Promise<void> {
    const token = await getAuthToken();

    if (retries >= MAX_RETRIES) {
      console.log("Maximum retry limit exceeded.");
      return;
    };

    const delay = BASE_DELAY * Math.pow(2, retries);
    
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(`${WS_URL}/ws/chat/?token=${token}`);

      this.ws.onopen = () => {
        console.log('Chat WebSocket connected');
        retries = 0;
        resolve();
      };

      this.ws.onerror = (error) => {
        console.error('Chat WebSocket error:', error);
        reject(error);
      };

      this.ws.onmessage = (event) => {
        const data: ChatNotification = JSON.parse(event.data);
        this.notifyListeners(data);
      };

      this.ws.onclose = () => {
        console.log('Chat WebSocket disconnected');
        retries++;
        setTimeout(() => this.connectWebSocket(), delay);
      };
    });
  }

  addListener(id: string, callback: ChatListener): void {
    this.listeners.set(id, callback);
  }

  removeListener(id: string): void {
    this.listeners.delete(id);
  }

  private notifyListeners(data: ChatNotification): void {
    this.listeners.forEach(callback => callback(data));
  }

  sendTypingStatus(roomId: number, isTyping: boolean): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({
        type: 'typing',
        room_id: roomId,
        is_typing: isTyping,
      }));
    }
  }

  // Chat Room APIs
  async getChatRooms(): Promise<ChatRoom[]> {
    const response = await AuthService.get(
      `${API_URL}/api/communication/chat/rooms/`
    );
    return await response.data;
  }

  async createOrGetChat(userId: string): Promise<ChatRoom> {
    const response = await AuthService.post(
      `${API_URL}/api/communication/chat/rooms/create_or_get/`,
      {
        user_id: userId,
      }
    );
    return await response.data;
  }

  async markRoomAsRead(roomId: number): Promise<{status: string}> {
    const response = await AuthService.post(
      `${API_URL}/api/communication/chat/rooms/${roomId}/mark_as_read/`
    );
    return await response.data;
  }

  async toggleMute(roomId: number): Promise<{is_muted: boolean}> {
    const response = await AuthService.post(
      `${API_URL}/api/communication/chat/rooms/${roomId}/toggle_mute/`
    );
    return await response.data;
  }

  // Message APIs
  async getMessages(roomId: number, page: number = 1): Promise<Message[]> {
    const response = await AuthService.get(
      `${API_URL}/api/chat/messages/?room_id=${roomId}&page=${page}`
    );
    return await response.data;
  }

  async sendMessage(roomId: number, content: string, messageType: string = 'text'): Promise<Message> {
    const response = await AuthService.post(
      `${API_URL}/api/communication/chat/messages/`,
      {
          room: roomId,
          content: content,
          message_type: messageType,
      }
    );
    return await response.data;
  }

  async deleteMessage(messageId: number): Promise<{status: string}> {
    const response = await AuthService.delete(
      `${API_URL}/api/communication/chat/messages/${messageId}/soft_delete/`
    );
    return await response.data;
  }

  // User search
  async searchUsers(query: string): Promise<User[]> {
    const response = await AuthService.get(
      `${API_URL}/api/communication/users/search/`,
      {params: {q: query},}
    );
    return await response.data;
  }

  disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}

export default new ChatService();