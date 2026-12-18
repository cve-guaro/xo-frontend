import React, { useEffect } from "react";
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  Pressable,
  StyleSheet,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useReducedMotion } from "../../lib/motion/useReducedMotion";
import { colors } from "../../theme/tokens";

export interface MobileStakeModalProps {
  visible: boolean;
  onClose: () => void;
  isEN: boolean;
  spinError: string | null;
  balance: number;
  mobileStakeInput: string;
  setMobileStakeInput: React.Dispatch<React.SetStateAction<string>>;
  onConfirm: (stake: number) => void;
}

export const MobileStakeModal: React.FC<MobileStakeModalProps> = ({
  visible,
  onClose,
  isEN,
  spinError,
  balance,
  mobileStakeInput,
  setMobileStakeInput,
  onConfirm,
}) => {
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined" || !visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [visible, onClose]);

  return (
    <Modal visible={visible} transparent animationType={reducedMotion ? "none" : "slide"} onRequestClose={onClose}>
      <View style={{
        flex: 1,
        justifyContent: "flex-end",
        backgroundColor: "rgba(6, 9, 22, 0.75)"
      }}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel={isEN ? "Close modal" : "ዝጋ"} />
        <View style={{
          backgroundColor: "#0d0e1a",
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          borderWidth: 1,
          borderColor: "#1e2340",
          padding: 24,
          paddingBottom: Platform.OS === "ios" ? 40 : 24,
        }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
            <Text style={{ flex: 1, marginRight: 8, color: colors.text, fontSize: 18, fontWeight: "900", letterSpacing: 0.3, fontFamily: "Inter, sans-serif" }}>
              {isEN ? "Choose your wager" : "የውርርድ መጠን ይምረጡ"}
            </Text>
            <TouchableOpacity
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={isEN ? "Close stake selector" : "ዝጋ"}
              style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" }}
            >
              <Ionicons name="close" size={24} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          {spinError && (
            <Text style={{ color: colors.danger, fontSize: 13, fontWeight: "700", textAlign: "center", marginBottom: 12 }}>
              {spinError}
            </Text>
          )}

          {/* Current Balance */}
          <View style={{ flexDirection: "row", justifyContent: "space-between", flexWrap: "wrap", gap: 6, marginBottom: 16 }}>
            <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: "700", fontFamily: "Inter, sans-serif" }}>
              {isEN ? "Available balance:" : "ያለዎት ቀሪ ሂሳብ:"}
            </Text>
            <Text style={{ color: colors.primarySoft, fontSize: 13, fontWeight: "900", fontFamily: "Inter, sans-serif" }}>
              ETB {balance.toLocaleString()}
            </Text>
          </View>

          {/* Stepper +/- */}
          <View style={{
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: "#141829",
            borderRadius: 12,
            padding: 4,
            marginBottom: 16,
            borderWidth: 1,
            borderColor: "#1e2340"
          }}>
            <TouchableOpacity
              onPress={() => setMobileStakeInput(prev => String(Math.max(10, Number(prev) - 10)))}
              accessibilityRole="button"
              accessibilityLabel={isEN ? "Decrease wager by 10 ETB" : "ውርርድ በ10 ብር ቀንስ"}
              style={{ width: 44, height: 44, backgroundColor: "#1e2340", borderRadius: 10, alignItems: "center", justifyContent: "center" }}
            >
              <Ionicons name="remove" size={20} color="#fff" />
            </TouchableOpacity>

            <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ color: "#fff", fontSize: 18, fontWeight: "900", fontFamily: "Inter, sans-serif" }}>
                {mobileStakeInput} ETB
              </Text>
            </View>

            <TouchableOpacity
              onPress={() => setMobileStakeInput(prev => String(Number(prev) + 10))}
              accessibilityRole="button"
              accessibilityLabel={isEN ? "Increase wager by 10 ETB" : "ውርርድ በ10 ብር ጨምር"}
              style={{ width: 44, height: 44, backgroundColor: "#1e2340", borderRadius: 10, alignItems: "center", justifyContent: "center" }}
            >
              <Ionicons name="add" size={20} color="#fff" />
            </TouchableOpacity>
          </View>

          {/* Presets */}
          <View style={{ flexDirection: "row", gap: 8, marginBottom: 20 }}>
            {[10, 50, 100, 500].map(val => {
              const selected = mobileStakeInput === String(val);
              return (
                <TouchableOpacity
                  key={val}
                  onPress={() => setMobileStakeInput(String(val))}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${val} ETB`}
                  style={{
                    flex: 1,
                    minHeight: 44,
                    paddingVertical: 10,
                    backgroundColor: "#141829",
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: selected ? colors.primarySoft : "#1e2340",
                    alignItems: "center",
                    justifyContent: "center"
                  }}
                >
                  <Text style={{ color: selected ? colors.primarySoft : colors.textMuted, fontSize: 12, fontWeight: "800", fontFamily: "Inter, sans-serif" }}>
                    {val}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Confirm button */}
          <TouchableOpacity
            onPress={() => onConfirm(Number(mobileStakeInput))}
            accessibilityRole="button"
            accessibilityLabel={isEN ? "Confirm and join" : "አረጋግጥ እና ጀምር"}
            style={{
              backgroundColor: colors.primarySoft,
              borderRadius: 14,
              minHeight: 48,
              paddingVertical: 14,
              alignItems: "center",
              justifyContent: "center"
            }}
          >
            <Text style={{ color: "#0d0e1a", fontSize: 14, fontWeight: "900", letterSpacing: 0.5, fontFamily: "Inter, sans-serif" }}>
              {isEN ? "Confirm & Join" : "አረጋግጥ እና ጀምር"}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};
