// components/game/RematchTopPopup.tsx — Styled matching Image 5 with XOET Brand Colors
import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View, Platform } from "react-native";
import { useAuth } from "../../context/authContext";
import { playTickSound } from "../../lib/pinTickAudio";
import { haptics } from "../../lib/haptcs";
import { useReducedMotion } from "../../lib/motion";

type Props = {
  visible: boolean;
  fromName?: string;
  amount?: number;
  onAccept: () => void;
  onDecline: () => void;
};

export default function RematchTopPopup({
  visible,
  fromName = "Opponent",
  amount = 0,
  onAccept,
  onDecline,
}: Props) {
  const { t } = useAuth();
  const reducedMotion = useReducedMotion();
  const [rendered, setRendered] = useState(visible);
  const y = useRef(new Animated.Value(-80)).current;
  const op = useRef(new Animated.Value(0)).current;
  const onDeclineRef = useRef(onDecline);
  onDeclineRef.current = onDecline;

  useEffect(() => {
    if (visible) {
      setRendered(true);
      try {
        playTickSound(700);
      } catch {}

      if (reducedMotion) {
        y.setValue(0);
        op.setValue(1);
      } else {
        Animated.parallel([
          Animated.timing(y, { toValue: 0, duration: 220, useNativeDriver: Platform.OS !== 'web', easing: Easing.out(Easing.cubic) }),
          Animated.timing(op, { toValue: 1, duration: 180, useNativeDriver: Platform.OS !== 'web' }),
        ]).start();
      }
    } else if (rendered) {
      if (reducedMotion) {
        setRendered(false);
      } else {
        Animated.parallel([
          Animated.timing(y, { toValue: -80, duration: 180, useNativeDriver: Platform.OS !== 'web', easing: Easing.in(Easing.cubic) }),
          Animated.timing(op, { toValue: 0, duration: 140, useNativeDriver: Platform.OS !== 'web' }),
        ]).start(({ finished }) => {
          if (finished) setRendered(false);
        });
      }
    }
  }, [visible, rendered, y, op, reducedMotion]);

  // Auto-decline after 60 seconds
  useEffect(() => {
    if (visible) {
      const timer = setTimeout(() => {
        onDeclineRef.current();
      }, 60000);
      return () => clearTimeout(timer);
    }
  }, [visible]);

  if (!rendered) return null;

  return (
    <Animated.View
      pointerEvents={visible ? "auto" : "none"}
      style={[styles.wrap, { opacity: op, transform: [{ translateY: y }] }]}
    >
      <View style={styles.card}>
        <View style={styles.row}>
          <View style={styles.iconWrap}>
            <Ionicons name="flame" size={18} color="#f5b642" />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.title} numberOfLines={1}>
              {fromName} {t("wants_rematch")}
            </Text>
            <Text style={styles.sub} numberOfLines={1}>
              {t("stake_label")}: <Text style={{ color: '#00daf3', fontWeight: '900' }}>ETB {amount}</Text>
            </Text>
          </View>
        </View>

        <View style={styles.actions}>
          <Pressable
            onPress={() => {
              haptics.tap();
              playTickSound();
              onDecline();
            }}
            accessibilityRole="button"
            accessibilityLabel={t("nah_skip")}
            style={[styles.btn, styles.decline]}
          >
            <Text style={styles.declineText} numberOfLines={1}>{t("nah_skip")}</Text>
          </Pressable>

          <Pressable
            onPress={() => {
              haptics.confirm();
              playTickSound(800);
              onAccept();
            }}
            accessibilityRole="button"
            accessibilityLabel={t("lets_go")}
            style={[styles.btn, styles.accept]}
          >
            <Ionicons name="flash" size={14} color="#060a14" />
            <Text style={styles.acceptText} numberOfLines={1}>{t("lets_go")}</Text>
          </Pressable>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    top: Platform.OS === 'web' ? 24 : 48,
    left: 16,
    right: 16,
    zIndex: 99999,
    alignItems: "center",
    justifyContent: "center",
  },
  card: {
    width: "100%",
    maxWidth: 420,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.16)",
    paddingHorizontal: 18,
    paddingVertical: 16,
    backgroundColor: "#101624",
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#161E31",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
  },
  title: {
    color: "#F8FAFC",
    fontWeight: "700",
    fontSize: 14.5,
    letterSpacing: -0.2,
  },
  sub: {
    color: "#94A3B8",
    fontSize: 12.5,
    marginTop: 2,
    fontWeight: "500",
  },
  actions: {
    flexDirection: "row",
    gap: 10,
  },
  btn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    flex: 1,
  },
  decline: {
    backgroundColor: "#1E293B",
  },
  declineText: {
    color: "#F8FAFC",
    fontWeight: "600",
    fontSize: 13.5,
  },
  accept: {
    backgroundColor: "#00D2FF",
  },
  acceptText: {
    color: "#04131A",
    fontWeight: "700",
    fontSize: 13.5,
    letterSpacing: 0.1,
  },
});
