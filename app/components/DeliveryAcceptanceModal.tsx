/*import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useEffect, useState } from "react";
import {
    Animated,
    Dimensions,
    Modal,
    Text,
    TouchableOpacity,
    View
} from "react-native";

const { width, height } = Dimensions.get("window");

export interface DeliveryRequest {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone?: string;
  pickupAddress: string;
  pickupLatitude: number;
  pickupLongitude: number;
  dropoffAddress: string;
  dropoffLatitude: number;
  dropoffLongitude: number;
  packageType: string;
  packageDetails?: string;
  estimatedDistance: number; // in km
  estimatedDuration: number; // in minutes
  deliveryFee: number;
  createdAt: string;
}

interface DeliveryAcceptanceModalProps {
  visible: boolean;
  deliveryRequest: DeliveryRequest | null;
  onAccept: (requestId: string) => void;
  onDecline: (requestId: string) => void;
  autoDeclineSeconds?: number; // Auto-decline after X seconds
}

const DeliveryAcceptanceModal: React.FC<DeliveryAcceptanceModalProps> = ({
  visible,
  deliveryRequest,
  onAccept,
  onDecline,
  autoDeclineSeconds = 30,
}) => {
  const [countdown, setCountdown] = useState(autoDeclineSeconds);
  const [scaleAnim] = useState(new Animated.Value(0));
  const [pulseAnim] = useState(new Animated.Value(1));

  // Reset countdown when modal becomes visible
  useEffect(() => {
    if (visible) {
      setCountdown(autoDeclineSeconds);
      
      // Trigger haptic feedback when modal appears
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      
      // Scale in animation
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 50,
        friction: 7,
        useNativeDriver: true,
      }).start();

      // Pulse animation
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.05,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
        ])
      ).start();
    } else {
      scaleAnim.setValue(0);
      pulseAnim.setValue(1);
    }
  }, [visible]);

  // Countdown timer
  useEffect(() => {
    if (!visible || !deliveryRequest) return;

    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          // Auto-decline when countdown reaches 0
          onDecline(deliveryRequest.id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [visible, deliveryRequest]);

  const handleAccept = () => {
    if (!deliveryRequest) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    onAccept(deliveryRequest.id);
  };

  const handleDecline = () => {
    if (!deliveryRequest) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onDecline(deliveryRequest.id);
  };

  if (!deliveryRequest) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleDecline}
    >
      <View className="flex-1 bg-black/70 justify-center items-center px-6">
        <Animated.View
          style={{
            transform: [{ scale: scaleAnim }],
            width: "100%",
            maxWidth: 400,
          }}
          className="bg-white rounded-3xl overflow-hidden"
        >
          {// Header with countdown }
          <View className="bg-green-500 px-6 py-4">
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center">
                <Ionicons name="notifications" size={24} color="#fff" />
                <Text className="text-white font-bold text-lg ml-2">
                  New Delivery Request
                </Text>
              </View>
              <View className="bg-white/20 rounded-full px-3 py-1">
                <Text className="text-white font-bold text-base">
                  {countdown}s
                </Text>
              </View>
            </View>
          </View>

          { // Customer Info }
          <View className="px-6 py-4 border-b border-gray-100">
            <Text className="text-gray-500 text-xs font-semibold uppercase mb-1">
              Customer
            </Text>
            <Text className="text-gray-900 font-bold text-base">
              {deliveryRequest.customerName}
            </Text>
            {deliveryRequest.customerPhone && (
              <Text className="text-gray-600 text-sm mt-1">
                {deliveryRequest.customerPhone}
              </Text>
            )}
          </View>

          { // Pickup Location }
          <View className="px-6 py-4 border-b border-gray-100">
            <View className="flex-row items-start">
              <View className="bg-green-100 rounded-full p-2 mr-3">
                <Ionicons name="location" size={20} color="#22c55e" />
              </View>
              <View className="flex-1">
                <Text className="text-gray-500 text-xs font-semibold uppercase mb-1">
                  Pickup Location
                </Text>
                <Text className="text-gray-900 font-medium text-sm">
                  {deliveryRequest.pickupAddress}
                </Text>
              </View>
            </View>
          </View>

          { // Dropoff Location }
          <View className="px-6 py-4 border-b border-gray-100">
            <View className="flex-row items-start">
              <View className="bg-red-100 rounded-full p-2 mr-3">
                <Ionicons name="flag" size={20} color="#ef4444" />
              </View>
              <View className="flex-1">
                <Text className="text-gray-500 text-xs font-semibold uppercase mb-1">
                  Dropoff Location
                </Text>
                <Text className="text-gray-900 font-medium text-sm">
                  {deliveryRequest.dropoffAddress}
                </Text>
              </View>
            </View>
          </View>

          {// Package Details }
          <View className="px-6 py-4 border-b border-gray-100">
            <Text className="text-gray-500 text-xs font-semibold uppercase mb-2">
              Package Details
            </Text>
            <View className="flex-row items-center mb-2">
              <Ionicons name="cube-outline" size={16} color="#6b7280" />
              <Text className="text-gray-700 text-sm ml-2">
                {deliveryRequest.packageType}
              </Text>
            </View>
            {deliveryRequest.packageDetails && (
              <Text className="text-gray-600 text-sm">
                {deliveryRequest.packageDetails}
              </Text>
            )}
          </View>

          { //Delivery Info }
          <View className="px-6 py-4 bg-gray-50">
            <View className="flex-row justify-between items-center mb-3">
              <View className="flex-row items-center">
                <Ionicons name="navigate-outline" size={16} color="#6b7280" />
                <Text className="text-gray-600 text-sm ml-2">Distance</Text>
              </View>
              <Text className="text-gray-900 font-semibold text-sm">
                {deliveryRequest.estimatedDistance.toFixed(1)} km
              </Text>
            </View>

            <View className="flex-row justify-between items-center mb-3">
              <View className="flex-row items-center">
                <Ionicons name="time-outline" size={16} color="#6b7280" />
                <Text className="text-gray-600 text-sm ml-2">Duration</Text>
              </View>
              <Text className="text-gray-900 font-semibold text-sm">
                ~{deliveryRequest.estimatedDuration} min
              </Text>
            </View>

            <View className="flex-row justify-between items-center">
              <View className="flex-row items-center">
                <Ionicons name="cash-outline" size={16} color="#22c55e" />
                <Text className="text-gray-600 text-sm ml-2">Delivery Fee</Text>
              </View>
              <Text className="text-green-600 font-bold text-lg">
                ₦{deliveryRequest.deliveryFee.toLocaleString()}
              </Text>
            </View>
          </View>

          {// Action Buttons }
          <View className="px-6 py-4 flex-row gap-3">
            <TouchableOpacity
              onPress={handleDecline}
              className="flex-1 bg-gray-200 rounded-full py-4 items-center"
              activeOpacity={0.7}
            >
              <Text className="text-gray-700 font-bold text-base">Decline</Text>
            </TouchableOpacity>

            <Animated.View
              style={{ transform: [{ scale: pulseAnim }], flex: 1 }}
            >
              <TouchableOpacity
                onPress={handleAccept}
                className="bg-green-500 rounded-full py-4 items-center"
                activeOpacity={0.7}
              >
                <Text className="text-white font-bold text-base">Accept</Text>
              </TouchableOpacity>
            </Animated.View>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

export default DeliveryAcceptanceModal;*/

