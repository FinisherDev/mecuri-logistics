import * as Location from 'expo-location';
import { getWsUrl } from '../utils/api_url';
import { getAuthToken } from '../utils/auth-storage';
import { LocationCoords } from './types';

const WS_URL = getWsUrl();
const MAX_RETRIES = 50;

let retries = 0;

class LocationService {
    private watchSubscription: Location.LocationSubscription | null = null;
    private ws: WebSocket | null = null;

    async requestLocationpermission(): Promise<boolean> {
        try {
            const { status } = await Location.requestForegroundPermissionsAsync();

            if (status !== 'granted') {
                console.error('Location permission denied');
                return false;
            }

            return true;
        } catch (error) {
            console.error('Error requesting location permission:', error);
            return false;
        }
    }

    async requestBackgroundLocationPermission(): Promise<boolean> {
        try {
            const foreground = await this.requestLocationpermission();
            if (!foreground) return false;

            const { status } = await Location.requestBackgroundPermissionsAsync();

            if (status !== 'granted') {
                console.warn('Background location permission denied');
                return false;
            }

            return true;
        } catch (error) {
            console.error('Error requesting background location permission', error);
            return false;
        }
    }

    async hasLocationPermission(): Promise<boolean> {
        try {
            const { status } = await Location.getForegroundPermissionsAsync();
            return status === 'granted';
        } catch (error) {
            console.error('Error checking location permission:', error);
            return false;
        }
    }

    async getCurrentLocation(): Promise<LocationCoords | null> {
        try {
          const hasPermission = await this.hasLocationPermission();

          if (!hasPermission) {
            throw new Error('Location permission not granted');
          }

          const location = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.High,
            timeInterval: 5000,
            distanceInterval: 0,
          });

          return {
            latitude: location.coords.latitude,
            longitude: location.coords.longitude,
            heading: location.coords.heading ?? undefined,
            speed: location.coords.speed ?? undefined,
            accuracy: location.coords.accuracy ?? undefined
          };
        } catch (error) {
            console.error("Error getting current location", error);
            throw error;
        }
    }

    async startLocationTracking(
        onLocationUpdate: (coords: LocationCoords) => void,
        options: { 
            accuracy?: Location.Accuracy;
            distanceFilter?: number; 
            interval?: number;
        } = {}
    ): Promise<void> {
        try {
            const hasPermission = await this.hasLocationPermission();

            if (!hasPermission) {
                throw new Error('Location permission not granted');
            }

            if (!this.watchSubscription) {
                await this.stopLocationTracking();
            }

            console.log('Starting Location Tracking...');

            this.watchSubscription = await Location.watchPositionAsync(
                {
                    accuracy: options.accuracy || Location.Accuracy.High,
                    distanceInterval: options.distanceFilter || 10,
                    timeInterval: options.interval || 5000,
                },
                (location) => {
                    onLocationUpdate({
                        latitude: location.coords.latitude,
                        longitude: location.coords.longitude,
                        heading: location.coords.heading ?? undefined,
                        speed: location.coords.speed ?? undefined,
                        accuracy: location.coords.accuracy ?? undefined,
                    });
                },
                (error) => console.error('Location tracking error:', error),
            );

            console.log('Tracking Started successfuly');
        } catch (error) {
            console.error('Error starting location tracking:', error);
            throw error;
        }
        
    }

    stopLocationTracking(): void {
        if (this.watchSubscription !== null) {
            console.log('Stopping Location Tracking');
            this.watchSubscription.remove();
            this.watchSubscription = null;
            console.log('Stopped Location Tracking');            
        }
    }

    isTracking(): boolean {
        return this.watchSubscription !== null;
    }

    async connectToDriverLocationWS(): Promise<void> {
        const token = await getAuthToken();

        if (retries >= MAX_RETRIES){
            console.warn("Websocket disabled as retry limit has been exceeded.");
            return;
        }

        return new Promise((resolve, reject) => {
            this.ws = new WebSocket(`${WS_URL}/ws/driver-locations/?token=${token}`);

            this.ws.onopen = () => {
                console.log('Driver Location Websocket Connected');
                retries = 0;
                resolve();
            };

            this.ws.onerror = (error) => {
                console.error('Websocket Error:', error);
                reject(error);
            };

            this.ws.onclose = () => {
                console.log('Driver Location Websocket Disconnected');
                retries++;
                setTimeout(() => this.connectToDriverLocationWS(), 7000);
            };
        });
    }

    sendLocationUpdate(coords: LocationCoords): void {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify({
                type: 'update_location',
                ...coords,
            }));
        }
    }

    onDriverLocationUpdate(callback: (data: any) => void): void {
        if (this.ws) {
            this.ws.onmessage = (event) => {
                const data = JSON.parse(event.data);
                callback(data);
            };
        }
    }

    disconnectWS(): void {
        if (this.ws) {
            this.ws.close();
            this.ws = null;
        }
    }

    async cleanup(): Promise<void> {
        await this.stopLocationTracking();
        this.disconnectWS();
        console.log('LocationService cleaned up');
    }
}

export default new LocationService();