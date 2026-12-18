// components/game/LobbyHeader.tsx
// Mobile Home header: Left balance pill (+ deposit action); Right Bonus Collector, Notifications bell, and Profile avatar.
import React, { memo } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Animated,
  StyleSheet,
} from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { Notification01 } from "../animate-ui/icons/hugeicons/notification-01";
import Avatar from "../ui/Avatar";
import { haptics } from "../../lib/haptcs";
import { playTickSound } from "../../lib/pinTickAudio";
import { useReducedMotion } from "../../lib/motion/useReducedMotion";

interface LobbyHeaderProps {
  fadeAnim: Animated.Value;
  slideAnim: Animated.Value;
  user: any;
  isEN: boolean;
  isPwaInstalled?: boolean;
  appPulseAnim?: Animated.Value;
  deferredPrompt?: any;
  handleAppDownload?: () => void;
  handleLanguageToggle?: () => void;
  setNotificationsVisible?: (visible: boolean) => void;
  unreadCount: number;
  balance: number;
  handleRefreshProfile?: () => void;
  goReplace: (path: string) => void;
  compactBalance?: boolean;
  onOpenDeposit?: () => void;
  onOpenBonus?: () => void;
  isBonusClaimed?: boolean;
}

export const LobbyHeader = memo(function LobbyHeader({
  fadeAnim,
  slideAnim,
  user,
  isEN,
  setNotificationsVisible,
  unreadCount,
  balance,
  goReplace,
  onOpenDeposit,
  onOpenBonus,
  isBonusClaimed = false,
}: LobbyHeaderProps) {
  const wholeBalance = Math.floor(Number(balance) || 0).toLocaleString();
  const reducedMotion = useReducedMotion();
  const onlineNow = Boolean(user);

  const handleOpenWallet = () => {
    haptics.tap();
    playTickSound();
    goReplace("/(authed)/home/transactions");
  };

  const handleDepositPress = () => {
    haptics.tap();
    playTickSound();
    if (onOpenDeposit) {
      onOpenDeposit();
    } else {
      goReplace("/(authed)/home/transactions");
    }
  };

  const handleBonusPress = () => {
    haptics.tap();
    playTickSound();
    if (onOpenBonus) {
      onOpenBonus();
    } else {
      goReplace("/(authed)/home/bonuses");
    }
  };

  const handleProfilePress = () => {
    haptics.tap();
    playTickSound();
    goReplace("/(authed)/home/account");
  };

  return (
    <Animated.View
      style={[
        styles.headerContainer,
        { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
      ]}
    >
      <View style={styles.headerTop}>
        {/* Left: Balance Pill + Quick Deposit CTA */}
        <View style={styles.balancePillWrap}>
          <TouchableOpacity
            onPress={handleOpenWallet}
            activeOpacity={0.82}
            hitSlop={{ top: 8, bottom: 8, left: 6, right: 4 }}
            accessibilityRole="button"
            accessibilityLabel={
              isEN
                ? `Balance ${wholeBalance} ETB, open wallet`
                : `ቀሪ ሂሳብ ${wholeBalance} ብር፣ ቦርሳ ክፈት`
            }
            style={styles.balanceAmountBtn}
          >
            <Text style={styles.balancePillText} numberOfLines={1}>
              {wholeBalance} ETB
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleDepositPress}
            activeOpacity={0.85}
            hitSlop={{ top: 8, bottom: 8, left: 4, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel={isEN ? "Deposit ETB" : "ገንዘብ አስገባ"}
            style={styles.depositPlusBtn}
          >
            <MaterialIcons name="add" size={17} color="#04131A" />
          </TouchableOpacity>
        </View>

        {/* Right: Bonus Collector icon, Notifications bell, Profile avatar */}
        <View style={styles.rightCluster}>
          <TouchableOpacity
            onPress={handleBonusPress}
            activeOpacity={0.82}
            hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
            accessibilityRole="button"
            accessibilityLabel={
              isBonusClaimed
                ? isEN
                  ? "Bonuses and rewards, welcome bonus claimed"
                  : "ቦነስ እና ሽልማቶች፣ የመጀመሪያ ቦነስ ተወስዷል"
                : isEN
                ? "Open bonus collector"
                : "የቦነስ ገጽ ክፈት"
            }
            style={styles.iconCircleBtn}
          >
            <MaterialIcons name="redeem" size={19} color="#E2E8F0" />
            {!isBonusClaimed && <View style={styles.bonusDot} />}
          </TouchableOpacity>

          <View
            style={styles.iconCircleBtn}
            accessibilityLabel={isEN ? "Notifications" : "ማሳወቂያዎች"}
          >
            <Notification01
              size={19}
              color="#E2E8F0"
              animateOnHover={!reducedMotion}
              unreadCount={unreadCount}
              style={{ width: 44, height: 44 }}
              onPress={() => {
                if (setNotificationsVisible) setNotificationsVisible(true);
                else goReplace("/(authed)/notifications");
              }}
            />
          </View>

          <TouchableOpacity
            onPress={handleProfilePress}
            activeOpacity={0.82}
            hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
            accessibilityRole="button"
            accessibilityLabel={isEN ? "Open profile" : "መገለጫ ክፈት"}
            style={styles.avatarCircleBtn}
          >
            <Avatar
              uri={(user as any)?.avatar}
              name={(user as any)?.display_name || user?.username}
              size={36}
              showOnlineDot={onlineNow}
            />
          </TouchableOpacity>
        </View>
      </View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  headerContainer: {
    paddingTop: 6,
    paddingBottom: 10,
    backgroundColor: "#0A0D14",
  },
  headerTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  balancePillWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#161C28",
    borderWidth: 1,
    borderColor: "#232C3F",
    borderRadius: 9999,
    paddingLeft: 14,
    paddingRight: 4,
    paddingVertical: 4,
    minHeight: 38,
    gap: 8,
  },
  balanceAmountBtn: {
    justifyContent: "center",
    minHeight: 28,
  },
  balancePillText: {
    color: "#F1F5F9",
    fontSize: 13,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  depositPlusBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#00D2FF",
    alignItems: "center",
    justifyContent: "center",
  },
  rightCluster: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 0,
  },
  iconCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#161C28",
    borderWidth: 1,
    borderColor: "#232C3F",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  bonusDot: {
    position: "absolute",
    top: 7,
    right: 7,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#10B981",
  },
  avatarCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#1E2636",
    borderWidth: 1,
    borderColor: "#232C3F",
    alignItems: "center",
    justifyContent: "center",
  },
});
