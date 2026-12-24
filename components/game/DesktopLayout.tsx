// components/game/DesktopLayout.tsx
// Full desktop & tablet layout for XOET gaming platform.
// Strictly matches the provided design screenshot:
// - Left: DesktopSidebar with Welcome Bonus, Navigation (Solid Blue active pill), and Real Top 3 Leaders (Real Wins, NO PTS)
// - Top: DesktopHeader with Brand "XO✦✦" Logo, Functional Search with dropdown, ETB Wallet + Actions Menu (Deposit & Withdraw)
// - Section A: Featured Game Carousel (STRICTLY 3 CARDS: Spin & Win, XO Battle [dominant], RPS Battle)
// - Section B: "Games" Section below with 3 full-bleed artwork cards (Artwork covers entire card, title & buttons over artwork at bottom)
// - Fully connects all game launches, multiplayer/friends flows, and real database data
import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Pressable,
  StyleSheet,
  Platform,
  Image,
  Animated,
  useWindowDimensions,
  TextInput,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import {
  Carousel,
  type CarouselItemAnimation,
  type CarouselRef,
} from "react-native-reanimated-carousel";
import {
  Easing,
  Extrapolation,
  interpolate,
  useSharedValue,
} from "react-native-reanimated";

import { WebDepositModal, WebWithdrawModal } from "../../components/WebModals";
import ProfileEditModal from "../../components/ProfileEditModal";
import ReferralModal from "../../components/ReferralModal";
import RoomSheet from "./RoomSheet";
import FriendMatchModal from "./FriendMatchModal";
import DesktopHeader, { DesktopTabType } from "./DesktopHeader";
import DesktopSidebar, { LeaderboardItem } from "./DesktopSidebar";
import SpinBetSelectModal from "./SpinBetSelectModal";
import RpsBetSelectModal from "./RpsBetSelectModal";
import PromotionalBannersRow from "../home/PromotionalBannersRow";
import { isAccountBanned } from "../BannedAccountBanner";
import LatestWinningsCard from "./LatestWinningsCard";
import { useSidebarCollapse } from "../../hooks/useSidebarCollapse";
import type { RoomConfig, SheetStep } from "./gameplayConstants";
import { haptics } from "../../lib/haptcs";
import { playTickSound } from "../../lib/pinTickAudio";
import { clamp } from "../../constants/breakpoints";
import { useReducedMotion } from "../../lib/motion/useReducedMotion";
import { colors } from "../../theme/tokens";

// ──────────────── Integrated Design Assets ────────────────
const xoPcBanner = require("../../assets/dashboard/xo-pc-banner.jpeg");
const xoBg = require("../../assets/images/xo-background-blue.webp");
const xoFg = require("../../assets/dashboard/xo-foreground.webp");
const spinBg = require("../../assets/images/spin-background-red-desktop.webp");
const spinFg = require("../../assets/images/spin-card bord.webp");
const rpsBg = require("../../assets/dashboard/rps-background.webp");
const rpsFg = require("../../assets/dashboard/rps-foreground.webp");
const rpsPcBanner = require("../../assets/dashboard/rps-pc-banner.jpeg");
const rpsPcTopBanner = require("../../assets/dashboard/rps-pc-top-banner.jpeg");

type LeaderboardEntry = {
  id?: string;
  username?: string;
  avatar?: string;
  wins?: number;
  isMe?: boolean;
};

interface CarouselCardItem {
  id: DesktopTabType;
  title: string;
  subtitle: string;
}

type DesktopLayoutProps = {
  user: any;
  token: string | null;
  balance: number;
  language: string;
  isDesktop: boolean;
  isTablet: boolean;
  isBanned: boolean;
  isSearching: boolean;
  isEN: boolean;
  weeklyLeaderboard: LeaderboardEntry[];
  weeklyPrizes: { rank: number; amount: number }[];
  loadingWeekly: boolean;
  secondsRemaining: number;
  winRate: number;
  rankMeta: { label: string; tone: string };
  rawTickerList: { username: string; amount: number | string; game?: string }[];
  roomSheetVisible: boolean;
  sheetStep: SheetStep;
  selectedRoom: RoomConfig;
  backdropOpacity: Animated.Value;
  sheetTranslateY: Animated.Value;
  userCaps: any;
  depositVisible: boolean;
  withdrawVisible: boolean;
  friendModalVisible: boolean;
  pwaModalVisible: boolean;
  showReferralModal: boolean;
  showPromo: boolean;
  inviteResult: any;
  promoConfig: any;
  setDepositVisible: (v: boolean) => void;
  setWithdrawVisible: (v: boolean) => void;
  setFriendModalVisible: (v: boolean) => void;
  setPwaModalVisible: (v: boolean) => void;
  setShowReferralModal: (v: boolean) => void;
  setShowPromo: (v: boolean) => void;
  setInviteResult: (v: any) => void;
  openRoomSheet: (initialMode?: "STAKES" | "FRIENDS") => void;
  closeRoomSheet: () => void;
  goBackToRooms: () => void;
  onSelectRoom: (id: RoomConfig["id"]) => void;
  selectAmount: (room: RoomConfig, min: number, max: number) => void;
  handleSendInvite: (username: string, betAmount: number, gameType?: "xo" | "rps") => void;
  onStartRpsMatchmaking?: (stakeAmount: number) => void;
  onOpenRpsFriendMatch?: () => void;
  onOpenFivePlayerSpin?: () => void;
  refreshProfile: (force?: boolean) => void;
  handleLanguageToggle: () => void;
  router: any;
  appConfig?: any;
  selectedTab: DesktopTabType;
  setSelectedTab: (tab: DesktopTabType) => void;
  bgMusicPlaying?: boolean;
  onToggleSound?: () => void;
  unreadCount?: number;
  setNotificationsVisible?: (v: boolean) => void;
};

type ShowcaseCardProps = {
  index: number;
  revealed: boolean;
  badgeLabel: string;
  badgeDotColor?: string;
  title: string;
  subtitle: string;
  bgImage: any;
  fgImage?: any;
  accentColor: string;
  buttonColors: [string, string];
  buttonTextColor?: string;
  buttonIcon: React.ComponentProps<typeof Ionicons>['name'];
  buttonLabel: string;
  isOutlineCta?: boolean;
  highlighted?: boolean;
  accountBanned: boolean;
  secondaryLabel?: string;
  footerLabel?: string;
  reducedMotion?: boolean;
  onPlay: () => void;
  onSecondary?: () => void;
};

