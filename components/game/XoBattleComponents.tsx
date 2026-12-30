import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Svg, { Line, Path } from "react-native-svg";
import { Ionicons } from "@expo/vector-icons";
import Avatar from "../ui/Avatar";
import { haptics } from "../../lib/haptcs";
import { useReducedMotion } from "../../lib/motion";

const AnimatedLine = Animated.createAnimatedComponent(Line);

// Exact palette from the owner's XO Battle 6 & 7 specs
export const XO_PALETTE = {
  surface: "#0B0F17",
  surfaceLow: "#0F1520",
  surfaceCard: "#141C2B",
  surfaceHigh: "#1B2538",
  surfaceHighest: "#232F46",
  outline: "#475569",
  outlineVariant: "#1E293B",
  onSurface: "#F1F5F9",
  onSurfaceVariant: "#94A3B8",

  // X player (crimson / primary)
  xMain: "#E11D48",
  xSoft: "#FB7185",
  xContainer: "#33111C",
  onX: "#FFFFFF",

  // O player (sky)
  oMain: "#0EA5E9",
  oSoft: "#38BDF8",
  oContainer: "#0C2436",
  onO: "#031926",

  // Live / Prize (emerald)
  emerald: "#10B981",
  emeraldSoft: "#34D399",
  emeraldContainer: "#0B2921",

  // Winner ring / Haha reaction (amber)
  amber: "#F59E0B",
  amberSoft: "#FBBF24",
  amberContainer: "#291E0B",
} as const;

const USE_NATIVE = Platform.OS !== "web";

function formatShortRoomId(matchId: string): string {
  const clean = (matchId || "").replace(/[^a-zA-Z0-9]/g, "");
  if (!clean) return "Live";
  return `#${clean.slice(-4).toUpperCase()}`;
}

function getStatusPillMeta(
  matchWinner: "X" | "O" | "draw" | null,
  isAm: boolean
) {
  if (matchWinner === "X") {
    return {
      bg: XO_PALETTE.xContainer,
      border: "rgba(225, 29, 72, 0.45)",
      dot: XO_PALETTE.xMain,
      text: XO_PALETTE.xSoft,
      label: isAm ? "X አሸንፏል" : "X Wins",
    };
  }
  if (matchWinner === "O") {
    return {
      bg: XO_PALETTE.oContainer,
      border: "rgba(14, 165, 233, 0.45)",
      dot: XO_PALETTE.oMain,
      text: XO_PALETTE.oSoft,
      label: isAm ? "O አሸንፏል" : "O Wins",
    };
  }
  if (matchWinner === "draw") {
    return {
      bg: XO_PALETTE.amberContainer,
      border: "rgba(245, 158, 11, 0.45)",
      dot: XO_PALETTE.amber,
      text: XO_PALETTE.amberSoft,
      label: isAm ? "አቻ" : "Draw",
    };
  }
  return {
    bg: XO_PALETTE.surfaceCard,
    border: XO_PALETTE.outlineVariant,
    dot: XO_PALETTE.emerald,
    text: XO_PALETTE.emeraldSoft,
    label: isAm ? "ቀጥታ ጨዋታ" : "Live Match",
  };
}

function getPrizePillMeta(
  matchWinner: "X" | "O" | "draw" | null,
  mySymbol: "X" | "O",
  prizeAmount: number,
  oppName: string,
  isAm: boolean
) {
  const formatted = Number(prizeAmount || 0).toLocaleString();
  if (matchWinner === "X" || matchWinner === "O") {
    const isXWin = matchWinner === "X";
    const iWon = matchWinner === mySymbol;
    const bg = isXWin ? XO_PALETTE.xMain : XO_PALETTE.oMain;
    const fg = isXWin ? XO_PALETTE.onX : XO_PALETTE.onO;
    const label = iWon
      ? isAm
        ? `${formatted} ETB አሸንፈዋል`
        : `You Won ${formatted} ETB!`
      : isAm
      ? `${oppName} ${formatted} ETB አሸንፏል`
      : `${oppName} Won ${formatted} ETB`;
    return { bg, fg, label, icon: "trophy" as const };
  }
  if (matchWinner === "draw") {
    return {
      bg: XO_PALETTE.amber,
      fg: "#1F1302",
      label: isAm ? "አቻ • ቀጣይ ዙር" : "Draw • Next round",
      icon: "shuffle" as const,
    };
  }
  return {
    bg: XO_PALETTE.emerald,
    fg: "#022116",
    label: isAm ? `${formatted} ETB ሽልማት` : `${formatted} ETB to win`,
    icon: "trophy" as const,
  };
}

/* ─────────────────────────────────────────────────────────────────────────── */
/* 1. Shared Minimal Room Header Bar (Mobile + Desktop)                        */
/* ─────────────────────────────────────────────────────────────────────────── */
export interface XoRoomTopBarProps {
  matchId: string;
  language: string;
  matchWinner: "X" | "O" | "draw" | null;
  bgMusicOn: boolean;
  isDesktop?: boolean;
  onToggleSound: () => void;
  onToggleLanguage: () => void;
  onOpenGuide?: () => void;
}

export const XoRoomTopBar: React.FC<XoRoomTopBarProps> = React.memo(
  ({
    matchId,
    language,
    matchWinner,
    bgMusicOn,
    isDesktop = false,
    onToggleSound,
    onToggleLanguage,
    onOpenGuide,
  }) => {
    const reducedMotion = useReducedMotion();
    const isAm = language === "am";
    const isGameOver = matchWinner !== null;
    const statusStyle = useMemo(
      () => getStatusPillMeta(matchWinner, isAm),
      [matchWinner, isAm]
    );

    const pulseAnim = useRef(new Animated.Value(1)).current;
    useEffect(() => {
      if (reducedMotion || isGameOver) {
        pulseAnim.setValue(1);
        return;
      }
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 0.4,
            duration: 900,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: USE_NATIVE,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 900,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: USE_NATIVE,
          }),
        ])
      );
      loop.start();
      return () => loop.stop();
    }, [reducedMotion, isGameOver, pulseAnim]);

    return (
      <View style={[topStyles.roomRow, isDesktop && topStyles.roomRowDesktop]}>
        <View style={topStyles.leftGroup}>
          <Text
            style={[topStyles.roomTitle, isDesktop && { fontSize: 15, fontWeight: "700" }]}
            numberOfLines={1}
          >
            {isAm ? "XO ክፍል" : "XO Room"} {formatShortRoomId(matchId)}
          </Text>
          {isDesktop && (
            <View style={topStyles.modeBadge}>
              <Text style={topStyles.modeBadgeText}>1v1 Battle</Text>
            </View>
          )}
        </View>

        <View style={topStyles.roomRight}>
          {onOpenGuide && (
            <Pressable
              onPress={onOpenGuide}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="How to play XO"
              style={({ pressed }) => [
                topStyles.microBtn,
                isDesktop && topStyles.microBtnDesktop,
                pressed && { opacity: 0.72 },
              ]}
            >
              <Ionicons
                name="help-outline"
                size={isDesktop ? 16 : 14}
                color={XO_PALETTE.onSurfaceVariant}
              />
            </Pressable>
          )}

          <Pressable
            onPress={onToggleSound}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={bgMusicOn ? "Mute sound effects" : "Unmute sound effects"}
            style={({ pressed }) => [
              topStyles.microBtn,
              isDesktop && topStyles.microBtnDesktop,
              pressed && { opacity: 0.72 },
            ]}
          >
            <Ionicons
              name={bgMusicOn ? "volume-medium-outline" : "volume-mute-outline"}
              size={isDesktop ? 16 : 14}
              color={bgMusicOn ? XO_PALETTE.onSurfaceVariant : XO_PALETTE.xSoft}
            />
          </Pressable>

          <Pressable
            onPress={onToggleLanguage}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Switch language"
            style={({ pressed }) => [
              topStyles.microLangBtn,
              isDesktop && topStyles.microLangBtnDesktop,
              pressed && { opacity: 0.72 },
            ]}
          >
            <Text style={[topStyles.microLangText, isDesktop && { fontSize: 12 }]}>
              {isAm ? "አማ" : "EN"}
            </Text>
          </Pressable>

          <View
            style={[
              topStyles.statusPill,
              isDesktop && { paddingHorizontal: 13, paddingVertical: 6 },
              { backgroundColor: statusStyle.bg, borderColor: statusStyle.border },
            ]}
          >
            <Animated.View
              style={[
                topStyles.statusDot,
                { backgroundColor: statusStyle.dot, opacity: pulseAnim },
              ]}
            />
            <Text style={[topStyles.statusText, { color: statusStyle.text }]}>
              {statusStyle.label}
            </Text>
          </View>
        </View>
      </View>
    );
  }
);

