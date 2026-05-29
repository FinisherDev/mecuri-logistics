// File: app/components/menu-screen.tsx
// This is a reusable menu component with slide-in animation

import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  ScrollView,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  useColorScheme,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const SCREEN_WIDTH = Dimensions.get("window").width;
const MENU_WIDTH = SCREEN_WIDTH * 0.85;

interface UserProfile {
  name: string;
  avatar?: string;
  totalRides: number;
  rating: number;
  isOnline: boolean;
}

interface MenuScreenProps {
  visible: boolean;
  onClose: () => void;
}

const MenuScreen: React.FC<MenuScreenProps> = ({ visible, onClose }) => {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const dark = colorScheme === "dark";

  const slideAnim = useRef(new Animated.Value(-MENU_WIDTH)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchUserProfile();
  }, []);

  useEffect(() => {
    if (visible) {
      openMenu();
    } else {
      closeMenu();
    }
  }, [visible]);

  const fetchUserProfile = async () => {
    try {
      const data: UserProfile = {
        name: "RUE Logistics",
        avatar: undefined,
        totalRides: 23,
        rating: 4.5,
        isOnline: true,
      };
      setProfile(data);
    } catch (error) {
      console.error("Error fetching profile:", error);
    } finally {
      setLoading(false);
    }
  };

  const openMenu = () => {
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 20,
        useNativeDriver: true,
      }),
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 20,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const closeMenu = () => {
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: -MENU_WIDTH,
        duration: 20,
        useNativeDriver: true,
      }),
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 20,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const handleNavigation = (screen: string) => {
    onClose();
    setTimeout(() => {
      router.push(screen as any);
    });
  };

  const handleLogout = () => {
    onClose();
    setTimeout(() => {
      router.push("/screens/settings-screen");
    });
  };

  const MenuItem = ({
    icon,
    label,
    onPress,
  }: {
    icon: string;
    label: string;
    onPress: () => void;
  }) => (
    <TouchableOpacity
      className="flex-row items-center py-4 px-6"
      onPress={onPress}
      activeOpacity={0.7}
    >
      <Ionicons
        name={icon as any}
        size={24}
        color={dark ? "#ffffff" : "#000000"}
      />
      <Text
        className="text-base ml-4"
        style={{ color: dark ? "#ffffff" : "#000000" }}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );

  const getInitials = (name: string) => {
    if (!name) return "R";
    const words = name.split(" ");
    if (words.length >= 2) {
      return `${words[0][0]}${words[1][0]}`.toUpperCase();
    }
    return name.substring(0, 1).toUpperCase();
  };

  if (!visible) return null;

  return (
    <View
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 1000,
      }}
    >
      {/* Backdrop */}
      <TouchableWithoutFeedback onPress={onClose}>
        <Animated.View
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(0, 0, 0, 0.5)",
            opacity: fadeAnim,
          }}
        />
      </TouchableWithoutFeedback>

      {/* Menu Panel */}
      <Animated.View
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          bottom: 0,
          width: MENU_WIDTH,
          transform: [{ translateX: slideAnim }],
          backgroundColor: dark ? "#111827" : "#ffffff",
        }}
      >
        <SafeAreaView className="flex-1" edges={["top", "left"]}>
          {/* Green Header */}
          <View className="bg-green-600 px-6 py-6">
            <TouchableOpacity
              onPress={() => {
                onClose();
                setTimeout(() => {
                  router.push("/screens/notifications-screen");
                });
              }}
              className="absolute top-12 right-6 z-10"
            >
              <Ionicons name="notifications-outline" size={24} color="#fff" />
            </TouchableOpacity>

            {loading ? (
              <View className="py-4">
                <ActivityIndicator size="small" color="#fff" />
              </View>
            ) : (
              <View className="flex-row items-center mb-4">
                <View className="ml-4 flex-1">
                  <Text
                    className="text-white font-bold text-lg"
                    numberOfLines={1}
                  >
                    {"Mercuri Logistics"}
                  </Text>
                </View>
              </View>
            )}
          </View>

          {/* Menu Items */}
          <View
            className="flex-1"
            style={{ backgroundColor: dark ? "#111827" : "#ffffff" }}
          >
            <ScrollView className="flex-1">
              {/* Divider */}
              <View
                style={{
                  height: 1,
                  backgroundColor: dark ? "#374151" : "#f3f4f6",
                  marginHorizontal: 24,
                  marginTop: 8,
                  marginBottom: 8,
                }}
              />
              <MenuItem
                icon="wallet-outline"
                label="My Wallet"
                onPress={() => handleNavigation("/screens/wallet-screen")}
              />
              <MenuItem
                icon="time-outline"
                label="History"
                onPress={() => handleNavigation("/screens/history-screen")}
              />
              <MenuItem
                icon="settings-outline"
                label="Settings"
                onPress={() => handleNavigation("/screens/settings-screen")}
              />
              <MenuItem
                icon="chatbubble-ellipses-outline"
                label="Support"
                onPress={() => handleNavigation("/screens/support-screen")}
              />
              <MenuItem
                icon="log-out-outline"
                label="Logout"
                onPress={handleLogout}
              />
            </ScrollView>

            {/* Customer Mode Button */}
            <View
              className="px-6 py-6"
              style={{
                borderTopWidth: 1,
                borderTopColor: dark ? "#374151" : "#f3f4f6",
              }}
            >
              <TouchableOpacity
                className="bg-green-500 rounded-full py-4 items-center"
                onPress={() =>
                  handleNavigation("/screens/customer-mode-screen")
                }
                activeOpacity={0.8}
              >
                <Text className="text-white font-semibold text-base">
                  Customer Mode
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </SafeAreaView>
      </Animated.View>
    </View>
  );
};

export default MenuScreen;