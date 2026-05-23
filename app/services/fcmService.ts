import messaging, { FirebaseMessagingTypes } from '@react-native-firebase/messaging';
import { Platform } from 'react-native';
import AuthService from './axiosApi';

class FCMService {
  async requestPermission(): Promise<boolean> {
    try {
      const authStatus = await messaging().requestPermission();
      const enabled =
        authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
        authStatus === messaging.AuthorizationStatus.PROVISIONAL;

      if (enabled) {
        console.log('FCM Authorization status:', authStatus);
        return true;
      }
      return false;
    } catch (error) {
      console.error('Error requesting FCM permission:', error);
      return false;
    }
  }

  async getToken(): Promise<string | null> {
    try {
      const token = await messaging().getToken();
      console.log('FCM Token:', token);
      return token;
    } catch (error) {
      console.error('Error getting FCM token:', error);
      return null;
    }
  }

  async registerDevice(): Promise<boolean> {
    try {
      await messaging().requestPermission();

      const token = await this.getToken();
      
      if (!token) {
        console.log('Failed to get FCM token');
        return false;
      }

      const response = await AuthService.post(
        `/api/communication/fcm/devices/`,
        {
            registration_token: token,
            device_type: Platform.OS,
        }
      );
      console.log('FCM device registered successfully');
      return true;
    } catch (error) {
      console.error('Error registering FCM device:', error);
      return false;
    }
  }

  setupNotificationHandlers(router: any): void {
    // Handle notifications when app is in foreground
    messaging().onMessage(async (remoteMessage: FirebaseMessagingTypes.RemoteMessage) => {
      console.log('Foreground notification:', remoteMessage);
      const { data } = remoteMessage;
      if (data?.type === 'new_offer') {
        console.log('New offer received in foreground — WebSocket modal will show');
      }
    });

    // Handle notification when app is in background and user taps it
    messaging().onNotificationOpenedApp((remoteMessage: FirebaseMessagingTypes.RemoteMessage) => {
      console.log('Notification opened app:', remoteMessage);
      this.handleNotificationNavigation(remoteMessage, router);
    });

    // Handle notification when app is opened from quit state
    messaging()
      .getInitialNotification()
      .then((remoteMessage: FirebaseMessagingTypes.RemoteMessage | null) => {
        if (remoteMessage) {
          console.log('Notification opened app from quit state:', remoteMessage);
          setTimeout(() => {
            this.handleNotificationNavigation(remoteMessage, router);
          }, 1000);
        }
      });

    // Handle token refresh
    messaging().onTokenRefresh(async (token: string) => {
      console.log('FCM token refreshed:', token);
      
      await AuthService.post(
        `/api/communication/fcm/devices/`,
        {
            registration_token: token,
            device_type: Platform.OS,
        }
      );
    });
  }

  private handleNotificationNavigation(
    remoteMessage: FirebaseMessagingTypes.RemoteMessage,
    router: any
  ): void {
    const {data} = remoteMessage;
    
    if (!data) return;
 
    switch (data.type) {
      case 'new_order':
        // Navigate to the merchant dashboard where the offer modal will show
        router.push({
          pathname: '/screens/merchant-welcome-screen',
          params: {
            isNotice: "true",
            offer: data.offer
          },
        });
        break;
 
      case 'chat_message':
        if (data.room_id) {
          router.push({
            pathname: '/screens/chat-screen',
            params: { roomId: data.room_id },
          });
        }
        break;
 
      case 'incoming_call':
        // Call screen navigation is handled by WebSocket
        // but if app was killed we navigate to dashboard
        router.push('/screens/merchant-welcome-screen');
        break;
      }
  }
}

export default new FCMService();