import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Dimensions,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import DeliveryService from '../services/deliveryService';
import type { DeliveryOffer } from '../services/types';

interface DriverOfferModalProps {
  visible: boolean;
  offer: DeliveryOffer | null;
  onClose: () => void;
  onAccept: (offer: DeliveryOffer) => void;
  onDecline: (offer: DeliveryOffer) => void;
}

const { height } = Dimensions.get('window');

const DriverOfferModal: React.FC<DriverOfferModalProps> = ({
  visible,
  offer,
  onClose,
  onAccept,
  onDecline,
}) => {
  const [counterFee, setCounterFee] = useState('');
  const [isCountering, setIsCountering] = useState(false);
  const [loading, setLoading] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState(0);

  const slideAnim = useRef(new Animated.Value(height)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (visible && offer) {
      // Slide up animation
      Animated.spring(slideAnim, {
        toValue: 0,
        useNativeDriver: true,
        damping: 15,
      }).start();

      // Pulse animation for new offer
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.1,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true,
          }),
        ])
      ).start();

      // Set initial counter fee to current fee
      setCounterFee(offer.customer_fee.toString());

      // Start countdown timer
      updateTimer();
      const interval = setInterval(updateTimer, 1000);

      return () => clearInterval(interval);
    } else {
      // Slide down animation
      Animated.timing(slideAnim, {
        toValue: height,
        duration: 300,
        useNativeDriver: true,
      }).start();
      pulseAnim.stopAnimation();
    }
  }, [visible, offer]);

  const updateTimer = () => {
    if (!offer) return;
    const expiresAt = new Date(offer.expires_at).getTime();
    const now = new Date().getTime();
    const remaining = Math.max(0, Math.floor((expiresAt - now) / 1000));
    setTimeRemaining(remaining);

    if (remaining === 0) {
      Alert.alert('Offer Expired', 'This delivery offer has expired');
      onClose();
    }
  };

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleAccept = async () => {
    if (!offer || loading) return;

    try {
      setLoading(true);
      const updatedOffer = await DeliveryService.driverAcceptOffer(offer.id);
      onAccept(updatedOffer);
      onClose();
    } catch (error) {
      console.error('Error accepting offer:', error);
      Alert.alert('Error', 'Failed to accept offer. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleDecline = async () => {
    if (!offer || loading) return;

    Alert.alert(
      'Decline Offer',
      'Are you sure you want to decline this delivery?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Decline',
          style: 'destructive',
          onPress: async () => {
            try {
              setLoading(true);
              const updatedOffer = await DeliveryService.declineOffer(offer.id);
              onDecline(updatedOffer);
              onClose();
            } catch (error) {
              console.error('Error declining offer:', error);
              Alert.alert('Error', 'Failed to decline offer.');
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleCounter = async () => {
    if (!offer || loading) return;

    const fee = parseFloat(counterFee);
    if (isNaN(fee) || fee <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid fee amount');
      return;
    }

    if (offer.negotiation_count >= offer.max_negotiations) {
      Alert.alert(
        'Negotiation Limit Reached',
        'You can only counter once more. Accept or decline the current offer.'
      );
      return;
    }

    try {
      setLoading(true);
      const updatedOffer = await DeliveryService.counterOffer(offer.id, fee);
      Alert.alert(
        'Counter Offer Sent',
        `Your counter offer of ₦${fee.toLocaleString()} has been sent to the customer.`
      );
      offer.negotiation_count += 1;
      setIsCountering(false);
      onClose();
    } catch (error: any) {
      console.error('Error sending counter offer:', error);
      Alert.alert('Error', error.message || 'Failed to send counter offer.');
    } finally {
      setLoading(false);
    }
  };

  const canCounter = offer && offer.negotiation_count < offer.max_negotiations;
  const isCustomerTurn = offer && offer.negotiation_count % 2 === 1;

  if (!offer) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Animated.View
          style={[
            styles.container,
            { transform: [{ translateY: slideAnim }] },
          ]}>
          <ScrollView showsVerticalScrollIndicator={false}>
            {/* Header */}
            <View style={styles.header}>
              <Animated.View
                style={[styles.badge, { transform: [{ scale: pulseAnim }] }]}>
                <Text style={styles.badgeText}>NEW DELIVERY</Text>
              </Animated.View>
              
              <View style={styles.timerContainer}>
                <Text style={styles.timerText}>⏱ {formatTime(timeRemaining)}</Text>
              </View>
            </View>

            {/* Customer Info */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Customer</Text>
              <View style={styles.customerInfo}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>
                    {offer.customer.first_name[0]}{offer.customer.last_name[0]}
                  </Text>
                </View>
                <View style={styles.customerDetails}>
                  <Text style={styles.customerName}>
                    {offer.customer.first_name} {offer.customer.last_name}
                  </Text>
                  <Text style={styles.customerPhone}>{offer.customer.phone}</Text>
                </View>
              </View>
            </View>

            {/*{/* Locations }
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Route</Text>
              <View style={styles.locationItem}>
                <View style={styles.locationDot} />
                <View style={styles.locationTextContainer}>
                  <Text style={styles.locationLabel}>Pickup</Text>
                  <Text style={styles.locationAddress}>
                    {offer.pickup_location.address}
                  </Text>
                </View>
              </View>
              <View style={styles.locationConnector} />
              <View style={styles.locationItem}>
                <View style={[styles.locationDot, styles.locationDotEnd]} />
                <View style={styles.locationTextContainer}>
                  <Text style={styles.locationLabel}>Delivery</Text>
                  <Text style={styles.locationAddress}>
                    {offer.delivery_location.address}
                  </Text>
                </View>
              </View>
              <Text style={styles.distance}>📍 {offer.distance.toFixed(1)} km</Text>
            </View>*/}

            {/* Package Details */}
            {(offer.package_description || offer.package_weight) && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Package Details</Text>
                {offer.package_description && (
                  <Text style={styles.packageDetail}>
                    📦 {offer.package_description}
                  </Text>
                )}
                {offer.package_weight && (
                  <Text style={styles.packageDetail}>
                    ⚖️ {offer.package_weight}
                  </Text>
                )}
              </View>
            )}

            {/* Fee Negotiation */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Delivery Fee</Text>
              
              <View style={styles.feeContainer}>
                <View style={styles.feeBox}>
                  <Text style={styles.feeLabel}>Customer Offer</Text>
                  <Text style={styles.feeAmount}>
                    ₦{offer.customer_fee.toLocaleString()}
                  </Text>
                </View>

                {offer.driver_counter_fee && (
                  <>
                    <Text style={styles.feeArrow}>⟷</Text>
                    <View style={styles.feeBox}>
                      <Text style={styles.feeLabel}>Your Counter</Text>
                      <Text style={styles.feeAmount}>
                        ₦{offer.driver_counter_fee.toLocaleString()}
                      </Text>
                    </View>
                  </>
                )}
              </View>

              <View style={styles.currentFeeBox}>
                <Text style={styles.currentFeeLabel}>Current Offer</Text>
                <Text style={styles.currentFeeAmount}>
                  ₦{offer.current_fee.toLocaleString()}
                </Text>
              </View>

              {isCustomerTurn && (
                <Text style={styles.negotiationNote}>
                  ⏳ Waiting for customer&apos; response...
                </Text>
              )}

              {canCounter && !isCustomerTurn && (
                <View style={styles.negotiationInfo}>
                  <Text style={styles.negotiationText}>
                    Negotiations: {offer.negotiation_count}/{offer.max_negotiations}
                  </Text>
                  <Text style={styles.negotiationSubtext}>
                    You can counter {offer.max_negotiations - offer.negotiation_count} more time(s)
                  </Text>
                </View>
              )}
            </View>

            {/* Counter Offer Input */}
            {isCountering && canCounter && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Your Counter Offer</Text>
                <View style={styles.counterInputContainer}>
                  <Text style={styles.currencySymbol}>₦</Text>
                  <TextInput
                    style={styles.counterInput}
                    value={counterFee}
                    onChangeText={setCounterFee}
                    keyboardType="numeric"
                    placeholder="Enter your fee"
                    placeholderTextColor="#888"
                  />
                </View>
                <Text style={styles.counterHint}>
                  Suggest a fair price based on distance and time
                </Text>
              </View>
            )}

            {/* Actions */}
            <View style={styles.actions}>
              {!isCountering ? (
                <>
                  <TouchableOpacity
                    style={[styles.button, styles.declineButton]}
                    onPress={handleDecline}
                    disabled={loading}>
                    <Text style={styles.buttonText}>Decline</Text>
                  </TouchableOpacity>

                  {canCounter && !isCustomerTurn && (
                    <TouchableOpacity
                      style={[styles.button, styles.counterButton]}
                      onPress={() => setIsCountering(true)}
                      disabled={loading}>
                      <Text style={styles.buttonText}>Counter</Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity
                    style={[styles.button, styles.acceptButton]}
                    onPress={handleAccept}
                    disabled={loading}>
                    <Text style={styles.buttonText}>Accept</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <TouchableOpacity
                    style={[styles.button, styles.cancelButton]}
                    onPress={() => setIsCountering(false)}
                    disabled={loading}>
                    <Text style={styles.buttonText}>Cancel</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.button, styles.sendCounterButton]}
                    onPress={handleCounter}
                    disabled={loading}>
                    <Text style={styles.buttonText}>Send Counter</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'flex-end',
  },
  container: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    maxHeight: height * 0.9,
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  badge: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 20,
  },
  badgeText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 12,
  },
  timerContainer: {
    backgroundColor: '#FF5722',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 20,
  },
  timerText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 14,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 10,
  },
  customerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#4CAF50',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  avatarText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  customerDetails: {
    flex: 1,
  },
  customerName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  customerPhone: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  locationItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  locationDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#4CAF50',
    marginTop: 5,
    marginRight: 10,
  },
  locationDotEnd: {
    backgroundColor: '#FF5722',
  },
  locationConnector: {
    width: 2,
    height: 20,
    backgroundColor: '#ddd',
    marginLeft: 5,
    marginVertical: 5,
  },
  locationTextContainer: {
    flex: 1,
  },
  locationLabel: {
    fontSize: 12,
    color: '#888',
    marginBottom: 2,
  },
  locationAddress: {
    fontSize: 14,
    color: '#333',
  },
  distance: {
    fontSize: 14,
    color: '#666',
    marginTop: 10,
  },
  packageDetail: {
    fontSize: 14,
    color: '#333',
    marginBottom: 5,
  },
  feeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 15,
  },
  feeBox: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  feeLabel: {
    fontSize: 12,
    color: '#888',
    marginBottom: 5,
  },
  feeAmount: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  feeArrow: {
    fontSize: 20,
    color: '#888',
    marginHorizontal: 10,
  },
  currentFeeBox: {
    backgroundColor: '#4CAF50',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  currentFeeLabel: {
    fontSize: 14,
    color: '#fff',
    marginBottom: 5,
  },
  currentFeeAmount: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  negotiationNote: {
    fontSize: 12,
    color: '#FF9800',
    textAlign: 'center',
    marginTop: 10,
    fontStyle: 'italic',
  },
  negotiationInfo: {
    marginTop: 10,
    padding: 10,
    backgroundColor: '#FFF3E0',
    borderRadius: 8,
  },
  negotiationText: {
    fontSize: 13,
    color: '#F57C00',
    fontWeight: '600',
  },
  negotiationSubtext: {
    fontSize: 12,
    color: '#FB8C00',
    marginTop: 2,
  },
  counterInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    borderRadius: 10,
    paddingHorizontal: 15,
    marginBottom: 10,
  },
  currencySymbol: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginRight: 5,
  },
  counterInput: {
    flex: 1,
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    paddingVertical: 15,
  },
  counterHint: {
    fontSize: 12,
    color: '#888',
    fontStyle: 'italic',
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  button: {
    flex: 1,
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  declineButton: {
    backgroundColor: '#f44336',
  },
  counterButton: {
    backgroundColor: '#FF9800',
  },
  acceptButton: {
    backgroundColor: '#4CAF50',
  },
  cancelButton: {
    backgroundColor: '#757575',
  },
  sendCounterButton: {
    backgroundColor: '#2196F3',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default DriverOfferModal;