const topStyles = StyleSheet.create({
  roomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 4,
    gap: 8,
  },
  roomRowDesktop: {
    width: "100%",
    paddingHorizontal: 0,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(30, 41, 59, 0.7)",
  },
  leftGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  roomTitle: {
    color: XO_PALETTE.onSurface,
    fontSize: 13,
    fontWeight: "600",
    letterSpacing: 0.1,
  },
  modeBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: XO_PALETTE.surfaceCard,
    borderWidth: 1,
    borderColor: XO_PALETTE.outlineVariant,
  },
  modeBadgeText: {
    color: XO_PALETTE.onSurfaceVariant,
    fontSize: 11,
    fontWeight: "600",
  },
  roomRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  microBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: XO_PALETTE.surfaceCard,
    borderWidth: 1,
    borderColor: XO_PALETTE.outlineVariant,
    alignItems: "center",
    justifyContent: "center",
  },
  microBtnDesktop: {
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  microLangBtn: {
    height: 28,
    paddingHorizontal: 9,
    borderRadius: 14,
    backgroundColor: XO_PALETTE.surfaceCard,
    borderWidth: 1,
    borderColor: XO_PALETTE.outlineVariant,
    alignItems: "center",
    justifyContent: "center",
  },
  microLangBtnDesktop: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 17,
  },
  microLangText: {
    color: XO_PALETTE.onSurfaceVariant,
    fontSize: 11,
    fontWeight: "700",
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.3,
  },
});

/* ─────────────────────────────────────────────────────────────────────────── */
/* 2. Overlapping Prize / Winner Pill (Reused on Mobile VS & Desktop Board)    */
/* ─────────────────────────────────────────────────────────────────────────── */
export interface XoPrizePillProps {
  matchWinner: "X" | "O" | "draw" | null;
  mySymbol: "X" | "O";
  prizeAmount: number;
  oppName: string;
  language: string;
  large?: boolean;
}

export const XoPrizePill: React.FC<XoPrizePillProps> = React.memo(
  ({ matchWinner, mySymbol, prizeAmount, oppName, language, large = false }) => {
    const reducedMotion = useReducedMotion();
    const isAm = language === "am";
    const meta = useMemo(
      () => getPrizePillMeta(matchWinner, mySymbol, prizeAmount, oppName, isAm),
      [matchWinner, mySymbol, prizeAmount, oppName, isAm]
    );

    const pillScale = useRef(new Animated.Value(1)).current;
    useEffect(() => {
      if (reducedMotion || !matchWinner) return;
      pillScale.setValue(0.86);
      Animated.spring(pillScale, {
        toValue: 1,
        tension: 260,
        friction: 12,
        useNativeDriver: USE_NATIVE,
      }).start();
    }, [matchWinner, reducedMotion, pillScale]);

    return (
      <Animated.View
        style={[
          pillStyles.pill,
          large && pillStyles.pillLarge,
          { backgroundColor: meta.bg, transform: [{ scale: pillScale }] },
        ]}
      >
        <Ionicons name={meta.icon} size={large ? 16 : 15} color={meta.fg} />
        <Text
          style={[
            pillStyles.text,
            large && { fontSize: 15.5 },
            { color: meta.fg },
          ]}
          numberOfLines={1}
        >
          {meta.label}
        </Text>
      </Animated.View>
    );
  }
);

const pillStyles = StyleSheet.create({
  pill: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 20,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 2.5,
    borderColor: XO_PALETTE.surface,
  },
  pillLarge: {
    paddingHorizontal: 24,
    paddingVertical: 9,
  },
  text: {
    fontSize: 14.5,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
    letterSpacing: -0.1,
  },
});

/* ─────────────────────────────────────────────────────────────────────────── */
/* 3. Desktop Side Player Card (Wide 3-Column PC Arena)                        */
/* ─────────────────────────────────────────────────────────────────────────── */
export interface XoDesktopPlayerCardProps {
  name: string;
  isMe: boolean;
  symbol: "X" | "O";
  avatar?: string | null;
  stakeAmount: number;
  prizeAmount: number;
  time: number;
  active: boolean;
  won: boolean;
  gameOver: boolean;
  language: string;
  // Audio control for this side
  audioActive: boolean; // opponent: !speakerMuted, me: !micMuted
  speaking: boolean;
  onToggleAudio: () => void;
}

