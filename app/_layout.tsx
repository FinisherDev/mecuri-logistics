import { RegistrationProvider } from "@/context/registration-context";
import { registerGlobals } from "@livekit/react-native";
import { useEffect } from "react";
import FCMService from "./services/fcmService";
import MapboxGL from '@rnmapbox/maps';
import { ErrorBoundary, Stack, useRouter } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { DeliveryProvider } from "@/context/delivery-context";
import LocationProvider from "./context/LocationContext";
import "./globals.css";

const token = process.env.EXPO_PUBLIC_MAPBOX_TOKEN!;
MapboxGL.setAccessToken(token);

registerGlobals(); //livekit initialization

export { ErrorBoundary };

export default function Layout() {
  const router = useRouter();
 
  useEffect(() => {
    // Set up notification tap handlers
    FCMService.setupNotificationHandlers(router);
  }, []);

  return (
    <SafeAreaProvider>
      <RegistrationProvider>
        <LocationProvider>
          <DeliveryProvider>
            <Stack screenOptions={{ headerShown: false }} />
          </DeliveryProvider>
        </LocationProvider>
      </RegistrationProvider>
    </SafeAreaProvider>
  );
}
