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
const realSpinCardImg = require("../../assets/dashboard/real-spin-card.jpeg");
const fivePSpinCardImg = require("../../assets/dashboard/five-p-card.jpeg");
const xoBg = require("../../assets/images/xo-background-blue.webp");
const xoFg = require("../../assets/dashboard/xo-foreground.webp");
const spinBg = require("../../assets/images/spin-background-red-desktop.webp");
const spinFg = require("../../assets/images/spin-card bord.webp");
const rpsBg = require("../../assets/dashboard/rps-background.webp");
const rpsFg = require("../../assets/dashboard/rps-foreground.webp");
const rpsPcBanner = require("../../assets/dashboard/rps-ph-card.jpeg");
const rpsPcCardClean = require("../../assets/dashboard/rps-pc-card-clean.jpeg");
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
  railLive?: { current: number; activeRoundId: string | null };
  fivePlayerLive?: { current: number; max: number; activeRoundId: string | null };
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
  badgeDotColor = '#FF4D6D',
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
    outputRange: [14, 0],
  });

  const hoverTranslateY = hoverAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -4],
  });

  const artScale = hoverAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.05],
  });

  const showLiveBadge = Boolean(badgeLabel);

  return (
    <Animated.View
      style={[
        s.showcaseColWrap,
        {
          opacity: revealAnim,
          transform: [{ translateY: Animated.add(revealTranslateY, hoverTranslateY) }],
        },
      ]}
    >
      <View
        {...(Platform.OS === 'web' ? ({ onMouseEnter: handleHoverIn, onMouseLeave: handleHoverOut } as any) : {})}
        style={[
          s.showcaseCardPressable,
          { borderColor: hovered || highlighted ? 'rgba(255, 255, 255, 0.22)' : 'rgba(255, 255, 255, 0.08)' },
          accountBanned && { opacity: 0.72 },
        ]}
      >
        {/* Top Poster Artwork Area — centered art with optional top-left pill & smooth bottom fade */}
        <View style={s.posterArtBox}>
          <Animated.View style={[StyleSheet.absoluteFillObject, { transform: [{ scale: artScale }] }]}>
            <Image
              source={bgImage}
              style={[
                s.cardBackgroundImg,
                Platform.OS === 'web' ? ({ objectPosition: 'center 28%' } as any) : {},
              ]}
              resizeMode="cover"
            />
            {fgImage ? (
              <View style={s.posterFgWrap} pointerEvents="none">
                <Image source={fgImage} style={s.posterFgImg} resizeMode="contain" />
              </View>
            ) : null}
          </Animated.View>

          {/* Smooth bottom gradient overlay starting cleanly behind the bottom of the artwork */}
          <View style={s.posterBottomBlur} pointerEvents="none" />
          <LinearGradient
            colors={['rgba(14, 20, 32, 0.0)', 'rgba(14, 20, 32, 0.28)', 'rgba(14, 20, 32, 0.78)', '#0E1420']}
            locations={[0, 0.42, 0.78, 1]}
            pointerEvents="none"
            style={s.posterBottomFade}
          />

          {/* Card click surface behind badge/actions */}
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

          {/* Sleek top-left mode pill (e.g. "1v1 · Instant", "1v1 · Best of 3") */}
          {showLiveBadge && (
            <View style={s.posterModePill} pointerEvents="none">
              <Text style={s.posterLiveText}>{badgeLabel}</Text>
            </View>
          )}
        </View>

        {/* Bottom Info + Full-Width 50/50 Action Row (matching reference) */}
        <View style={s.posterFooterLeft}>
          <View style={s.posterInfoRow}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={s.showcaseTitleLeft} numberOfLines={1}>
                {title}
              </Text>
              <Text style={s.showcaseSubtitleLeft} numberOfLines={1}>
                {subtitle.includes('·') ? (
                  <>
                    <Text style={{ color: '#00C2FF', fontWeight: '700' }}>{subtitle.split('·')[0].trim()}</Text>
                    <Text style={{ color: '#94A3B8' }}>{` · ${subtitle.split('·').slice(1).join('·').trim()}`}</Text>
                  </>
                ) : subtitle}
              </Text>
            </View>
            <View style={s.win2xBadge}>
              <Text style={s.win2xText}>2x Win</Text>
            </View>
          </View>

          <View style={s.posterActionRow}>
            <TouchableOpacity
              onPress={() => {
                if (!accountBanned) onPlay();
              }}
              disabled={accountBanned}
              activeOpacity={0.86}
              style={[
                s.showcaseCtaBtn,
                { flex: 1.9, backgroundColor: accountBanned ? '#334155' : buttonColors[0] },
                accountBanned && { opacity: 0.45 },
              ]}
              accessibilityRole="button"
              accessibilityLabel={`${buttonLabel} ${title}`}
              accessibilityState={{ disabled: accountBanned }}
            >
              <View style={s.showcaseCtaInner}>
                <Ionicons
                  name={accountBanned ? 'lock-closed' : buttonIcon}
                  size={15}
                  color={buttonTextColor}
                />
                <Text style={[s.showcaseCtaText, { color: buttonTextColor }]} numberOfLines={1}>
                  {buttonLabel}
                </Text>
              </View>
            </TouchableOpacity>

            {onSecondary && (
              <TouchableOpacity
                onPress={() => {
                  if (!accountBanned) onSecondary();
                }}
                disabled={accountBanned}
                activeOpacity={0.84}
                style={[
                  s.posterWithFriendBtn,
                  accountBanned && { opacity: 0.45 },
                ]}
                accessibilityRole="button"
                accessibilityLabel={`${footerLabel || secondaryLabel || 'With Friend'} - ${title}`}
                accessibilityState={{ disabled: accountBanned }}
              >
                <Ionicons name="people" size={15} color="#F8FAFC" />
                <Text style={s.posterWithFriendText} numberOfLines={1}>
                  {secondaryLabel || 'With Friend'}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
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
    railLive = { current: 0, activeRoundId: null },
    fivePlayerLive = { current: 0, max: 5, activeRoundId: null },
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
  const liveGamesScrollRef = useRef<ScrollView>(null);
  const liveScrollXRef = useRef(0);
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
  const isAutoSlidingRef = useRef(false);
  const progress = useSharedValue<number>(initialIndex);

  // Synchronize carousel when external tab changes
  useEffect(() => {
    const targetIdx = carouselSlides.findIndex((s) => s.id === selectedTab);
    if (targetIdx >= 0 && targetIdx !== currentIndex) {
      carouselRef.current?.scrollTo({ index: targetIdx, animated: !reducedMotion });
      setCurrentIndex(targetIdx);
    }
  }, [selectedTab, carouselSlides, reducedMotion]);

  // Auto-slide the 3 top featured banners every 4.5s — SILENT (no sound or haptic)
  useEffect(() => {
    if (reducedMotion || carouselSlides.length <= 1) return;
    const timer = setInterval(() => {
      const nextIdx = (currentIndex + 1) % carouselSlides.length;
      isAutoSlidingRef.current = true;
      carouselRef.current?.scrollTo({ index: nextIdx, animated: true });
      setCurrentIndex(nextIdx);
      const nextSlide = carouselSlides[nextIdx];
      if (nextSlide) setSelectedTab(nextSlide.id);
      setTimeout(() => { isAutoSlidingRef.current = false; }, 450);
    }, 4500);
    return () => clearInterval(timer);
  }, [currentIndex, carouselSlides, reducedMotion, setSelectedTab]);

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
          accessibilityRole="button"
          accessibilityLabel={`XO Battle, ${slide.subtitle}`}
          style={[
            s.featuredCard,
            { width: cardWidth, height: cardHeight },
            isCenter && s.featuredCardCenter,
          ]}
        >
          {/* Clean full-bleed PC Top XO Banner Artwork — zero overlays */}
          <Image source={xoPcBanner} style={s.cardBackgroundImg} resizeMode="cover" />
        </TouchableOpacity>
      );
    }

    if (slide.id === "SPIN") {
      const artSize = Math.round(cardHeight * 0.72);
      return (
        <TouchableOpacity
          activeOpacity={0.92}
          onPress={handleCardPress}
          accessibilityRole="button"
          accessibilityLabel={`Spin and Win, ${slide.subtitle}`}
          style={[
            s.featuredCard,
            { width: cardWidth, height: cardHeight },
            isCenter && s.featuredCardCenter,
          ]}
        >
          <Image source={spinBg} style={s.cardBackgroundImg} resizeMode="cover" />

          <View style={s.featuredArtWrap}>
            <Image
              source={spinFg}
              style={{ width: artSize, height: artSize }}
              resizeMode="contain"
            />
          </View>
        </TouchableOpacity>
      );
    }

    // RPS
    return (
      <TouchableOpacity
        activeOpacity={0.92}
        onPress={handleCardPress}
        accessibilityRole="button"
        accessibilityLabel={`RPS Battle, ${slide.subtitle}`}
        style={[
          s.featuredCard,
          { width: cardWidth, height: cardHeight },
          isCenter && s.featuredCardCenter,
        ]}
      >
        {/* Clean full-bleed PC Top RPS Banner Artwork — zero overlays */}
        <Image source={rpsPcTopBanner} style={s.cardBackgroundImg} resizeMode="cover" />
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
                  if (!isAutoSlidingRef.current) {
                    try {
                      playTickSound();
                    } catch {}
                    haptics.impact();
                  }
                  setSelectedTab(slide.id);
                }
                isAutoSlidingRef.current = false;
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
            const showLiveSection = showRealSpin || showFiveSpin;
            const showDuelSection = showXo || showRps;
            const railHasLive = railLive.current > 0 || Boolean(railLive.activeRoundId);
            const fiveHasLive = fivePlayerLive.current > 0 || Boolean(fivePlayerLive.activeRoundId);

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
                {visibleCount > 0 ? (
                  <View style={{ gap: 28, width: "100%" }}>
                    {/* ──── LIVE GAMES ROW (Compact Horizontal Cards matching img 2) ──── */}
                    {showLiveSection && (
                      <View style={s.categorySection}>
                        <View style={s.categoryHeaderRow}>
                          <View style={s.categoryTitleWrap}>
                            <Ionicons name="radio-button-on" size={17} color="#E2E8F0" />
                            <Text style={s.categoryHeading}>{isEN ? "LIVE GAMES" : "የቀጥታ ጨዋታዎች"}</Text>
                          </View>

                          <View style={s.categoryControls}>
                            <TouchableOpacity
                              onPress={() => {
                                liveGamesScrollRef.current?.scrollTo({ x: Math.max(0, liveScrollXRef.current - 340), y: 0, animated: !reducedMotion });
                              }}
                              style={s.catArrowBtn}
                              activeOpacity={0.8}
                              accessibilityRole="button"
                              accessibilityLabel={isEN ? "Scroll live games left" : "ወደ ግራ"}
                            >
                              <Ionicons name="chevron-back" size={15} color="#CBD5E1" />
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => {
                                liveGamesScrollRef.current?.scrollTo({ x: liveScrollXRef.current + 340, y: 0, animated: !reducedMotion });
                              }}
                              style={[s.catArrowBtn, s.catArrowBtnActive]}
                              activeOpacity={0.8}
                              accessibilityRole="button"
                              accessibilityLabel={isEN ? "Scroll live games right" : "ወደ ቀኝ"}
                            >
                              <Ionicons name="chevron-forward" size={15} color="#04131A" />
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => {
                                haptics.tap();
                                setFilterCategory("luck");
                              }}
                              style={s.catSeeAllBtn}
                              activeOpacity={0.8}
                              accessibilityRole="button"
                              accessibilityLabel={isEN ? "See all live games" : "ሁሉንም እይ"}
                            >
                              <Text style={s.catSeeAllText}>{isEN ? "See all" : "ሁሉንም"}</Text>
                            </TouchableOpacity>
                          </View>
                        </View>

                        <ScrollView
                          ref={liveGamesScrollRef}
                          horizontal
                          showsHorizontalScrollIndicator={false}
                          scrollEventThrottle={32}
                          onScroll={(e) => { liveScrollXRef.current = e.nativeEvent.contentOffset.x; }}
                          contentContainerStyle={s.liveRowContent}
                        >
                          {showRealSpin && (
                            <View style={s.liveHorizCard}>
                              <View style={s.liveHorizArt}>
                                <Image source={realSpinCardImg} style={s.liveHorizBgImg} resizeMode="cover" />
                                {railHasLive && (
                                  <View style={s.liveHorizCornerBadge}>
                                    <View style={s.liveHorizDot} />
                                    <Text style={s.liveHorizPillText}>LIVE</Text>
                                  </View>
                                )}
                              </View>
                              <View style={s.liveHorizBody}>
                                <Text style={s.liveHorizTitle} numberOfLines={1}>
                                  {isEN ? "Real Spin" : "ሪል ስፒን"}
                                </Text>
                                <Text style={s.liveHorizSub} numberOfLines={1}>
                                  {railHasLive
                                    ? (isEN ? `${railLive.current} live · 20–1K` : `${railLive.current} ቀጥታ`)
                                    : (isEN ? "20–1,000 ETB" : "20–1,000 ብር")}
                                </Text>
                                <TouchableOpacity
                                  onPress={() => {
                                    if (accountBanned) return;
                                    try { playTickSound(); } catch {}
                                    haptics.tap();
                                    setSpinBetModalVisible(true);
                                  }}
                                  disabled={accountBanned}
                                  activeOpacity={0.86}
                                  style={[s.liveHorizBtn, accountBanned && { opacity: 0.45 }]}
                                  accessibilityRole="button"
                                  accessibilityLabel={railHasLive ? (isEN ? "Join Real Spin" : "ሪል ስፒን ግባ") : (isEN ? "Play Now" : "አሁን ተጫወት")}
                                >
                                  <Text style={s.liveHorizBtnText}>{railHasLive ? (isEN ? "Join" : "ግባ") : (isEN ? "Play Now" : "አሁን ተጫወት")}</Text>
                                </TouchableOpacity>
                              </View>
                            </View>
                          )}

                          {showFiveSpin && (
                            <View style={s.liveHorizCard}>
                              <View style={s.liveHorizArt}>
                                <Image source={fivePSpinCardImg} style={s.liveHorizBgImg} resizeMode="cover" />
                                {fiveHasLive && (
                                  <View style={s.liveHorizCornerBadge}>
                                    <View style={s.liveHorizDot} />
                                    <Text style={s.liveHorizPillText}>LIVE</Text>
                                  </View>
                                )}
                              </View>
                              <View style={s.liveHorizBody}>
                                <Text style={s.liveHorizTitle} numberOfLines={1}>
                                  {isEN ? "5 People Spin New" : "5 ሰው ስፒን አዲስ"}
                                </Text>
                                <Text style={s.liveHorizSub} numberOfLines={1}>
                                  {fiveHasLive
                                    ? (isEN ? `${fivePlayerLive.current}/${fivePlayerLive.max || 5} live · 20–1K` : `${fivePlayerLive.current}/${fivePlayerLive.max || 5} ቀጥታ`)
                                    : (isEN ? `${fivePlayerLive.current}/${fivePlayerLive.max || 5} · 20–1K ETB` : `${fivePlayerLive.current}/${fivePlayerLive.max || 5} · 20–1K ብር`)}
                                </Text>
                                <TouchableOpacity
                                  onPress={() => {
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
                                  disabled={accountBanned}
                                  activeOpacity={0.86}
                                  style={[s.liveHorizBtn, accountBanned && { opacity: 0.45 }]}
                                  accessibilityRole="button"
                                  accessibilityLabel={fiveHasLive ? (isEN ? "Join 5P Spin" : "5P ስፒን ግባ") : (isEN ? "Open 5P Spin" : "5P ስፒን ክፈት")}
                                >
                                  <Text style={s.liveHorizBtnText}>{fiveHasLive ? (isEN ? "Join" : "ግባ") : (isEN ? "Play Now" : "አሁን ተጫወት")}</Text>
                                </TouchableOpacity>
                              </View>
                            </View>
                          )}

                          {/* Coming Soon placeholder card */}
                          <View style={[s.liveHorizCard, s.soonCard]}>
                            <View style={s.soonArtBox}>
                              <Ionicons name="time-outline" size={26} color="#64748B" />
                            </View>
                            <View style={s.liveHorizBody}>
                              <View style={s.liveHorizTopRow}>
                                <Text style={[s.liveHorizTitle, { color: "#E2E8F0", fontSize: 14 }]} numberOfLines={1}>
                                  {isEN ? "New Room" : "አዲስ ክፍል"}
                                </Text>
                                <View style={s.soonPill}>
                                  <Text style={s.soonPillText}>SOON</Text>
                                </View>
                              </View>
                              <Text style={s.liveHorizSub} numberOfLines={1}>
                                {isEN ? "Launching soon" : "በቅርቡ ይጀምራል"}
                              </Text>
                              <View style={s.soonBtn}>
                                <Text style={s.soonBtnText}>{isEN ? "Coming Soon" : "በቅርቡ"}</Text>
                              </View>
                            </View>
                          </View>
                        </ScrollView>
                      </View>
                    )}

                    {/* ──── 1V1 GAMES ROW (Full-width Balanced 2-Card Grid matching reference) ──── */}
                    {showDuelSection && (
                      <View style={s.categorySection}>
                        <View style={s.categoryHeaderRow}>
                          <View style={s.categoryTitleWrap}>
                            <Ionicons name="game-controller" size={18} color="#93C5FD" />
                            <Text style={s.categoryHeading}>{isEN ? "1V1 GAMES" : "1ለ1 ጨዋታዎች"}</Text>
                          </View>
                          <Text style={s.categoryMetaText}>
                            {isEN ? "Instant matchmaking · 2x payout" : "ፈጣን ግጥሚያ · 2x ሽልማት"}
                          </Text>
                        </View>

                        <View style={s.duelGridRow}>
                          {showXo && (
                            <DesktopGameShowcaseCard
                              index={0}
                              revealed={gamesRevealed}
                              reducedMotion={reducedMotion}
                              badgeLabel={isEN ? "1v1 · Instant" : "1ለ1 · ፈጣን"}
                              title="XO BATTLE"
                              subtitle={isEN ? "25–250 ETB · Instant Strategy" : "25–250 ብር · ፈጣን ስልት"}
                              bgImage={xoPcBanner}
                              accentColor="#00C2FF"
                              buttonColors={["#00C2FF", "#00A8E8"]}
                              buttonTextColor="#04131A"
                              buttonIcon="play"
                              buttonLabel={isEN ? "Play Now" : "አሁን ተጫወት"}
                              highlighted={highlightedGame === "XO_GAME"}
                              accountBanned={accountBanned}
                              secondaryLabel={isEN ? "Play with Friend" : "ከጓደኛ ጋር"}
                              footerLabel={isEN ? "Play with Friend" : "ከጓደኛ ጋር"}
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

                          {showRps && (
                            <DesktopGameShowcaseCard
                              index={1}
                              revealed={gamesRevealed}
                              reducedMotion={reducedMotion}
                              badgeLabel={isEN ? "1v1 · Best of 3" : "1ለ1 · ከ3 ምርጥ"}
                              title="RPS BATTLE"
                              subtitle={isEN ? "10–500 ETB · Rock Paper Scissors" : "10–500 ብር · ድንጋይ ወረቀት መቀስ"}
                              bgImage={rpsPcCardClean}
                              accentColor="#00C2FF"
                              buttonColors={["#00C2FF", "#00A8E8"]}
                              buttonTextColor="#04131A"
                              buttonIcon="play"
                              buttonLabel={isEN ? "Play Now" : "አሁን ተጫወት"}
                              highlighted={highlightedGame === "RPS"}
                              accountBanned={accountBanned}
                              secondaryLabel={isEN ? "Play with Friend" : "ከጓደኛ ጋር"}
                              footerLabel={isEN ? "Play with Friend" : "ከጓደኛ ጋር"}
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
                      </View>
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
    paddingTop: 22,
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
    backgroundColor: "#0A0D14",
    borderWidth: 0,
    borderColor: "transparent",
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  featuredCardCenter: {
    borderWidth: 0,
    borderColor: "transparent",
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
  categorySection: {
    width: "100%",
    gap: 14,
  },
  categoryHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  categoryTitleWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  categoryHeading: {
    color: "#F8FAFC",
    fontSize: 16,
    fontWeight: "900",
    letterSpacing: 0.6,
  },
  categoryControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  catArrowBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: "#141B2D",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  catArrowBtnActive: {
    backgroundColor: "#00C2FF",
    borderColor: "#00C2FF",
  },
  catSeeAllBtn: {
    height: 30,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: "#141B2D",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 2,
  },
  catSeeAllText: {
    color: "#CBD5E1",
    fontSize: 11.5,
    fontWeight: "700",
  },
  liveRowContent: {
    flexGrow: 1,
    gap: 16,
    paddingRight: 0,
  },
  liveHorizCard: {
    flex: 1,
    minWidth: 260,
    height: 134,
    flexDirection: "row",
    alignItems: "stretch",
    backgroundColor: "#0F1623",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.09)",
    padding: 0,
    gap: 0,
    overflow: "hidden",
  },
  liveHorizArt: {
    flex: 1.05,
    height: "100%",
    borderRadius: 15,
    overflow: "hidden",
    backgroundColor: "#141B2D",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  liveHorizBgImg: {
    width: "100%",
    height: "100%",
    ...(Platform.OS === "web" ? ({ objectPosition: "center center" } as any) : {}),
  },
  liveHorizCornerBadge: {
    position: "absolute",
    top: 8,
    left: 8,
    zIndex: 5,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(10, 13, 20, 0.82)",
    borderWidth: 1,
    borderColor: "rgba(255, 77, 109, 0.45)",
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  liveHorizFgImg: {
    width: 96,
    height: 96,
    zIndex: 2,
  },
  liveHorizBody: {
    flex: 1,
    minWidth: 0,
    justifyContent: "space-between",
    paddingHorizontal: 11,
    paddingVertical: 11,
  },
  liveHorizTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
  },
  liveHorizTitle: {
    color: "#FFFFFF",
    fontSize: 15.5,
    fontWeight: "900",
    lineHeight: 18,
    letterSpacing: 0.2,
    flexShrink: 1,
  },
  liveHorizPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(225, 29, 72, 0.18)",
    borderWidth: 1,
    borderColor: "rgba(255, 77, 109, 0.42)",
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
    flexShrink: 0,
  },
  liveHorizReadyPill: {
    backgroundColor: "rgba(148, 163, 184, 0.10)",
    borderColor: "rgba(148, 163, 184, 0.22)",
  },
  liveHorizDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#FF4D6D",
  },
  liveHorizPillText: {
    color: "#FDA4AF",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  liveHorizSub: {
    color: "#94A3B8",
    fontSize: 12,
    fontWeight: "600",
    marginTop: 2,
  },
  liveHorizBtn: {
    height: 36,
    borderRadius: 10,
    backgroundColor: "#E11D48",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
  },
  liveHorizBtnOutline: {
    backgroundColor: "rgba(225, 29, 72, 0.14)",
    borderWidth: 1.5,
    borderColor: "#E11D48",
  },
  liveHorizBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 0.2,
  },
  liveHorizBtnTextOutline: {
    color: "#FDA4AF",
  },
  soonCard: {
    backgroundColor: "#0D1320",
    borderColor: "rgba(255,255,255,0.06)",
  },
  soonArtBox: {
    flex: 1,
    height: "100%",
    borderRadius: 15,
    backgroundColor: "#141B2B",
    alignItems: "center",
    justifyContent: "center",
  },
  soonBarLg: {
    height: 12,
    width: "52%",
    borderRadius: 6,
    backgroundColor: "#1B2438",
    marginTop: 4,
  },
  soonBarSm: {
    height: 8,
    width: "68%",
    borderRadius: 4,
    backgroundColor: "#161E31",
  },
  soonPill: {
    backgroundColor: "#1B2438",
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  soonPillText: {
    color: "#64748B",
    fontSize: 9.5,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  soonBtn: {
    height: 36,
    borderRadius: 10,
    backgroundColor: "#161E31",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
  },
  soonBtnText: {
    color: "#64748B",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  duelGridRow: {
    flexDirection: "row",
    gap: 18,
    width: "100%",
    alignItems: "stretch",
  },
  categoryMetaText: {
    color: "#94A3B8",
    fontSize: 12,
    fontWeight: "600",
  },
  showcaseColWrap: {
    flex: 1,
    minWidth: 0,
  },
  posterModePill: {
    position: "absolute",
    top: 12,
    left: 12,
    zIndex: 6,
    backgroundColor: "rgba(10, 13, 20, 0.78)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.14)",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  posterFooterLeft: {
    backgroundColor: "#0E1420",
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 16,
    gap: 10,
  },
  posterInfoRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  showcaseTitleLeft: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "900",
    letterSpacing: 0.3,
  },
  showcaseSubtitleLeft: {
    color: "#94A3B8",
    fontSize: 12,
    fontWeight: "500",
    marginTop: 2,
  },
  win2xBadge: {
    backgroundColor: "rgba(16, 185, 129, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.32)",
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
    flexShrink: 0,
  },
  win2xText: {
    color: "#34D399",
    fontSize: 11,
    fontWeight: "800",
  },
  posterWithFriendBtn: {
    flex: 1,
    minWidth: 108,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#1B2334",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.09)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 12,
  },
  posterWithFriendText: {
    color: "#F8FAFC",
    fontSize: 13,
    fontWeight: "700",
  },
  showcaseCardPressable: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.09)",
    overflow: "hidden",
    backgroundColor: "#0E1420",
    ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : {}),
  },
  posterArtBox: {
    width: "100%",
    height: 228,
    position: "relative",
    overflow: "hidden",
    backgroundColor: "#0A0F1A",
  },
  posterBottomBlur: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 92,
    zIndex: 3,
    ...(Platform.OS === "web"
      ? ({
          backdropFilter: "blur(14px)",
          WebkitBackdropFilter: "blur(14px)",
          maskImage: "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.45) 48%, black 100%)",
          WebkitMaskImage: "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.45) 48%, black 100%)",
        } as any)
      : {}),
  },
  posterBottomFade: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 112,
    zIndex: 4,
  },
  posterFgWrap: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    padding: 14,
  },
  posterFgImg: {
    width: 148,
    height: 148,
  },
  posterLiveBadge: {
    position: "absolute",
    top: 12,
    right: 12,
    zIndex: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(10, 13, 20, 0.84)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.14)",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  posterLiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  posterLiveText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.7,
  },
  posterFooter: {
    backgroundColor: "#0E1420",
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 14,
    alignItems: "center",
    gap: 3,
  },
  posterActionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    width: "100%",
    marginTop: 8,
  },
  posterFriendIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#1A2234",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    alignItems: "center",
    justifyContent: "center",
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
    fontSize: 21,
    fontWeight: "900",
    letterSpacing: 0.4,
    textAlign: "center",
  },
  showcaseSubtitle: {
    color: "#94A3B8",
    fontSize: 12,
    fontWeight: "500",
    textAlign: "center",
    marginBottom: 4,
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