function DesktopGameShowcaseCard({
  index,
  revealed,
  badgeLabel,
  badgeDotColor = '#EF4444',
  title,
  subtitle,
  bgImage,
  fgImage,
  accentColor,
  buttonColors,
  buttonTextColor = '#FFFFFF',
  buttonIcon,
  buttonLabel,
  isOutlineCta = false,
  highlighted,
  accountBanned,
  secondaryLabel,
  footerLabel,
  reducedMotion = false,
  onPlay,
  onSecondary,
}: ShowcaseCardProps) {
  const revealAnim = useRef(new Animated.Value(revealed || reducedMotion ? 1 : 0)).current;
  const hoverAnim = useRef(new Animated.Value(0)).current;
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    if (!revealed) return;
    if (reducedMotion) {
      revealAnim.setValue(1);
      return;
    }
    Animated.timing(revealAnim, {
      toValue: 1,
      duration: 240,
      delay: index * 65,
      useNativeDriver: false,
    }).start();
  }, [revealed, index, revealAnim, reducedMotion]);

  const handleHoverIn = () => {
    setHovered(true);
    if (reducedMotion) return;
    Animated.timing(hoverAnim, {
      toValue: 1,
      duration: 160,
      useNativeDriver: false,
    }).start();
  };

  const handleHoverOut = () => {
    setHovered(false);
    if (reducedMotion) return;
    Animated.timing(hoverAnim, {
      toValue: 0,
      duration: 180,
      useNativeDriver: false,
    }).start();
  };

  const revealTranslateY = revealAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [16, 0],
  });

  const hoverTranslateY = hoverAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -5],
  });

  const hoverScale = hoverAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.018],
  });

  const artScale = hoverAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.05],
  });

  return (
    <Animated.View
      style={[
        s.showcaseColWrap,
        {
          opacity: revealAnim,
          transform: [
            { translateY: Animated.add(revealTranslateY, hoverTranslateY) },
            { scale: hoverScale },
          ],
        },
      ]}
    >
      <View
        {...(Platform.OS === 'web' ? ({ onMouseEnter: handleHoverIn, onMouseLeave: handleHoverOut } as any) : {})}
        style={[
          s.showcaseCardPressable,
          { borderColor: hovered || highlighted ? accentColor : `${accentColor}55` },
          highlighted && { borderWidth: 2 },
          accountBanned && { opacity: 0.72 },
        ]}
      >
        {/* Full-bleed radial artwork plate */}
        <Image source={bgImage} style={s.cardBackgroundImg} resizeMode="cover" />
        <LinearGradient
          colors={['rgba(6, 9, 20, 0.22)', 'rgba(6, 9, 20, 0.34)', 'rgba(6, 9, 20, 0.90)']}
          locations={[0, 0.48, 1]}
          pointerEvents="none"
          style={StyleSheet.absoluteFillObject}
        />

        {/* Card click surface as sibling behind top-bar & CTA so no <button> nests inside <button> */}
        <Pressable
          onPress={() => {
            if (!accountBanned) onPlay();
          }}
          disabled={accountBanned}
          accessibilityRole="button"
          accessibilityLabel={`${title}, ${subtitle}`}
          accessibilityState={{ disabled: accountBanned }}
          style={[StyleSheet.absoluteFillObject, { zIndex: 2 }]}
        />

        {/* Top Row: Dark live badge pill on left + optional secondary pill on right */}
        <View style={s.showcaseTopBar} pointerEvents="box-none">
          <View style={s.showcaseLivePill} pointerEvents="none">
            <View style={[s.showcaseLiveDot, { backgroundColor: badgeDotColor }]} />
            <Text style={s.showcaseLiveText}>{badgeLabel}</Text>
          </View>

          {secondaryLabel && onSecondary && (
            <TouchableOpacity
              onPress={() => {
                if (!accountBanned) onSecondary();
              }}
              disabled={accountBanned}
              activeOpacity={0.85}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={[s.showcaseSecondaryPill, accountBanned && { opacity: 0.45 }]}
              accessibilityRole="button"
              accessibilityLabel={`${secondaryLabel} - ${title}`}
              accessibilityState={{ disabled: accountBanned }}
            >
              <Ionicons name="people" size={12} color="#E2E8F0" />
              <Text style={s.showcaseSecondaryText}>{secondaryLabel}</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Centered floating foreground artwork */}
        {fgImage ? (
          <Animated.View style={[s.showcaseArtCenter, { transform: [{ scale: artScale }] }]} pointerEvents="none">
            <Image source={fgImage} style={s.showcaseArtImg} resizeMode="contain" />
          </Animated.View>
        ) : null}

        {/* Bottom Info + Full-Width Primary CTA Button */}
        <View style={s.showcaseFooterInner} pointerEvents="box-none">
          <Text style={s.showcaseTitle} numberOfLines={1}>
            {title}
          </Text>
          <Text style={s.showcaseSubtitle} numberOfLines={1}>
            {subtitle}
          </Text>

          <TouchableOpacity
            onPress={() => {
              if (!accountBanned) onPlay();
            }}
            disabled={accountBanned}
            activeOpacity={0.86}
            style={[
              s.showcaseCtaBtn,
              isOutlineCta && {
                backgroundColor: `${accentColor}1E`,
                borderWidth: 1,
                borderColor: `${accentColor}70`,
              },
              accountBanned && { opacity: 0.45 },
            ]}
            accessibilityRole="button"
            accessibilityLabel={`${buttonLabel} ${title}`}
            accessibilityState={{ disabled: accountBanned }}
          >
            {isOutlineCta ? (
              <View style={s.showcaseCtaInner}>
                <Ionicons
                  name={accountBanned ? 'lock-closed' : buttonIcon}
                  size={15}
                  color={buttonTextColor}
                />
                <Text style={[s.showcaseCtaText, { color: buttonTextColor }]}>{buttonLabel}</Text>
              </View>
            ) : (
              <LinearGradient
                colors={accountBanned ? ['#334155', '#1E293B'] : buttonColors}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={s.showcaseCtaGrad}
              >
                <Ionicons
                  name={accountBanned ? 'lock-closed' : buttonIcon}
                  size={15}
                  color={buttonTextColor}
                />
                <Text style={[s.showcaseCtaText, { color: buttonTextColor }]}>{buttonLabel}</Text>
              </LinearGradient>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* Optional Footer Action Pill Below Card (e.g. Play with Friends) */}
      {footerLabel && onSecondary && (
        <TouchableOpacity
          onPress={() => {
            if (!accountBanned) onSecondary();
          }}
          disabled={accountBanned}
          activeOpacity={0.85}
          style={[
            s.showcaseExternalFooterBtn,
            {
              borderColor: `${accentColor}44`,
              backgroundColor: `${accentColor}12`,
            },
            accountBanned && { opacity: 0.45 },
          ]}
          accessibilityRole="button"
          accessibilityLabel={`${footerLabel} - ${title}`}
          accessibilityState={{ disabled: accountBanned }}
        >
          <Ionicons name="people-outline" size={14} color={accentColor} />
          <Text style={[s.showcaseExternalFooterText, { color: '#E2E8F0' }]}>{footerLabel}</Text>
        </TouchableOpacity>
      )}
    </Animated.View>
  );
}

export default function DesktopLayout(props: DesktopLayoutProps) {
  const {
    user,
    token,
    balance,
    language,
    isDesktop,
    isTablet,
    isEN,
    weeklyLeaderboard = [],
    roomSheetVisible,
    sheetStep,
    selectedRoom,
    backdropOpacity,
    sheetTranslateY,
    userCaps,
    depositVisible,
    withdrawVisible,
    pwaModalVisible,
    showReferralModal,
    setDepositVisible,
    setWithdrawVisible,
    friendModalVisible,
    setFriendModalVisible,
    setPwaModalVisible,
    setShowReferralModal,
    openRoomSheet,
    closeRoomSheet,
    goBackToRooms,
    onSelectRoom,
    selectAmount,
    handleSendInvite,
    inviteResult,
    refreshProfile,
    handleLanguageToggle,
    router,
    onOpenFivePlayerSpin,
    selectedTab = "XO_GAME",
    setSelectedTab,
    bgMusicPlaying = true,
    onToggleSound = () => {},
    unreadCount = 0,
    setNotificationsVisible = () => {},
  } = props;

  const { width: winW, height: winH } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const accountBanned = Boolean(props.isBanned || isAccountBanned(user));
  const { isCollapsed: sidebarCollapsed, toggleCollapsed: toggleSidebarCollapse } = useSidebarCollapse();
  const isRail = (winW >= 768 && winW < 1024) || sidebarCollapsed;
  const sidebarWidth = isRail ? 72 : 260;

  const [searchQuery, setSearchQuery] = useState("");
  const [gamesSearch, setGamesSearch] = useState("");
  const [gamesSearchFocused, setGamesSearchFocused] = useState(false);
  const [filterCategory, setFilterCategory] = useState<"all" | "luck" | "1v1">("all");
  const [spinBetModalVisible, setSpinBetModalVisible] = useState(false);
  const [rpsBetModalVisible, setRpsBetModalVisible] = useState(false);
  const [friendGameType, setFriendGameType] = useState<"xo" | "rps">("xo");
  const [highlightedGame, setHighlightedGame] = useState<DesktopTabType | null>(null);
  const [gamesRevealed, setGamesRevealed] = useState(false);
  const mainScrollRef = useRef<ScrollView>(null);
  const contentContainerYRef = useRef(0);
  const gamesSectionYRef = useRef(0);
  const highlightTimerRef = useRef<any>(null);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    };
  }, []);

  const checkGamesScrollReveal = useCallback(
    (scrollY: number) => {
      if (gamesRevealed) return;
      const gamesAbsY = contentContainerYRef.current + gamesSectionYRef.current;
      if (gamesSectionYRef.current > 0 && scrollY + winH >= gamesAbsY + 40) {
        setGamesRevealed(true);
      }
    },
    [gamesRevealed, winH]
  );

  useEffect(() => {
    if (gamesRevealed) return;
    const t = setTimeout(() => {
      const gamesAbsY = contentContainerYRef.current + gamesSectionYRef.current;
      if (gamesAbsY === 0 || gamesAbsY < winH * 1.15) {
        setGamesRevealed(true);
      }
    }, 260);
    return () => clearTimeout(t);
  }, [gamesRevealed, winH]);

  const scrollToGameSection = useCallback((gameId: DesktopTabType) => {
    setFilterCategory("all");
    setGamesSearch("");
    setSelectedTab(gameId);
    setHighlightedGame(gameId);
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = setTimeout(() => setHighlightedGame(null), 1800);
    const targetY = Math.max(0, contentContainerYRef.current + gamesSectionYRef.current - 16);
    mainScrollRef.current?.scrollTo({ y: targetY, animated: !reducedMotion });
  }, [setSelectedTab, reducedMotion]);

  // SECTION A: STRICTLY 3 CARDS ONLY
  const carouselSlides: CarouselCardItem[] = useMemo(
    () => [
      { id: "SPIN", title: "SPIN & WIN", subtitle: isEN ? "Big prizes are waiting!" : "ትላልቅ ሽልማቶች ይጠብቁዎታል" },
      { id: "XO_GAME", title: "XO BATTLE", subtitle: isEN ? "Think, Move, Win." : "አስብ። ተንቀሳቀስ። አሸንፍ።" }, // Center dominant (index 1)
      { id: "RPS", title: "RPS BATTLE", subtitle: isEN ? "Rock • Paper • Scissors" : "ሮክ • ፔፐር • ሲዘርስ" },
    ],
    [isEN]
  );

  const initialIndex = 1; // XO_GAME in the center
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const carouselRef = useRef<CarouselRef>(null);
  const progress = useSharedValue<number>(initialIndex);

  // Synchronize carousel when external tab changes
  useEffect(() => {
    const targetIdx = carouselSlides.findIndex((s) => s.id === selectedTab);
    if (targetIdx >= 0 && targetIdx !== currentIndex) {
      carouselRef.current?.scrollTo({ index: targetIdx, animated: !reducedMotion });
      setCurrentIndex(targetIdx);
    }
  }, [selectedTab, carouselSlides, reducedMotion]);

  // Dimensions for Carousel
  const mainContentWidth = Math.max(winW - sidebarWidth - 48, 640);
  const cardWidth = Math.round(clamp(360, mainContentWidth * 0.46, 480));
  const cardHeight = Math.round(cardWidth * 0.64);
  const carouselHeight = cardHeight + 20;
  const sideOffset = Math.round(cardWidth * 0.65);

  // 3D Coverflow Worklet animation
  const itemAnimation = useCallback<CarouselItemAnimation>(
    (value) => {
      "worklet";
      const d = Math.abs(value);
      return {
        transform: [
          { translateX: value * sideOffset + (mainContentWidth - cardWidth) / 2 },
          { translateY: interpolate(d, [0, 1], [0, 12], Extrapolation.CLAMP) },
          { scale: interpolate(d, [0, 1], [1, 0.88], Extrapolation.CLAMP) },
          { perspective: 1000 },
          { rotateY: `${interpolate(value, [-1, 0, 1], [28, 0, -28], Extrapolation.CLAMP)}deg` },
        ],
        zIndex: Math.round(100 - d * 25),
        opacity: interpolate(d, [0, 1], [1, 0.75], Extrapolation.CLAMP),
      };
    },
    [mainContentWidth, cardWidth, sideOffset]
  );

  // Real Top 3 Leaders with actual win counts from backend (NO FAKE DATA)
  const topLeadersFormatted: LeaderboardItem[] = useMemo(() => {
    if (weeklyLeaderboard && Array.isArray(weeklyLeaderboard) && weeklyLeaderboard.length > 0) {
      return weeklyLeaderboard
        .filter((p) => p && p.username)
        .slice(0, 3)
        .map((item, idx) => ({
          rank: idx + 1,
          username: item.username || `Player_${idx + 1}`,
          wins: Number(item.wins || 0),
          avatar: item.avatar || "",
        }));
    }
    return [];
  }, [weeklyLeaderboard]);

  // Handler for opening Friend Match modal for either XO or RPS
  const handleOpenFriendMatch = (game: "xo" | "rps") => {
    if (accountBanned) return;
    try {
      playTickSound();
    } catch {}
    haptics.tap();
    setFriendGameType(game);
    setFriendModalVisible(true);
  };

  // ──────────────── Render A Carousel Card (Section A) ────────────────
  const renderSlideItem = (slide: CarouselCardItem, isCenter: boolean) => {
    const handleCardPress = () => {
      try {
        playTickSound();
      } catch {}
      haptics.tap();

      const idx = carouselSlides.findIndex((s) => s.id === slide.id);
      if (!isCenter && idx >= 0) {
        carouselRef.current?.scrollTo({ index: idx, animated: !reducedMotion });
        setCurrentIndex(idx);
      }
      scrollToGameSection(slide.id);
    };

    if (slide.id === "XO_GAME") {
      return (
        <TouchableOpacity
          activeOpacity={0.92}
          onPress={handleCardPress}
          style={[
            s.featuredCard,
            { width: cardWidth, height: cardHeight },
            isCenter && s.featuredCardCenter,
          ]}
        >
          {/* Exact Custom PC Top XO Banner Artwork */}
          <Image source={xoPcBanner} style={s.cardBackgroundImg} resizeMode="cover" />
          <View style={[StyleSheet.absoluteFillObject, { backgroundColor: "rgba(5, 8, 15, 0.24)" }]} />

          {/* Top Badges */}
          <View style={s.cardBadgeRow}>
            <View style={s.badgePill}>
              <Text style={s.badgePillIcon}>✕</Text>
              <Text style={s.badgePillText}>XO</Text>
            </View>
            <View style={s.badgePill}>
              <Text style={s.badgePillIcon}>★</Text>
              <Text style={s.badgePillText}>CLASSIC</Text>
            </View>
          </View>

          <View style={s.featuredArtWrap} />

          {/* Bottom Title & Subtitle over subtle bottom dark scrim */}
          <View style={[s.featuredTextWrap, { backgroundColor: "rgba(6, 10, 20, 0.56)", borderRadius: 12, paddingVertical: 6, paddingHorizontal: 10 }]}>
            <Text style={s.cardTitle}>XO BATTLE</Text>
            <Text style={s.cardSubtitle}>{slide.subtitle}</Text>
          </View>
        </TouchableOpacity>
      );
    }

    if (slide.id === "SPIN") {
      const artSize = Math.round(cardHeight * 0.68);
      return (
        <TouchableOpacity
          activeOpacity={0.92}
          onPress={handleCardPress}
          style={[
            s.featuredCard,
            { width: cardWidth, height: cardHeight },
            isCenter && s.featuredCardCenter,
          ]}
        >
          <Image source={spinBg} style={s.cardBackgroundImg} resizeMode="cover" />
          <View style={[StyleSheet.absoluteFillObject, { backgroundColor: "rgba(5, 8, 15, 0.28)" }]} />

          <View style={s.cardBadgeRowEmpty} />

          <View style={s.featuredArtWrap}>
            <Image
              source={spinFg}
              style={{ width: artSize, height: artSize }}
              resizeMode="contain"
            />
          </View>

          <View style={s.featuredTextWrap}>
            <Text style={s.cardTitle}>
              SPIN <Text style={{ color: "#FF3B57" }}>&</Text> WIN
            </Text>
            <Text style={s.cardSubtitle}>{slide.subtitle}</Text>
          </View>
        </TouchableOpacity>
      );
    }

    // RPS
    const rpsArtSize = Math.round(cardHeight * 0.68);
    return (
      <TouchableOpacity
        activeOpacity={0.92}
        onPress={handleCardPress}
        style={[
          s.featuredCard,
          { width: cardWidth, height: cardHeight },
          isCenter && s.featuredCardCenter,
        ]}
      >
        {/* Exact Custom PC Top RPS Banner Artwork */}
        <Image source={rpsPcTopBanner} style={s.cardBackgroundImg} resizeMode="cover" />
        <View style={[StyleSheet.absoluteFillObject, { backgroundColor: "rgba(5, 8, 15, 0.24)" }]} />

        <View style={s.cardBadgeRowEmpty} />

        <View style={s.featuredArtWrap} />

        <View style={[s.featuredTextWrap, { backgroundColor: "rgba(6, 10, 20, 0.56)", borderRadius: 12, paddingVertical: 6, paddingHorizontal: 10 }]}>
          <Text style={s.cardTitle}>RPS BATTLE</Text>
          <Text style={s.cardSubtitle}>{slide.subtitle}</Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={s.root}>
      {/* ──────────────── MODALS ──────────────── */}
      <WebDepositModal
        visible={depositVisible}
        onClose={() => setDepositVisible(false)}
        user={user}
        token={token || undefined}
        onSuccess={() => {
          try {
            refreshProfile?.(true);
          } catch {}
        }}
      />
      <WebWithdrawModal
        visible={withdrawVisible}
        onClose={() => setWithdrawVisible(false)}
        user={user}
        token={token || undefined}
        onSuccess={() => {
          try {
            refreshProfile?.(true);
          } catch {}
        }}
      />
      <ProfileEditModal
        visible={!!user && !user?.username}
        onClose={() => {}}
        initialUsername={user?.username}
        initialDisplayName={(user as any)?.display_name}
        initialAvatar={(user as any)?.avatar}
        onSaved={() => {
          try {
            refreshProfile?.(true);
          } catch {}
        }}
      />
      <ReferralModal
        visible={showReferralModal}
        onClose={() => setShowReferralModal(false)}
        token={token || null}
        isEN={isEN}
        toast={undefined as any}
      />

      {/* Real Multiplayer / Friend Challenge Modal */}
      <FriendMatchModal
        visible={friendModalVisible}
        onClose={() => {
          setFriendModalVisible(false);
          props.setInviteResult?.(null);
          setFriendGameType("xo");
        }}
        onSendInvite={(uname, amt) => handleSendInvite(uname, amt, friendGameType)}
        inviteResult={inviteResult}
        gameType={friendGameType}
      />

      {/* XO Battle Room / Stake Sheet */}
      {roomSheetVisible && (
        <RoomSheet
          language={language}
          balance={balance}
          visible={roomSheetVisible}
          initialView="STAKES"
          step={sheetStep}
          selectedRoom={selectedRoom}
          backdropOpacity={backdropOpacity}
          sheetTranslateY={sheetTranslateY}
          onClose={closeRoomSheet}
          onBack={goBackToRooms}
          onSelectRoom={onSelectRoom}
          onSelectAmount={selectAmount}
          isDesktop={isDesktop}
          userCaps={userCaps}
          onSendFriendInvite={handleSendInvite}
          inviteResult={inviteResult}
        />
      )}

      {/* Spin Bet Modal */}
      <SpinBetSelectModal
        visible={spinBetModalVisible}
        onClose={() => setSpinBetModalVisible(false)}
        userBalance={balance}
        language={language}
        onConfirm={(amount) => {
          router.push({
            pathname: "/(authed)/home/spin",
            params: { mode: "RAIL", stake: String(amount), joinNonce: String(Date.now()) },
          } as any);
        }}
      />

      {/* RPS Bet Modal */}
      <RpsBetSelectModal
        visible={rpsBetModalVisible}
        onClose={() => setRpsBetModalVisible(false)}
        userBalance={balance}
        language={language}
        onConfirm={(amount) => {
          setRpsBetModalVisible(false);
          if (props.onStartRpsMatchmaking) {
            props.onStartRpsMatchmaking(amount);
          } else {
            router.push({
              pathname: "/(authed)/games/rps",
              params: { stake: String(amount) },
            } as any);
          }
        }}
        onOpenFriendMatch={() => {
          handleOpenFriendMatch("rps");
        }}
      />

      {/* ──────────────── BODY: FULL-HEIGHT LEFT SIDEBAR + RIGHT MAIN COLUMN ──────────────── */}
      <View style={s.layoutRoot}>
        {/* Left Sidebar (Full Height from top of window to bottom) */}
        <View style={s.sidebarContainer}>
          <DesktopSidebar
            user={user}
            balance={balance}
            currentScreen="home"
            topLeaders={topLeadersFormatted}
            refreshProfile={refreshProfile}
            setDepositVisible={setDepositVisible}
            setWithdrawVisible={setWithdrawVisible}
            router={router}
            style={{ height: "100%" }}
            isCollapsed={sidebarCollapsed}
            onToggleCollapse={toggleSidebarCollapse}
          />
        </View>

        {/* Right Main Column */}
        <View style={s.rightColumn}>
          {/* Top Header inside Right Column */}
          <DesktopHeader
            user={user}
            balance={balance}
            setDepositVisible={setDepositVisible}
            setWithdrawVisible={setWithdrawVisible}
            language={language}
            handleLanguageToggle={handleLanguageToggle}
            selectedTab={selectedTab}
            onSelectTab={setSelectedTab}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            setPwaModalVisible={setPwaModalVisible}
            bgMusicPlaying={bgMusicPlaying}
            onToggleSound={onToggleSound}
            unreadCount={unreadCount}
            setNotificationsVisible={setNotificationsVisible}
            router={router}
          />

          {/* Main Content Area */}
          <ScrollView
            ref={mainScrollRef}
            style={s.mainScrollView}
            contentContainerStyle={s.scrollContent}
            showsVerticalScrollIndicator={false}
            scrollEventThrottle={32}
            onScroll={(e) => {
              checkGamesScrollReveal(e.nativeEvent.contentOffset.y);
            }}
          >
          {/* ──────────────── SECTION A: FEATURED GAME CAROUSEL (3 CARDS ONLY) ──────────────── */}
          <View style={[s.carouselWrapper, { height: carouselHeight }]}>
            <Carousel
              ref={carouselRef}
              loop={true}
              renderWindowSize={3}
              defaultIndex={initialIndex}
              data={carouselSlides}
              style={{ width: mainContentWidth, height: carouselHeight }}
              itemSize={cardWidth}
              itemAnimation={itemAnimation}
              animation={{
                type: "timing",
                duration: reducedMotion ? 0 : 250,
                easing: Easing.bezier(0.2, 0.9, 0.3, 1),
              }}
              progress={progress}
              onSnapToItem={(rawIdx) => {
                const normalizedIdx = ((rawIdx % carouselSlides.length) + carouselSlides.length) % carouselSlides.length;
                setCurrentIndex(normalizedIdx);
                const slide = carouselSlides[normalizedIdx];
                if (slide && slide.id !== selectedTab) {
                  try {
                    playTickSound();
                  } catch {}
                  haptics.impact();
                  setSelectedTab(slide.id);
                }
              }}
              renderItem={({ item, index: itemIdx }) => {
                const isCenter = currentIndex === itemIdx;
                return (
                  <View style={{ width: cardWidth, alignItems: "center" }}>
                    {renderSlideItem(item, isCenter)}
                  </View>
                );
              }}
            />
          </View>

          {/* 3 Pagination Dots underneath */}
          <View style={s.paginationRow}>
            {carouselSlides.map((slide, idx) => {
              const isActive = currentIndex === idx;
              return (
                <TouchableOpacity
                  key={slide.id}
                  onPress={() => {
                    try {
                      playTickSound();
                    } catch {}
                    haptics.tap();
                    carouselRef.current?.scrollTo({ index: idx, animated: !reducedMotion });
                    setCurrentIndex(idx);
                    setSelectedTab(slide.id);
                  }}
                  hitSlop={{ top: 14, bottom: 14, left: 10, right: 10 }}
                  style={[s.dot, isActive && s.dotActive]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isActive }}
                  accessibilityLabel={`Go to ${slide.title}`}
                />
              );
            })}
          </View>

          {/* ──── CONTENT CONTAINER (Consistent padding and margin on PC) ──── */}
          <View
            style={s.contentContainer}
            onLayout={(e) => { contentContainerYRef.current = e.nativeEvent.layout.y; }}
          >
            {/* ──── 3 PROMOTIONAL BANNERS ROW (Positioned Above Games Section per User Instruction) ──── */}
            <View style={s.bannersWrapper}>
              <PromotionalBannersRow
                isDesktop={true}
                router={router}
                setWithdrawVisible={setWithdrawVisible}
                setShowReferralModal={setShowReferralModal}
                isEN={isEN}
              />
            </View>

            {/* ──────────────── SECTION B: GAMES SECTION ──────────────── */}
            {(() => {
            const normalizedSearch = gamesSearch.trim().toLowerCase();
            const showXo =
              (filterCategory === "all" || filterCategory === "1v1") &&
              (!normalizedSearch ||
                "xo battle tic tac toe classic".includes(normalizedSearch) ||
                normalizedSearch.includes("xo"));

            const showRealSpin =
              (filterCategory === "all" || filterCategory === "luck") &&
              (!normalizedSearch ||
                "spin & win real spin lucky wheel multiplier".includes(normalizedSearch) ||
                normalizedSearch.includes("spin") ||
                normalizedSearch.includes("real"));

            const showFiveSpin =
              (filterCategory === "all" || filterCategory === "luck") &&
              (!normalizedSearch ||
                "spin & win 5 people spin five people lucky wheel".includes(normalizedSearch) ||
                normalizedSearch.includes("spin") ||
                normalizedSearch.includes("5") ||
                normalizedSearch.includes("people"));

            const showRps =
              (filterCategory === "all" || filterCategory === "1v1") &&
              (!normalizedSearch ||
                "rps battle rock paper scissors".includes(normalizedSearch) ||
                normalizedSearch.includes("rps") ||
                normalizedSearch.includes("rock") ||
                normalizedSearch.includes("paper") ||
                normalizedSearch.includes("scissor"));

            const visibleCount =
              (showXo ? 1 : 0) + (showRealSpin ? 1 : 0) + (showFiveSpin ? 1 : 0) + (showRps ? 1 : 0);

            return (
              <View
                style={s.gamesSection}
                onLayout={(e) => {
                  gamesSectionYRef.current = e.nativeEvent.layout.y;
                  if (!gamesRevealed && contentContainerYRef.current + e.nativeEvent.layout.y < winH * 1.15) {
                    setGamesRevealed(true);
                  }
                }}
              >
                {/* ──── GAMES HEADER ROW: Title + Search Bar + Category Filters (All, Luck, 1v1) ──── */}
                <View style={s.gamesHeaderRow}>
                  <View style={s.gamesTitleWrap}>
                    <Text style={s.gamesHeading}>{isEN ? "Games" : "ጨዋታዎች"}</Text>
                  </View>

                  <View style={s.gamesControlsRow}>
                    {/* Search Input Box */}
                    <View style={[s.gamesSearchBox, gamesSearchFocused && { borderColor: colors.primary }]}>
                      <Ionicons name="search" size={15} color="#8893A7" style={{ marginRight: 6 }} />
                      <TextInput
                        value={gamesSearch}
                        onChangeText={setGamesSearch}
                        placeholder={isEN ? "Search games..." : "ጨዋታ ይፈልጉ..."}
                        placeholderTextColor="#64748B"
                        style={s.gamesSearchInput}
                        autoCapitalize="none"
                        autoCorrect={false}
                        onFocus={() => setGamesSearchFocused(true)}
                        onBlur={() => setGamesSearchFocused(false)}
                        accessibilityLabel={isEN ? "Search games" : "ጨዋታ ይፈልጉ"}
                      />
                      {gamesSearch.length > 0 && (
                        <TouchableOpacity
                          onPress={() => {
                            try {
                              playTickSound();
                            } catch {}
                            haptics.tap();
                            setGamesSearch("");
                          }}
                          accessibilityRole="button"
                          accessibilityLabel={isEN ? "Clear game search" : "ፍለጋ አጽዳ"}
                          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                        >
                          <Ionicons name="close-circle" size={16} color="#8893A7" />
                        </TouchableOpacity>
                      )}
                    </View>

                    {/* Filter Category Pills: All, Luck, 1v1 */}
                    <View style={s.filterGroup}>
                      {(
                        [
                          { id: "all", label: isEN ? "All" : "ሁሉም" },
                          { id: "luck", label: isEN ? "Luck" : "እድል" },
                          { id: "1v1", label: isEN ? "1v1" : "1ለ1" },
                        ] as const
                      ).map((item) => {
                        const isActive = filterCategory === item.id;
                        return (
                          <TouchableOpacity
                            key={item.id}
                            onPress={() => {
                              try {
                                playTickSound();
                              } catch {}
                              haptics.tap();
                              setFilterCategory(item.id);
                            }}
                            style={[s.filterBtn, isActive && s.filterBtnActive]}
                            activeOpacity={0.8}
                            accessibilityRole="button"
                            accessibilityState={{ selected: isActive }}
                            accessibilityLabel={item.label}
                          >
                            <Text style={[s.filterBtnText, isActive && s.filterBtnTextActive]}>
                              {item.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                </View>

                {/* ──── GAMES CARDS GRID (4-CARD BALANCED LAYOUT) ──── */}
                {visibleCount > 0 ? (
                  <View style={s.gamesGridRow}>
                    {showXo && (
                      <DesktopGameShowcaseCard
                        index={0}
                        revealed={gamesRevealed}
                        reducedMotion={reducedMotion}
                        badgeLabel="LIVE • 1V1"
                        badgeDotColor="#00DAF3"
                        title="XO BATTLE"
                        subtitle={isEN ? "25 – 250 ETB • Instant Match" : "25 – 250 ብር • ፈጣን ጨዋታ"}
                        bgImage={xoBg}
                        fgImage={xoFg}
                        accentColor="#00D2FF"
                        buttonColors={["#00D2FF", "#00B8D9"]}
                        buttonTextColor="#04131A"
                        buttonIcon="play"
                        buttonLabel={isEN ? "Play Now" : "አሁን ተጫወት"}
                        highlighted={highlightedGame === "XO_GAME"}
                        accountBanned={accountBanned}
                        secondaryLabel={isEN ? "With Friends" : "ከጓደኛ ጋር"}
                        footerLabel={isEN ? "Play with Friends" : "ከጓደኛ ጋር ተጫወት"}
                        onPlay={() => {
                          if (accountBanned) return;
                          try { playTickSound(); } catch {}
                          haptics.tap();
                          openRoomSheet("STAKES");
                        }}
                        onSecondary={() => {
                          if (accountBanned) return;
                          handleOpenFriendMatch("xo");
                        }}
                      />
                    )}

                    {showRealSpin && (
                      <DesktopGameShowcaseCard
                        index={1}
                        revealed={gamesRevealed}
                        reducedMotion={reducedMotion}
                        badgeLabel="LIVE • WHEEL"
                        badgeDotColor="#FF3B57"
                        title="SPIN & WIN"
                        subtitle={isEN ? "Real Spin • 20 – 1,000 ETB" : "እውነተኛ እሽክርክሪት • 20 – 1,000 ብር"}
                        bgImage={spinBg}
                        fgImage={spinFg}
                        accentColor="#E11D48"
                        buttonColors={["#E11D48", "#BE123C"]}
                        buttonTextColor="#FFFFFF"
                        buttonIcon="refresh"
                        buttonLabel={isEN ? "Real Spin" : "እሽክርክሪት ጀምር"}
                        highlighted={highlightedGame === "SPIN"}
                        accountBanned={accountBanned}
                        onPlay={() => {
                          if (accountBanned) return;
                          try { playTickSound(); } catch {}
                          haptics.tap();
                          setSpinBetModalVisible(true);
                        }}
                      />
                    )}

                    {showFiveSpin && (
                      <DesktopGameShowcaseCard
                        index={2}
                        revealed={gamesRevealed}
                        reducedMotion={reducedMotion}
                        badgeLabel="LIVE • 5 PEOPLE"
                        badgeDotColor="#FB7185"
                        title="SPIN & WIN"
                        subtitle={isEN ? "5 People Spin • 20 – 1,000 ETB" : "የ5 ሰዎች እሽክርክሪት • 20 – 1,000 ብር"}
                        bgImage={spinBg}
                        fgImage={spinFg}
                        accentColor="#E11D48"
                        buttonColors={["#E11D48", "#BE123C"]}
                        buttonTextColor="#FFFFFF"
                        buttonIcon="people"
                        buttonLabel={isEN ? "5 People Spin" : "የ5 ሰዎች ክፍል"}
                        highlighted={highlightedGame === "SPIN"}
                        accountBanned={accountBanned}
                        onPlay={() => {
                          if (accountBanned) return;
                          try { playTickSound(); } catch {}
                          haptics.tap();
                          if (onOpenFivePlayerSpin) {
                            onOpenFivePlayerSpin();
                          } else {
                            router.push({
                              pathname: "/(authed)/home/spin",
                              params: { mode: "5_PLAYER" },
                            } as any);
                          }
                        }}
                      />
                    )}

                    {showRps && (
                      <DesktopGameShowcaseCard
                        index={3}
                        revealed={gamesRevealed}
                        reducedMotion={reducedMotion}
                        badgeLabel="LIVE • DUEL"
                        badgeDotColor="#00D2FF"
                        title="RPS BATTLE"
                        subtitle={isEN ? "10 – 500 ETB • Best of 3" : "10 – 500 ብር • ከ3 ምርጥ"}
                        bgImage={rpsPcBanner}
                        accentColor="#00D2FF"
                        buttonColors={["#00D2FF", "#00B8D9"]}
                        buttonTextColor="#04131A"
                        buttonIcon="play"
                        buttonLabel={isEN ? "Play Now" : "አሁን ተጫወት"}
                        highlighted={highlightedGame === "RPS"}
                        accountBanned={accountBanned}
                        secondaryLabel={isEN ? "With Friends" : "ከጓደኛ ጋር"}
                        footerLabel={isEN ? "Play with Friends" : "ከጓደኛ ጋር ተጫወት"}
                        onPlay={() => {
                          if (accountBanned) return;
                          try { playTickSound(); } catch {}
                          haptics.tap();
                          setRpsBetModalVisible(true);
                        }}
                        onSecondary={() => {
                          if (accountBanned) return;
                          handleOpenFriendMatch("rps");
                        }}
                      />
                    )}
                  </View>
                ) : (
                  <View style={s.noGamesWrap}>
                    <Ionicons name="game-controller-outline" size={36} color="#64748B" />
                    <Text style={s.noGamesText}>
                      {isEN
                        ? `No games found matching "${gamesSearch}" in ${filterCategory === "all" ? "All" : filterCategory}.`
                        : `"${gamesSearch}" የሚመስል ጨዋታ አልተገኘም።`}
                    </Text>
                    <TouchableOpacity
                      onPress={() => {
                        try {
                          playTickSound();
                        } catch {}
                        haptics.tap();
                        setGamesSearch("");
                        setFilterCategory("all");
                      }}
                      style={s.resetFilterBtn}
                      activeOpacity={0.85}
                      accessibilityRole="button"
                      accessibilityLabel={isEN ? "Show all games" : "ሁሉንም ጨዋታዎች አሳይ"}
                    >
                      <Text style={s.resetFilterBtnText}>{isEN ? "Show All Games" : "ሁሉንም ጨዋታዎች አሳይ"}</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          })()}

          <LatestWinningsCard isEN={isEN} style={{ marginTop: 28 }} />
          </View>
        </ScrollView>
      </View>
    </View>
  </View>
  );
}

const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#0A0D14",
  },
  layoutRoot: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: "#0A0D14",
    height: "100%",
  },
  sidebarContainer: {
    height: "100%",
    paddingVertical: 14,
    paddingLeft: 14,
  },
  rightColumn: {
    flex: 1,
    height: "100%",
    flexDirection: "column",
    backgroundColor: "#0A0D14",
  },
  bodyContainer: {
    flex: 1,
    flexDirection: "row",
    padding: 16,
    gap: 16,
    backgroundColor: "#0A0D14",
  },
  mainScrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 48,
  },
  contentContainer: {
    width: "100%",
    paddingHorizontal: 28,
    maxWidth: 1600,
    alignSelf: "center",
  },
  bannersWrapper: {
    width: "100%",
    marginTop: 22,
    marginBottom: 8,
  },

  // ──────────────── SECTION A: Featured Carousel ────────────────
  carouselWrapper: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  featuredCard: {
    borderRadius: 20,
    backgroundColor: "#111C27",
    borderWidth: 1.5,
    borderColor: "#1E293B",
    overflow: "hidden",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 12,
    paddingBottom: 14,
    paddingHorizontal: 16,
    position: "relative",
  },
  featuredCardCenter: {
    borderColor: "rgba(0, 162, 232, 0.45)",
  },
  cardBackgroundImg: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: "100%",
    height: "100%",
  },
  cardBadgeRow: {
    width: "100%",
    height: 24,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    zIndex: 10,
  },
  cardBadgeRowEmpty: {
    width: "100%",
    height: 24,
  },
  badgePill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(11, 17, 26, 0.75)",
    borderWidth: 1,
    borderColor: "rgba(0, 162, 232, 0.4)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    gap: 4,
  },
  badgePillIcon: {
    color: "#00A2E8",
    fontSize: 10,
    fontWeight: "900",
  },
  badgePillText: {
    color: "#FFFFFF",
    fontSize: 9.5,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  featuredArtWrap: {
    flex: 1,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
    marginVertical: 2,
  },
  featuredTextWrap: {
    width: "100%",
    alignItems: "center",
    zIndex: 10,
    marginBottom: 2,
  },
  cardTitle: {
    color: "#FFFFFF",
    fontSize: 18.5,
    fontWeight: "900",
    letterSpacing: 0.8,
    textAlign: "center",
  },
  cardSubtitle: {
    color: "#8893A7",
    fontSize: 11,
    fontWeight: "600",
    marginTop: 3,
    textAlign: "center",
  },

  // Pagination Dots
  paginationRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 6,
    marginBottom: 14,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: "#1E293B",
  },
  dotActive: {
    width: 24,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: "#00D2FF",
  },

  // ──────────────── SECTION B: Games Section ────────────────
  gamesSection: {
    width: "100%",
    marginTop: 24,
  },
  gamesHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
    flexWrap: "wrap",
    gap: 14,
  },
  gamesTitleWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  gamesHeading: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  gamesCountBadge: {
    backgroundColor: "rgba(0, 218, 243, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(0, 218, 243, 0.3)",
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  gamesCountText: {
    color: "#00DAF3",
    fontSize: 11,
    fontWeight: "800",
  },
  gamesControlsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flexWrap: "wrap",
  },
  gamesSearchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#111C27",
    borderWidth: 1,
    borderColor: "#1E293B",
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    width: 240,
  },
  gamesSearchInput: {
    flex: 1,
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "600",
    padding: 0,
    ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : {}),
  },
  filterGroup: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#111C27",
    borderWidth: 1,
    borderColor: "#1E293B",
    borderRadius: 12,
    padding: 3,
    gap: 4,
    minHeight: 50,
  },
  filterBtn: {
    paddingHorizontal: 14,
    minHeight: 44,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  filterBtnActive: {
    backgroundColor: "#00DAF3",
  },
  filterBtnText: {
    color: "#8893A7",
    fontSize: 12,
    fontWeight: "700",
  },
  filterBtnTextActive: {
    color: "#080C14",
    fontWeight: "900",
  },
  gamesGridRow: {
    flexDirection: "row",
    gap: 18,
    width: "100%",
    flexWrap: "wrap",
    alignItems: "flex-start",
  },
  showcaseColWrap: {
    flex: 1,
    minWidth: 220,
    maxWidth: 380,
    gap: 10,
  },
  showcaseCardPressable: {
    height: 310,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.12)",
    overflow: "hidden",
    backgroundColor: "#0D1320",
    justifyContent: "space-between",
    position: "relative",
    ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : {}),
  },
  showcaseTopBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingTop: 14,
    zIndex: 6,
  },
  showcaseLivePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(8, 12, 24, 0.72)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  showcaseLiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  showcaseLiveText: {
    color: "#F8FAFC",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  showcaseSecondaryPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(8, 12, 24, 0.72)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
    borderRadius: 999,
    paddingHorizontal: 12,
    minHeight: 44,
  },
  showcaseSecondaryText: {
    color: "#E2E8F0",
    fontSize: 10.5,
    fontWeight: "700",
  },
  showcaseArtCenter: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 4,
    paddingHorizontal: 12,
  },
  showcaseArtImg: {
    width: 158,
    height: 142,
  },
  showcaseFooterInner: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    paddingTop: 6,
    alignItems: "center",
    gap: 4,
    zIndex: 6,
  },
  showcaseTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "900",
    letterSpacing: 0.5,
    textAlign: "center",
  },
  showcaseSubtitle: {
    color: "#CBD5E1",
    fontSize: 11.5,
    fontWeight: "600",
    textAlign: "center",
    marginBottom: 8,
  },
  showcaseCtaBtn: {
    width: "100%",
    height: 44,
    borderRadius: 12,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  showcaseCtaGrad: {
    width: "100%",
    height: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  showcaseCtaInner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  showcaseCtaText: {
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  showcaseExternalFooterBtn: {
    width: "100%",
    minHeight: 44,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  showcaseExternalFooterText: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  noGamesWrap: {
    backgroundColor: "#111C27",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#1E293B",
    paddingVertical: 40,
    paddingHorizontal: 20,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    width: "100%",
  },
  noGamesText: {
    color: "#8893A7",
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
  },
  resetFilterBtn: {
    marginTop: 6,
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 10,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0, 218, 243, 0.15)",
    borderWidth: 1,
    borderColor: "#00DAF3",
    borderRadius: 10,
  },
  resetFilterBtnText: {
    color: "#00DAF3",
    fontSize: 12,
    fontWeight: "800",
  },
  gameCardArtWrap: {
    height: 180,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 5,
  },
  gameCardArtImg: {
    width: 200,
    height: 180,
  },
  gameCardInfoWrap: {
    width: "100%",
    zIndex: 5,
    gap: 10,
    alignItems: "center",
  },
  gameCardTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "900",
    letterSpacing: 0.6,
    textAlign: "center",
  },
  gameButtonsRow: {
    flexDirection: "row",
    gap: 8,
    width: "100%",
    alignItems: "center",
  },

  // Button styles matching screenshot colors & typography
  btnCyan: {
    flex: 1,
    height: 38,
    borderRadius: 14,
    backgroundColor: "#00DAF3",
    alignItems: "center",
    justifyContent: "center",
  },
  btnCyanText: {
    color: "#080C14",
    fontSize: 11.5,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  btnRed: {
    flex: 1,
    height: 38,
    borderRadius: 14,
    backgroundColor: "#FF3B57",
    alignItems: "center",
    justifyContent: "center",
  },
  btnRedText: {
    color: "#FFFFFF",
    fontSize: 11.5,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  btnYellow: {
    flex: 1,
    height: 38,
    borderRadius: 14,
    backgroundColor: "#FFD200",
    alignItems: "center",
    justifyContent: "center",
  },
  btnYellowText: {
    color: "#080C14",
    fontSize: 11.5,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  btnOutline: {
    flex: 1.25,
    height: 38,
    borderRadius: 14,
    backgroundColor: "rgba(0, 0, 0, 0.4)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.25)",
    alignItems: "center",
    justifyContent: "center",
  },
  btnOutlineText: {
    color: "#FFFFFF",
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
});
