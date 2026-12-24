import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Pressable,
  Image,
  ScrollView,
  Animated,
  StyleSheet,
  Platform,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialIcons } from "@expo/vector-icons";
import { useAuth } from "../../context/authContext";
import { isAccountBanned } from "../BannedAccountBanner";
import { useReducedMotion } from "../../lib/motion/useReducedMotion";
import { haptics } from "../../lib/haptcs";
import { playTickSound } from "../../lib/pinTickAudio";
import Avatar from "../ui/Avatar";
import {
  RealSpinIcon,
  FivePlayerSpinIcon,
  XoBattleIcon,
  RpsBattleIcon,
} from "./GameQuickIcons";

const xoPhBannerImg = require("../../assets/dashboard/xo-ph-banner.jpeg");
const xoArtImg = require("../../assets/dashboard/xo-foreground.webp");
const realSpinArtImg = require("../../assets/dashboard/spin-win-foreground.png");
const fivePSpinArtImg = require("../../assets/images/3d-5p-spin.png");
const rpsPhTopBannerImg = require("../../assets/dashboard/rps-ph-top-banner.jpeg");
const rpsArtImg = require("../../assets/dashboard/rps-foreground.webp");
const trophyArtImg = require("../../assets/promotions/promo-trophy-object-v2.webp");

export interface WeeklyLeaderChampion {
  rank: number;
  username: string;
  avatar?: string;
  prize: number;
}

export interface MobileHomeViewProps {
  width: number;
  isEN: boolean;
  railLive?: { current: number; activeRoundId: string | null };
  fivePlayerLive?: { current: number; max: number; activeRoundId: string | null };
  weeklyChampions?: WeeklyLeaderChampion[];
  onOpenRealSpin: () => void;
  onOpenFivePlayerSpin: () => void;
  onOpenRps: () => void;
  onOpenRpsFriendMatch: () => void;
  onOpenXo: () => void;
  onOpenXoFriendMatch: () => void;
  onOpenLeaderboard: () => void;
}

type BannerId = "xo" | "spin" | "rps";
type QuickKey = "realSpin" | "fiveP" | "rps" | "xo";