export const XoDesktopPlayerCard: React.FC<XoDesktopPlayerCardProps> = React.memo(
  ({
    name,
    isMe,
    symbol,
    avatar,
    stakeAmount,
    prizeAmount,
    time,
    active,
    won,
    gameOver,
    language,
    audioActive,
    speaking,
    onToggleAudio,
  }) => {
    const reducedMotion = useReducedMotion();
    const isAm = language === "am";
    const isX = symbol === "X";
    const mainColor = isX ? XO_PALETTE.xMain : XO_PALETTE.oMain;
    const softColor = isX ? XO_PALETTE.xSoft : XO_PALETTE.oSoft;
    const containerBg = isX ? "rgba(51, 17, 28, 0.50)" : "rgba(12, 36, 54, 0.50)";
    const winBg = isX ? "rgba(51, 17, 28, 0.78)" : "rgba(12, 36, 54, 0.78)";
    const fgSymbol = isX ? XO_PALETTE.onX : XO_PALETTE.onO;
    const lowTime = active && time <= 10;

    const scaleAnim = useRef(new Animated.Value(1)).current;
    useEffect(() => {
      if (reducedMotion) {
        scaleAnim.setValue(1);
        return;
      }
      Animated.spring(scaleAnim, {
        toValue: won ? 1.03 : active ? 1.015 : 1,
        tension: 220,
        friction: 16,
        useNativeDriver: USE_NATIVE,
      }).start();
    }, [active, won, reducedMotion, scaleAnim]);

    const statusLabel = won
      ? isAm
        ? "አሸናፊ"
        : "Winner"
      : active
      ? isMe
        ? isAm
          ? "ተራዎ ነው"
          : "Your Turn"
        : isAm
        ? "የተጋጣሚ ተራ"
        : "Thinking..."
      : gameOver
      ? isAm
        ? "ተጠናቅቋል"
        : "Finished"
      : isAm
      ? "በመጠበቅ ላይ"
      : "Waiting";

    return (
      <Animated.View
        style={[
          pcCardStyles.card,
          {
            backgroundColor: won
              ? winBg
              : active
              ? containerBg
              : XO_PALETTE.surfaceCard,
            borderColor: won
              ? XO_PALETTE.amber
              : active
              ? isX
                ? "rgba(225, 29, 72, 0.55)"
                : "rgba(14, 165, 233, 0.55)"
              : "rgba(30, 41, 59, 0.85)",
            transform: [{ scale: scaleAnim }],
          },
        ]}
      >
        {/* Top Role Tag */}
        <View
          style={[
            pcCardStyles.rolePill,
            won
              ? { backgroundColor: XO_PALETTE.amberContainer }
              : active
              ? { backgroundColor: isX ? XO_PALETTE.xContainer : XO_PALETTE.oContainer }
              : { backgroundColor: XO_PALETTE.surfaceHigh },
          ]}
        >
          <View
            style={[
              pcCardStyles.roleDot,
              {
                backgroundColor: won
                  ? XO_PALETTE.amber
                  : active
                  ? mainColor
                  : XO_PALETTE.onSurfaceVariant,
              },
            ]}
          />
          <Text
            style={[
              pcCardStyles.roleText,
              {
                color: won
                  ? XO_PALETTE.amberSoft
                  : active
                  ? softColor
                  : XO_PALETTE.onSurfaceVariant,
              },
            ]}
          >
            {statusLabel}
          </Text>
        </View>

        {/* Large Avatar + X/O Badge */}
        <View style={pcCardStyles.avatarSlot}>
          <View
            style={[
              pcCardStyles.avatarRing,
              {
                borderColor: won
                  ? XO_PALETTE.amber
                  : active
                  ? mainColor
                  : isX
                  ? "rgba(225, 29, 72, 0.45)"
                  : "rgba(14, 165, 233, 0.45)",
                borderWidth: active || won ? 3 : 2,
                backgroundColor: isX ? XO_PALETTE.surfaceHigh : XO_PALETTE.oContainer,
              },
            ]}
          >
            <Avatar uri={avatar} name={name} size={66} />
          </View>
          <View style={[pcCardStyles.symbolBadge, { backgroundColor: mainColor }]}>
            <Text style={[pcCardStyles.symbolBadgeText, { color: fgSymbol }]}>
              {symbol}
            </Text>
          </View>
        </View>

        {/* Name & Side */}
        <View style={pcCardStyles.identity}>
          <Text style={pcCardStyles.name} numberOfLines={1}>
            {name}
          </Text>
          <Text style={pcCardStyles.subLabel}>
            {isMe ? (isAm ? "እርስዎ" : "You") : isAm ? "ተጋጣሚ" : "Opponent"} ·{" "}
            {stakeAmount} ETB
          </Text>
        </View>

        {/* Big Clear Timer or Prize Readout */}
        <View
          style={[
            pcCardStyles.metricBox,
            won && {
              backgroundColor: isX ? XO_PALETTE.xContainer : XO_PALETTE.oContainer,
              borderColor: isX ? "rgba(225,29,72,0.45)" : "rgba(14,165,233,0.45)",
            },
            !won && lowTime && {
              backgroundColor: XO_PALETTE.xContainer,
              borderColor: "rgba(225,29,72,0.45)",
            },
          ]}
        >
          {won ? (
            <>
              <Ionicons name="trophy" size={16} color={softColor} />
              <Text style={[pcCardStyles.metricValue, { color: softColor }]}>
                +{Number(prizeAmount || 0).toLocaleString()} ETB
              </Text>
            </>
          ) : (
            <>
              <Ionicons
                name="time-outline"
                size={16}
                color={lowTime ? XO_PALETTE.xSoft : XO_PALETTE.onSurfaceVariant}
              />
              <Text
                style={[
                  pcCardStyles.metricValue,
                  { color: lowTime ? XO_PALETTE.xSoft : XO_PALETTE.onSurface },
                ]}
              >
                {Math.max(0, Number.isFinite(time) ? time : 0)}s
              </Text>
            </>
          )}
        </View>

        {/* Audio Control Button */}
        <Pressable
          onPress={onToggleAudio}
          accessibilityRole="button"
          accessibilityLabel={
            isMe
              ? audioActive
                ? "Mute microphone"
                : "Unmute microphone"
              : audioActive
              ? "Mute opponent audio"
              : "Unmute opponent audio"
          }
          style={({ pressed }) => [
            pcCardStyles.audioBtn,
            isMe && audioActive && {
              backgroundColor: mainColor,
              borderColor: "transparent",
            },
            !isMe && !audioActive && {
              backgroundColor: XO_PALETTE.xContainer,
              borderColor: "rgba(225,29,72,0.45)",
            },
            speaking && {
              borderColor: XO_PALETTE.emerald,
              borderWidth: 1.5,
            },
            pressed && { transform: [{ scale: 0.96 }] },
          ]}
        >
          <Ionicons
            name={
              isMe
                ? audioActive
                  ? "mic"
                  : "mic-off"
                : audioActive
                ? "volume-high"
                : "volume-mute"
            }
            size={15}
            color={
              isMe && audioActive
                ? fgSymbol
                : !isMe && !audioActive
                ? XO_PALETTE.xSoft
                : XO_PALETTE.onSurface
            }
          />
          <Text
            style={[
              pcCardStyles.audioBtnText,
              {
                color:
                  isMe && audioActive
                    ? fgSymbol
                    : !isMe && !audioActive
                    ? XO_PALETTE.xSoft
                    : XO_PALETTE.onSurface,
              },
            ]}
          >
            {isMe
              ? audioActive
                ? isAm
                  ? "ማይክ ዝጋ"
                  : "Mic On"
                : isAm
                ? "ማይክ ክፈት"
                : "Mic Muted"
              : audioActive
              ? isAm
                ? "ድምፅ ክፍት"
                : "Sound On"
              : isAm
              ? "ድምፅ ዝግ"
              : "Muted"}
          </Text>
        </Pressable>
      </Animated.View>
    );
  }
);

