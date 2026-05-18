import messaging, { FirebaseMessagingTypes } from '@react-native-firebase/messaging';
import type { NavigationContainerRef } from '@react-navigation/native';
import { Platform } from 'react-native';
import { getApiUrl } from '../utils/api_url';
import AuthService from './axiosApi';

const API_URL = getApiUrl();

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
      const hasPermission = await this.requestPermission();
      
      if (!hasPermission) {
        console.log('FCM permission not granted');
        return false;
      }

      const token = await this.getToken();
      
      if (!token) {
        console.log('Failed to get FCM token');
        return false;
      }

      const response = await AuthService.post(
        `${API_URL}/api/communication/fcm/devices/`,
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

  setupNotificationHandlers(navigation: NavigationContainerRef<any> | null): void {
    // Handle notifications when app is in foreground
    messaging().onMessage(async (remoteMessage: FirebaseMessagingTypes.RemoteMessage) => {
      console.log('Foreground notification:', remoteMessage);
      
      const {data, notification} = remoteMessage;
      
      if (data?.type === 'chat_message') {
        // You can show an in-app notification banner here
      }
    });

    // Handle notification when app is in background and user taps it
    messaging().onNotificationOpenedApp((remoteMessage: FirebaseMessagingTypes.RemoteMessage) => {
      console.log('Notification opened app:', remoteMessage);
      if (navigation) {
        this.handleNotificationNavigation(remoteMessage, navigation);
      }
    });

    // Handle notification when app is opened from quit state
    messaging()
      .getInitialNotification()
      .then((remoteMessage: FirebaseMessagingTypes.RemoteMessage | null) => {
        if (remoteMessage && navigation) {
          console.log('Notification opened app from quit state:', remoteMessage);
          this.handleNotificationNavigation(remoteMessage, navigation);
        }
      });

    // Handle token refresh
    messaging().onTokenRefresh(async (token: string) => {
      console.log('FCM token refreshed:', token);
      
      await AuthService.post(
        `${API_URL}/api/communication/fcm/devices/`,
        {
            registration_token: token,
            device_type: Platform.OS,
        }
      );
    });
  }

  private handleNotificationNavigation(
    remoteMessage: FirebaseMessagingTypes.RemoteMessage,
    navigation: NavigationContainerRef<any>
  ): void {
    const {data} = remoteMessage;
    
    if (data?.type === 'chat_message' && data?.room_id) {
      navigation.navigate('ChatRoom', {
        roomId: parseInt(data.room_id as string, 10),
      });
    }
  }
}

export default new FCMService();