import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  useColorScheme,
  View,
} from "react-native";

export default function FundAmountScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const cardId = params.cardId as string;

  const colorScheme = useColorScheme();
  const dark = colorScheme === "dark";

  const [amount, setAmount] = useState("7000.00");
  const [cardNumber, setCardNumber] = useState("");
  const [cardHolder, setCardHolder] = useState("");
  const [monthYear, setMonthYear] = useState("");
  const [cvv, setCvv] = useState("");
  const [saveCard, setSaveCard] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [cashbackAmount, setCashbackAmount] = useState(0);

  const formatCardNumber = (text: string) => {
    const cleaned = text.replace(/\s/g, "");
    const formatted = cleaned.match(/.{1,4}/g)?.join(" ") || cleaned;
    return formatted.substring(0, 19);
  };

  const formatMonthYear = (text: string) => {
    const cleaned = text.replace(/\D/g, "");
    if (cleaned.length >= 2) {
      return `${cleaned.substring(0, 2)}/${cleaned.substring(2, 4)}`;
    }
    return cleaned;
  };

  const handleCardNumberChange = (text: string) => {
    const formatted = formatCardNumber(text);
    setCardNumber(formatted);
  };

  const handleMonthYearChange = (text: string) => {
    const formatted = formatMonthYear(text);
    setMonthYear(formatted);
  };

  const handleAmountChange = (text: string) => {
    // Only allow numbers and a single decimal point
    const cleaned = text.replace(/[^0-9.]/g, "");
    const parts = cleaned.split(".");
    if (parts.length > 2) return; // prevent multiple dots
    setAmount(cleaned);
  };

  const validateInputs = () => {
    if (!amount || parseFloat(amount) <= 0) {
      alert("Please enter a valid amount");
      return false;
    }
    if (!cardNumber || cardNumber.replace(/\s/g, "").length !== 16) {
      alert("Please enter a valid 16-digit card number");
      return false;
    }
    if (!cardHolder) {
      alert("Please enter card holder name");
      return false;
    }
    if (!monthYear || monthYear.length !== 5) {
      alert("Please enter valid expiry date (MM/YY)");
      return false;
    }
    if (!cvv || cvv.length < 3) {
      alert("Please enter valid CVV");
      return false;
    }
    return true;
  };

  const handleFundWallet = async () => {
    if (!validateInputs()) return;

    setLoading(true);
    try {
      // Replace with your actual payment API
      // const response = await fetch('YOUR_API_URL/wallet/fund', {
      //   method: 'POST',
      //   headers: {
      //     'Content-Type': 'application/json',
      //     'Authorization': `Bearer ${yourAuthToken}`,
      //   },
      //   body: JSON.stringify({
      //     amount: parseFloat(amount),
      //     cardNumber: cardNumber.replace(/\s/g, ''),
      //     cardHolder,
      //     expiryDate: monthYear,
      //     cvv,
      //     saveCard,
      //   }),
      // });
      // const data = await response.json();

      // Simulate API call and calculate cashback (e.g., 5%)
      await new Promise((resolve) => setTimeout(resolve, 2000));
      const calculatedCashback = parseFloat(amount) * 0.05;
      setCashbackAmount(calculatedCashback);

      setShowSuccessModal(true);
    } catch (error) {
      console.error("Fund wallet error:", error);
      alert("Payment failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleSuccessClose = () => {
    setShowSuccessModal(false);
    // Navigate back to wallet and refresh
    router.push("/screens/wallet-screen");
  };

  const inputStyle = {
    borderColor: dark ? "#374151" : "#d1d5db",
    backgroundColor: dark ? "#1f2937" : "#ffffff",
    color: dark ? "#ffffff" : "#000000",
  };
 
  const labelStyle = {
    color: dark ? "#d1d5db" : "#374151",
  };

  return (
    <View style={{ flex: 1, backgroundColor: dark ? "#111827" : "#ffffff" }}>
      {/* Header */}
      <View 
        style={{
            borderBottomColor: dark ? "#374151" : "#f3f4f6",
            borderBottomWidth: 1,
            backgroundColor: dark ? "#111827" : "#ffffff",
          }}
        className="flex-row items-center justify-between px-6 pt-12 pb-4"
      >
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={dark ? "#ffffff" : "#000000"} />
        </TouchableOpacity>
        <Text 
          className="text-lg font-semibold" 
          style={{ color: dark ? "#ffffff" : "#000000" }}
        >
          Fund with Card
        </Text>
        <View style={{ width: 24 }} />
      </View>

      <View className="flex-1 px-6 py-6">
        {/* Amount Display */}
        <View
          style={{
            borderWidth: 2,
            borderColor: dark ? "#374151" : "#d1d5db",
            borderRadius: 16,
            paddingVertical: 16,
            paddingHorizontal: 24,
            alignItems: "center",
            marginBottom: 24,
          }}
        >
          <View className="flex-row items-center">
            <Text className="text-3xl font-bold text-green-500">₦</Text>
            <TextInput
              value={amount}
              onChangeText={handleAmountChange}
              keyboardType="decimal-pad"
              style={{
                fontSize: 30,
                fontWeight: "bold",
                color: "#22c55e",
                minWidth: 80,
                textAlign: "center",
              }}
              placeholderTextColor="#86efac"
              placeholder="0.00"
            />
          </View>
          <Text
            className="text-xs mt-2"
            style={{ color: dark ? "#9ca3af" : "#6b7280" }}
          >
            Only Mastercard and Visa cards are allowed
          </Text>
        </View>

        {/* Card Number */}
        <View className="mb-4">
          <Text className="text-sm font-medium mb-2" style={labelStyle}>
            Card Number
          </Text>
          <View
            style={{
                ...inputStyle,
                borderWidth: 1,
                borderRadius: 12,
                paddingHorizontal: 16,
                paddingVertical: 12,
                flexDirection: "row",
                alignItems: "center",
            }}
          >
            <TextInput
              style={{ flex: 1, fontSize: 16, color: dark ? "#ffffff" : "#000000" }}
              placeholder="0000 0000 0000 0000"
              placeholderTextColor={dark ? "#6b7280" : "#9ca3af"}
              value={cardNumber}
              onChangeText={handleCardNumberChange}
              keyboardType="number-pad"
              maxLength={19}
            />
            {/* Mastercard Icon */}
            <View className="flex-row">
              <View className="w-6 h-6 rounded-full bg-red-500 opacity-80" />
              <View
                className="w-6 h-6 rounded-full bg-orange-400 opacity-80"
                style={{ marginLeft: -8 }}
              />
            </View>
          </View>
        </View>

        {/* Name on Card */}
        <View className="mb-4">
          <Text className="text-sm font-medium text-gray-700 mb-2" style={labelStyle}>
            Name on Card
          </Text>
          <TextInput
            style={{
              ...inputStyle,
              borderWidth: 1,
              borderRadius: 12,
              paddingHorizontal: 16,
              paddingVertical: 12,
              fontSize: 16,
            }}
            placeholder="ABRAHAM ABDUL OSAS"
            placeholderTextColor={dark ? "#6b7280" : "#9ca3af"}
            value={cardHolder}
            onChangeText={setCardHolder}
            autoCapitalize="characters"
          />
        </View>

        {/* Month/Year and CVV */}
        <View className="flex-row space-x-3 mb-4">
          <View className="flex-1">
            <Text className="text-sm font-medium text-gray-700 mb-2">
              Month/Year
            </Text>
            <TextInput
              style={{
                ...inputStyle,
                borderWidth: 1,
                borderRadius: 12,
                paddingHorizontal: 16,
                paddingVertical: 12,
                fontSize: 16,
              }}
              placeholder="01/25"
              placeholderTextColor={dark ? "#6b7280" : "#9ca3af"}
              value={monthYear}
              onChangeText={handleMonthYearChange}
              keyboardType="number-pad"
              maxLength={5}
            />
          </View>
          <View className="flex-1">
            <Text className="text-sm font-medium text-gray-700 mb-2" style={labelStyle}>
              CVV
            </Text>
            <TextInput
              style={{
                ...inputStyle,
                borderWidth: 1,
                borderRadius: 12,
                paddingHorizontal: 16,
                paddingVertical: 12,
                fontSize: 16,
              }}
              placeholder="***"
              placeholderTextColor={dark ? "#6b7280" : "#9ca3af"}
              value={cvv}
              onChangeText={setCvv}
              keyboardType="number-pad"
              maxLength={4}
              secureTextEntry
            />
          </View>
        </View>

        {/* Save Card Details */}
        <View className="flex-row items-center mb-6">
          <Switch
            value={saveCard}
            onValueChange={setSaveCard}
            trackColor={{ false: "#d1d5db", true: "#22c55e" }}
            thumbColor="#fff"
          />
          <Text 
            className="text-sm ml-2"
            style={{ color: dark ? "#d1d5db" : "#000000" }}
          >
            Save Card Details
          </Text>
        </View>

        {/* Fund Wallet Button */}
        <TouchableOpacity
          className="bg-green-500 rounded-full py-4 items-center"
          onPress={handleFundWallet}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text className="text-white font-semibold text-base">
              Fund Wallet
            </Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Success Modal */}
      <Modal
        visible={showSuccessModal}
        transparent={true}
        animationType="fade"
        onRequestClose={handleSuccessClose}
      >
        <View className="flex-1 bg-black/50 items-center justify-center px-6">
          <View 
            className="bg-white rounded-2xl p-6 w-full items-center"
            style={{ backgroundColor: dark ? "#1f2937" : "#ffffff" }}
          >
            <Text 
              className="text-lg font-bold mb-2 text-center"
              style={{ color: dark ? "#ffffff" : "#000000" }}
            >
              Wallet funded successfully!
            </Text>
            {cashbackAmount > 0 && (
              <Text 
                className="text-sm text-gray-600 mb-6 text-center"
                style={{ color: dark ? "#9ca3af" : "#4b5563" }}
              >
                You have received ₦{cashbackAmount.toFixed(2)} cashback for
                funding your wallet
              </Text>
            )}
            <TouchableOpacity
              className="bg-green-500 rounded-full py-3 px-6 flex-row items-center"
              onPress={handleSuccessClose}
            >
              <Text className="text-white font-semibold mr-2">
                Check balance
              </Text>
              <Ionicons name="arrow-forward" size={16} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

//// cardId and setamount were declared but were never used. please that portion of the screen with 7,000 should be editable. I have told you to stop giving me static codes, I am building this application for real world usage
