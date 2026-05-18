import { Ionicons } from "@expo/vector-icons";
import * as Location from 'expo-location';
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Switch, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import DriverOfferModal from "../components/DeliveryAcceptanceModal";
import IncomingCallModal from "../components/IncomingCallModal";
import AuthService from "../services/axiosApi";
import CallService from '../services/callService';
import DeliveryService from '../services/deliveryService';
import LocationService from "../services/locationService";
import type { DeliveryOffer, OfferNotification, User } from '../services/types';
import { adaptCallUser, adaptNewOffer, adaptUser } from "../utils/adapters";
import { getApiUrl } from "../utils/api_url";
import { getUserData, UserData } from "../utils/auth-storage";
import MenuScreen from "./menu-screen";


/*interface UserData {
  name: string;
  isVerified: boolean;
}*/

const API_URL = getApiUrl();

export default function MerchantWelcomeScreen() {
  const router = useRouter();
  const [menuVisible, setMenuVisible] = useState(false);
  const [userData, setUserData] = useState<UserData | null>(null);
  const [loading, setLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(true);
  const [currentLocation, setCurrentLocation] = useState<string>('');
  //const [wsConnected, setWsConnected] = useState(false);
  
  // Delivery request modal state
  //const [showDeliveryModal, setShowDeliveryModal] = useState(false);
  const [currentOffer, setCurrentOffer] = useState<DeliveryOffer | null>(null);
  const [showOfferModal, setShowOfferModal] = useState(false);
  //const [pendingOffers, setPendingOffers] = useState<DeliveryOffer[]>([]);

  //Call Modal State
  const [caller, setCaller] = useState<User | null>(null); //Will need to create an adapter for this one
  const [callId, setCallId] = useState(0);
  const [isConnected, setIsConnected] = useState(false);
  const [callStatus, setCallStatus] = useState<string>('calling');
  const [showCallModal, setShowCallModal] = useState(false);


  //const [currentDeliveryRequest, setCurrentDeliveryRequest] = useState<DeliveryRequest | null>(null);

  useEffect(() => {
    fetchUserData();
    //connectSocket();
    DeliveryService.connectWebSocket().catch(console.error);

    // Listen for new offers
    const listenerId = 'driver_dashboard';
    DeliveryService.addListener(listenerId, handleOfferNotification);

    // Load pending offers
    //loadPendingOffers();

    return () => {
      DeliveryService.removeListener(listenerId);
    };
  }, []);

  useEffect(() => {
    //connectSocket();
    CallService.connectWebSocket().catch(console.error);

    // Listen for new offers
    const listenerId = 'driver_dashboard';
    CallService.addListener(listenerId, handleCallNotification);

    // Load pending offers
    //loadPendingOffers();

    return () => {
      CallService.removeListener(listenerId);
    };
  }, []);    

  useEffect(() => {
    if (isOnline) {
      startSharing();
    } else {
      stopSharing();
    }

    return () => {
      cleanup();
    };
  }, [isOnline]);

  const startSharing = async () => {
    try {
      const hasPermission = await LocationService.requestLocationpermission();
      if (!hasPermission) {
        Alert.alert('Permission Required', 'Location Access neede to go online.');
        setIsOnline(false);
        return;
      }

      const initialLocation = await LocationService.getCurrentLocation();
      updateLocationDisplay(initialLocation);

      console.log('Driver is now online and sharing location');

      await LocationService.connectToDriverLocationWS();

      await LocationService.startLocationTracking(
        (coords) => {
          updateLocationDisplay(coords);

          LocationService.sendLocationUpdate(coords);
        },
        {
          accuracy: Location.Accuracy.High,
          distanceFilter: 10,
          interval: 5000
        }
      );
    } catch (error) {
      console.error('Error sharing location:', error);
      Alert.alert('Error', 'Failed to share location');
      setIsOnline(false);
    }
  }

  const stopSharing = () => {
    LocationService.stopLocationTracking();
    LocationService.disconnectWS();
    setCurrentLocation('Offline');
    setIsOnline(false);
    console.log('Driver stopped sharing location');
  }

  const cleanup = async() => {
    await LocationService.cleanup();
  }

  const updateLocationDisplay = (coords: any) => {
    setCurrentLocation(
      `${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}\n` +
      `Speed: ${coords.speed ? (coords.speed * 3.6).toFixed(1) : '0'} km/h \n` +
      `Accuracy: +/-${coords.accuracy?.toFixed(0) || '?'} m`
    )
  }

  const fetchUserData = async () => {
    try {
      // Get user data from storage
      const storedUserData = await getUserData();
      
      if (storedUserData) {
        setUserData(storedUserData);
        console.log("User data loaded:", storedUserData);
      } else {
        // Fallback to API if no stored data
        const response = await AuthService.get(`${API_URL}/api/users/`);
        const data = await response.data;
        const userData = adaptUser(data);
        console.log("User data from API:", data);
        setUserData(userData);
      }
    } catch (error) {
      console.error("Error fetching user data:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleOfferNotification = (data: OfferNotification) => {
    console.log('Offer notification:', data);

    switch (data.type) {
      case 'new_offer':
        const offer = adaptNewOffer(data.offer);
        console.log(data.offer);
        setCurrentOffer(offer);
        setShowOfferModal(true);
        break;

      case 'offer_countered':
        const counter = data.offer
        if (!counter) return;

        setCurrentOffer(
          (prev) => {
            if (!prev) return prev;

            return {
              ...prev,
              driver_counter_fee: counter.price,
              current_fee: counter.price
            }
          }
        );
        setShowOfferModal(true);
        break;

      case 'offer_accepted':
        // Navigate to active delivery screen
        console.log('Offer accepted:', data.offer);
        break;

      case 'offer_declined':
        setShowOfferModal(false);
        setCurrentOffer(null);
        break;

      case 'offer_expired':
        setShowOfferModal(false);
        setCurrentOffer(null);
        break;
    }
  };
  
  const handleCallNotification = (data: any): void => {
    switch (data.action) {
      case 'incoming_call':
        console.log("Caller", data.caller);
        const callUser = adaptCallUser(data.caller);
        setCaller(callUser);
        setCallId(data.call_id);
        setShowCallModal(true);
        break;
     }
  }; 

  /*const loadPendingOffers = async () => {
    try {
      const offers = await DeliveryService.getPendingOffers();
      setPendingOffers(offers);
    } catch (error) {
      console.error('Error loading pending offers:', error);
    }
  };*/

  const handleAcceptOffer = (offer: DeliveryOffer) => {
    console.log('Offer accepted:', offer);
    setShowOfferModal(false);
    setCurrentOffer(null);
    // Navigate to active delivery screen
  };

  const handleDeclineOffer = (offer: DeliveryOffer) => {
    console.log('Offer declined:', offer);
    setShowOfferModal(false);
    setCurrentOffer(null);
    //loadPendingOffers();
  };

  const handleDeclineCall = async () => {
    await CallService.declineCall(callId);
    console.log('Call declined');
    setShowCallModal(false);
  };

  const handleAcceptCall = async () => {
    try {
      const call = await CallService.acceptCall(callId);
      setShowCallModal(false);
      router.push({
        pathname: '/screens/call-screen', 
        params: {
          callId: call.id,
          callData: JSON.stringify(call),
          isIncoming: 'true',
      },});
    } catch (error) {
      console.error('Error initiating call:', error);
      Alert.alert('Error', 'Failed to initiate call');
    }
    
  };

  //router.push("/screens/checklist-screen")

  if (loading) {
    return (
      <SafeAreaView className="flex-1 bg-white">
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#22c55e" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-white">
      {/* Header with menu and notification icons */}
      <View className="flex-row justify-between items-center px-6 py-4 bg-white">
        <TouchableOpacity onPress={() => setMenuVisible(true)}>
          <Ionicons name="menu" size={28} color="#000" />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => router.push("/screens/notifications-screen")}
        >
          <Ionicons name="notifications" size={28} color="#22c55e" />
        </TouchableOpacity>
      </View>

      {/* Main content */}
      <View className="flex-1 px-6 py-4">
        {/* Welcome Text */}
        <Text className="text-2xl font-bold mb-8">
          Welcome, { userData?.first_name || "User"}
        </Text>

        {/* Registration Card */}
        <View className="bg-green-500 rounded-3xl p-6 relative overflow-hidden">
          {/* Decorative Background Elements */}
          <View className="absolute -right-10 -top-10 w-40 h-40 bg-green-400 rounded-full opacity-20" />
          <View className="absolute -right-5 top-20 w-32 h-32 bg-green-400 rounded-full opacity-20" />

          {/* Card Content */}
          <View className="relative z-10">
            <Text className="text-white text-3xl font-bold mb-4 leading-tight">
              Become a{"\n"}verified rider{"\n"}to earn!
            </Text>

            <TouchableOpacity
              onPress={() => router.push("/screens/checklist-screen")}
              className="bg-gray-800 px-6 py-3 rounded-full self-start"
              activeOpacity={0.8}
            >
              <Text className="text-white font-semibold text-base">
                Register
              </Text>
            </TouchableOpacity>
          </View>

          {/* Illustration Area - Right side */}
          <View className="absolute right-6 top-6 bottom-6">
            {/* You can add an image/illustration here */}
            {/* <Image source={require('./rider-illustration.png')} /> */}
            <View className="w-32 h-32 items-center justify-center">
              <Ionicons name="bicycle" size={64} color="#fff" opacity={0.3} />
            </View>
          </View>
        </View>

        {/* Additional content can go here */}

        <View>
          <View>
            <Text>
              {isOnline? 'Online': 'Offline'}
            </Text>
            <Switch 
              value={isOnline}
              onValueChange={setIsOnline}
              trackColor={{ false: '#767577', true: '#4CAF50' }}
              thumbColor={isOnline? '#fff' : '#f4f3f4'}
            />
          </View>
          {isOnline && (
            <Text>
              {currentLocation}
            </Text>
          )}
        </View>
        <TouchableOpacity
          onPress={() => console.log("Dey Play")}
        >
          <Text>
            Calll
          </Text>
        </TouchableOpacity>
      </View>

      {/* Menu Overlay - Slides in from left */}
      <MenuScreen visible={menuVisible} onClose={() => setMenuVisible(false)} />

      {/* Delivery Acceptance Modal */}
      <DriverOfferModal
        visible={showOfferModal}
        offer={currentOffer}
        onClose={() => setShowOfferModal(false)}
        onAccept={handleAcceptOffer}
        onDecline={handleDeclineOffer}
      />

      {/* Incoming Call Modal */}
      <IncomingCallModal
        visible={showCallModal}
        caller={caller}
        onAccept={handleAcceptCall}
        onDecline={handleDeclineCall}
      />
    </SafeAreaView>
  );
}