export const MobileHomeView: React.FC<MobileHomeViewProps> = memo(function MobileHomeView({
  width,
  isEN,
  railLive = { current: 0, activeRoundId: null },
  fivePlayerLive = { current: 0, max: 5, activeRoundId: null },
  weeklyChampions = [],
  onOpenRealSpin,
  onOpenFivePlayerSpin,
  onOpenRps,
  onOpenRpsFriendMatch,
  onOpenXo,
  onOpenXoFriendMatch,
  onOpenLeaderboard,
}) {
  const { user } = useAuth();
  const accountBanned = isAccountBanned(user);
  const reducedMotion = useReducedMotion();

  const [bannerIdx, setBannerIdx] = useState(0);
  const [liveIdx, setLiveIdx] = useState(0);
  const [activeQuick, setActiveQuick] = useState<QuickKey | null>(null);

  const bannerOpacity = useRef(new Animated.Value(1)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const bannerIdxRef = useRef(0);
  const liveScrollRef = useRef<ScrollView>(null);
  const bannerTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    bannerIdxRef.current = bannerIdx;
  }, [bannerIdx]);

  const safeWidth = Math.max(width || 360, 320);
  const contentWidth = safeWidth - 28;
  const liveCardWidth = Math.min(Math.max(Math.round(contentWidth * 0.78), 240), 320);
  const liveGap = 12;

  const slides = useMemo(
    () => [
      {
        id: "xo" as BannerId,
        badge: isEN ? "Classic 1v1" : "1v1 ጨዋታ",
        title: isEN ? "XO Battle • Win ETB" : "XO ጨዋታ • ብር ያሸንፉ",
        desc: isEN
          ? "Think, move, and win against live players or friends."
          : "ከተጫዋቾች ወይም ከጓደኞችዎ ጋር ተጫውተው ያሸንፉ።",
        cta: isEN ? "Play XO Now" : "XO ይጫወቱ",
        accent: "#93C5FD",
        badgeBg: "rgba(37, 99, 235, 0.24)",
        badgeBorder: "rgba(59, 130, 246, 0.42)",
        glow: "rgba(37, 99, 235, 0.16)",
        art: xoPhBannerImg,
        fullBleedArt: true,
      },
      {
        id: "spin" as BannerId,
        badge: isEN ? "Spin Wheel" : "የዕድል መንኰራኵር",
        title: isEN ? "Spin & Win • Jackpot" : "Spin & Win • ትልቅ ሽልማት",
        desc: isEN
          ? "Join live multiplier spins & 5-player rooms for instant rewards."
          : "በቀጥታ እሽክርክሪት እና ባለ 5 ተጫዋች ክፍሎች ሽልማት ይውሰዱ።",
        cta: isEN ? "Play Spin Now" : "Spin ይጫወቱ",
        accent: "#FDA4AF",
        badgeBg: "rgba(225, 29, 72, 0.24)",
        badgeBorder: "rgba(253, 164, 175, 0.36)",
        glow: "rgba(225, 29, 72, 0.20)",
        art: realSpinArtImg,
        fullBleedArt: false,
      },
      {
        id: "rps" as BannerId,
        badge: isEN ? "1v1 Duel" : "1v1 ፍልሚያ",
        title: isEN ? "RPS Battle • Win ETB" : "RPS ፍልሚያ • ብር ያሸንፉ",
        desc: isEN
          ? "Outsmart your rival in Rock, Paper, Scissors to win fast prizes."
          : "በድንጋይ ወረቀት መቀስ ተቀናቃኝዎን አሸንፈው ብር ይውሰዱ።",
        cta: isEN ? "Play RPS Now" : "RPS ይጫወቱ",
        accent: "#7DF4FF",
        badgeBg: "rgba(0, 210, 255, 0.18)",
        badgeBorder: "rgba(0, 210, 255, 0.35)",
        glow: "rgba(0, 210, 255, 0.16)",
        art: rpsPhTopBannerImg,
        fullBleedArt: true,
      },
    ],
    [isEN]
  );

  const railHasLive = railLive.current > 0 || Boolean(railLive.activeRoundId);
  const fiveMax = fivePlayerLive.max || 5;
  const fiveCurrent = Math.max(0, Math.min(fiveMax, fivePlayerLive.current));
  const fiveHasLive = fiveCurrent > 0 || Boolean(fivePlayerLive.activeRoundId);
  const fiveSlotsLeft = Math.max(0, fiveMax - fiveCurrent);
  const anyLiveSpin = railHasLive || fiveHasLive;

  useEffect(() => {
    if (reducedMotion || !anyLiveSpin) {
      pulseAnim.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 0.4,
          duration: 900,
          useNativeDriver: Platform.OS !== "web",
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 900,
          useNativeDriver: Platform.OS !== "web",
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulseAnim, reducedMotion, anyLiveSpin]);

  const transitionBannerTo = useCallback(
    (nextIndex: number) => {
      if (reducedMotion) {
        setBannerIdx(nextIndex);
        return;
      }
      Animated.timing(bannerOpacity, {
        toValue: 0.15,
        duration: 140,
        useNativeDriver: Platform.OS !== "web",
      }).start(() => {
        setBannerIdx(nextIndex);
        Animated.timing(bannerOpacity, {
          toValue: 1,
          duration: 180,
          useNativeDriver: Platform.OS !== "web",
        }).start();
      });
    },
    [bannerOpacity, reducedMotion]
  );

  const startBannerRotation = useCallback(() => {
    if (bannerTimerRef.current) {
      clearInterval(bannerTimerRef.current);
      bannerTimerRef.current = null;
    }
    if (reducedMotion) return;
    bannerTimerRef.current = setInterval(() => {
      transitionBannerTo((bannerIdxRef.current + 1) % 3);
    }, 5000);
  }, [reducedMotion, transitionBannerTo]);

  useEffect(() => {
    startBannerRotation();
    return () => {
      if (bannerTimerRef.current) clearInterval(bannerTimerRef.current);
    };
  }, [startBannerRotation]);

  const handleSelectBannerDot = (index: number) => {
    haptics.tap();
    playTickSound();
    transitionBannerTo(index);
    startBannerRotation();
  };

  const activeSlide = slides[bannerIdx] || slides[0];

  const handleBannerCta = () => {
    if (accountBanned) return;
    haptics.impact();
    playTickSound();
    if (activeSlide.id === "xo") onOpenXo();
    else if (activeSlide.id === "spin") onOpenRealSpin();
    else onOpenRps();
  };

  const handleLiveScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = e.nativeEvent.contentOffset.x;
    const idx = Math.round(x / (liveCardWidth + liveGap));
    const clamped = Math.max(0, Math.min(1, idx));
    if (clamped !== liveIdx) {
      setLiveIdx(clamped);
    }
  };

  const scrollToLiveCard = (idx: number) => {
    haptics.tap();
    playTickSound();
    setLiveIdx(idx);
    liveScrollRef.current?.scrollTo({
      x: idx * (liveCardWidth + liveGap),
      y: 0,
      animated: !reducedMotion,
    });
  };

  const quickButtons: {
    key: QuickKey;
    label: string;
    a11y: string;
    onPress: () => void;
    badgeText?: string;
    renderIcon: (active: boolean) => React.ReactNode;
  }[] = [
    {
      key: "realSpin",
      label: isEN ? "Real Spin" : "ሪል ስፒን",
      a11y: isEN ? "Real Spin" : "ሪል ስፒን",
      onPress: onOpenRealSpin,
      renderIcon: (active) => <RealSpinIcon size={28} active={active} />,
    },
    {
      key: "fiveP",
      label: isEN ? "5P Room" : "ባለ 5 ክፍል",
      a11y: isEN ? "5P Room" : "ባለ 5 ክፍል",
      onPress: onOpenFivePlayerSpin,
      badgeText: `${fiveCurrent}/${fiveMax}`,
      renderIcon: (active) => <FivePlayerSpinIcon size={30} active={active} />,
    },
    {
      key: "rps",
      label: "RPS 1v1",
      a11y: "RPS 1v1",
      onPress: onOpenRps,
      renderIcon: (active) => <RpsBattleIcon size={28} active={active} />,
    },
    {
      key: "xo",
      label: isEN ? "XO Battle" : "XO ጨዋታ",
      a11y: isEN ? "XO Battle" : "XO ጨዋታ",
      onPress: onOpenXo,
      renderIcon: (active) => <XoBattleIcon size={26} active={active} />,
    },
  ];

  return (
    <View style={s.container}>
      {/* 1. Auto-Rotating Hero Promo Banner */}
      <View style={s.heroCard}>
        <Image
          source={activeSlide.art}
          style={activeSlide.fullBleedArt ? s.heroArtFull : s.heroArt}
          resizeMode="cover"
        />
        <LinearGradient
          colors={
            activeSlide.fullBleedArt
              ? ["rgba(10, 13, 20, 0.88)", "rgba(10, 13, 20, 0.54)", "rgba(10, 13, 20, 0.08)"]
              : ["#10141E", "rgba(16, 20, 30, 0.82)", "rgba(16, 20, 30, 0.14)"]
          }
          locations={[0, 0.52, 1]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={StyleSheet.absoluteFill}
        />

        <Animated.View style={[s.heroContent, { opacity: bannerOpacity }]}>
          <View>
            <Text style={s.heroTitle} numberOfLines={2}>
              {activeSlide.title}
            </Text>
            <Text style={s.heroDesc} numberOfLines={2}>
              {activeSlide.desc}
            </Text>
          </View>

          <TouchableOpacity
            onPress={handleBannerCta}
            activeOpacity={0.86}
            disabled={accountBanned}
            accessibilityRole="button"
            accessibilityLabel={activeSlide.cta}
            accessibilityState={{ disabled: accountBanned }}
            style={[
              s.heroCtaBtn,
              activeSlide.id === "spin" && s.heroCtaBtnSpin,
              accountBanned && s.disabledBtn,
            ]}
          >
            <Text style={[s.heroCtaText, activeSlide.id === "spin" && { color: "#FFFFFF" }]}>
              {activeSlide.cta}
            </Text>
          </TouchableOpacity>
        </Animated.View>

        <View style={s.heroDotsRow}>
          {slides.map((sl, i) => {
            const active = i === bannerIdx;
            const activeDotStyle = sl.id === "spin" ? s.dotPillSpinActive : s.dotPillActive;
            return (
              <TouchableOpacity
                key={sl.id}
                onPress={() => handleSelectBannerDot(i)}
                hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
                accessibilityRole="button"
                accessibilityLabel={`${sl.title} slide`}
                style={[
                  s.dotPill,
                  active ? activeDotStyle : s.dotPillInactive,
                ]}
              />
            );
          })}
        </View>
      </View>

      {/* 2. 4-Icon Quick Launch Row (Monochrome at rest -> Color smoothly on hover/press) */}
      <View style={s.quickGrid}>
        {quickButtons.map((btn) => (
          <Pressable
            key={btn.key}
            onPress={() => {
              if (accountBanned) return;
              haptics.impact();
              playTickSound();
              btn.onPress();
            }}
            onHoverIn={() => setActiveQuick(btn.key)}
            onHoverOut={() => setActiveQuick((cur) => (cur === btn.key ? null : cur))}
            onPressIn={() => setActiveQuick(btn.key)}
            onPressOut={() => setActiveQuick((cur) => (cur === btn.key ? null : cur))}
            disabled={accountBanned}
            accessibilityRole="button"
            accessibilityLabel={btn.a11y}
            accessibilityState={{ disabled: accountBanned }}
            style={({ hovered, pressed }: any) => {
              const isLit = hovered || pressed || activeQuick === btn.key;
              return [s.quickItem, accountBanned && s.disabledBtn, isLit && s.quickItemHover];
            }}
          >
            {({ hovered, pressed }: any) => {
              const isLit = hovered || pressed || activeQuick === btn.key;
              return (
                <>
                  <View style={[s.quickIconBox, isLit && s.quickIconBoxHover]}>
                    {btn.renderIcon(isLit)}
                    {btn.badgeText && (
                      <View style={s.quickRoomBadge}>
                        <Text style={s.quickRoomBadgeText}>{btn.badgeText}</Text>
                      </View>
                    )}
                  </View>
                  <Text style={[s.quickLabel, isLit && { color: "#F1F5F9" }]} numberOfLines={1}>
                    {btn.label}
                  </Text>
                </>
              );
            }}
          </Pressable>
        ))}
      </View>

      {/* 3. Live Games Horizontal 2-Room Carousel (Real data: Open Room when idle, Join Room when live) */}
      <View style={s.sectionBlock}>
        <View style={s.sectionHeader}>
          <View style={s.sectionTitleRow}>
            <Text style={s.sectionTitle}>{isEN ? "Live Games" : "የቀጥታ ጨዋታዎች"}</Text>
            <Animated.View
              style={[
                s.livePulseDot,
                !anyLiveSpin && { backgroundColor: "#64748B" },
                { opacity: anyLiveSpin ? pulseAnim : 1 },
              ]}
            />
          </View>
          <Text style={s.sectionHint}>{isEN ? "Swipe rooms" : "ክፍሎችን ያንሸራትቱ"}</Text>
        </View>

        <ScrollView
          ref={liveScrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={liveCardWidth + liveGap}
          decelerationRate="fast"
          onScroll={handleLiveScroll}
          scrollEventThrottle={16}
          contentContainerStyle={{ gap: liveGap, paddingRight: 8 }}
        >
          {/* Room 1: Real Spin */}
          <View style={[s.liveCard, { width: liveCardWidth }]}>
            <View style={s.liveCardTop}>
              <View style={s.liveArtBox}>
                <Image source={realSpinArtImg} style={s.liveArtImg} resizeMode="cover" />
              </View>
              <View style={s.liveCardMeta}>
                <View style={s.pillRow}>
                  <View style={s.neutralPill}>
                    <Text style={s.neutralPillText}>{isEN ? "Main" : "ዋና"}</Text>
                  </View>
                  <View style={railHasLive ? s.openPill : s.neutralPill}>
                    <Text style={railHasLive ? s.openPillText : s.neutralPillText}>
                      {railHasLive ? (isEN ? "Active" : "ክፍት") : isEN ? "Ready" : "ዝግጁ"}
                    </Text>
                  </View>
                </View>
                <Text style={s.liveTitle} numberOfLines={1}>
                  {isEN ? "Real Spin" : "ሪል ስፒን"}
                </Text>
                <Text style={s.liveSubtitle} numberOfLines={1}>
                  {railHasLive
                    ? isEN
                      ? `${railLive.current} player${railLive.current === 1 ? "" : "s"} in wheel`
                      : `${railLive.current} ተጫዋቾች በመጫወት ላይ`
                    : isEN
                    ? "Open a room to start spinning"
                    : "ጨዋታ ለመጀመር ክፍል ይክፈቱ"}
                </Text>
              </View>
            </View>

            <View style={s.liveCardFooter}>
              <View style={s.liveNowRow}>
                <View style={[s.liveNowDot, !railHasLive && { backgroundColor: "#64748B" }]} />
                <Text style={s.liveNowText}>
                  {railHasLive
                    ? isEN
                      ? "Live now"
                      : "አሁን ቀጥታ"
                    : isEN
                    ? "No active round"
                    : "ንቁ ዙር የለም"}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  if (accountBanned) return;
                  haptics.impact();
                  playTickSound();
                  onOpenRealSpin();
                }}
                disabled={accountBanned}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel={
                  railHasLive
                    ? isEN
                      ? "Join Real Spin"
                      : "ሪል ስፒን ይቀላቀሉ"
                    : isEN
                    ? "Open Real Spin room"
                    : "የሪል ስፒን ክፍል ክፈት"
                }
                accessibilityState={{ disabled: accountBanned }}
                style={[s.liveActionBtn, accountBanned && s.disabledBtn]}
              >
                <Text style={s.liveActionText}>
                  {railHasLive
                    ? isEN
                      ? "Join Room"
                      : "ክፍል ግባ"
                    : isEN
                    ? "Open Room"
                    : "ክፍል ክፈት"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Room 2: 5-Player Spin Room */}
          <View style={[s.liveCard, { width: liveCardWidth }]}>
            <View style={s.liveCardTop}>
              <View style={s.liveArtBox}>
                <Image source={fivePSpinArtImg} style={s.liveArtImg} resizeMode="cover" />
              </View>
              <View style={s.liveCardMeta}>
                <View style={s.pillRow}>
                  <View style={s.spinPill}>
                    <Text style={s.spinPillText}>{isEN ? "5P Room" : "ባለ 5 ክፍል"}</Text>
                  </View>
                  <View style={s.neutralPill}>
                    <Text style={[s.neutralPillText, { color: "#F1F5F9", fontVariant: ["tabular-nums"] }]}>
                      {fiveCurrent}/{fiveMax}
                    </Text>
                  </View>
                </View>
                <Text style={s.liveTitle} numberOfLines={1}>
                  {isEN ? "5-Player Spin" : "ባለ 5 ተጫዋች ስፒን"}
                </Text>
                <Text style={s.liveSubtitle} numberOfLines={1}>
                  {fiveHasLive
                    ? fiveSlotsLeft > 0
                      ? isEN
                        ? `${fiveSlotsLeft} slots left • Starts full`
                        : `${fiveSlotsLeft} ቦታ ቀርቷል • ሲሞላ ይጀምራል`
                      : isEN
                      ? "Room full • Round starting"
                      : "ክፍል ሞልቷል • እየተጀመረ ነው"
                    : isEN
                    ? "No players yet • Starts at 5"
                    : "ገና ተጫዋች የለም • 5 ሲሞላ ይጀምራል"}
                </Text>
              </View>
            </View>

            <View style={s.liveCardFooter}>
              <View style={s.liveNowRow}>
                <View style={[s.liveNowDot, !fiveHasLive && { backgroundColor: "#64748B" }]} />
                <Text style={s.liveNowText}>
                  {fiveHasLive
                    ? isEN
                      ? "Live now"
                      : "አሁን ቀጥታ"
                    : isEN
                    ? "Room empty"
                    : "ክፍሉ ባዶ ነው"}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  if (accountBanned) return;
                  haptics.impact();
                  playTickSound();
                  onOpenFivePlayerSpin();
                }}
                disabled={accountBanned}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel={
                  fiveHasLive
                    ? isEN
                      ? "Join 5-Player Spin room"
                      : "ባለ 5 ክፍል ይቀላቀሉ"
                    : isEN
                    ? "Open 5-Player Spin room"
                    : "ባለ 5 ክፍል ክፈት"
                }
                accessibilityState={{ disabled: accountBanned }}
                style={[s.liveActionBtn, accountBanned && s.disabledBtn]}
              >
                <Text style={s.liveActionText}>
                  {fiveHasLive
                    ? isEN
                      ? "Join Room"
                      : "ክፍል ግባ"
                    : isEN
                    ? "Open Room"
                    : "ክፍል ክፈት"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>

        <View style={s.liveDotsRow}>
          {[0, 1].map((idx) => {
            const active = liveIdx === idx;
            return (
              <TouchableOpacity
                key={idx}
                onPress={() => scrollToLiveCard(idx)}
                hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel={`Live room ${idx + 1}`}
                style={[s.dotPill, active ? s.dotPillSpinActive : s.dotPillInactive]}
              />
            );
          })}
        </View>
      </View>

      {/* 4. 1v1 Games 2-Column Grid */}
      <View style={s.sectionBlock}>
        <View style={s.sectionHeader}>
          <Text style={s.sectionTitle}>{isEN ? "1v1 Games" : "የ1 ለ 1 ጨዋታዎች"}</Text>
          <Text style={s.sectionHint}>{isEN ? "Quick match" : "ፈጣን ግጥሚያ"}</Text>
        </View>

        <View style={s.duelGrid}>
          {/* RPS Battle */}
          <View style={s.duelCard}>
            <View style={s.duelTopRow}>
              <View style={s.duelArtBox}>
                <Image source={rpsArtImg} style={s.duelArtImg} resizeMode="cover" />
              </View>
              <View style={[s.duelBadge, { backgroundColor: "rgba(0, 210, 255, 0.16)", borderColor: "rgba(0, 210, 255, 0.32)" }]}>
                <Text style={[s.duelBadgeText, { color: "#7DF4FF" }]}>1v1</Text>
              </View>
            </View>

            <View style={s.duelTextBlock}>
              <Text style={s.duelTitle} numberOfLines={1}>
                {isEN ? "RPS Battle" : "RPS ፍልሚያ"}
              </Text>
              <Text style={s.duelSubtitle} numberOfLines={1}>
                {isEN ? "Rock • Paper • Scissors" : "ድንጋይ • ወረቀት • መቀስ"}
              </Text>
            </View>

            <View style={s.duelActions}>
              <TouchableOpacity
                onPress={() => {
                  if (accountBanned) return;
                  haptics.impact();
                  playTickSound();
                  onOpenRps();
                }}
                disabled={accountBanned}
                activeOpacity={0.86}
                accessibilityRole="button"
                accessibilityLabel={isEN ? "Play RPS Battle" : "RPS ይጫወቱ"}
                accessibilityState={{ disabled: accountBanned }}
                style={[s.primaryCardBtn, accountBanned && s.disabledBtn]}
              >
                <Text style={s.primaryCardBtnText}>{isEN ? "Play Now" : "አሁን ተጫወት"}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  if (accountBanned) return;
                  haptics.tap();
                  playTickSound();
                  onOpenRpsFriendMatch();
                }}
                disabled={accountBanned}
                activeOpacity={0.84}
                accessibilityRole="button"
                accessibilityLabel={isEN ? "Play RPS with Friend" : "ከጓደኛ ጋር RPS"}
                accessibilityState={{ disabled: accountBanned }}
                style={[s.secondaryCardBtn, accountBanned && s.disabledBtn]}
              >
                <MaterialIcons name="person-add" size={14} color="#CBD5E1" />
                <Text style={s.secondaryCardBtnText} numberOfLines={1}>
                  {isEN ? "Play with Friend" : "ከጓደኛ ጋር"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* XO Battle */}
          <View style={s.duelCard}>
            <View style={s.duelTopRow}>
              <View style={s.duelArtBox}>
                <Image source={xoArtImg} style={s.duelArtImg} resizeMode="cover" />
              </View>
              <View style={s.xoBadge}>
                <Text style={s.xoBadgeText}>1v1</Text>
              </View>
            </View>

            <View style={s.duelTextBlock}>
              <Text style={s.duelTitle} numberOfLines={1}>
                {isEN ? "XO Battle" : "XO ጨዋታ"}
              </Text>
              <Text style={s.duelSubtitle} numberOfLines={1}>
                {isEN ? "Think • Move • Win" : "አስብ • ተጫወት • አሸንፍ"}
              </Text>
            </View>

            <View style={s.duelActions}>
              <TouchableOpacity
                onPress={() => {
                  if (accountBanned) return;
                  haptics.impact();
                  playTickSound();
                  onOpenXo();
                }}
                disabled={accountBanned}
                activeOpacity={0.86}
                accessibilityRole="button"
                accessibilityLabel={isEN ? "Play XO Battle" : "XO ይጫወቱ"}
                accessibilityState={{ disabled: accountBanned }}
                style={[s.primaryCardBtn, accountBanned && s.disabledBtn]}
              >
                <Text style={s.primaryCardBtnText}>{isEN ? "Play Now" : "አሁን ተጫወት"}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  if (accountBanned) return;
                  haptics.tap();
                  playTickSound();
                  onOpenXoFriendMatch();
                }}
                disabled={accountBanned}
                activeOpacity={0.84}
                accessibilityRole="button"
                accessibilityLabel={isEN ? "Play XO with Friend" : "ከጓደኛ ጋር XO"}
                accessibilityState={{ disabled: accountBanned }}
                style={[s.secondaryCardBtn, accountBanned && s.disabledBtn]}
              >
                <MaterialIcons name="person-add" size={14} color="#CBD5E1" />
                <Text style={s.secondaryCardBtnText} numberOfLines={1}>
                  {isEN ? "Play with Friend" : "ከጓደኛ ጋር"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>

      {/* 5. Weekly Leaderboard (Real Top 3 Leaders when present, promo banner only if empty) */}
      <View style={s.sectionBlock}>
        <View style={s.sectionHeader}>
          <Text style={s.sectionTitle}>
            {isEN ? "Weekly Leaderboard" : "የሳምንቱ አሸናፊዎች"}
          </Text>
          <TouchableOpacity
            onPress={() => {
              haptics.tap();
              playTickSound();
              onOpenLeaderboard();
            }}
            activeOpacity={0.75}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel={isEN ? "View all leaderboard" : "ሁሉንም ደረጃዎች እይ"}
            style={s.viewAllBtn}
          >
            <Text style={s.viewAllText}>{isEN ? "View all" : "ሁሉንም እይ"}</Text>
            <MaterialIcons name="chevron-right" size={16} color="#E2E8F0" />
          </TouchableOpacity>
        </View>

        {weeklyChampions.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 10, paddingVertical: 2 }}
          >
            {weeklyChampions.slice(0, 3).map((champ) => {
              const rankBadgeBg =
                champ.rank === 1 ? "#00D2FF" : champ.rank === 2 ? "#3B82F6" : "#475569";
              const rankBadgeFg = champ.rank === 1 ? "#04131A" : "#FFFFFF";
              const rankOrdinal =
                champ.rank === 1 ? "1st" : champ.rank === 2 ? "2nd" : "3rd";

              return (
                <TouchableOpacity
                  key={champ.rank}
                  activeOpacity={0.84}
                  onPress={() => {
                    haptics.tap();
                    playTickSound();
                    onOpenLeaderboard();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`${champ.username}, rank ${champ.rank}, ${champ.prize} ETB`}
                  style={s.champCard}
                >
                  <View style={{ position: "relative" }}>
                    <Avatar uri={champ.avatar} name={champ.username} size={38} />
                    <View style={[s.champRankBadge, { backgroundColor: rankBadgeBg }]}>
                      <Text style={[s.champRankText, { color: rankBadgeFg }]}>{champ.rank}</Text>
                    </View>
                  </View>
                  <View style={{ minWidth: 0 }}>
                    <Text style={s.champName} numberOfLines={1}>
                      {champ.username}
                    </Text>
                    <Text style={s.champPrize} numberOfLines={1}>
                      <Text style={{ color: "#E2E8F0", fontWeight: "700" }}>{rankOrdinal}</Text> •{" "}
                      {champ.prize.toLocaleString()} ETB
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        ) : (
          <TouchableOpacity
            onPress={() => {
              haptics.tap();
              playTickSound();
              onOpenLeaderboard();
            }}
            activeOpacity={0.86}
            accessibilityRole="button"
            accessibilityLabel={isEN ? "Top Champions Prize Pool Leaderboard" : "የሳምንቱ ሻምፒዮና ሽልማቶች"}
            style={s.leaderCardWrap}
          >
            <LinearGradient
              colors={["#161C28", "#1E2636", "rgba(225, 29, 72, 0.14)"]}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={s.leaderCardInner}
            >
              <View style={s.leaderCopy}>
                <Text style={s.leaderEyebrow}>{isEN ? "WEEKLY RACE" : "ሳምንታዊ ውድድር"}</Text>
                <Text style={s.leaderTitle} numberOfLines={1}>
                  {isEN ? "Top Champions Prize Pool" : "የሳምንቱ ሻምፒዮና ሽልማት"}
                </Text>
                <Text style={s.leaderDesc} numberOfLines={2}>
                  {isEN
                    ? "Play matches to climb the ranks & win prizes"
                    : "ደረጃዎን ከፍ ለማድረግ እና ሽልማት ለማሸነፍ ይጫወቱ"}
                </Text>
              </View>
              <Image source={trophyArtImg} style={s.leaderTrophyImg} resizeMode="contain" />
            </LinearGradient>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
});

const s = StyleSheet.create({
  container: {
    width: "100%",
    gap: 20,
    paddingTop: 4,
  },
  disabledBtn: {
    opacity: 0.45,
  },

  // ── 1. Hero Promo Banner ──
  heroCard: {
    borderRadius: 24,
    backgroundColor: "#161C28",
    borderWidth: 1,
    borderColor: "#232C3F",
    overflow: "hidden",
    minHeight: 176,
    padding: 18,
    justifyContent: "space-between",
    gap: 14,
    position: "relative",
  },
  heroArt: {
    position: "absolute",
    top: 0,
    bottom: 0,
    right: 0,
    width: "56%",
    height: "100%",
  },
  heroArtFull: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
  },
  heroGlow: {
    position: "absolute",
    bottom: -36,
    left: -36,
    width: 140,
    height: 140,
    borderRadius: 70,
  },
  heroContent: {
    position: "relative",
    zIndex: 2,
    alignItems: "flex-start",
    gap: 10,
    maxWidth: "75%",
  },
  heroBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 9999,
    borderWidth: 1,
  },
  heroBadgeText: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  heroTitle: {
    color: "#FFFFFF",
    fontSize: 19,
    fontWeight: "800",
    lineHeight: 24,
  },
  heroDesc: {
    color: "#CBD5E1",
    fontSize: 12,
    lineHeight: 17,
    marginTop: 5,
  },
  heroCtaBtn: {
    marginTop: 2,
    paddingHorizontal: 16,
    paddingVertical: 10,
    minHeight: 40,
    borderRadius: 12,
    backgroundColor: "#00D2FF",
    justifyContent: "center",
    alignItems: "center",
  },
  heroCtaBtnSpin: {
    backgroundColor: "#E11D48",
  },
  heroCtaBtnRps: {
    backgroundColor: "#F59E0B",
  },
  heroCtaText: {
    color: "#04131A",
    fontSize: 12.5,
    fontWeight: "800",
  },
  heroDotsRow: {
    position: "relative",
    zIndex: 2,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  dotPill: {
    height: 6,
    borderRadius: 9999,
  },
  dotPillActive: {
    width: 24,
    backgroundColor: "#00D2FF",
  },
  dotPillSpinActive: {
    width: 24,
    backgroundColor: "#E11D48",
  },
  dotPillRpsActive: {
    width: 24,
    backgroundColor: "#F59E0B",
  },
  dotPillInactive: {
    width: 6,
    backgroundColor: "rgba(148, 163, 184, 0.40)",
  },

  // ── 2. Quick Launch Row ──
  quickGrid: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  quickItem: {
    flex: 1,
    alignItems: "center",
    gap: 6,
    minHeight: 44,
  },
  quickItemHover: {
    transform: [{ translateY: -2 }],
  },
  quickIconBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: "#161C28",
    borderWidth: 1,
    borderColor: "#232C3F",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  quickIconBoxHover: {
    borderColor: "#3B4760",
    backgroundColor: "#1B2232",
  },
  quickRoomBadge: {
    position: "absolute",
    top: -4,
    right: -4,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 9999,
    backgroundColor: "#E11D48",
    borderWidth: 2,
    borderColor: "#0A0D14",
  },
  quickRoomBadgeText: {
    color: "#FFFFFF",
    fontSize: 9,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  quickLabel: {
    color: "#94A3B8",
    fontSize: 11,
    fontWeight: "600",
    textAlign: "center",
  },

  // ── Section Shared Header ──
  sectionBlock: {
    gap: 12,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 2,
  },
  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sectionTitle: {
    color: "#F1F5F9",
    fontSize: 15,
    fontWeight: "700",
  },
  livePulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#10B981",
  },
  sectionHint: {
    color: "#94A3B8",
    fontSize: 11,
    fontWeight: "500",
  },

  // ── 3. Live Games Carousel ──
  liveCard: {
    backgroundColor: "#161C28",
    borderWidth: 1,
    borderColor: "#232C3F",
    borderRadius: 24,
    padding: 16,
    gap: 12,
  },
  liveCardTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  liveArtBox: {
    width: 56,
    height: 56,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: "#1E2636",
    borderWidth: 1,
    borderColor: "#232C3F",
    flexShrink: 0,
  },
  liveArtImg: {
    width: "100%",
    height: "100%",
  },
  liveCardMeta: {
    flex: 1,
    minWidth: 0,
  },
  pillRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 4,
  },
  neutralPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: "#1E2636",
  },
  neutralPillText: {
    color: "#94A3B8",
    fontSize: 10,
    fontWeight: "700",
  },
  openPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: "rgba(16, 185, 129, 0.16)",
  },
  openPillText: {
    color: "#10B981",
    fontSize: 10,
    fontWeight: "700",
  },
  spinPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: "rgba(225, 29, 72, 0.22)",
  },
  spinPillText: {
    color: "#FDA4AF",
    fontSize: 10,
    fontWeight: "700",
  },
  liveTitle: {
    color: "#F1F5F9",
    fontSize: 15,
    fontWeight: "700",
  },
  liveSubtitle: {
    color: "#94A3B8",
    fontSize: 11,
    marginTop: 2,
  },
  liveCardFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#232C3F",
    paddingTop: 12,
  },
  liveNowRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  liveNowDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#10B981",
  },
  liveNowText: {
    color: "#94A3B8",
    fontSize: 11,
    fontWeight: "500",
  },
  liveActionBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 40,
    borderRadius: 12,
    backgroundColor: "#E11D48",
    justifyContent: "center",
    alignItems: "center",
  },
  liveActionText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800",
  },
  liveDotsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },

  // ── 4. 1v1 Games Grid ──
  duelGrid: {
    flexDirection: "row",
    gap: 12,
  },
  duelCard: {
    flex: 1,
    minWidth: 0,
    backgroundColor: "#161C28",
    borderWidth: 1,
    borderColor: "#232C3F",
    borderRadius: 24,
    padding: 13,
    gap: 10,
  },
  duelTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 6,
  },
  duelArtBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#1E2636",
  },
  duelArtImg: {
    width: "100%",
    height: "100%",
  },
  duelBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 9999,
    backgroundColor: "#1E2636",
  },
  duelBadgeText: {
    color: "#E2E8F0",
    fontSize: 10,
    fontWeight: "700",
  },
  xoBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 9999,
    backgroundColor: "rgba(37, 99, 235, 0.22)",
  },
  xoBadgeText: {
    color: "#93C5FD",
    fontSize: 10,
    fontWeight: "700",
  },
  duelTextBlock: {
    gap: 2,
  },
  duelTitle: {
    color: "#F1F5F9",
    fontSize: 15,
    fontWeight: "700",
  },
  duelSubtitle: {
    color: "#94A3B8",
    fontSize: 11,
  },
  duelActions: {
    gap: 6,
    marginTop: 2,
  },
  primaryCardBtn: {
    width: "100%",
    minHeight: 40,
    borderRadius: 12,
    backgroundColor: "#00D2FF",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  primaryCardBtnRps: {
    backgroundColor: "#F59E0B",
  },
  primaryCardBtnText: {
    color: "#04131A",
    fontSize: 12,
    fontWeight: "800",
  },
  secondaryCardBtn: {
    width: "100%",
    minHeight: 42,
    borderRadius: 12,
    backgroundColor: "#1E2636",
    borderWidth: 1,
    borderColor: "#232C3F",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingHorizontal: 6,
  },
  secondaryCardBtnText: {
    color: "#F1F5F9",
    fontSize: 11,
    fontWeight: "600",
    flexShrink: 1,
  },

  // ── 5. Weekly Leaderboard (Champions Cards + Fallback Banner) ──
  viewAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    minHeight: 44,
    paddingHorizontal: 6,
  },
  viewAllText: {
    color: "#E2E8F0",
    fontSize: 12,
    fontWeight: "600",
  },
  champCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#161C28",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#232C3F",
    paddingVertical: 10,
    paddingHorizontal: 12,
    paddingRight: 16,
  },
  champRankBadge: {
    position: "absolute",
    bottom: -3,
    right: -3,
    width: 17,
    height: 17,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: "#0A0D14",
  },
  champRankText: {
    color: "#FFFFFF",
    fontSize: 9.5,
    fontWeight: "800",
  },
  champName: {
    color: "#F1F5F9",
    fontSize: 13,
    fontWeight: "700",
    maxWidth: 118,
  },
  champPrize: {
    color: "#94A3B8",
    fontSize: 11,
    fontWeight: "600",
    marginTop: 2,
  },
  leaderCardWrap: {
    borderRadius: 20,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#232C3F",
  },
  leaderCardInner: {
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  leaderCopy: {
    flex: 1,
    minWidth: 0,
  },
  leaderEyebrow: {
    color: "#FDA4AF",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.9,
    textTransform: "uppercase",
  },
  leaderTitle: {
    color: "#F1F5F9",
    fontSize: 14,
    fontWeight: "700",
    marginTop: 2,
  },
  leaderDesc: {
    color: "#94A3B8",
    fontSize: 11,
    marginTop: 3,
    lineHeight: 16,
  },
  leaderTrophyImg: {
    width: 60,
    height: 60,
    flexShrink: 0,
  },
});
