import { Ionicons } from "@expo/vector-icons";
import * as Crypto from "expo-crypto";
import * as Linking from "expo-linking";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useRef, useState } from "react";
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
import AuthService from "../services/axiosApi";

const MIN_NAIRA = 500; // UX hint only: the server enforces the real limits
const QUICK_AMOUNTS = [1000, 2000, 5000, 10000];
const POLL_EVERY_MS = 3000;
const POLL_TRIES = 10;

type Outcome = { status: "success" | "pending" | "failed"; cashback?: number };

// "7000.5" -> 700050 kobo, with no floating-point maths
function toKobo(text: string): number | null {
  const m = /^(\d+)(?:\.(\d{0,2}))?$/.exec(text.trim());
  if (!m) return null;
  return parseInt(m[1], 10) * 100 + parseInt((m[2] ?? "").padEnd(2, "0"), 10);
}

function errorMessage(e: any): string {
  return (
    e?.response?.data?.detail ??
    "Something went wrong. Please check your connection and try again."
  );
}

export default function FundAmountScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const cardId = Array.isArray(params.cardId) ? params.cardId[0] : params.cardId;
  const dark = useColorScheme() === "dark";

  const [amount, setAmount] = useState("");
  const [saveCard, setSaveCard] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  // one key per funding attempt; reused on retry so we never double-charge
  const attemptKey = useRef<string | null>(null);

  const handleAmountChange = (text: string) => {
    const cleaned = text.replace(/[^0-9.]/g, "");
    if (cleaned.split(".").length > 2) return;
    setAmount(cleaned);
    setError(null);
  };

  const waitForOutcome = async (reference: string): Promise<Outcome> => {
    for (let i = 0; i < POLL_TRIES; i++) {
      const { data } = await AuthService.get("/api/wallet/fund/status/", {
        params: { reference },
      });
      if (data.status === "success" || data.status === "failed") return data;
      await new Promise((r) => setTimeout(r, POLL_EVERY_MS));
    }
    return { status: "pending" };
  };

  const handleFundWallet = async () => {
    const kobo = toKobo(amount);
    if (kobo === null || kobo < MIN_NAIRA * 100) {
      setError(`Enter at least ₦${MIN_NAIRA.toLocaleString()}`);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      attemptKey.current ??= Crypto.randomUUID();
      const { data } = await AuthService.post("/api/wallet/fund/", {
        amount_kobo: kobo,
        client_key: attemptKey.current,
        ...(cardId ? { card_id: cardId } : { save_card: saveCard }),
      });

      // New card: the server returns Paystack's hosted page. Saved card: it charges directly.
      if (data.authorization_url) {
        await WebBrowser.openAuthSessionAsync(
          data.authorization_url,
          Linking.createURL("wallet-funded")
        );
      }

      // Never trust the browser result: ask the server, which checks with Paystack.
      const result = await waitForOutcome(data.reference);
      if (result.status !== "pending") attemptKey.current = null;

      if (result.status === "failed") {
        setError("The payment didn't go through. You haven't been charged.");
      } else {
        setOutcome(result);
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setOutcome(null);
    router.replace("/screens/wallet-screen");
  };

  const text = dark ? "#ffffff" : "#000000";
  const muted = dark ? "#9ca3af" : "#6b7280";

  return (
    <View style={{ flex: 1, backgroundColor: dark ? "#111827" : "#ffffff" }}>
      <View
        style={{
          borderBottomColor: dark ? "#374151" : "#f3f4f6",
          borderBottomWidth: 1,
        }}
        className="flex-row items-center justify-between px-6 pt-12 pb-4"
      >
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={text} />
        </TouchableOpacity>
        <Text className="text-lg font-semibold" style={{ color: text }}>
          Fund wallet
        </Text>
        <View style={{ width: 24 }} />
      </View>

      <View className="flex-1 px-6 py-6">
        <View
          style={{
            borderWidth: 2,
            borderColor: error ? "#ef4444" : dark ? "#374151" : "#d1d5db",
            borderRadius: 16,
            paddingVertical: 16,
            paddingHorizontal: 24,
            alignItems: "center",
            marginBottom: 12,
          }}
        >
          <View className="flex-row items-center">
            <Text className="text-3xl font-bold text-green-500">₦</Text>
            <TextInput
              value={amount}
              onChangeText={handleAmountChange}
              keyboardType="decimal-pad"
              placeholder="0.00"
              placeholderTextColor="#86efac"
              style={{
                fontSize: 30,
                fontWeight: "bold",
                color: "#22c55e",
                minWidth: 80,
                textAlign: "center",
              }}
            />
          </View>
        </View>

        {error && (
          <Text className="text-sm mb-3 text-center" style={{ color: "#ef4444" }}>
            {error}
          </Text>
        )}

        <View className="flex-row justify-between mb-6">
          {QUICK_AMOUNTS.map((n) => (
            <TouchableOpacity
              key={n}
              onPress={() => handleAmountChange(String(n))}
              style={{
                borderWidth: 1,
                borderColor: dark ? "#374151" : "#d1d5db",
                borderRadius: 999,
                paddingVertical: 8,
                paddingHorizontal: 12,
              }}
            >
              <Text style={{ color: text }}>₦{n.toLocaleString()}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View className="flex-row items-center mb-6">
          <Ionicons name="lock-closed" size={16} color={muted} />
          <Text className="text-xs ml-2 flex-1" style={{ color: muted }}>
            {cardId
              ? "You'll pay with your saved card."
              : "You'll enter your card details on Paystack's secure page. We never see or store them."}
          </Text>
        </View>

        {!cardId && (
          <View className="flex-row items-center mb-6">
            <Switch
              value={saveCard}
              onValueChange={setSaveCard}
              trackColor={{ false: "#d1d5db", true: "#22c55e" }}
              thumbColor="#fff"
            />
            <Text className="text-sm ml-2" style={{ color: text }}>
              Save this card for next time
            </Text>
          </View>
        )}

        <TouchableOpacity
          className="bg-green-500 rounded-full py-4 items-center"
          onPress={handleFundWallet}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text className="text-white font-semibold text-base">Continue</Text>
          )}
        </TouchableOpacity>
      </View>

      <Modal visible={!!outcome} transparent animationType="fade" onRequestClose={handleClose}>
        <View className="flex-1 bg-black/50 items-center justify-center px-6">
          <View
            className="rounded-2xl p-6 w-full items-center"
            style={{ backgroundColor: dark ? "#1f2937" : "#ffffff" }}
          >
            <Text className="text-lg font-bold mb-2 text-center" style={{ color: text }}>
              {outcome?.status === "success"
                ? "Wallet funded successfully!"
                : "We're confirming your payment"}
            </Text>
            <Text className="text-sm mb-6 text-center" style={{ color: muted }}>
              {outcome?.status === "success"
                ? outcome.cashback
                  ? `You received ₦${outcome.cashback.toLocaleString()} cashback.`
                  : ""
                : "Your balance will update shortly. You don't need to pay again."}
            </Text>
            <TouchableOpacity
              className="bg-green-500 rounded-full py-3 px-6 flex-row items-center"
              onPress={handleClose}
            >
              <Text className="text-white font-semibold mr-2">Check balance</Text>
              <Ionicons name="arrow-forward" size={16} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}