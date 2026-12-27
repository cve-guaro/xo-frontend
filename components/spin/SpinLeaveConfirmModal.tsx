import React from "react";
import { View, Text, Modal, TouchableOpacity, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";

interface SpinLeaveConfirmModalProps {
  visible: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  language?: string;
}

export const SpinLeaveConfirmModal: React.FC<SpinLeaveConfirmModalProps> = ({
  visible,
  onCancel,
  onConfirm,
  language = "en",
}) => {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={{ flex: 1, backgroundColor: "rgba(3, 7, 18, 0.76)", justifyContent: "center", alignItems: "center", padding: 20 }}>
        <Pressable style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} onPress={onCancel} />
        <View
          style={{
            width: "100%",
            maxWidth: 380,
            backgroundColor: "#101624",
            borderRadius: 18,
            borderWidth: 1,
            borderColor: "rgba(148, 163, 184, 0.16)",
            padding: 20,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 18 }}>
            <View
              style={{
                width: 42,
                height: 42,
                borderRadius: 12,
                backgroundColor: "#161E31",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <Ionicons name="log-out-outline" size={20} color="#F87171" />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ color: "#F8FAFC", fontSize: 16, fontWeight: "700" }}>
                {language === "am" ? "ከክፍሉ መውጣት ይፈልጋሉ?" : "Leave room?"}
              </Text>
              <Text style={{ color: "#94A3B8", fontSize: 12.5, fontWeight: "500", lineHeight: 17, marginTop: 2 }}>
                {language === "am"
                  ? "ውርርድዎን አጥተው ከስፒን ክፍሉ ይወጣሉ።"
                  : "Leaving now forfeits your stake in this round."}
              </Text>
            </View>
          </View>

          <View style={{ flexDirection: "row", gap: 10, width: "100%" }}>
            <TouchableOpacity
              onPress={onCancel}
              accessibilityRole="button"
              accessibilityLabel={language === "am" ? "ቆይ" : "Stay in room"}
              style={{
                flex: 1,
                height: 44,
                borderRadius: 12,
                backgroundColor: "#1E293B",
                alignItems: "center",
                justifyContent: "center",
              }}
              activeOpacity={0.85}
            >
              <Text style={{ color: "#F8FAFC", fontSize: 14, fontWeight: "600" }}>
                {language === "am" ? "ይቅር" : "Stay"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={onConfirm}
              accessibilityRole="button"
              accessibilityLabel={language === "am" ? "ከክፍሉ ውጣ" : "Leave room"}
              style={{
                flex: 1,
                height: 44,
                borderRadius: 12,
                backgroundColor: "#E11D48",
                alignItems: "center",
                justifyContent: "center",
              }}
              activeOpacity={0.85}
            >
              <Text style={{ color: "#FFFFFF", fontSize: 14, fontWeight: "700" }}>
                {language === "am" ? "ውጣ" : "Leave room"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

export default SpinLeaveConfirmModal;
