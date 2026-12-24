// components/game/RpsBetSelectModal.tsx
// XO RoomSheet-style smooth bottom sheet on mobile + centered modal on desktop for Rock Paper Scissors.
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
  Pressable,
  Platform,
  Animated,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { RpsBattleIcon } from "../gameplay/GameQuickIcons";
import { haptics } from "../../lib/haptcs";
import { playTickSound } from "../../lib/pinTickAudio";
import { BET_TIERS } from "../../lib/rps/rpsEngine";
import { useSmoothModalSheet } from "../ui/useSmoothModalSheet";

type RpsBetSelectModalProps = {
  visible: boolean;
  onClose: () => void;
  onConfirm: (amount: number) => void;
  onOpenFriendMatch?: (stake?: any) => void;
  disabled?: boolean;
  userBalance?: number;
  language?: string;
  defaultAmount?: number;
};

export default function RpsBetSelectModal({
  visible,
  onClose,
  onConfirm,
  disabled = false,
  userBalance = 0,
  language = "en",
  defaultAmount = 10,
}: RpsBetSelectModalProps) {
  const [selectedAmount, setSelectedAmount] = useState<number>(defaultAmount);
  const isAmharic = language === "am";
  const { rendered, isDesktop, backdropOpacity, sheetTranslateY, modalScale } =
    useSmoothModalSheet(visible);

  useEffect(() => {
    if (visible) {
      setSelectedAmount(defaultAmount);
    }
  }, [visible, defaultAmount]);

  useEffect(() => {
    if (!visible || Platform.OS !== "web" || typeof window === "undefined") return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [visible, onClose]);

  const handleSelectPreset = (amount: number) => {
    if (disabled) return;
    try {
      playTickSound();
    } catch {}
    haptics.tap();
    setSelectedAmount(amount);
  };

  const isAffordable = userBalance >= selectedAmount && selectedAmount >= 10;
  const canStart = isAffordable && !disabled;
  const estimatedPrize = Math.floor(selectedAmount * 2 * 0.9);

  const handleConfirm = () => {
    if (!canStart) return;
    haptics.impact();
    onConfirm(selectedAmount);
  };

  if (!rendered) return null;

  return (
    <Modal
      visible={rendered}
      transparent
      animationType="none"
      onRequestClose={onClose}
    >
      <View
        style={[
          s.rootWrap,
          isDesktop ? { justifyContent: "center", paddingHorizontal: 16 } : { justifyContent: "flex-end" },
        ]}
        pointerEvents={visible ? "auto" : "none"}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose}>
          <Animated.View style={[s.backdrop, { opacity: backdropOpacity }]} />
        </Pressable>

        <Animated.View
          style={[
            isDesktop ? s.desktopCard : s.mobileSheet,
            {
              opacity: isDesktop ? backdropOpacity : 1,
              transform: isDesktop ? [{ scale: modalScale }] : [{ translateY: sheetTranslateY }],
            },
          ]}
        >
          {/* Top Handle Bar matching XO RoomSheet */}
          <View style={s.handleWrap}>
            <View style={s.topAccentBar} />
          </View>

          {/* Header */}
          <View style={s.headerRow}>
            <View style={s.headerTitleGroup}>
              <View style={s.iconBadge}>
                <RpsBattleIcon size={22} active />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={s.modalTitle}>
                  {isAmharic ? "ድንጋይ ወረቀት መቀስ" : "Choose your stake"}
                </Text>
                <Text style={s.modalSubtitle}>
                  {isAmharic ? "የውርርድ መጠን ይምረጡ • ከ3 ምርጥ" : "RPS Battle • Best of 3"}
                </Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={s.closeBtn}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel={isAmharic ? "ዝጋ" : "Close"}
            >
              <Ionicons name="close" size={20} color="#94A3B8" />
            </TouchableOpacity>
          </View>

          {/* 2x2 Stake Cards Grid (Matching XO RoomSheet) */}
          <View
            style={s.presetsGrid}
            accessibilityRole="radiogroup"
            aria-label={isAmharic ? "የውርርድ መጠን አማራጮች" : "Stake preset options"}
          >
            {[0, 2].map((startIdx) => (
              <View key={startIdx} style={{ flexDirection: "row", gap: 10 }}>
                {BET_TIERS.slice(startIdx, startIdx + 2).map((preset) => {
                  const isSelected = selectedAmount === preset;
                  const lowBal = userBalance < preset;
                  return (
                    <TouchableOpacity
                      key={preset}
                      onPress={() => handleSelectPreset(preset)}
                      activeOpacity={0.84}
                      accessibilityRole="radio"
                      accessibilityLabel={`${preset} ETB`}
                      accessibilityState={{ checked: isSelected }}
                      style={[
                        s.stakeCard,
                        isSelected && s.stakeCardSelected,
                        lowBal && { opacity: 0.48 },
                      ]}
                    >
                      <View style={{ flexDirection: "row", alignItems: "baseline", gap: 4 }}>
                        <Text style={[s.stakeAmountText, isSelected && s.stakeAmountTextSelected]}>
                          {preset}
                        </Text>
                        <Text style={[s.stakeUnitText, isSelected && s.stakeUnitTextSelected]}>
                          ETB
                        </Text>
                      </View>
                      <Text style={s.stakeWinText}>
                        {isAmharic
                          ? `ሽልማት ${Math.floor(preset * 2 * 0.9)} ብር`
                          : `Win ${Math.floor(preset * 2 * 0.9)} ETB`}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}
          </View>

          {/* Wallet Balance & Prize Summary */}
          <View style={s.balanceBar}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Ionicons name="wallet-outline" size={15} color="#94A3B8" />
              <Text style={s.balanceLabel}>
                {isAmharic ? "ያለዎት ቀሪ ሂሳብ:" : "Wallet balance:"}
              </Text>
            </View>
            <Text style={[s.balanceValue, !isAffordable && { color: "#F87171" }]}>
              {userBalance.toLocaleString()} ETB
            </Text>
          </View>

          {/* Primary Action Button */}
          <TouchableOpacity
            onPress={handleConfirm}
            style={[s.confirmBtn, !canStart ? s.confirmBtnDisabled : s.confirmBtnActive]}
            activeOpacity={0.88}
            disabled={!canStart}
            accessibilityRole="button"
            accessibilityState={{ disabled: !canStart }}
            accessibilityLabel={
              disabled
                ? "Account restricted"
                : isAffordable
                ? `Find opponent · ${selectedAmount} ETB`
                : "Insufficient balance"
            }
          >
            <Text style={[s.confirmText, !canStart && { color: "#64748B" }]}>
              {disabled
                ? isAmharic
                  ? "መለያው ታግዷል"
                  : "Account restricted"
                : !isAffordable
                ? isAmharic
                  ? "ቀሪ ሂሳብ አነስተኛ ነው"
                  : "Insufficient balance"
                : isAmharic
                ? `ተጋጣሚ ፈልግ · ${selectedAmount} ብር (${estimatedPrize} ብር ሽልማት)`
                : `Find opponent · ${selectedAmount} ETB`}
            </Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  rootWrap: {
    flex: 1,
    alignItems: "center",
    zIndex: 999999,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(5, 8, 18, 0.80)",
  },
  mobileSheet: {
    width: "100%",
    maxWidth: 520,
    backgroundColor: "#111726",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderColor: "#232C3F",
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: Platform.OS === "ios" ? 40 : 28,
  },
  desktopCard: {
    width: "100%",
    maxWidth: 440,
    backgroundColor: "#111726",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#232C3F",
    padding: 22,
  },
  handleWrap: {
    alignItems: "center",
    marginBottom: 12,
  },
  topAccentBar: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(255, 255, 255, 0.16)",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  headerTitleGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
    minWidth: 0,
    marginRight: 8,
  },
  iconBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "rgba(0, 218, 243, 0.14)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(0, 218, 243, 0.42)",
  },
  modalTitle: {
    color: "#F1F5F9",
    fontSize: 18,
    fontWeight: "800",
  },
  modalSubtitle: {
    color: "#94A3B8",
    fontSize: 12,
    fontWeight: "500",
    marginTop: 2,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    alignItems: "center",
    justifyContent: "center",
  },
  presetsGrid: {
    gap: 10,
    marginBottom: 16,
  },
  stakeCard: {
    flex: 1,
    minHeight: 74,
    backgroundColor: "#161C28",
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "#232C3F",
    paddingVertical: 14,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  stakeCardSelected: {
    backgroundColor: "rgba(0, 218, 243, 0.14)",
    borderColor: "#00DAF3",
    borderWidth: 2,
  },
  stakeAmountText: {
    color: "#F1F5F9",
    fontSize: 22,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  stakeAmountTextSelected: {
    color: "#FFFFFF",
  },
  stakeUnitText: {
    color: "#94A3B8",
    fontSize: 12,
    fontWeight: "700",
  },
  stakeUnitTextSelected: {
    color: "#7DD3FC",
  },
  stakeWinText: {
    color: "#94A3B8",
    fontSize: 11,
    fontWeight: "600",
    marginTop: 4,
  },
  balanceBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#161C28",
    borderWidth: 1,
    borderColor: "#232C3F",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 16,
  },
  balanceLabel: {
    color: "#94A3B8",
    fontSize: 12,
    fontWeight: "600",
  },
  balanceValue: {
    color: "#F1F5F9",
    fontSize: 14,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  confirmBtn: {
    minHeight: 50,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmBtnActive: {
    backgroundColor: "#00DAF3",
  },
  confirmBtnDisabled: {
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.12)",
  },
  confirmText: {
    color: "#04131A",
    fontSize: 14,
    fontWeight: "800",
  },
});
