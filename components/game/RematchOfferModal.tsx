import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  Animated,
  StyleSheet,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { XoBattleIcon } from "../gameplay/GameQuickIcons";
import { WebPressable } from "../WebPressable";
import { haptics } from "../../lib/haptcs";
import { useAuth } from "../../context/authContext";
import { useReducedMotion } from "../../lib/motion";

export interface RematchOfferModalProps {
  visible: boolean;
  fromName?: string;
  amount?: number;
  onAccept: () => void;
  onDecline: () => void;
}

export const RematchOfferModal: React.FC<RematchOfferModalProps> = ({
  visible,
  fromName,
  amount,
  onAccept,
  onDecline,
}) => {
  const { language } = useAuth();
  const isAM = language === "am";
  const reducedMotion = useReducedMotion();
  const [countdown, setCountdown] = useState(10);
  const slideAnim = useRef(new Animated.Value(-120)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const onDeclineRef = useRef(onDecline);
  onDeclineRef.current = onDecline;

  useEffect(() => {
    if (!visible) {
      slideAnim.setValue(-120);
      opacityAnim.setValue(0);
      setCountdown(10);
      return;
    }
    if (reducedMotion) {
      slideAnim.setValue(0);
      opacityAnim.setValue(1);
    } else {
      // Slide in from top
      Animated.parallel([
        Animated.spring(slideAnim, { toValue: 0, speed: 14, bounciness: 8, useNativeDriver: Platform.OS !== "web" }),
        Animated.timing(opacityAnim, { toValue: 1, duration: 200, useNativeDriver: Platform.OS !== "web" }),
      ]).start();
    }

    // 10s countdown
    let remaining = 10;
    setCountdown(remaining);
    const timer = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearInterval(timer);
        setCountdown(0);
        onDeclineRef.current();
      } else {
        setCountdown(remaining);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [visible, reducedMotion, slideAnim, opacityAnim]);

  if (!visible) return null;

  const isUrgent = countdown <= 3;
  const accentColor = isUrgent ? "#ef4444" : "#00DAF3";

  return (
    <View style={styles.overlay}>
      <Animated.View
        style={[
          styles.container,
          {
            transform: [{ translateY: slideAnim }],
            opacity: opacityAnim,
          },
        ]}
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <View style={styles.iconBox}>
            <XoBattleIcon size={22} active />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.titleText} numberOfLines={2}>
              {isAM
                ? `${fromName || "ተጋጣሚ"} እንደገና መጫወት ይፈልጋል`
                : `${fromName || "Opponent"} wants a rematch`}
            </Text>
            <Text style={styles.subtitleText}>
              {isAM ? "ተመሳሳይ ውርርድ: " : "Same stake: "}
              <Text style={styles.amountText}>ETB {Number(amount || 0).toLocaleString()}</Text>
            </Text>
          </View>

          {/* Countdown Ring */}
          <View
            style={[
              styles.timerRing,
              {
                borderColor: accentColor,
                backgroundColor: isUrgent ? "rgba(239, 68, 68, 0.15)" : "rgba(0, 218, 243, 0.12)",
              },
            ]}
          >
            <Text style={[styles.timerText, { color: accentColor }]}>
              {countdown}
            </Text>
          </View>
        </View>

        {/* Action buttons with consistent DESIGN.md styling & haptics */}
        <View style={styles.buttonRow}>
          <WebPressable
            onPress={() => {
              haptics.impact();
              onDecline();
            }}
            activeScale={0.96}
            accessibilityRole="button"
            accessibilityLabel={isAM ? "አትቀበል" : "Decline rematch"}
            style={styles.declineBtn}
          >
            <Text style={styles.declineText}>{isAM ? "አትቀበል" : "Decline"}</Text>
          </WebPressable>

          <WebPressable
            onPress={() => {
              haptics.impact();
              onAccept();
            }}
            activeScale={0.96}
            accessibilityRole="button"
            accessibilityLabel={isAM ? "እንጫወት" : "Accept rematch"}
            style={styles.acceptBtn}
          >
            <Ionicons name="flash" size={17} color="#080c18" />
            <Text style={styles.acceptText}>{isAM ? "እንጫወት" : "Accept rematch"}</Text>
          </WebPressable>
        </View>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 99999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(3, 7, 18, 0.72)",
  },
  container: {
    width: "92%",
    maxWidth: 420,
    backgroundColor: "#101624",
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.16)",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    gap: 12,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#161E31",
    alignItems: "center",
    justifyContent: "center",
  },
  titleText: {
    color: "#F8FAFC",
    fontSize: 15.5,
    fontWeight: "700",
    fontFamily: "Inter, sans-serif",
  },
  subtitleText: {
    color: "#94A3B8",
    fontSize: 13,
    fontWeight: "500",
    marginTop: 2,
  },
  amountText: {
    color: "#F8FAFC",
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  timerRing: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#161E31",
  },
  timerText: {
    fontSize: 15,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  buttonRow: {
    flexDirection: "row",
    gap: 10,
  },
  declineBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#1E293B",
    alignItems: "center",
    justifyContent: "center",
  },
  declineText: {
    color: "#F8FAFC",
    fontWeight: "600",
    fontSize: 14,
  },
  acceptBtn: {
    flex: 1.2,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#00D2FF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  acceptText: {
    color: "#04131A",
    fontWeight: "700",
    fontSize: 14,
    fontFamily: "Inter, sans-serif",
  },
});

export default RematchOfferModal;
