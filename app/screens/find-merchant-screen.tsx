import { Ionicons } from "@expo/vector-icons";
import MapboxGL from '@rnmapbox/maps';
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Linking,
  Modal,
  StatusBar,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useDelivery } from "../../context/delivery-context";
import CallService from "../services/callService";
import ChatService from "../services/chatServices";
import DeliveryService from '../services/deliveryService';
import { OfferAcceptance } from "../services/types";
import { adaptOfferAcceptance } from "../utils/adapters";
import MenuScreen from "./menu-screen";


// Types
interface Courier {
  id: string;
  name: string;
  rating: number;
  phone: string;
  avatar: string;
  amount: number;
  pickupAddress: string;
  dropoffAddress: string;
}

const FindMerchantScreen: React.FC = () => {
  const params = useLocalSearchParams();
  const pickupAddress = params.pickupAddress || "";
  const dropoffAddress = params.dropoffAddress || "";
  const { currentLocation, dropOffLocation } = useDelivery();
  const [menuVisible, setMenuVisible] = useState(false);
  const [searchState, setSearchState] = useState<"searching" | "negotiating" | "found">(
    "searching"
  );
  const [currentOffer, setCurrentOffer] = useState<OfferAcceptance | null>(null);
  const [showMerchantModal, setShowMerchantModal] = useState<boolean>(false);
  const [arrivalTime, setArrivalTime] = useState<number>(4);
  const progressAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0)).current;

  // Mock courier data
  const mockCourier: Courier = {
    id: "1",
    name: "RUE LOGISTICS",
    rating: 5.0,
    phone: "08036424208",
    avatar: "https://via.placeholder.com/150",
    amount: 2500,
    pickupAddress: "Uniben ICT Centre, Benin City, Nigeria",
    dropoffAddress: "Uniben Guest House, Benin City, Nigeria",
  };

  useEffect(() => {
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

  const handleOfferNotification = (data: any) => {
    switch (data.type) {
      case "offer_accepted":
        const acceptedOffer = adaptOfferAcceptance(data.offer);
        setCurrentOffer(acceptedOffer);
        setSearchState("found");

        setShowMerchantModal(true);
        Animated.spring(scaleAnim, {
          toValue: 1,
          useNativeDriver: true,
          tension: 50,
          friction: 7,
        }).start();
        break;
    }
  };


  useEffect(() => {
    // Animate progress bar
    Animated.loop(
      Animated.sequence([
        Animated.timing(progressAnim, {
          toValue: 1,
          duration: 2000,
          useNativeDriver: false,
        }),
        Animated.timing(progressAnim, {
          toValue: 0,
          duration: 0,
          useNativeDriver: false,
        }),
      ])
    ).start();
  }, []);

  useEffect(() => {
    if (searchState === "found") {
      const countdownTimer = setInterval(() => {
        setArrivalTime((prev) => (prev > 0 ? prev - 1 : 0));
      }, 60000); // Update every minute

      return () => clearInterval(countdownTimer);
    }
  }, [searchState]);

  const handleCall = async () => {
      if (!currentOffer?.rider) return;

      let name = `${currentOffer.rider.first_name} ${currentOffer.rider.last_name}`
      Alert.alert(
        'Call Merchant',
        `Call ${name}?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Voice Call',
            onPress: async () => {
              try {
                const call = await CallService.initiateCall(currentOffer.rider!.id);
                
                router.push({
                  pathname: '/screens/call-screen', 
                  params: {
                    callId: call.id,
                    callData: JSON.stringify(call),
                    isIncoming: 'false',
                },});
              } catch (error) {
                console.error('Error initiating call:', error);
                Alert.alert('Error', 'Failed to initiate call');
              }

            },
          },
          {
            text: 'Phone Call',
            onPress: () => {
              Linking.openURL(`tel:${currentOffer.rider!.phone}`);
            },
          },
        ]
      );
    };

  const handleMessage = async () => {
      if (!currentOffer?.rider) return;
  
      try {
        const room = await ChatService.createOrGetChat(currentOffer.rider.id);
        let name = `${currentOffer.rider.first_name} ${currentOffer.rider.last_name}`
        
        router.push({
          pathname: "/screens/chat-screen",
          params: {
            roomId: room.id,
            roomName: name,
            otherUser: JSON.stringify(currentOffer.rider),
          }
        });
      } catch (error) {
        console.error('Error opening chat:', error);
        Alert.alert('Error', 'Failed to open chat');
      }
    };

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  const openDrawer = (): void => {
    setMenuVisible(true);
  };

  if (!currentLocation) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <Text className="text-gray-600">Loading...</Text>
      </View>
    );
  }

  return (
    <View className="flex-1">
      <StatusBar barStyle="dark-content" />

      {/* Map View */}
      {currentLocation && (
        <MapboxGL.MapView style={{ flex: 1 }}>
          <MapboxGL.Camera
            zoomLevel={14}
            centerCoordinate={[
              currentLocation.longitude,
              currentLocation.latitude,
            ]}
          />
          <MapboxGL.UserLocation visible={true} />
          
          {/* Current Location Marker */}
          <MapboxGL.PointAnnotation
            id="currentLocation"
            coordinate={[currentLocation.longitude, currentLocation.latitude]}
          >
            <MapboxGL.Callout title="Your Location" />
          </MapboxGL.PointAnnotation>

          {/* Drop-off Marker */}
          {dropOffLocation && (
            <MapboxGL.PointAnnotation
              id="dropoff"
              coordinate={[dropOffLocation.longitude, dropOffLocation.latitude]}
            >
              <MapboxGL.Callout title="Drop-off Location" />
            </MapboxGL.PointAnnotation>
          )}
        </MapboxGL.MapView>
      )}

      {/* Top Bar */}
      <View className="absolute top-0 left-0 right-0 pt-12 pb-4 px-4 flex-row items-center justify-between bg-transparent">
        <TouchableOpacity
          onPress={openDrawer}
          className="w-12 h-12 bg-white rounded-full items-center justify-center shadow-lg"
        >
          <Ionicons name="menu" size={24} color="#000" />
        </TouchableOpacity>

        {searchState === "found" && (
          <View className="bg-white px-4 py-2 rounded-full shadow-lg">
            <Text className="text-green-600 font-semibold">
              Merchant arriving in {arrivalTime}mins!
            </Text>
          </View>
        )}

        <View className="w-12 h-12 bg-white rounded-full items-center justify-center shadow-lg">
          <Ionicons name="notifications" size={24} color="#22c55e" />
        </View>
      </View>

      {/* Searching Overlay */}
      {searchState === "searching" && (
        <View className="absolute bottom-0 left-0 right-0 bg-white rounded-t-3xl px-6 py-8 shadow-2xl">
          <View className="items-center mb-6">
            <View className="w-24 h-24 bg-gray-100 rounded-full items-center justify-center mb-4">
              <View className="w-20 h-20 bg-white rounded-full items-center justify-center">
                <Ionicons name="bicycle" size={40} color="#22c55e" />
              </View>
            </View>
            <Text className="text-xl font-bold text-gray-800 mb-2">
              Looking for the nearest merchant...
            </Text>
            <Text className="text-sm text-green-600 font-medium">
              Interstate Delivery
            </Text>
          </View>

          {/* Progress Bar */}
          <View className="w-full h-1.5 bg-gray-200 rounded-full overflow-hidden">
            <Animated.View
              style={{ width: progressWidth }}
              className="h-full bg-green-500"
            />
          </View>
        </View>
      )}

      { /*Merchant Found Modal*/ }
      <Modal
        visible={showMerchantModal}
        transparent={true}
        animationType="none"
        onRequestClose={() => setShowMerchantModal(false)}
      >
        <View className="flex-1 bg-black/50 items-center justify-center px-6">
          <Animated.View
            style={{ transform: [{ scale: scaleAnim }] }}
            className="bg-white rounded-3xl w-full overflow-hidden"
          >
            {currentOffer && currentOffer.rider ? (
              <>
                {/* Close Button */}
                <TouchableOpacity
                  onPress={() => setShowMerchantModal(false)}
                  className="absolute top-4 right-4 w-8 h-8 bg-gray-100 rounded-full items-center justify-center z-10"
                >
                  <Ionicons name="close" size={20} color="#000" />
                </TouchableOpacity>

                {/* Success Header */}
                <View className="bg-green-50 px-6 pt-8 pb-4">
                  <View className="items-center">
                    <View className="w-24 h-24 bg-orange-300 rounded-full items-center justify-center mb-4">
                      <Text className="text-white text-3xl">👤</Text>
                    </View>
                    <Text className="text-2xl font-bold text-gray-800 mb-1">
                      MERCHANT FOUND!
                    </Text>
                    <Text className="text-sm text-green-600 font-medium">
                      Interstate Delivery
                    </Text>
                  </View>
                </View>

                {/* Courier Info */}
                <View className="px-6 py-6">
                  <View className="items-center mb-6">
                    <View className="flex-row items-center mb-2">
                      <Text className="text-xl font-bold text-gray-800 mr-2">
                        {`${currentOffer.rider.first_name} ${currentOffer.rider.last_name}`}
                      </Text>
                      <View className="flex-row items-center">
                        <Ionicons name="star" size={16} color="#fbbf24" />
                        <Text className="text-sm text-gray-600 ml-1">
                          {mockCourier.rating.toFixed(1)}
                        </Text>
                      </View>
                    </View>
                    <Text className="text-sm text-gray-500">
                      {currentOffer.rider.phone}
                    </Text>
                  </View>

                  {/* Action Buttons */}
                  <View className="flex-row items-center justify-center mb-6 space-x-4">
                    <TouchableOpacity
                      onPress={handleCall}
                      className="w-16 h-16 bg-green-500 rounded-full items-center justify-center"
                    >
                      <Ionicons name="call" size={28} color="#fff" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={handleMessage}
                      className="w-16 h-16 bg-green-500 rounded-full items-center justify-center"
                    >
                      <Ionicons name="chatbubble" size={28} color="#fff" />
                    </TouchableOpacity>
                  </View>

                  {/* Amount */}
                  <View className="bg-gray-50 rounded-xl p-4 mb-4">
                    <Text className="text-center text-sm text-gray-600 mb-1">
                      Amount:
                    </Text>
                    <Text className="text-center text-2xl font-bold text-green-600">
                      ₦{currentOffer.amount.toLocaleString()}
                    </Text>
                  </View>

                  {/* Addresses */}
                  <View className="space-y-3">
                    <View className="flex-row items-start">
                      <View className="w-6 h-6 bg-green-500 rounded-full items-center justify-center mr-3 mt-1">
                        <Ionicons name="location" size={14} color="#fff" />
                      </View>
                      <Text className="flex-1 text-sm text-gray-700">
                        {pickupAddress}
                      </Text>
                    </View>
                    <View className="flex-row items-start">
                      <View className="w-6 h-6 bg-red-500 rounded-full items-center justify-center mr-3 mt-1">
                        <Ionicons name="location" size={14} color="#fff" />
                      </View>
                      <Text className="flex-1 text-sm text-gray-700">
                        {dropoffAddress}
                      </Text>
                    </View>
                  </View>
                </View>
              </>
            ) : (
              // Safety fallback while data loads
              <View className="p-8 items-center">
                <Text className="text-gray-500">Loading merchant details...</Text>
              </View>
            )}
          </Animated.View>
        </View>
      </Modal>

      {/* Menu Sidebar */}
      <MenuScreen visible={menuVisible} onClose={() => setMenuVisible(false)} />
    </View>
  );
};

export default FindMerchantScreen;