const pcCardStyles = StyleSheet.create({
  card: {
    width: "100%",
    maxWidth: 264,
    borderRadius: 24,
    borderWidth: 1.5,
    paddingVertical: 20,
    paddingHorizontal: 18,
    alignItems: "center",
    gap: 14,
  },
  rolePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  roleDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  roleText: {
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.2,
  },
  avatarSlot: {
    position: "relative",
    marginVertical: 2,
  },
  avatarRing: {
    width: 74,
    height: 74,
    borderRadius: 37,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  symbolBadge: {
    position: "absolute",
    bottom: -2,
    right: -2,
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2.5,
    borderColor: XO_PALETTE.surfaceCard,
    alignItems: "center",
    justifyContent: "center",
  },
  symbolBadgeText: {
    fontSize: 13,
    fontWeight: "800",
    lineHeight: 15,
  },
  identity: {
    alignItems: "center",
    width: "100%",
    gap: 4,
  },
  name: {
    color: XO_PALETTE.onSurface,
    fontSize: 17,
    fontWeight: "700",
    maxWidth: "100%",
  },
  subLabel: {
    color: XO_PALETTE.onSurfaceVariant,
    fontSize: 12.5,
    fontWeight: "500",
    fontVariant: ["tabular-nums"],
  },
  metricBox: {
    width: "100%",
    height: 44,
    borderRadius: 14,
    backgroundColor: XO_PALETTE.surfaceLow,
    borderWidth: 1,
    borderColor: XO_PALETTE.outlineVariant,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  metricValue: {
    fontSize: 17,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  audioBtn: {
    width: "100%",
    height: 42,
    borderRadius: 14,
    backgroundColor: XO_PALETTE.surfaceHigh,
    borderWidth: 1,
    borderColor: XO_PALETTE.outlineVariant,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  audioBtnText: {
    fontSize: 13,
    fontWeight: "600",
  },
});

/* ─────────────────────────────────────────────────────────────────────────── */
/* 4. Mobile Header: Room Bar + Unified Split VS Card + Overlapping Pill       */
/* ─────────────────────────────────────────────────────────────────────────── */
export interface XoMatchHeaderProps {
  matchId: string;
  language: string;
  stakeAmount: number;
  prizeAmount: number;
  mySymbol: "X" | "O";
  turn: "X" | "O";
  matchWinner: "X" | "O" | "draw" | null;
  myName: string;
  myAvatar?: string | null;
  oppName: string;
  oppAvatar?: string | null;
  myTime: number;
  oppTime: number;
  speakerMuted: boolean;
  micMuted: boolean;
  voiceConnected: boolean;
  isSpeaking: boolean;
  opponentSpeaking: boolean;
  bgMusicOn: boolean;
  onToggleSpeaker: () => void;
  onToggleMic: () => void;
  onToggleSound: () => void;
  onToggleLanguage: () => void;
  onOpenGuide?: () => void;
}

export const XoMatchHeader: React.FC<XoMatchHeaderProps> = React.memo(
  ({
    matchId,
    language,
    stakeAmount,
    prizeAmount,
    mySymbol,
    turn,
    matchWinner,
    myName,
    myAvatar,
    oppName,
    oppAvatar,
    myTime,
    oppTime,
    speakerMuted,
    micMuted,
    isSpeaking,
    opponentSpeaking,
    bgMusicOn,
    onToggleSpeaker,
    onToggleMic,
    onToggleSound,
    onToggleLanguage,
    onOpenGuide,
  }) => {
    const reducedMotion = useReducedMotion();
    const isAm = language === "am";
    const oppSymbol: "X" | "O" = mySymbol === "X" ? "O" : "X";

    const isGameOver = matchWinner !== null;
    const iWon = matchWinner === mySymbol;
    const oppWon = matchWinner === oppSymbol;

    const isMyTurn = !isGameOver && turn === mySymbol;
    const isOppTurn = !isGameOver && turn === oppSymbol;

    const myAvatarScale = useRef(new Animated.Value(isMyTurn ? 1.04 : 1)).current;
    const oppAvatarScale = useRef(new Animated.Value(isOppTurn ? 1.04 : 1)).current;
    useEffect(() => {
      if (reducedMotion) {
        myAvatarScale.setValue(1);
        oppAvatarScale.setValue(1);
        return;
      }
      Animated.parallel([
        Animated.spring(myAvatarScale, {
          toValue: iWon ? 1.06 : isMyTurn ? 1.04 : 1,
          tension: 220,
          friction: 14,
          useNativeDriver: USE_NATIVE,
        }),
        Animated.spring(oppAvatarScale, {
          toValue: oppWon ? 1.06 : isOppTurn ? 1.04 : 1,
          tension: 220,
          friction: 14,
          useNativeDriver: USE_NATIVE,
        }),
      ]).start();
    }, [isMyTurn, isOppTurn, iWon, oppWon, reducedMotion, myAvatarScale, oppAvatarScale]);

    const sideBg = (symbol: "X" | "O", active: boolean, won: boolean) => {
      if (won) return symbol === "X" ? "rgba(51, 17, 28, 0.72)" : "rgba(12, 36, 54, 0.72)";
      if (active) return symbol === "X" ? "rgba(51, 17, 28, 0.45)" : "rgba(12, 36, 54, 0.45)";
      return "transparent";
    };

    const avatarRingColor = (symbol: "X" | "O", active: boolean, won: boolean) => {
      if (won) return XO_PALETTE.amber;
      if (active) return symbol === "X" ? XO_PALETTE.xMain : XO_PALETTE.oMain;
      return symbol === "X" ? "rgba(225, 29, 72, 0.48)" : "rgba(14, 165, 233, 0.48)";
    };

    const symbolBg = (symbol: "X" | "O") => (symbol === "X" ? XO_PALETTE.xMain : XO_PALETTE.oMain);
    const symbolFg = (symbol: "X" | "O") => (symbol === "X" ? XO_PALETTE.onX : XO_PALETTE.onO);

    const oppLowTime = isOppTurn && oppTime <= 10;
    const myLowTime = isMyTurn && myTime <= 10;

    return (
      <View style={headerStyles.wrapper}>
        <XoRoomTopBar
          matchId={matchId}
          language={language}
          matchWinner={matchWinner}
          bgMusicOn={bgMusicOn}
          onToggleSound={onToggleSound}
          onToggleLanguage={onToggleLanguage}
          onOpenGuide={onOpenGuide}
        />

        {/* Unified Split VS Card + Overlapping Prize/Winner Pill */}
        <View style={headerStyles.vsBlock}>
          <View style={headerStyles.vsCard}>
            <View pointerEvents="none" style={headerStyles.divider} />
            <View pointerEvents="none" style={headerStyles.vsBadge}>
              <Text style={headerStyles.vsBadgeText}>VS</Text>
            </View>

            {/* Left Half: Opponent */}
            <View style={[headerStyles.half, { backgroundColor: sideBg(oppSymbol, isOppTurn, oppWon) }]}>
              <Pressable
                onPress={onToggleSpeaker}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={speakerMuted ? "Unmute opponent audio" : "Mute opponent audio"}
                style={({ pressed }) => [
                  headerStyles.cornerBtn,
                  headerStyles.cornerLeft,
                  speakerMuted
                    ? { backgroundColor: XO_PALETTE.xContainer, borderColor: "rgba(225,29,72,0.5)" }
                    : opponentSpeaking
                    ? { backgroundColor: XO_PALETTE.emeraldContainer, borderColor: "rgba(16,185,129,0.5)" }
                    : null,
                  pressed && { transform: [{ scale: 0.92 }] },
                ]}
              >
                <Ionicons
                  name={speakerMuted ? "volume-mute" : "volume-high"}
                  size={13}
                  color={speakerMuted ? XO_PALETTE.xSoft : opponentSpeaking ? XO_PALETTE.emeraldSoft : XO_PALETTE.onSurface}
                />
              </Pressable>

              <Animated.View style={[headerStyles.avatarSlot, { transform: [{ scale: oppAvatarScale }] }]}>
                <View
                  style={[
                    headerStyles.avatarFrame,
                    {
                      borderColor: avatarRingColor(oppSymbol, isOppTurn, oppWon),
                      borderWidth: isOppTurn || oppWon ? 2.5 : 2,
                      backgroundColor: oppSymbol === "X" ? XO_PALETTE.surfaceHigh : XO_PALETTE.oContainer,
                    },
                  ]}
                >
                  <Avatar uri={oppAvatar} name={oppName} size={44} />
                </View>
                <View style={[headerStyles.symbolBadge, { backgroundColor: symbolBg(oppSymbol) }]}>
                  <Text style={[headerStyles.symbolBadgeText, { color: symbolFg(oppSymbol) }]}>
                    {oppSymbol}
                  </Text>
                </View>
              </Animated.View>

              <View style={headerStyles.playerTextWrap}>
                <Text style={headerStyles.playerName} numberOfLines={1}>
                  {oppName}
                </Text>
                <Text
                  style={[
                    headerStyles.playerMeta,
                    oppWon && { color: oppSymbol === "X" ? XO_PALETTE.xSoft : XO_PALETTE.oSoft },
                    !isGameOver && isOppTurn && {
                      color: oppLowTime ? XO_PALETTE.xSoft : oppSymbol === "X" ? XO_PALETTE.xSoft : XO_PALETTE.oSoft,
                    },
                  ]}
                  numberOfLines={1}
                >
                  {oppWon
                    ? `${isAm ? "አሸናፊ" : "Winner"} · +${Number(prizeAmount || 0).toLocaleString()} ETB`
                    : `${stakeAmount} ETB · ${Math.max(0, Number.isFinite(oppTime) ? oppTime : 0)}s`}
                </Text>
                {!isGameOver && isOppTurn && (
                  <View
                    style={[
                      headerStyles.turnTag,
                      {
                        backgroundColor: oppSymbol === "X" ? XO_PALETTE.xContainer : XO_PALETTE.oContainer,
                      },
                    ]}
                  >
                    <View
                      style={[
                        headerStyles.turnTagDot,
                        { backgroundColor: oppSymbol === "X" ? XO_PALETTE.xMain : XO_PALETTE.oMain },
                      ]}
                    />
                    <Text
                      style={[
                        headerStyles.turnTagText,
                        { color: oppSymbol === "X" ? XO_PALETTE.xSoft : XO_PALETTE.oSoft },
                      ]}
                    >
                      {isAm ? "የተጋጣሚ ተራ" : "Their Turn"}
                    </Text>
                  </View>
                )}
              </View>
            </View>

            {/* Right Half: You */}
            <View style={[headerStyles.half, { backgroundColor: sideBg(mySymbol, isMyTurn, iWon) }]}>
              <Pressable
                onPress={onToggleMic}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={micMuted ? "Unmute microphone" : "Mute microphone"}
                style={({ pressed }) => [
                  headerStyles.cornerBtn,
                  headerStyles.cornerRight,
                  !micMuted
                    ? {
                        backgroundColor: mySymbol === "X" ? XO_PALETTE.xMain : XO_PALETTE.oMain,
                        borderColor: "transparent",
                      }
                    : null,
                  isSpeaking && !micMuted && { borderColor: XO_PALETTE.emerald, borderWidth: 1.5 },
                  pressed && { transform: [{ scale: 0.92 }] },
                ]}
              >
                <Ionicons
                  name={!micMuted ? "mic" : "mic-off"}
                  size={13}
                  color={
                    !micMuted
                      ? mySymbol === "X"
                        ? XO_PALETTE.onX
                        : XO_PALETTE.onO
                      : XO_PALETTE.onSurfaceVariant
                  }
                />
              </Pressable>

              <Animated.View style={[headerStyles.avatarSlot, { transform: [{ scale: myAvatarScale }] }]}>
                <View
                  style={[
                    headerStyles.avatarFrame,
                    {
                      borderColor: avatarRingColor(mySymbol, isMyTurn, iWon),
                      borderWidth: isMyTurn || iWon ? 2.5 : 2,
                      backgroundColor: mySymbol === "X" ? XO_PALETTE.xContainer : XO_PALETTE.oContainer,
                    },
                  ]}
                >
                  <Avatar uri={myAvatar} name={myName} size={44} />
                </View>
                <View style={[headerStyles.symbolBadge, { backgroundColor: symbolBg(mySymbol) }]}>
                  <Text style={[headerStyles.symbolBadgeText, { color: symbolFg(mySymbol) }]}>
                    {mySymbol}
                  </Text>
                </View>
              </Animated.View>

              <View style={headerStyles.playerTextWrap}>
                <Text style={headerStyles.playerName} numberOfLines={1}>
                  {myName}
                </Text>
                <Text
                  style={[
                    headerStyles.playerMeta,
                    iWon && { color: mySymbol === "X" ? XO_PALETTE.xSoft : XO_PALETTE.oSoft },
                    !isGameOver && isMyTurn && {
                      color: myLowTime ? XO_PALETTE.xSoft : mySymbol === "X" ? XO_PALETTE.xSoft : XO_PALETTE.oSoft,
                    },
                  ]}
                  numberOfLines={1}
                >
                  {iWon
                    ? `${isAm ? "አሸናፊ" : "Winner"} · +${Number(prizeAmount || 0).toLocaleString()} ETB`
                    : `${stakeAmount} ETB · ${Math.max(0, Number.isFinite(myTime) ? myTime : 0)}s`}
                </Text>
                {!isGameOver && isMyTurn && (
                  <View
                    style={[
                      headerStyles.turnTag,
                      {
                        backgroundColor: mySymbol === "X" ? XO_PALETTE.xContainer : XO_PALETTE.oContainer,
                      },
                    ]}
                  >
                    <View
                      style={[
                        headerStyles.turnTagDot,
                        { backgroundColor: mySymbol === "X" ? XO_PALETTE.xMain : XO_PALETTE.oMain },
                      ]}
                    />
                    <Text
                      style={[
                        headerStyles.turnTagText,
                        { color: mySymbol === "X" ? XO_PALETTE.xSoft : XO_PALETTE.oSoft },
                      ]}
                    >
                      {isAm ? "ተራዎ ነው" : "Your Turn"}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          </View>

          <View style={headerStyles.pillOverlap}>
            <XoPrizePill
              matchWinner={matchWinner}
              mySymbol={mySymbol}
              prizeAmount={prizeAmount}
              oppName={oppName}
              language={language}
            />
          </View>
        </View>
      </View>
    );
  }
);

const headerStyles = StyleSheet.create({
  wrapper: {
    width: "100%",
    maxWidth: 420,
    alignSelf: "center",
    gap: 8,
  },
  vsBlock: {
    width: "100%",
    alignItems: "center",
  },
  vsCard: {
    width: "100%",
    flexDirection: "row",
    borderRadius: 24,
    backgroundColor: XO_PALETTE.surfaceCard,
    borderWidth: 1,
    borderColor: "rgba(30, 41, 59, 0.85)",
    overflow: "hidden",
    position: "relative",
  },
  divider: {
    position: "absolute",
    top: 16,
    bottom: 16,
    left: "50%",
    width: 1,
    marginLeft: -0.5,
    backgroundColor: "rgba(30, 41, 59, 0.85)",
    zIndex: 2,
  },
  vsBadge: {
    position: "absolute",
    top: "50%",
    left: "50%",
    width: 32,
    height: 32,
    marginTop: -16,
    marginLeft: -16,
    borderRadius: 16,
    backgroundColor: XO_PALETTE.surfaceHighest,
    borderWidth: 1,
    borderColor: XO_PALETTE.outlineVariant,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 5,
  },
  vsBadgeText: {
    color: XO_PALETTE.onSurface,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  half: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 14,
    paddingBottom: 26,
    paddingHorizontal: 10,
    gap: 8,
    position: "relative",
  },
  cornerBtn: {
    position: "absolute",
    top: 10,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: XO_PALETTE.surfaceHigh,
    borderWidth: 1,
    borderColor: XO_PALETTE.outlineVariant,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 6,
  },
  cornerLeft: { left: 10 },
  cornerRight: { right: 10 },
  avatarSlot: {
    marginTop: 2,
    position: "relative",
  },
  avatarFrame: {
    width: 48,
    height: 48,
    borderRadius: 24,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  symbolBadge: {
    position: "absolute",
    bottom: -2,
    right: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: XO_PALETTE.surfaceCard,
    alignItems: "center",
    justifyContent: "center",
  },
  symbolBadgeText: {
    fontSize: 10.5,
    fontWeight: "800",
    lineHeight: 12,
  },
  playerTextWrap: {
    alignItems: "center",
    width: "100%",
    paddingHorizontal: 4,
    gap: 2,
  },
  playerName: {
    color: XO_PALETTE.onSurface,
    fontSize: 13,
    fontWeight: "700",
  },
  playerMeta: {
    color: XO_PALETTE.onSurfaceVariant,
    fontSize: 11.5,
    fontWeight: "500",
    fontVariant: ["tabular-nums"],
  },
  turnTag: {
    marginTop: 4,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  turnTagDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  turnTagText: {
    fontSize: 10.5,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  pillOverlap: {
    marginTop: -16,
    zIndex: 10,
  },
});

/* ─────────────────────────────────────────────────────────────────────────── */
/* 5. Clean 3x3 XO Board with Concave SVG Bridges & Animated Strike Line       */
/* ─────────────────────────────────────────────────────────────────────────── */
const VIEWBOX = 312;
const VB_GAP = 10;
const VB_CELL = (VIEWBOX - VB_GAP * 2) / 3;

function cellCenterVB(idx: number) {
  const row = Math.floor(idx / 3);
  const col = idx % 3;
  return {
    x: col * (VB_CELL + VB_GAP) + VB_CELL / 2,
    y: row * (VB_CELL + VB_GAP) + VB_CELL / 2,
  };
}

const STRAIGHT_BRIDGE_D =
  "M -22,-48.6 C -10,-48.6 -8,-28.6 0,-28.6 C 8,-28.6 10,-48.6 22,-48.6 L 22,48.6 C 10,48.6 8,28.6 0,28.6 C -8,28.6 -10,48.6 -22,48.6 Z";
const DIAG_BRIDGE_D =
  "M -30,-16 C -16,-16 -14,-10 0,-10 C 14,-10 16,-16 30,-16 L 30,16 C 16,16 14,10 0,10 C -14,10 -16,16 -30,16 Z";

const XoMarkGlyph: React.FC<{
  symbol: "X" | "O";
  color: string;
  size: number;
  animate: boolean;
}> = React.memo(({ symbol, color, size, animate }) => {
  const reducedMotion = useReducedMotion();
  const scale = useRef(new Animated.Value(reducedMotion || !animate ? 1 : 0.45)).current;
  const opacity = useRef(new Animated.Value(reducedMotion || !animate ? 1 : 0)).current;

  useEffect(() => {
    if (reducedMotion || !animate) {
      scale.setValue(1);
      opacity.setValue(1);
      return;
    }
    scale.setValue(0.45);
    opacity.setValue(0);
    Animated.parallel([
      Animated.spring(scale, {
        toValue: 1,
        tension: 290,
        friction: 14,
        useNativeDriver: USE_NATIVE,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 140,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE,
      }),
    ]).start();
  }, [animate, reducedMotion, scale, opacity]);

  return (
    <Animated.View
      style={{
        opacity,
        transform: [{ scale }],
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {symbol === "X" ? (
        <Svg width={size} height={size} viewBox="0 0 48 48">
          <Line
            x1="11"
            y1="11"
            x2="37"
            y2="37"
            stroke={color}
            strokeWidth={6}
            strokeLinecap="round"
          />
          <Line
            x1="37"
            y1="11"
            x2="11"
            y2="37"
            stroke={color}
            strokeWidth={6}
            strokeLinecap="round"
          />
        </Svg>
      ) : (
        <View
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: Math.max(5, Math.round(size * 0.115)),
            borderColor: color,
          }}
        />
      )}
    </Animated.View>
  );
});

export interface XoBoardGridProps {
  board: ("X" | "O" | "_")[];
  boardOuterSize: number;
  isMyTurn: boolean;
  mySymbol: "X" | "O";
  winLine: number[] | null;
  onPressCell: (index: number) => void;
}

export const XoBoardGrid: React.FC<XoBoardGridProps> = React.memo(
  ({ board, boardOuterSize, isMyTurn, mySymbol, winLine, onPressCell }) => {
    const reducedMotion = useReducedMotion();
    const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

    const framePad = Math.max(10, Math.round(boardOuterSize * (12 / 336)));
    const innerSize = boardOuterSize - framePad * 2;
    const gridGap = innerSize * (VB_GAP / VIEWBOX);
    const tileSize = (innerSize - gridGap * 2) / 3;
    const markSize = Math.round(tileSize * 0.58);
    const tileRadius = Math.max(14, Math.round(tileSize * 0.17));

    const winBridgeOpacity = useRef(new Animated.Value(0)).current;
    const strikeProgress = useRef(new Animated.Value(0)).current;

    useEffect(() => {
      if (!winLine || winLine.length !== 3) {
        winBridgeOpacity.setValue(0);
        strikeProgress.setValue(0);
        return;
      }
      if (reducedMotion) {
        winBridgeOpacity.setValue(1);
        strikeProgress.setValue(1);
        return;
      }
      winBridgeOpacity.setValue(0);
      strikeProgress.setValue(0);
      Animated.parallel([
        Animated.timing(winBridgeOpacity, {
          toValue: 1,
          duration: 240,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: USE_NATIVE,
        }),
        Animated.timing(strikeProgress, {
          toValue: 1,
          duration: 420,
          delay: 110,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        }),
      ]).start();
    }, [winLine, reducedMotion, winBridgeOpacity, strikeProgress]);

    const winMeta = useMemo(() => {
      if (!winLine || winLine.length !== 3) return null;
      const [a, b, c] = winLine;
      const symbol = board[a];
      if (symbol !== "X" && symbol !== "O") return null;

      const color = symbol === "X" ? XO_PALETTE.xMain : XO_PALETTE.oMain;
      const pA = cellCenterVB(a);
      const pB = cellCenterVB(b);
      const pC = cellCenterVB(c);

      const dx = pC.x - pA.x;
      const dy = pC.y - pA.y;
      const angleRad = Math.atan2(dy, dx);
      const angleDeg = (angleRad * 180) / Math.PI;
      const isDiag = Math.abs(dx) > 10 && Math.abs(dy) > 10;

      const mid1 = { x: (pA.x + pB.x) / 2, y: (pA.y + pB.y) / 2 };
      const mid2 = { x: (pB.x + pC.x) / 2, y: (pB.y + pC.y) / 2 };

      const ux = Math.cos(angleRad);
      const uy = Math.sin(angleRad);
      const ext = isDiag ? 36 : 30;
      const x1 = pA.x - ux * ext;
      const y1 = pA.y - uy * ext;
      const x2 = pC.x + ux * ext;
      const y2 = pC.y + uy * ext;
      const lineLen = Math.hypot(x2 - x1, y2 - y1);

      return { color, isDiag, angleDeg, mid1, mid2, x1, y1, x2, y2, lineLen };
    }, [winLine, board]);

    return (
      <View
        style={[
          boardStyles.frame,
          {
            width: boardOuterSize,
            height: boardOuterSize,
            padding: framePad,
            borderRadius: Math.max(22, Math.round(boardOuterSize * 0.068)),
          },
        ]}
      >
        <View style={{ width: innerSize, height: innerSize, position: "relative" }}>
          {winMeta && (
            <Animated.View
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFillObject,
                { opacity: winBridgeOpacity, zIndex: 1 },
              ]}
            >
              <Svg width={innerSize} height={innerSize} viewBox={`0 0 ${VIEWBOX} ${VIEWBOX}`}>
                <Path
                  d={winMeta.isDiag ? DIAG_BRIDGE_D : STRAIGHT_BRIDGE_D}
                  fill={winMeta.color}
                  transform={`translate(${winMeta.mid1.x}, ${winMeta.mid1.y}) rotate(${winMeta.angleDeg})`}
                />
                <Path
                  d={winMeta.isDiag ? DIAG_BRIDGE_D : STRAIGHT_BRIDGE_D}
                  fill={winMeta.color}
                  transform={`translate(${winMeta.mid2.x}, ${winMeta.mid2.y}) rotate(${winMeta.angleDeg})`}
                />
              </Svg>
            </Animated.View>
          )}

          <View style={[boardStyles.grid, { gap: gridGap, zIndex: 2 }]}>
            {[0, 1, 2].map((r) => (
              <View key={r} style={[boardStyles.row, { gap: gridGap }]}>
                {[0, 1, 2].map((c) => {
                  const idx = r * 3 + c;
                  const cell = board[idx];
                  const isEmpty = cell === "_";
                  const canPlay = isEmpty && isMyTurn && !winLine;
                  const isWinTile = Boolean(winLine && winLine.includes(idx));
                  const isHovered = hoveredIndex === idx && canPlay;
                  const winBg = cell === "X" ? XO_PALETTE.xMain : XO_PALETTE.oMain;

                  return (
                    <XoTile
                      key={idx}
                      idx={idx}
                      size={tileSize}
                      radius={tileRadius}
                      markSize={markSize}
                      cell={cell}
                      mySymbol={mySymbol}
                      canPlay={canPlay}
                      isWinTile={isWinTile}
                      winBg={winBg}
                      isHovered={isHovered}
                      onHoverIn={() => setHoveredIndex(idx)}
                      onHoverOut={() => setHoveredIndex((cur) => (cur === idx ? null : cur))}
                      onPress={onPressCell}
                    />
                  );
                })}
              </View>
            ))}
          </View>

          {winMeta && (
            <View
              pointerEvents="none"
              style={[StyleSheet.absoluteFillObject, { zIndex: 3 }]}
            >
              <Svg width={innerSize} height={innerSize} viewBox={`0 0 ${VIEWBOX} ${VIEWBOX}`}>
                <AnimatedLine
                  x1={winMeta.x1}
                  y1={winMeta.y1}
                  x2={winMeta.x2}
                  y2={winMeta.y2}
                  stroke={winMeta.color}
                  strokeWidth={10}
                  strokeLinecap="round"
                  strokeDasharray={winMeta.lineLen}
                  strokeDashoffset={strikeProgress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [winMeta.lineLen, 0],
                  })}
                />
                <AnimatedLine
                  x1={winMeta.x1}
                  y1={winMeta.y1}
                  x2={winMeta.x2}
                  y2={winMeta.y2}
                  stroke="#FFFFFF"
                  strokeWidth={4}
                  strokeLinecap="round"
                  strokeDasharray={winMeta.lineLen}
                  strokeDashoffset={strikeProgress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [winMeta.lineLen, 0],
                  })}
                />
              </Svg>
            </View>
          )}
        </View>
      </View>
    );
  }
);

const XoTile: React.FC<{
  idx: number;
  size: number;
  radius: number;
  markSize: number;
  cell: "X" | "O" | "_";
  mySymbol: "X" | "O";
  canPlay: boolean;
  isWinTile: boolean;
  winBg: string;
  isHovered: boolean;
  onHoverIn: () => void;
  onHoverOut: () => void;
  onPress: (idx: number) => void;
}> = React.memo(
  ({
    idx,
    size,
    radius,
    markSize,
    cell,
    mySymbol,
    canPlay,
    isWinTile,
    winBg,
    isHovered,
    onHoverIn,
    onHoverOut,
    onPress,
  }) => {
    const reducedMotion = useReducedMotion();
    const pressScale = useRef(new Animated.Value(1)).current;
    const winPop = useRef(new Animated.Value(1)).current;
    const dotAnim = useRef(new Animated.Value(canPlay ? 1 : 0)).current;

    useEffect(() => {
      if (reducedMotion) {
        dotAnim.setValue(canPlay ? 1 : 0);
        return;
      }
      Animated.timing(dotAnim, {
        toValue: canPlay ? 1 : 0,
        duration: 180,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE,
      }).start();
    }, [canPlay, reducedMotion, dotAnim]);

    useEffect(() => {
      if (!isWinTile || reducedMotion) {
        winPop.setValue(1);
        return;
      }
      winPop.setValue(0.92);
      Animated.spring(winPop, {
        toValue: 1,
        tension: 260,
        friction: 11,
        useNativeDriver: USE_NATIVE,
      }).start();
    }, [isWinTile, reducedMotion, winPop]);

    const handlePressIn = () => {
      if (!canPlay || reducedMotion) return;
      Animated.spring(pressScale, {
        toValue: 0.93,
        tension: 380,
        friction: 18,
        useNativeDriver: USE_NATIVE,
      }).start();
    };

    const handlePressOut = () => {
      if (reducedMotion) {
        pressScale.setValue(1);
        return;
      }
      Animated.spring(pressScale, {
        toValue: 1,
        tension: 280,
        friction: 14,
        useNativeDriver: USE_NATIVE,
      }).start();
    };

    const row = Math.floor(idx / 3) + 1;
    const col = (idx % 3) + 1;
    const glyphColor = isWinTile
      ? "#FFFFFF"
      : cell === "X"
      ? XO_PALETTE.xSoft
      : XO_PALETTE.oMain;

    return (
      <Animated.View
        style={{
          width: size,
          height: size,
          transform: [{ scale: Animated.multiply(pressScale, winPop) }],
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Row ${row} column ${col}, ${cell === "_" ? (canPlay ? `empty, place ${mySymbol}` : "empty") : cell}`}
          accessibilityState={{ disabled: !canPlay }}
          onPress={() => onPress(idx)}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          onHoverIn={Platform.OS === "web" && canPlay ? onHoverIn : undefined}
          onHoverOut={Platform.OS === "web" ? onHoverOut : undefined}
          style={[
            boardStyles.tile,
            {
              width: size,
              height: size,
              borderRadius: radius,
              backgroundColor: isWinTile
                ? winBg
                : isHovered
                ? XO_PALETTE.surfaceHigh
                : XO_PALETTE.surfaceCard,
            },
            Platform.OS === "web" && canPlay ? ({ cursor: "pointer" } as any) : null,
          ]}
        >
          {cell !== "_" ? (
            <XoMarkGlyph
              symbol={cell}
              color={glyphColor}
              size={markSize}
              animate={!isWinTile}
            />
          ) : isHovered ? (
            <View style={{ opacity: 0.25 }}>
              <XoMarkGlyph
                symbol={mySymbol}
                color={mySymbol === "X" ? XO_PALETTE.xSoft : XO_PALETTE.oMain}
                size={markSize}
                animate={false}
              />
            </View>
          ) : canPlay ? (
            <Animated.View
              pointerEvents="none"
              style={[
                boardStyles.turnDot,
                {
                  backgroundColor: mySymbol === "X" ? XO_PALETTE.xSoft : XO_PALETTE.oSoft,
                  opacity: dotAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 0.55] }),
                  transform: [
                    { scale: dotAnim.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) },
                  ],
                },
              ]}
            />
          ) : null}
        </Pressable>
      </Animated.View>
    );
  }
);

const boardStyles = StyleSheet.create({
  frame: {
    backgroundColor: XO_PALETTE.surfaceLow,
    borderWidth: 1,
    borderColor: "rgba(30, 41, 59, 0.85)",
    alignItems: "center",
    justifyContent: "center",
  },
  grid: {
    flexDirection: "column",
  },
  row: {
    flexDirection: "row",
  },
  tile: {
    alignItems: "center",
    justifyContent: "center",
    ...(Platform.OS === "web"
      ? ({
          transition: "background-color 180ms ease-out",
          userSelect: "none",
          WebkitTapHighlightColor: "transparent",
          touchAction: "manipulation",
        } as any)
      : {}),
  },
  turnDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});

/* ─────────────────────────────────────────────────────────────────────────── */
/* 6. Quick Reaction Bar (5 Real Emojis in Filled Tinted Circles)              */
/* ─────────────────────────────────────────────────────────────────────────── */
interface ReactionSpec {
  emoji: string;
  label: string;
  bg: string;
  border: string;
}

const XO_REACTIONS: ReactionSpec[] = [
  {
    emoji: "😂",
    label: "Haha",
    bg: XO_PALETTE.amberContainer,
    border: "rgba(245, 158, 11, 0.42)",
  },
  {
    emoji: "🔥",
    label: "Fire",
    bg: XO_PALETTE.xContainer,
    border: "rgba(225, 29, 72, 0.42)",
  },
  {
    emoji: "👏",
    label: "Nice",
    bg: XO_PALETTE.emeraldContainer,
    border: "rgba(16, 185, 129, 0.42)",
  },
  {
    emoji: "😮",
    label: "Clutch",
    bg: XO_PALETTE.oContainer,
    border: "rgba(14, 165, 233, 0.42)",
  },
  {
    emoji: "😎",
    label: "GG",
    bg: XO_PALETTE.surfaceHigh,
    border: XO_PALETTE.outlineVariant,
  },
];

export interface XoReactionBarProps {
  width: number;
  language: string;
  isDesktop?: boolean;
  onSend: (emoji: string) => void;
}

export const XoReactionBar: React.FC<XoReactionBarProps> = React.memo(
  ({ width, language, isDesktop = false, onSend }) => {
    const reducedMotion = useReducedMotion();
    const [cooldown, setCooldown] = useState(false);
    const cooldownRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const scalesRef = useRef<Record<string, Animated.Value>>({});

    useEffect(() => {
      return () => {
        if (cooldownRef.current) clearTimeout(cooldownRef.current);
      };
    }, []);

    const getScale = (key: string) => {
      if (!scalesRef.current[key]) scalesRef.current[key] = new Animated.Value(1);
      return scalesRef.current[key];
    };

    const handleTap = (spec: ReactionSpec) => {
      if (cooldown) return;
      setCooldown(true);
      try {
        haptics.tap();
      } catch {}
      onSend(spec.emoji);

      if (!reducedMotion) {
        const s = getScale(spec.label);
        Animated.sequence([
          Animated.spring(s, {
            toValue: 1.24,
            tension: 340,
            friction: 8,
            useNativeDriver: USE_NATIVE,
          }),
          Animated.spring(s, {
            toValue: 1,
            tension: 240,
            friction: 12,
            useNativeDriver: USE_NATIVE,
          }),
        ]).start();
      }

      if (cooldownRef.current) clearTimeout(cooldownRef.current);
      cooldownRef.current = setTimeout(() => setCooldown(false), 850);
    };

    const hPad = width < 360 ? 12 : 16;
    const gap = width < 350 ? 5 : 8;
    const labelReserve = language === "am" ? 44 : 50;
    const availableForBtns = Math.max(150, width - hPad * 2 - labelReserve - gap * 4 - 8);
    const btnSize = Math.min(isDesktop ? 44 : 40, Math.max(32, Math.floor(availableForBtns / XO_REACTIONS.length)));
    const glyphSize = Math.max(16, Math.round(btnSize * 0.5));

    return (
      <View
        style={[
          reactStyles.bar,
          { width, paddingHorizontal: hPad, paddingVertical: btnSize < 38 ? 7 : 8 },
        ]}
        accessibilityRole="toolbar"
        accessibilityLabel="Match reactions"
      >
        <Text style={reactStyles.label}>{language === "am" ? "ምላሽ" : "REACT"}</Text>
        <View style={[reactStyles.buttonsRow, { gap, flexShrink: 1 }]}>
          {XO_REACTIONS.map((spec) => {
            const s = getScale(spec.label);
            return (
              <Animated.View key={spec.label} style={{ transform: [{ scale: s }] }}>
                <Pressable
                  onPress={() => handleTap(spec)}
                  hitSlop={4}
                  disabled={cooldown}
                  accessibilityRole="button"
                  accessibilityLabel={spec.label}
                  style={({ pressed }) => [
                    reactStyles.btn,
                    {
                      width: btnSize,
                      height: btnSize,
                      borderRadius: btnSize / 2,
                      backgroundColor: spec.bg,
                      borderColor: spec.border,
                      opacity: cooldown ? 0.65 : 1,
                    },
                    pressed && { transform: [{ scale: 0.9 }] },
                    Platform.OS === "web" && !cooldown
                      ? ({ cursor: "pointer" } as any)
                      : null,
                  ]}
                >
                  <Text
                    style={[
                      reactStyles.emojiGlyph,
                      { fontSize: glyphSize, lineHeight: glyphSize + 4 },
                    ]}
                  >
                    {spec.emoji}
                  </Text>
                </Pressable>
              </Animated.View>
            );
          })}
        </View>
      </View>
    );
  }
);

const reactStyles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: XO_PALETTE.surfaceCard,
    borderWidth: 1,
    borderColor: "rgba(30, 41, 59, 0.85)",
    gap: 8,
  },
  label: {
    color: XO_PALETTE.onSurfaceVariant,
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.8,
  },
  buttonsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  btn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  emojiGlyph: {
    fontSize: 19,
    lineHeight: 23,
    textAlign: "center",
  },
});
