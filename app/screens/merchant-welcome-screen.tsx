import { Ionicons } from "@expo/vector-icons";
import * as Location from 'expo-location';
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Switch, Text, TouchableOpacity, useColorScheme, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import DriverOfferModal from "../components/DeliveryAcceptanceModal";
import IncomingCallModal from "../components/IncomingCallModal";
import AuthService from "../services/axiosApi";
import CallService from '../services/callService';
import DeliveryService from '../services/deliveryService';
import LocationService from "../services/locationService";
import type { DeliveryOffer, OfferNotification, User } from '../services/types';
import { adaptCallUser, adaptNewOffer, adaptUser } from "../utils/adapters";
import { getUserData, UserData } from "../utils/auth-storage";
import MenuScreen from "./menu-screen";




export default function MerchantWelcomeScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const isNotice = params.isNotice === "true" ? true : false;
  const bgOffer = typeof params.offer === "string" ? JSON.parse(params.offer) : null;
  const colorScheme = useColorScheme();
  const [menuVisible, setMenuVisible] = useState(false);
  const [userData, setUserData] = useState<UserData | null>(null);
  const [loading, setLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(true);
  const [currentLocation, setCurrentLocation] = useState<{
    coords: string;
    speed: string;
    accuracy: string;
  } | null>(null);
  
  // Delivery request modal state
  const [currentOffer, setCurrentOffer] = useState<DeliveryOffer | null>(null);
  const [showOfferModal, setShowOfferModal] = useState(false);


  //Call Modal State
  const RING_TIMEOUT_MS = 40_000;
  const [caller, setCaller] = useState<User | null>(null); 
  const [callId, setCallId] = useState(0);
  //const [isConnected, setIsConnected] = useState(false);
  //const [callStatus, setCallStatus] = useState<string>('calling');
  const [showCallModal, setShowCallModal] = useState(false);

  useEffect(() => {
    fetchUserData();
    //connectSocket();
    DeliveryService.connectWebSocket().catch(console.error);

    // Listen for new offers
    const listenerId = 'driver_dashboard';
    DeliveryService.addListener(listenerId, handleOfferNotification);

    return () => {
      DeliveryService.removeListener(listenerId);
    };
  }, []);

  useEffect(() => {
    if (isNotice) {
      const offer = adaptNewOffer(bgOffer);
      setCurrentOffer(offer);
      setShowOfferModal(true);
    }
  }, []);

  useEffect(() => {
    //connectSocket();
    CallService.connectWebSocket().catch(console.error);

    // Listen for new calls
    const listenerId = 'driver_dashboard_call';
    CallService.addListener(listenerId, handleCallNotification);

    return () => {
      CallService.removeListener(listenerId);
    };
  }, []);    

  // auto-dismiss the modal
  useEffect(() => {
    if (!showCallModal) return;
    const t = setTimeout(() => setShowCallModal(false), RING_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [showCallModal, callId]);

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
        Alert.alert('Permission Required', 'Location Access needed to go online.');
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
    setCurrentLocation(null);
    setIsOnline(false);
    console.log('Driver stopped sharing location');
  }

  const cleanup = async() => {
    await LocationService.cleanup();
  }

  const updateLocationDisplay = (coords: any) => {
    setCurrentLocation({
      coords: `${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`,
      speed: `${coords.speed ? (coords.speed * 3.6).toFixed(1) : '0'} km/h`,
      accuracy: `±${coords.accuracy?.toFixed(0) || '?'} m`,
    });
  };

  const fetchUserData = async () => {
    try {
      // Get user data from storage
      const storedUserData = await getUserData();
      
      if (storedUserData) {
        setUserData(storedUserData);
        console.log("User data loaded:", storedUserData);
      } else {
        // Fallback to API if no stored data
        const response = await AuthService.get(`/api/users/`);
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

      // in handleCallNotification's switch:
      case 'call_ended':
      case 'call_missed':
        if (Number(data.call_id) === callId) setShowCallModal(false);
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
  const getGreeting = (): string => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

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
    <SafeAreaView 
      style={{ flex: 1,backgroundColor: colorScheme === "dark" ? "#111827" : "#ffffff" }}
    >
      {/* Header with menu and notification icons */}
      <View 
        style={{ backgroundColor: colorScheme === "dark" ? "#111827" : "#ffffff" }}
        className="flex-row justify-between items-center px-6 py-4"
      >
        <TouchableOpacity 
          onPress={() => setMenuVisible(true)}
          className="w-10 h-10 rounded-xl bg-white-100 dark:bg-gray-800 items-center justify-center"
        >
          <Ionicons name="menu" size={28} color={colorScheme === 'dark' ? '#fff' : '#000'} />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => router.push("/screens/notifications-screen")}
          className="w-10 h-10 rounded-xl bg-white-100 dark:bg-gray-800 items-center justify-center"
        >
          <Ionicons name="notifications" size={28} color="#22c55e" />
        </TouchableOpacity>
      </View>

      {/* Main content */}
      <View className="flex-1 px-6 py-4">
        {/* Welcome Text */}
        <View className="mb-5">
          <Text className="text-sm text-gray-400 dark:text-gray-500 mb-0.5">
            {getGreeting()}
          </Text>
          <Text className="text-2xl font-semibold text-gray-900 dark:text-white">
            {userData?.first_name || "Rider"} 👋
          </Text>
        </View>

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

        {/* Stats Grid */}
        <View className="flex-row gap-3 mb-3 mt-4">
          {/* Online Status */}
          <View className="flex-1 bg-gray-50 dark:bg-gray-900 rounded-2xl p-4 border border-gray-100 dark:border-gray-800">
            <View className="flex-row items-center justify-between mb-2">
              <Text className="text-xs text-gray-400 dark:text-gray-500 uppercase tracking-wider">
                Status
              </Text>
              <View className={`w-2 h-2 rounded-full ${isOnline ? 'bg-green-500' : 'bg-gray-400'}`} />
            </View>
            <Text className="text-base font-semibold text-gray-900 dark:text-white mb-3">
              {isOnline ? 'Online' : 'Offline'}
            </Text>
            <Switch
              value={isOnline}
              onValueChange={setIsOnline}
              trackColor={{ false: '#d1d5db', true: '#16a34a' }}
              thumbColor="#fff"
            />
          </View>
 
          {/* Speed */}
          <View className="flex-1 bg-gray-50 dark:bg-gray-900 rounded-2xl p-4 border border-gray-100 dark:border-gray-800">
            <Text className="text-xs text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-2">
              Speed
            </Text>
            <Text className="text-2xl font-semibold text-gray-900 dark:text-white">
              {currentLocation?.speed.split(' ')[0] ?? '0'}
              <Text className="text-sm font-normal text-gray-400"> km/h</Text>
            </Text>
          </View>
        </View>
 
        <View className="flex-row gap-3 mb-5">
          {/* Accuracy */}
          <View className="flex-1 bg-gray-50 dark:bg-gray-900 rounded-2xl p-4 border border-gray-100 dark:border-gray-800">
            <Text className="text-xs text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-2">
              Accuracy
            </Text>
            <Text className="text-base font-semibold text-gray-900 dark:text-white">
              {currentLocation?.accuracy ?? '—'}
            </Text>
          </View>
 
          {/* Location */}
          <View className="flex-1 bg-gray-50 dark:bg-gray-900 rounded-2xl p-4 border border-gray-100 dark:border-gray-800">
            <Text className="text-xs text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-2">
              Location
            </Text>
            <Text className="text-sm font-semibold text-gray-900 dark:text-white" numberOfLines={2}>
              {currentLocation?.coords ?? '—'}
            </Text>
          </View>
        </View>
 
        {/* Active Call Row */}
        <TouchableOpacity
          onPress={() => router.push("/screens/call-screen")}
          className="flex-row items-center justify-between bg-green-50 dark:bg-green-950 border border-green-100 dark:border-green-900 rounded-2xl px-4 py-3.5"
          activeOpacity={0.8}
        >
          <View className="flex-row items-center gap-3">
            <View className="w-9 h-9 rounded-xl bg-green-700 items-center justify-center">
              <Ionicons name="call" size={18} color="#fff" />
            </View>
            <View>
              <Text className="text-sm font-semibold text-green-900 dark:text-green-100">
                Active Call
              </Text>
              <Text className="text-xs text-green-700 dark:text-green-400">
                Tap to open
              </Text>
            </View>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#15803d" />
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