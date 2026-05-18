import { getApiUrl, getWsUrl } from '../utils/api_url';
import { getAuthToken } from '../utils/auth-storage';
import AuthService from './axiosApi';
import type { DeliveryOffer, OfferNotification } from './types';

const WS_URL = getWsUrl();
const API_URL = getApiUrl();


type OfferListener = (data: OfferNotification) => void;

class DeliveryService {
  private ws: WebSocket | null = null;
  private listeners: Map<string, OfferListener> = new Map();
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;

  async connectWebSocket(): Promise<void> {
    const token = await getAuthToken();
    
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(`${WS_URL}/ws/delivery/?token=${token}`);

      this.ws.onopen = () => {
        console.log('Delivery WebSocket connected');
        this.reconnectAttempts = 0;
        resolve();
      };

      this.ws.onerror = (error) => {
        console.error('Delivery WebSocket error:', error);
        reject(error);
      };

      this.ws.onmessage = (event) => {
        const data: OfferNotification = JSON.parse(event.data);
        console.log('Received offer notification:', data);
        this.notifyListeners(data);
      };

      this.ws.onclose = () => {
        console.log('Delivery WebSocket disconnected');
        this.handleReconnect();
      };
    });
  }

  private handleReconnect(): void {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000);
      console.log(`Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts})`);
      setTimeout(() => this.connectWebSocket(), delay);
    }
  }

  addListener(id: string, callback: OfferListener): void {
    this.listeners.set(id, callback);
  }

  removeListener(id: string): void {
    this.listeners.delete(id);
  }

  private notifyListeners(data: OfferNotification): void {
    this.listeners.forEach(callback => callback(data));
  }

  // API Calls
  /*async getPendingOffers(): Promise<DeliveryOffer[]> {
    const response = await AuthService.get(
      `${API_URL}/api/delivery/offers/pending/`
    );
    return await response.data;
  }

  async getOffer(offerId: number): Promise<DeliveryOffer> {
    const response = await AuthService.get(
      `${API_URL}/api/delivery/offers/${offerId}/`
    );
    return await response.data;
  }*/

  async driverAcceptOffer(offerId: string): Promise<DeliveryOffer> {
    const response = await AuthService.post(
      `${API_URL}/api/delivery/offers/${offerId}/driver_accept/`,
    );
    return await response.data;
  }

  async declineOffer(offerId: string): Promise<DeliveryOffer> {
    const response = await AuthService.post(
      `${API_URL}/api/delivery/offers/${offerId}/decline/`,
    );
    return await response.data;
  }

  async counterOffer(offerId: string , counterFee: number): Promise<DeliveryOffer> {
    const response = await AuthService.post(
      `${API_URL}/api/delivery/offers/${offerId}/counter/`,
      {
        counter_fee: counterFee,
      }
    );
    return await response.data;
  }

  /*async createOffer(data: {
    pickup_location: any;
    delivery_location: any;
    customer_fee: number;
    package_description?: string;
    package_weight?: string;
    delivery_notes?: string;
  }): Promise<DeliveryOffer> {
    const response = await AuthService.authenticatedFetch(
      `${API_URL}/api/delivery/offers/create/`,
      {
        method: 'POST',
        body: JSON.stringify(data),
      }
    );
    return await response.json();
  }*/

  disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}

export default new DeliveryService();