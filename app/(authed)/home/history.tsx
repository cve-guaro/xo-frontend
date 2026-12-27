import { API_URL } from "../../../config";
import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import Svg, { Circle } from "react-native-svg";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter, useLocalSearchParams } from "expo-router";
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  FlatList,
  Platform,
  Modal,
  RefreshControl,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  Pressable,
  View,
  useWindowDimensions,
  Image,
  ScrollView,
} from "react-native";
import { useAuth } from "../../../context/authContext";
import ScreenWrapper from "../../../components/ScreenWrapper";
import { WebPressable } from "../../../components/WebPressable";
import { WebDepositModal, WebWithdrawModal } from "../../../components/WebModals";
import ProfileEditModal from "../../../components/ProfileEditModal";
import DesktopHeader from "../../../components/game/DesktopHeader";
import { RealSpinIcon, FivePlayerSpinIcon, XoBattleIcon, RpsBattleIcon } from "../../../components/gameplay/GameQuickIcons";
import DesktopSidebar from "../../../components/game/DesktopSidebar";
import DesktopPageShell from "../../../components/game/DesktopPageShell";
import ReferralModal from "../../../components/ReferralModal";
import { useBackgroundMusic } from "../../../context/BackgroundMusicProvider";
import PwaInstallModal from "../../../components/game/PwaInstallModal";
import { SlidingNumber } from "../../../components/game/SlidingNumber";
import NotificationsPopover from "../../../components/NotificationsPopover";
import { HistorySkeleton, SkeletonRow } from "../../../components/SkeletonLoading";
import SpinWheel from "../../../components/game/SpinWheel";
import { HistoryDetailPanel } from "../../../components/history/HistoryDetailPanel";
import { useReducedMotion } from "../../../lib/motion/useReducedMotion";

// ---- Types ----
type Move = { ts: string; user: string; index: number; symbol: "X" | "O" };
type Game = {
  id: string;
  created_at: string;
  finished_at: string | null;
  bet_amount: number;
  players: string[];
  moves: Move[];
  winner?: string;
  result?: 'win' | 'loss' | 'abandoned';
  is_winner?: boolean;
  is_abandoned?: boolean;
  px_name?: string;
  po_name?: string;
  px_num?: string;
  po_num?: string;
};

function formatWhen(iso: string) {
  const d = new Date(iso);
  try {
    return d.toLocaleString(undefined, {
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return d.toLocaleString();
  }
}

function formatGroupDate(iso: string) {
  const d = new Date(iso);
  try {
    return d.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    });
  } catch {
    return d.toDateString();
  }
}

function formatTimeOnly(iso: string) {
  const d = new Date(iso);
  try {
    return d.toLocaleTimeString(undefined, {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

const HISTORY_RING_CIRCUMFERENCE = 163.36; // 2 * PI * 26

const getDuration = (start: string, end: string | null) => {
  if (!end) return "00:30";
  const diffMs = new Date(end).getTime() - new Date(start).getTime();
  const diffSec = Math.max(0, Math.floor(diffMs / 1000));
  const min = String(Math.floor(diffSec / 60)).padStart(2, '0');
  const sec = String(diffSec % 60).padStart(2, '0');
  return `${min}:${sec}`;
};

const getBoardFromMoves = (moves: Move[]) => {
  const board = Array(9).fill(null);
  if (!moves || !Array.isArray(moves)) return board;
  moves.forEach(move => {
    if (move && typeof move.index === 'number' && move.index >= 0 && move.index < 9) {
      board[move.index] = move.symbol;
    }
  });
  return board;
};

const getBoardForStep = (moves: Move[], step: number) => {
  const board = Array(9).fill(null);
  if (!moves || !Array.isArray(moves) || step <= 0) return board;

  // Determine current round offset (round 1 = moves 1..9, round 2 = moves 10..18, etc.)
  // Resets board clean for each round so symbols don't overlay
  const currentRoundIndex = Math.floor((step - 1) / 9);
  const roundStartMove = currentRoundIndex * 9;
  const visibleMoves = moves.slice(roundStartMove, step);

  visibleMoves.forEach(move => {
    if (move && typeof move.index === 'number' && move.index >= 0 && move.index < 9) {
      board[move.index] = move.symbol;
    }
  });
  return board;
};

export default function GamesHistory() {
  const router = useRouter();
  const searchParams = useLocalSearchParams<{ tab?: string }>();
  const { width } = useWindowDimensions();
  const isDesktop = Platform.OS === "web" && width >= 1024;
  const isTablet = Platform.OS === "web" && width >= 768 && width < 1024;
  const isLargeScreen = isDesktop || isTablet;
  const reducedMotion = useReducedMotion();

  const { user, token, language, refreshProfile, switchLanguage } = useAuth();
  const { isPlaying, toggleMusic } = useBackgroundMusic();
  const [notificationsVisible, setNotificationsVisible] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const myId = user?.id ?? null;
  const isEN = language === "en";

  const handleLanguageToggle = useCallback(() => {
    switchLanguage?.();
  }, [switchLanguage]);

  const [currentMoveStep, setCurrentMoveStep] = useState(0);
  const [isPlayingReplay, setIsPlayingReplay] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [games, setGames] = useState<Game[]>([]);

  // Unified History State — XO, Spin, and RPS
  const [activeGameFilter, setActiveGameFilter] = useState<"all" | "xo" | "spin" | "rps">("all");
  const [spinHistory, setSpinHistory] = useState<any[]>([]);
  const [spinLoading, setSpinLoading] = useState(false);
  const [rpsHistory, setRpsHistory] = useState<any[]>([]);
  const [rpsLoading, setRpsLoading] = useState(false);

  const [selectedGameId, setSelectedGameId] = useState<string | null>(null);
  const [selectedSpinId, setSelectedSpinId] = useState<string | null>(null);
  const [selectedRpsId, setSelectedRpsId] = useState<string | null>(null);
  const [selectedType, setSelectedType] = useState<"xo" | "spin" | "rps">("xo");

  const [isSpinReplayPlaying, setIsSpinReplayPlaying] = useState(false);
  const [filter, setFilter] = useState<"all" | "win" | "loss">("all");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const gamesPerPage = isLargeScreen ? 12 : 8;

  // Web outside-click listener for reliable filter dropdown dismissal
  useEffect(() => {
    if (!dropdownOpen || Platform.OS !== 'web') return;
    const handleOutsideClick = () => {
      setDropdownOpen(false);
    };
    const timer = setTimeout(() => {
      window.addEventListener('click', handleOutsideClick);
    }, 10);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('click', handleOutsideClick);
    };
  }, [dropdownOpen]);

  // Modals visibility
  const [depositVisible, setDepositVisible] = useState(false);
  const [withdrawVisible, setWithdrawVisible] = useState(false);
  const [pwaModalVisible, setPwaModalVisible] = useState(false);
  const [showReferralModal, setShowReferralModal] = useState(false);

  const fetchHistory = useCallback(async () => {
    if (!token) return;
    try {
      setError(null);
      setLoading(true);
      const res = await fetch(`${API_URL}/account/history`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ limit: 100 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message || "Failed to load history");
      const fetchedGames = Array.isArray(data?.history) ? data.history : [];
      setGames(fetchedGames);
    } catch (e: any) {
      setError(e?.message || "Could not fetch history");
    } finally {
      setLoading(false);
    }
  }, [token]);

  const fetchSpinHistory = useCallback(async () => {
    if (!token) return;
    try {
      setSpinLoading(true);
      const res = await fetch(`${API_URL}/spin/history?limit=50`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setSpinHistory(Array.isArray(data.history) ? data.history : []);
      }
    } catch (e) {
      console.error('[SPIN_HISTORY_ERR]', e);
    } finally {
      setSpinLoading(false);
    }
  }, [token]);

  const fetchRpsHistory = useCallback(async () => {
    if (!token) return;
    try {
      setRpsLoading(true);
      const res = await fetch(`${API_URL}/rps/history?limit=50`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setRpsHistory(Array.isArray(data.matches) ? data.matches : []);
      }
    } catch (e) {
      console.error('[RPS_HISTORY_ERR]', e);
    } finally {
      setRpsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchHistory();
    fetchSpinHistory();
    fetchRpsHistory();
  }, [fetchHistory, fetchSpinHistory, fetchRpsHistory]);

  // Unified Chronological History List merging XO, Spin, and RPS
  const unifiedHistory = useMemo(() => {
    const list: Array<{
      id: string;
      gameType: "xo" | "spin" | "rps";
      timestamp: number;
      created_at: string;
      isWin: boolean;
      statusLabel: string;
      statusColor: string;
      gameBadge: string;
      gameBadgeColor: string;
      title: string;
      subtitle: string;
      stakeAmount: number;
      prizeAmount: number;
      netDelta: number;
      potAmount?: number;
      originalData: any;
    }> = [];

    // 1. XO Games
    games.forEach((g) => {
      const isWin =
        g.is_winner === true ||
        (g.is_winner === undefined &&
          g.winner != null &&
          String(g.winner).toLowerCase() === String(myId || "").toLowerCase());
      const opponentName = isWin ? g.po_name || "Opponent" : g.px_name || "Opponent";
      const stake = Number(g.bet_amount || 0);
      const prize = isWin ? Math.round(stake * 1.6) : 0;
      const net = isWin ? prize - stake : -stake;

      list.push({
        id: `xo_${g.id}`,
        gameType: "xo",
        timestamp: new Date(g.created_at).getTime() || 0,
        created_at: g.created_at,
        isWin,
        statusLabel: isWin ? "VICTORY" : "DEFEAT",
        statusColor: isWin ? "#22c55e" : "#ef4444",
        gameBadge: "XO BATTLE",
        gameBadgeColor: "#00BFFF",
        title: "XO Battle 1v1",
        subtitle: `vs @${opponentName}`,
        stakeAmount: stake,
        prizeAmount: prize,
        netDelta: net,
        potAmount: stake * 2,
        originalData: g,
      });
    });

    // 2. Spin Rounds
    spinHistory.forEach((s) => {
      const isWin = Boolean(
        s.is_winner || (s.winner_user_id && String(s.winner_user_id).toLowerCase() === String(myId || "").toLowerCase())
      );
      const stake = Number(s.bet_amount || s.user_bet || 100);
      const prize = Number(s.prize_amount || 0);
      const net = isWin ? prize - stake : -stake;
      const modeLabel = s.mode_label || (s.config_id === 2 ? "Rail Spin" : "5-Player Spin");

      list.push({
        id: `spin_${s.round_id || s.id || Math.random()}`,
        gameType: "spin",
        timestamp: new Date(s.created_at).getTime() || 0,
        created_at: s.created_at,
        isWin,
        statusLabel: isWin ? "VICTORY" : "PLAYED",
        statusColor: isWin ? "#22c55e" : "#8b93a7",
        gameBadge: "SPIN & WIN",
        gameBadgeColor: "#FF3B57",
        title: modeLabel,
        subtitle: isWin ? "You took the pot!" : `Winner: @${s.winner_name || "—"}`,
        stakeAmount: stake,
        prizeAmount: prize,
        netDelta: net,
        potAmount: Number(s.pot_amount || s.prize_amount || stake * 5),
        originalData: s,
      });
    });

    // 3. RPS Matches
    rpsHistory.forEach((r) => {
      const isWin = String(r.winner_id || "").toLowerCase() === String(myId || "").toLowerCase();
      const isP1 = String(r.player_1 || "").toLowerCase() === String(myId || "").toLowerCase();
      const oppName = isP1 ? r.p2_username || "Opponent" : r.p1_username || "Opponent";
      const myScore = isP1 ? Number(r.score_p1 || 0) : Number(r.score_p2 || 0);
      const oppScore = isP1 ? Number(r.score_p2 || 0) : Number(r.score_p1 || 0);
      const stake = Number(r.stake_amount || 0);
      const prize = Number(r.prize_amount || 0);
      const net = isWin ? prize - stake : -stake;

      list.push({
        id: `rps_${r.id}`,
        gameType: "rps",
        timestamp: new Date(r.created_at).getTime() || 0,
        created_at: r.created_at,
        isWin,
        statusLabel: isWin ? "VICTORY" : "DEFEAT",
        statusColor: isWin ? "#22c55e" : "#ef4444",
        gameBadge: "RPS BATTLE",
        gameBadgeColor: "#A855F7",
        title: "Rock Paper Scissors",
        subtitle: `vs @${oppName} (${myScore}-${oppScore})`,
        stakeAmount: stake,
        prizeAmount: prize,
        netDelta: net,
        potAmount: Number(r.pot_amount || stake * 2),
        originalData: r,
      });
    });

    // Strict chronological descending sort
    list.sort((a, b) => b.timestamp - a.timestamp);
    return list;
  }, [games, spinHistory, rpsHistory, myId]);

  // Combined Summary Metrics across all 3 games
  const combinedSummary = useMemo(() => {
    const total = unifiedHistory.length;
    const wins = unifiedHistory.filter((x) => x.isWin).length;
    const losses = unifiedHistory.filter((x) => !x.isWin && x.gameType !== "spin").length;
    const winRate = total > 0 ? Math.round((wins / total) * 100) : 0;
    const totalWinnings = unifiedHistory.reduce((acc, x) => acc + (x.isWin ? x.prizeAmount : 0), 0);
    return {
      total,
      wins,
      losses,
      winRate,
      totalWinnings,
    };
  }, [unifiedHistory]);

  // Filtered Items (Category & Outcome)
  const filteredHistory = useMemo(() => {
    return unifiedHistory.filter((item) => {
      if (activeGameFilter !== "all" && item.gameType !== activeGameFilter) return false;
      if (filter === "win" && !item.isWin) return false;
      if (filter === "loss" && item.isWin) return false;
      return true;
    });
  }, [unifiedHistory, activeGameFilter, filter]);

  const groupedHistory = useMemo(() => {
    const groups: Array<{ dateKey: string; items: typeof filteredHistory }> = [];
    const indexByDate = new Map<string, number>();
    filteredHistory.forEach((item) => {
      const dateKey = formatGroupDate(item.created_at);
      const existingIdx = indexByDate.get(dateKey);
      if (existingIdx !== undefined) {
        groups[existingIdx].items.push(item);
      } else {
        indexByDate.set(dateKey, groups.length);
        groups.push({ dateKey, items: [item] });
      }
    });
    return groups;
  }, [filteredHistory]);

  const [ringProgress, setRingProgress] = useState(reducedMotion ? 1 : 0);
  useEffect(() => {
    if (reducedMotion || loading) {
      setRingProgress(loading ? 0 : 1);
      return;
    }
    let rafId = 0;
    const duration = 760;
    const start = Date.now();
    const tick = () => {
      const elapsed = Date.now() - start;
      const t = Math.min(1, elapsed / duration);
      // Cubic-out easing matching cubic-bezier(0.2, 0, 0, 1) feel
      const eased = 1 - Math.pow(1 - t, 3);
      setRingProgress(eased);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [combinedSummary.winRate, combinedSummary.totalWinnings, reducedMotion, loading]);

  const animatedWinRate = Math.round(combinedSummary.winRate * ringProgress);
  const animatedTotalWon = Math.round(combinedSummary.totalWinnings * ringProgress);
  const ringDashOffset =
    HISTORY_RING_CIRCUMFERENCE * (1 - ((combinedSummary.winRate * ringProgress) / 100));

  const paginatedItems = useMemo(() => {
    const startIndex = (currentPage - 1) * gamesPerPage;
    return filteredHistory.slice(startIndex, startIndex + gamesPerPage);
  }, [filteredHistory, currentPage, gamesPerPage]);

  const paginatedGroupedHistory = useMemo(() => {
    const groups: Array<{ dateKey: string; items: typeof paginatedItems }> = [];
    const indexByDate = new Map<string, number>();
    paginatedItems.forEach((item) => {
      const dateKey = formatGroupDate(item.created_at);
      const existingIdx = indexByDate.get(dateKey);
      if (existingIdx !== undefined) {
        groups[existingIdx].items.push(item);
      } else {
        indexByDate.set(dateKey, groups.length);
        groups.push({ dateKey, items: [item] });
      }
    });
    return groups;
  }, [paginatedItems]);

  const totalPages = Math.max(1, Math.ceil(filteredHistory.length / gamesPerPage));

  // Determine currently selected game object for replay / details (ONLY when user clicks a row)
  const selectedGame = useMemo(() => {
    if (!selectedGameId) return null;
    return games.find((g) => g.id === selectedGameId) || null;
  }, [selectedGameId, games]);

  const selectedSpin = useMemo(() => {
    if (!selectedSpinId) return null;
    return spinHistory.find((s) => String(s.round_id || s.id || "") === selectedSpinId) || null;
  }, [selectedSpinId, spinHistory]);

  const selectedRps = useMemo(() => {
    if (!selectedRpsId) return null;
    return rpsHistory.find((r) => String(r.id) === selectedRpsId) || null;
  }, [selectedRpsId, rpsHistory]);

  const isDetailOpen = Boolean(
    (selectedType === "xo" && selectedGame) ||
    (selectedType === "spin" && selectedSpin) ||
    (selectedType === "rps" && selectedRps)
  );
  const drawerAnim = useRef(new Animated.Value(0)).current;
  const listEnterAnim = useRef(new Animated.Value(1)).current;
  const didMountListFilterRef = useRef(false);

  useEffect(() => {
    if (reducedMotion) {
      drawerAnim.setValue(isDetailOpen ? 1 : 0);
      return;
    }
    Animated.timing(drawerAnim, {
      toValue: isDetailOpen ? 1 : 0,
      duration: isDetailOpen ? 250 : 180,
      easing: isDetailOpen ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
      useNativeDriver: Platform.OS !== "web",
    }).start();
  }, [isDetailOpen, drawerAnim, reducedMotion]);

  useEffect(() => {
    if (!didMountListFilterRef.current) {
      didMountListFilterRef.current = true;
      listEnterAnim.setValue(1);
      return;
    }
    if (reducedMotion) {
      listEnterAnim.setValue(1);
      return;
    }
    listEnterAnim.setValue(0.35);
    Animated.timing(listEnterAnim, {
      toValue: 1,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== "web",
    }).start();
  }, [activeGameFilter, filter, currentPage, reducedMotion, listEnterAnim]);

  const closeDetails = useCallback(() => {
    setSelectedGameId(null);
    setSelectedSpinId(null);
    setSelectedRpsId(null);
    setIsPlayingReplay(false);
    setIsSpinReplayPlaying(false);
  }, []);

  useEffect(() => {
    if (!isDetailOpen || Platform.OS !== "web" || typeof window === "undefined") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeDetails();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isDetailOpen, closeDetails]);

  // Reset replay controls state when selectedGame changes
  useEffect(() => {
    if (selectedGame) {
      setCurrentMoveStep(selectedGame.moves ? selectedGame.moves.length : 0);
      setIsPlayingReplay(false);
    }
  }, [selectedGameId, selectedGame]);

  // Replay interval timer
  useEffect(() => {
    let interval: any;
    if (isPlayingReplay && selectedGame) {
      const totalMoves = selectedGame.moves?.length || 0;
      interval = setInterval(() => {
        setCurrentMoveStep((prev) => (prev >= totalMoves ? prev : prev + 1));
      }, 800);
    }
    return () => clearInterval(interval);
  }, [isPlayingReplay, selectedGame]);

  useEffect(() => {
    if (isPlayingReplay && selectedGame && currentMoveStep >= (selectedGame.moves?.length || 0)) {
      setIsPlayingReplay(false);
    }
  }, [isPlayingReplay, currentMoveStep, selectedGame]);

  const handleSelectItem = (item: any) => {
    if (item.gameType === "xo") {
      setSelectedGameId(item.originalData.id);
      setSelectedSpinId(null);
      setSelectedRpsId(null);
      setSelectedType("xo");
    } else if (item.gameType === "spin") {
      setSelectedSpinId(String(item.originalData.round_id || item.originalData.id || ""));
      setSelectedGameId(null);
      setSelectedRpsId(null);
      setSelectedType("spin");
      setIsSpinReplayPlaying(false);
    } else if (item.gameType === "rps") {
      setSelectedRpsId(String(item.originalData.id));
      setSelectedGameId(null);
      setSelectedSpinId(null);
      setSelectedType("rps");
    }
  };

  if (isLargeScreen) {
    // ─── HIGH FIDELITY DESKTOP WIDESCREEN LAYOUT ───
    return (
      <View style={s.rootContainer}>
        {/* Dark background */}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: "#0A0D14" }]} />

        {/* Modals */}
        <WebDepositModal visible={depositVisible} onClose={() => setDepositVisible(false)} user={user} token={token || undefined} onSuccess={refreshProfile} language={language} />
        <WebWithdrawModal visible={withdrawVisible} onClose={() => setWithdrawVisible(false)} user={user} token={token || undefined} onSuccess={refreshProfile} language={language} />
        <ProfileEditModal visible={!user?.username} onClose={() => {}} initialUsername={user?.username} initialDisplayName={(user as any)?.display_name} initialAvatar={(user as any)?.avatar} language={language} onSaved={refreshProfile} />
        <ReferralModal visible={showReferralModal} onClose={() => setShowReferralModal(false)} token={token || null} isEN={isEN} toast={undefined} />
        <PwaInstallModal visible={pwaModalVisible} onClose={() => setPwaModalVisible(false)} />
        <NotificationsPopover visible={notificationsVisible} onClose={() => setNotificationsVisible(false)} onUnreadCountChange={setUnreadCount} />

        {/* ── UNIFIED DESKTOP SHELL ── */}
        <DesktopPageShell
          currentScreen="history"
          user={user}
          balance={Number(user?.available_balance || 0)}
          language={language}
          handleLanguageToggle={handleLanguageToggle}
          setPwaModalVisible={setPwaModalVisible}
          setDepositVisible={setDepositVisible}
          setWithdrawVisible={setWithdrawVisible}
          refreshProfile={refreshProfile}
          unreadCount={unreadCount}
          setNotificationsVisible={setNotificationsVisible}
          router={router}
        >
          {/* ── CORE BODY CONTAINER (Center-only scrolling, Sticky Details Panel) ── */}
          <View style={s.desktopLayoutContainer}>
            {/* 1. CENTER COLUMN */}
            <ScrollView
              style={s.centerScrollContainer}
              contentContainerStyle={s.centerScrollContent}
              showsVerticalScrollIndicator={false}
            >
              <View style={s.centerColumn}>
                {/* Header & Controls Row */}
                <View style={s.titleRowContainer}>
                  <View>
                    <Text style={s.mainTitle}>{isEN ? "Game History" : "የጨዋታ ታሪክ"}</Text>
                    <Text style={s.subTitle}>
                      {isEN
                        ? "Completed matches across XO, Spin & Win, and RPS"
                        : "የXO፣ ስፒን እና RPS የተጠናቀቁ ጨዋታዎች"}
                    </Text>
                  </View>

                  {/* Outcome Filter Dropdown */}
                  <View style={{ position: "relative", zIndex: 1000 }}>
                    <TouchableOpacity
                      onPress={() => setDropdownOpen(!dropdownOpen)}
                      style={[
                        s.filterDropdown,
                        filter !== "all" && {
                          backgroundColor: "rgba(0, 210, 255, 0.14)",
                          borderColor: "rgba(0, 210, 255, 0.45)",
                        },
                      ]}
                      activeOpacity={0.85}
                    >
                      <MaterialIcons name="tune" size={16} color={filter !== "all" ? "#00D2FF" : "#94A3B8"} />
                      <Text style={s.filterDropdownText}>
                        {filter === "all"
                          ? (isEN ? "All results" : "ሁሉም ውጤቶች")
                          : filter === "win"
                            ? (isEN ? "Wins" : "ድል")
                            : (isEN ? "Losses" : "ሽንፈት")}
                      </Text>
                      <Ionicons name={dropdownOpen ? "chevron-up" : "chevron-down"} size={14} color="#64748B" />
                    </TouchableOpacity>
                    {dropdownOpen && (
                      <>
                        <Pressable
                          onPress={() => setDropdownOpen(false)}
                          style={{
                            position: Platform.OS === "web" ? ("fixed" as any) : "absolute",
                            top: 0,
                            left: 0,
                            right: 0,
                            bottom: 0,
                            zIndex: 999,
                          }}
                        />
                        <View style={s.dropdownMenu}>
                          <TouchableOpacity
                            onPress={() => { setFilter("all"); setDropdownOpen(false); setCurrentPage(1); }}
                            style={[s.dropdownItem, filter === "all" && s.dropdownItemActive]}
                          >
                            <Text style={[s.dropdownItemText, filter === "all" && s.dropdownItemTextActive]}>
                              {isEN ? "All results" : "ሁሉም ውጤቶች"}
                            </Text>
                            {filter === "all" && <Ionicons name="checkmark" size={14} color="#00D2FF" />}
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => { setFilter("win"); setDropdownOpen(false); setCurrentPage(1); }}
                            style={[s.dropdownItem, filter === "win" && s.dropdownItemActive]}
                          >
                            <Text style={[s.dropdownItemText, filter === "win" && s.dropdownItemTextActive]}>
                              {isEN ? "Wins" : "ድል"}
                            </Text>
                            {filter === "win" && <Ionicons name="checkmark" size={14} color="#14C38E" />}
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => { setFilter("loss"); setDropdownOpen(false); setCurrentPage(1); }}
                            style={[s.dropdownItem, filter === "loss" && s.dropdownItemActive]}
                          >
                            <Text style={[s.dropdownItemText, filter === "loss" && s.dropdownItemTextActive]}>
                              {isEN ? "Losses" : "ሽንፈት"}
                            </Text>
                            {filter === "loss" && <Ionicons name="checkmark" size={14} color="#EF4444" />}
                          </TouchableOpacity>
                        </View>
                      </>
                    )}
                  </View>
                </View>

                {/* Split Summary Card (Matches Mobile SVG Win Rate Ring + Total Won Style) */}
                <View style={s.desktopSummaryCard}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 16, flex: 1, minWidth: 0 }}>
                    <View style={{ width: 68, height: 68, alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                      <View style={{ width: 68, height: 68, transform: [{ rotate: "-90deg" }] }}>
                        <Svg width={68} height={68} viewBox="0 0 64 64">
                          <Circle cx={32} cy={32} r={26} fill="none" stroke="#1C2233" strokeWidth={6} />
                          <Circle
                            cx={32}
                            cy={32}
                            r={26}
                            fill="none"
                            stroke="#14C38E"
                            strokeWidth={6}
                            strokeDasharray={HISTORY_RING_CIRCUMFERENCE}
                            strokeDashoffset={ringDashOffset}
                            strokeLinecap="round"
                          />
                        </Svg>
                      </View>
                      <Text style={{ position: "absolute", fontSize: 13.5, fontWeight: "800", color: "#F8FAFC", fontVariant: ["tabular-nums"] }}>
                        {animatedWinRate}%
                      </Text>
                    </View>

                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={{ fontSize: 12, fontWeight: "600", color: "#94A3B8" }}>
                        {isEN ? "Total Won" : "ጠቅላላ ሽልማት"}
                      </Text>
                      <Text style={{ fontSize: 26, fontWeight: "800", color: "#00D2FF", fontVariant: ["tabular-nums"], marginTop: 2 }} numberOfLines={1}>
                        {`${animatedTotalWon.toLocaleString()} ETB`}
                      </Text>
                    </View>
                  </View>

                  <View style={s.desktopSummaryMetricsRow}>
                    <View style={s.desktopMetricCol}>
                      <Text style={s.desktopMetricLabel}>{isEN ? "Games" : "ጨዋታዎች"}</Text>
                      <Text style={s.desktopMetricValue}>{combinedSummary.total}</Text>
                    </View>
                    <View style={s.desktopMetricCol}>
                      <Text style={s.desktopMetricLabel}>{isEN ? "Wins" : "ድሎች"}</Text>
                      <Text style={[s.desktopMetricValue, { color: "#14C38E" }]}>{combinedSummary.wins}</Text>
                    </View>
                    <View style={s.desktopMetricCol}>
                      <Text style={s.desktopMetricLabel}>{isEN ? "Losses" : "ሽንፈቶች"}</Text>
                      <Text style={[s.desktopMetricValue, { color: "#F87171" }]}>{combinedSummary.losses}</Text>
                    </View>
                  </View>
                </View>

                {/* Segmented Game Category Bar (Matches Mobile Pill Tabs) */}
                <View style={s.desktopSegmentedBar}>
                  {(
                    [
                      { id: "all", label: isEN ? "All" : "ሁሉም", count: unifiedHistory.length },
                      { id: "xo", label: "XO", count: games.length },
                      { id: "spin", label: isEN ? "Spin" : "ስፒን", count: spinHistory.length },
                      { id: "rps", label: "RPS", count: rpsHistory.length },
                    ] as const
                  ).map((cat) => {
                    const isActive = activeGameFilter === cat.id;
                    return (
                      <TouchableOpacity
                        key={cat.id}
                        onPress={() => {
                          setActiveGameFilter(cat.id);
                          setCurrentPage(1);
                        }}
                        activeOpacity={0.85}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: isActive }}
                        style={[
                          s.desktopSegmentedPill,
                          isActive && { backgroundColor: "#00D2FF" },
                        ]}
                      >
                        <Text
                          style={[
                            s.segmentedText,
                            { color: isActive ? "#0A0D14" : "#94A3B8", fontWeight: isActive ? "800" : "600" },
                          ]}
                        >
                          {cat.label}
                        </Text>
                        <View
                          style={[
                            s.segmentedCount,
                            isActive && { backgroundColor: "rgba(10, 13, 20, 0.16)" },
                          ]}
                        >
                          <Text
                            style={[
                              s.segmentedCountText,
                              { color: isActive ? "#0A0D14" : "#64748B" },
                            ]}
                          >
                            {cat.count}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Date-Grouped 2-Column Match Cards (Matches Phone History Design) */}
                <Animated.View
                  style={{
                    gap: 18,
                    opacity: listEnterAnim,
                    transform: [
                      {
                        translateY: listEnterAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [8, 0],
                        }),
                      },
                    ],
                  }}
                >
                  {(loading || (activeGameFilter === "spin" && spinLoading) || (activeGameFilter === "rps" && rpsLoading)) && (
                    <View style={s.historyListCard}>
                      <View style={{ gap: 8, padding: 8 }}>
                        <SkeletonRow />
                        <SkeletonRow />
                        <SkeletonRow />
                      </View>
                    </View>
                  )}

                  {!(loading || (activeGameFilter === "spin" && spinLoading) || (activeGameFilter === "rps" && rpsLoading)) && paginatedItems.length === 0 && (
                    <View style={[s.historyListCard, s.emptyState]}>
                      <MaterialIcons name="sports-esports" size={32} color="#64748B" style={{ marginBottom: 10 }} />
                      <Text style={s.emptyStateText}>
                        {isEN ? "No matches recorded yet for this selection." : "ምንም የተመዘገበ የጨዋታ ታሪክ የለም።"}
                      </Text>
                    </View>
                  )}

                  {!(loading || (activeGameFilter === "spin" && spinLoading) || (activeGameFilter === "rps" && rpsLoading)) &&
                    paginatedGroupedHistory.map((group, groupIdx) => (
                      <View key={group.dateKey} style={{ gap: 10 }}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                          <Text
                            style={{
                              fontSize: 11.5,
                              fontWeight: "700",
                              letterSpacing: 0.5,
                              textTransform: "uppercase",
                              color: groupIdx === 0 ? "#00D2FF" : "#94A3B8",
                            }}
                          >
                            {group.dateKey}
                          </Text>
                          <View style={{ flex: 1, height: 1, backgroundColor: "#202738" }} />
                        </View>

                        <View style={s.desktopMatchGrid}>
                          {group.items.map((item) => {
                            const isSelected =
                              (item.gameType === "xo" && selectedGameId === item.originalData.id) ||
                              (item.gameType === "spin" && selectedSpinId === String(item.originalData.round_id || item.originalData.id || "")) ||
                              (item.gameType === "rps" && selectedRpsId === String(item.originalData.id));
                            const isSpinPlay = !item.isWin && item.gameType === "spin";
                            const badgeBg = item.isWin
                              ? "#112D28"
                              : isSpinPlay
                                ? "#1E2330"
                                : "#2C161D";
                            const badgeIconColor = item.isWin
                              ? "#34D399"
                              : isSpinPlay
                                ? "#CBD5E1"
                                : "#F87171";
                            const badgeIconName = item.isWin
                              ? "emoji-events"
                              : isSpinPlay
                                ? "track-changes"
                                : "cancel";

                            return (
                              <TouchableOpacity
                                key={item.id}
                                onPress={() => handleSelectItem(item)}
                                activeOpacity={0.84}
                                style={[
                                  s.desktopGridCard,
                                  !isDesktop && { width: "100%" },
                                  isSelected && s.desktopGridCardSelected,
                                ]}
                              >
                                <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1, minWidth: 0 }}>
                                  <View
                                    style={{
                                      width: 34,
                                      height: 34,
                                      backgroundColor: "transparent",
                                      alignItems: "center",
                                      justifyContent: "center",
                                      flexShrink: 0,
                                    }}
                                  >
                                    {item.gameType === "xo" ? (
                                      <XoBattleIcon size={26} active={false} />
                                    ) : item.gameType === "rps" ? (
                                      <RpsBattleIcon size={28} active={false} />
                                    ) : item.gameType === "spin" ? (
                                      String(item.subtitle || "").toLowerCase().includes("5") ? (
                                        <FivePlayerSpinIcon size={28} active={false} />
                                      ) : (
                                        <RealSpinIcon size={28} active={false} />
                                      )
                                    ) : (
                                      <MaterialIcons name={badgeIconName as any} size={24} color="#94A3B8" />
                                    )}
                                  </View>

                                  <View style={{ flex: 1, minWidth: 0 }}>
                                    <Text style={{ color: "#F8FAFC", fontSize: 13.5, fontWeight: "700" }} numberOfLines={1}>
                                      {item.title}
                                    </Text>
                                    <Text style={{ color: "#94A3B8", fontSize: 11.5, marginTop: 2 }} numberOfLines={1}>
                                      {`${item.subtitle} · ${formatTimeOnly(item.created_at)}`}
                                    </Text>
                                  </View>
                                </View>

                                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 0 }}>
                                  <Text
                                    style={{
                                      color: item.isWin ? "#14C38E" : "#F87171",
                                      fontWeight: "700",
                                      fontSize: 13.5,
                                      fontVariant: ["tabular-nums"],
                                    }}
                                  >
                                    {item.isWin
                                      ? `+${item.prizeAmount.toLocaleString()} ETB`
                                      : `-${item.stakeAmount.toLocaleString()} ETB`}
                                  </Text>
                                  <Ionicons
                                    name="chevron-forward"
                                    size={15}
                                    color={isSelected ? "#00D2FF" : "#64748B"}
                                  />
                                </View>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      </View>
                    ))}
                </Animated.View>

                {/* Pagination Controls */}
                {totalPages > 1 && (
                  <View style={s.paginationRow}>
                    <TouchableOpacity
                      disabled={currentPage === 1}
                      onPress={() => setCurrentPage(currentPage - 1)}
                      style={[s.pageBtn, currentPage === 1 && s.pageBtnDisabled]}
                      hitSlop={4}
                      accessibilityRole="button"
                      accessibilityLabel="Previous page"
                    >
                      <Ionicons name="chevron-back" size={16} color={currentPage === 1 ? "#1f2540" : "#8b93a7"} />
                    </TouchableOpacity>
                    {Array.from({ length: totalPages }).map((_, i) => {
                      const pageNum = i + 1;
                      const isActive = pageNum === currentPage;
                      return (
                        <TouchableOpacity
                          key={pageNum}
                          onPress={() => setCurrentPage(pageNum)}
                          style={[s.pageNumberBtn, isActive && s.pageNumberBtnActive]}
                          hitSlop={4}
                          accessibilityRole="button"
                          accessibilityLabel={`Page ${pageNum}`}
                        >
                          <Text style={[s.pageNumberText, isActive && s.pageNumberTextActive]}>
                            {pageNum}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                    <TouchableOpacity
                      disabled={currentPage === totalPages}
                      onPress={() => setCurrentPage(currentPage + 1)}
                      style={[s.pageBtn, currentPage === totalPages && s.pageBtnDisabled]}
                      hitSlop={4}
                      accessibilityRole="button"
                      accessibilityLabel="Next page"
                    >
                      <Ionicons name="chevron-forward" size={16} color={currentPage === totalPages ? "#1f2540" : "#8b93a7"} />
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            </ScrollView>

            {/* 2. SLIDE-IN MATCH / ROUND DETAILS DRAWER (Only renders when a row is clicked; does NOT reserve empty width) */}
            {isDetailOpen && (
              <View style={s.drawerBackdropLayer}>
                <Pressable style={s.drawerScrim} onPress={closeDetails} />
                <Animated.View
                  style={[
                    s.drawerPanel,
                    {
                      opacity: drawerAnim,
                      transform: [
                        {
                          translateX: drawerAnim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [380, 0],
                          }),
                        },
                      ],
                    },
                  ]}
                >
                  <ScrollView
                    style={{ flex: 1 }}
                    contentContainerStyle={{ paddingBottom: 24 }}
                    showsVerticalScrollIndicator={false}
                  >
                    <HistoryDetailPanel
                      selectedRound={selectedType === "spin" ? selectedSpin : null}
                      selectedGame={selectedType === "xo" ? selectedGame : null}
                      selectedRps={selectedType === "rps" ? selectedRps : null}
                      myId={myId}
                      user={user}
                      isEN={isEN}
                      onCloseSpin={closeDetails}
                      onCloseGame={closeDetails}
                      onCloseRps={closeDetails}
                      isSpinReplayPlaying={isSpinReplayPlaying}
                      setIsSpinReplayPlaying={setIsSpinReplayPlaying}
                      currentMoveStep={currentMoveStep}
                      setCurrentMoveStep={setCurrentMoveStep}
                      isPlayingReplay={isPlayingReplay}
                      setIsPlayingReplay={setIsPlayingReplay}
                    />
                  </ScrollView>
                </Animated.View>
              </View>
            )}
          </View>
        </DesktopPageShell>
      </View>
    );
  }

  // ─── MOBILE VIEW LAYOUT ───
  const isInitialHistoryLoading =
    (loading || spinLoading || rpsLoading) && unifiedHistory.length === 0;

  return (
    <ScreenWrapper>
      <View style={s.rootContainer}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: "#0A0D14" }]} />

        {/* Mobile Header (matches exact 40x40 rounded-12 navigation spec) */}
        <View style={s.mobileHeader}>
          <TouchableOpacity
            onPress={() => {
              if (isDetailOpen) {
                closeDetails();
              } else if (router.canGoBack()) {
                router.back();
              } else {
                router.replace("/(authed)/home/gameplay" as any);
              }
            }}
            hitSlop={4}
            style={s.mobileHeaderBtn}
            accessibilityRole="button"
            accessibilityLabel={isEN ? "Go back" : "ተመለስ"}
          >
            <MaterialIcons name="arrow-back" size={19} color="#F8FAFC" />
          </TouchableOpacity>
          <Text style={s.mobileTitleText}>{isEN ? "Game History" : "የጨዋታ ታሪክ"}</Text>
          <View style={{ position: "relative", zIndex: 300 }}>
            <TouchableOpacity
              onPress={() => setDropdownOpen((v) => !v)}
              hitSlop={4}
              style={[
                s.mobileHeaderBtn,
                filter !== "all" && {
                  backgroundColor: "rgba(0, 229, 255, 0.14)",
                  borderColor: "rgba(0, 229, 255, 0.45)",
                },
              ]}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={isEN ? "Filter by outcome" : "ውጤት አጣራ"}
            >
              <MaterialIcons
                name="tune"
                size={19}
                color={filter !== "all" ? "#00E5FF" : "#F8FAFC"}
              />
              {filter !== "all" && (
                <View
                  style={{
                    position: "absolute",
                    top: 6,
                    right: 6,
                    width: 6,
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: filter === "win" ? "#14C38E" : "#EF4444",
                  }}
                />
              )}
            </TouchableOpacity>

            {dropdownOpen && !isLargeScreen && (
              <Modal
                visible
                transparent
                animationType="none"
                onRequestClose={() => setDropdownOpen(false)}
              >
                <Pressable
                  onPress={() => setDropdownOpen(false)}
                  style={{ flex: 1, backgroundColor: "rgba(4, 6, 12, 0.35)" }}
                >
                  <View
                    style={{
                      position: "absolute",
                      top: 62,
                      right: 16,
                      minWidth: 164,
                      backgroundColor: "#141926",
                      borderRadius: 14,
                      borderWidth: 1,
                      borderColor: "#202738",
                      padding: 5,
                      ...(Platform.OS === "web"
                        ? ({ boxShadow: "0 14px 32px rgba(0, 0, 0, 0.65)" } as any)
                        : { elevation: 24 }),
                    }}
                  >
                    {(
                      [
                        { id: "all", label: isEN ? "All results" : "ሁሉም ውጤቶች", dot: "#94A3B8" },
                        { id: "win", label: isEN ? "Wins" : "ድል", dot: "#14C38E" },
                        { id: "loss", label: isEN ? "Losses" : "ሽንፈት", dot: "#EF4444" },
                      ] as const
                    ).map((opt) => {
                      const selected = filter === opt.id;
                      return (
                        <TouchableOpacity
                          key={opt.id}
                          onPress={() => {
                            setFilter(opt.id);
                            setDropdownOpen(false);
                            setCurrentPage(1);
                          }}
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "space-between",
                            paddingHorizontal: 10,
                            minHeight: 40,
                            borderRadius: 10,
                            backgroundColor: selected ? "#1C2233" : "transparent",
                          }}
                        >
                          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                            <View style={{ width: 7, height: 7, borderRadius: 3.5, backgroundColor: opt.dot }} />
                            <Text style={{ color: selected ? "#F8FAFC" : "#94A3B8", fontSize: 12.5, fontWeight: "600" }}>
                              {opt.label}
                            </Text>
                          </View>
                          {selected && <Ionicons name="checkmark" size={14} color="#00E5FF" />}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </Pressable>
              </Modal>
            )}
          </View>
        </View>

        {isInitialHistoryLoading ? (
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 112 }} showsVerticalScrollIndicator={false}>
            <HistorySkeleton />
          </ScrollView>
        ) : (
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 112, gap: 14 }}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={loading || spinLoading || rpsLoading}
                onRefresh={() => {
                  fetchHistory();
                  fetchSpinHistory();
                  fetchRpsHistory();
                }}
                tintColor="#00E5FF"
              />
            }
          >
            {/* Asymmetric Split Summary Card */}
            <View style={s.mobileSummaryCard}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1, minWidth: 0 }}>
                <View style={{ width: 64, height: 64, alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <View style={{ width: 64, height: 64, transform: [{ rotate: "-90deg" }] }}>
                    <Svg width={64} height={64} viewBox="0 0 64 64">
                      <Circle
                        cx={32}
                        cy={32}
                        r={26}
                        fill="none"
                        stroke="#1C2233"
                        strokeWidth={6}
                      />
                      <Circle
                        cx={32}
                        cy={32}
                        r={26}
                        fill="none"
                        stroke="#14C38E"
                        strokeWidth={6}
                        strokeDasharray={HISTORY_RING_CIRCUMFERENCE}
                        strokeDashoffset={ringDashOffset}
                        strokeLinecap="round"
                      />
                    </Svg>
                  </View>
                  <Text
                    style={{
                      position: "absolute",
                      fontSize: 13,
                      fontWeight: "700",
                      color: "#F8FAFC",
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {animatedWinRate}%
                  </Text>
                </View>

                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={{ fontSize: 11, fontWeight: "600", color: "#94A3B8" }}>
                    {isEN ? "Total Won" : "ጠቅላላ ሽልማት"}
                  </Text>
                  <Text
                    style={{
                      fontSize: 22,
                      fontWeight: "800",
                      color: "#00E5FF",
                      fontVariant: ["tabular-nums"],
                      marginTop: 2,
                    }}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {`${animatedTotalWon.toLocaleString()} ETB`}
                  </Text>
                </View>
              </View>

              <View
                style={{
                  alignItems: "flex-end",
                  gap: 4,
                  borderLeftWidth: 1,
                  borderLeftColor: "#202738",
                  paddingLeft: 14,
                  flexShrink: 0,
                }}
              >
                <Text style={{ fontSize: 12.5, color: "#94A3B8", fontVariant: ["tabular-nums"] }}>
                  {isEN ? "Games: " : "ጨዋታዎች: "}
                  <Text style={{ color: "#F8FAFC", fontWeight: "700" }}>{combinedSummary.total}</Text>
                </Text>
                <Text style={{ fontSize: 12.5, color: "#94A3B8", fontVariant: ["tabular-nums"] }}>
                  {isEN ? "Wins: " : "ድሎች: "}
                  <Text style={{ color: "#14C38E", fontWeight: "700" }}>{combinedSummary.wins}</Text>
                </Text>
              </View>
            </View>

            {/* Segmented Tabs: All | XO | Spin | RPS */}
            <View style={s.mobileSegmentedBar}>
              {(
                [
                  { id: "all", label: isEN ? "All" : "ሁሉም" },
                  { id: "xo", label: "XO" },
                  { id: "spin", label: isEN ? "Spin" : "ስፒን" },
                  { id: "rps", label: "RPS" },
                ] as const
              ).map((cat) => {
                const isActive = activeGameFilter === cat.id;
                return (
                  <TouchableOpacity
                    key={cat.id}
                    onPress={() => {
                      setActiveGameFilter(cat.id);
                      setCurrentPage(1);
                    }}
                    style={{
                      flex: 1,
                      minHeight: 36,
                      borderRadius: 8,
                      backgroundColor: isActive ? "#00E5FF" : "transparent",
                      alignItems: "center",
                      justifyContent: "center",
                      paddingHorizontal: 4,
                    }}
                    activeOpacity={0.85}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: isActive }}
                  >
                    <Text
                      style={{
                        color: isActive ? "#0A0D14" : "#94A3B8",
                        fontSize: 13,
                        fontWeight: "600",
                      }}
                      numberOfLines={1}
                    >
                      {cat.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Date-Grouped Match Cards */}
            <Animated.View
              style={{
                gap: 16,
                opacity: listEnterAnim,
                transform: [
                  {
                    translateY: listEnterAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [8, 0],
                    }),
                  },
                ],
              }}
            >
              {groupedHistory.length === 0 ? (
                <View style={{ alignItems: "center", justifyContent: "center", paddingVertical: 56, gap: 10 }}>
                  <View
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: 16,
                      backgroundColor: "#141926",
                      borderWidth: 1,
                      borderColor: "#202738",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <MaterialIcons name="sports-esports" size={24} color="#64748B" />
                  </View>
                  <Text style={{ color: "#F8FAFC", fontSize: 15, fontWeight: "700" }}>
                    {isEN ? "No matches yet" : "ምንም ጨዋታ የለም"}
                  </Text>
                  <Text style={{ color: "#94A3B8", fontSize: 12.5, textAlign: "center" }}>
                    {isEN ? "Your completed games appear here." : "ያጠናቀቋቸው ጨዋታዎች እዚህ ይታያሉ።"}
                  </Text>
                </View>
              ) : (
                groupedHistory.map((group, groupIdx) => (
                  <View key={group.dateKey} style={{ gap: 8 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: "600",
                          letterSpacing: 0.4,
                          textTransform: "uppercase",
                          color: groupIdx === 0 ? "#00E5FF" : "#94A3B8",
                        }}
                      >
                        {group.dateKey}
                      </Text>
                      <View style={{ flex: 1, height: 1, backgroundColor: "#202738" }} />
                    </View>

                    <View style={s.mobileGroupedCard}>
                      {group.items.map((item, idx) => {
                        const isSpinPlay = !item.isWin && item.gameType === "spin";
                        const badgeBg = item.isWin
                          ? "#112D28"
                          : isSpinPlay
                            ? "#1E2330"
                            : "#2C161D";
                        const badgeIconColor = item.isWin
                          ? "#34D399"
                          : isSpinPlay
                            ? "#CBD5E1"
                            : "#F87171";
                        const badgeIconName = item.isWin
                          ? "emoji-events"
                          : isSpinPlay
                            ? "track-changes"
                            : "cancel";

                        return (
                          <TouchableOpacity
                            key={item.id}
                            activeOpacity={0.8}
                            onPress={() => handleSelectItem(item)}
                            style={[
                              s.mobileGroupedRow,
                              idx < group.items.length - 1 && {
                                borderBottomWidth: 1,
                                borderBottomColor: "#202738",
                              },
                            ]}
                          >
                            <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1, minWidth: 0 }}>
                              <View
                                style={{
                                  width: 34,
                                  height: 34,
                                  backgroundColor: "transparent",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  flexShrink: 0,
                                }}
                              >
                                {item.gameType === "xo" ? (
                                  <XoBattleIcon size={25} active={false} />
                                ) : item.gameType === "rps" ? (
                                  <RpsBattleIcon size={27} active={false} />
                                ) : item.gameType === "spin" ? (
                                  String(item.subtitle || "").toLowerCase().includes("5") ? (
                                    <FivePlayerSpinIcon size={27} active={false} />
                                  ) : (
                                    <RealSpinIcon size={27} active={false} />
                                  )
                                ) : (
                                  <MaterialIcons name={badgeIconName as any} size={23} color="#94A3B8" />
                                )}
                              </View>
                              <View style={{ flex: 1, minWidth: 0 }}>
                                <Text
                                  style={{ color: "#F8FAFC", fontSize: 13.5, fontWeight: "600" }}
                                  numberOfLines={1}
                                >
                                  {item.title}
                                </Text>
                                <Text
                                  style={{ color: "#94A3B8", fontSize: 11.5, marginTop: 1 }}
                                  numberOfLines={1}
                                >
                                  {`${item.subtitle} · ${formatTimeOnly(item.created_at)}`}
                                </Text>
                              </View>
                            </View>

                            <Text
                              style={{
                                color: item.isWin ? "#14C38E" : "#F87171",
                                fontWeight: "700",
                                fontSize: 13.5,
                                fontVariant: ["tabular-nums"],
                                flexShrink: 0,
                              }}
                            >
                              {item.isWin
                                ? `+${item.prizeAmount.toLocaleString()} ETB`
                                : `-${item.stakeAmount.toLocaleString()} ETB`}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                ))
              )}
            </Animated.View>
          </ScrollView>
        )}

        {/* Smooth Animated Mobile Match Detail Bottom Sheet */}
        <Modal
          visible={Boolean(isDetailOpen && !isLargeScreen)}
          animationType="none"
          transparent
          onRequestClose={closeDetails}
        >
          <Animated.View
            style={{
              flex: 1,
              backgroundColor: "rgba(4, 6, 12, 0.82)",
              justifyContent: "flex-end",
              opacity: drawerAnim,
            }}
          >
            <Pressable style={StyleSheet.absoluteFill} onPress={closeDetails} />
            <Animated.View
              style={{
                backgroundColor: "#141926",
                borderTopLeftRadius: 24,
                borderTopRightRadius: 24,
                borderWidth: 1,
                borderBottomWidth: 0,
                borderColor: "#202738",
                maxHeight: "88%",
                paddingTop: 12,
                transform: [
                  {
                    translateY: drawerAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [280, 0],
                    }),
                  },
                ],
              }}
            >
              <View
                style={{
                  width: 38,
                  height: 4.5,
                  borderRadius: 2.5,
                  backgroundColor: "rgba(255, 255, 255, 0.25)",
                  alignSelf: "center",
                  marginBottom: 8,
                }}
              />
              <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
                <HistoryDetailPanel
                  selectedRound={selectedType === "spin" ? selectedSpin : null}
                  selectedGame={selectedType === "xo" ? selectedGame : null}
                  selectedRps={selectedType === "rps" ? selectedRps : null}
                  myId={myId}
                  user={user}
                  isEN={isEN}
                  onCloseSpin={closeDetails}
                  onCloseGame={closeDetails}
                  onCloseRps={closeDetails}
                  isSpinReplayPlaying={isSpinReplayPlaying}
                  setIsSpinReplayPlaying={setIsSpinReplayPlaying}
                  currentMoveStep={currentMoveStep}
                  setCurrentMoveStep={setCurrentMoveStep}
                  isPlayingReplay={isPlayingReplay}
                  setIsPlayingReplay={setIsPlayingReplay}
                />
              </ScrollView>
            </Animated.View>
          </Animated.View>
        </Modal>
      </View>
      <NotificationsPopover visible={notificationsVisible} onClose={() => setNotificationsVisible(false)} onUnreadCountChange={setUnreadCount} />
    </ScreenWrapper>
  );
}

const s = StyleSheet.create({
  rootContainer: { flex: 1, backgroundColor: "#0A0D14" },

  // Header Style (Same as gameplay header)
  header: {
    height: 88,
    backgroundColor: "transparent",
    justifyContent: "center",
    paddingHorizontal: 40,
  },
  headerContentWrapper: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  logoContainer: { flexDirection: "row", alignItems: "center", gap: 12 },
  logoImage: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: "#00BFFF",
  },
  logoText: { color: "#fff", fontSize: 18, fontWeight: "900", letterSpacing: 0.5, fontFamily: "Inter, sans-serif" },

  // Center toggle tabs
  toggleContainer: {
    flexDirection: "row",
    backgroundColor: "#12172a",
    borderRadius: 24,
    padding: 4,
    borderWidth: 1,
    borderColor: "#1f2540",
  },
  toggleBtn: {
    paddingHorizontal: 22,
    paddingVertical: 9,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
  },
  toggleBtnActive: {
    backgroundColor: "#00BFFF",
  },
  toggleBtnText: { color: "#8b93a7", fontSize: 12, fontWeight: "800", letterSpacing: 0.5, fontFamily: "Inter, sans-serif" },
  toggleBtnTextActive: { color: "#ffffff" },

  // Right Cluster
  utilityCluster: { flexDirection: "row", alignItems: "center", gap: 14 },
  balancePill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#12172a",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#1f2540",
    paddingLeft: 18,
    paddingRight: 10,
    paddingVertical: 8,
  },
  balanceLabel: { color: "#8b93a7", fontSize: 10, fontWeight: "700", letterSpacing: 0.5, marginRight: 10, fontFamily: "Inter, sans-serif" },
  balanceVal: { color: "#22d3ee", fontSize: 15, fontWeight: "800", fontFamily: "Inter, sans-serif" },
  refreshBtn: { marginLeft: 10, padding: 4 },
  
  utilityBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#12172a",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#1f2540",
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  utilityBtnText: { color: "#8b93a7", fontSize: 11, fontWeight: "700", fontFamily: "Inter, sans-serif" },
  
  bellBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#12172a",
    borderWidth: 1,
    borderColor: "#1f2540",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  bellBadge: {
    position: "absolute",
    top: -2,
    right: -2,
    backgroundColor: "#ef4444",
    width: 14,
    height: 14,
    borderRadius: 7,
    alignItems: "center",
    justifyContent: "center",
  },
  bellBadgeText: { color: "#fff", fontSize: 8, fontWeight: "900", fontFamily: "Inter, sans-serif" },

  profileChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#12172a",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#1f2540",
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  profileChipAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#00BFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  profileChipAvatarText: { color: "#fff", fontSize: 10, fontWeight: "900", fontFamily: "Inter, sans-serif" },
  profileChipName: { color: "#fff", fontSize: 12, fontWeight: "700", fontFamily: "Inter, sans-serif" },
  profileChipVip: { color: "#f5b642", fontSize: 9, fontWeight: "700", fontFamily: "Inter, sans-serif" },

  // Scroll View & Layout blueprints
  desktopLayoutContainer: {
    flex: 1,
    width: "100%",
    height: "100%",
    paddingHorizontal: 24,
    paddingTop: 14,
    paddingBottom: 0,
    flexDirection: "row",
    gap: 22,
    alignItems: "stretch",
    overflow: "hidden",
    position: "relative",
  },
  drawerBackdropLayer: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: "row",
    justifyContent: "flex-end",
    zIndex: 1200,
  },
  drawerScrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(4, 6, 14, 0.58)",
  },
  drawerPanel: {
    width: 380,
    maxWidth: "92%",
    height: "100%",
    backgroundColor: "#0A0F1A",
    borderLeftWidth: 1,
    borderLeftColor: "rgba(255, 255, 255, 0.1)",
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 16,
    zIndex: 2,
    ...(Platform.OS === "web" ? { boxShadow: "-12px 0 36px rgba(0, 0, 0, 0.55)" } as any : {}),
  },
  stickySidebarScrollLeft: {
    width: 260,
    height: "100%",
    maxHeight: "100%",
    flexGrow: 0,
    flexShrink: 0,
  },
  stickySidebarScrollRight: {
    width: 340,
    maxWidth: "36%",
    height: "100%",
    maxHeight: "100%",
    flexGrow: 0,
    flexShrink: 0,
  },
  centerScrollContainer: {
    flex: 1,
    minWidth: 0,
    height: "100%",
    maxHeight: "100%",
  },
  centerScrollContent: {
    paddingBottom: 32,
    gap: 20,
  },
  mainScrollView: { flex: 1 },
  scrollContent: { paddingHorizontal: 40, paddingVertical: 24, gap: 24 },
  pageContentWrapper: {
    width: "100%",
    gap: 24,
  },
  threeColumnRow: { flexDirection: "row", gap: 28, alignItems: "flex-start", width: "100%" },

  // Sidebar Layout (Same as gameplay left sidebar)
  leftSidebar: { width: 280, gap: 20 },
  card: {
    backgroundColor: "#0D1320",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    padding: 18,
  },
  userCardHeader: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 14 },
  userCardAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#00BFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  userCardAvatarText: { color: "#fff", fontSize: 16, fontWeight: "900", fontFamily: "Inter, sans-serif" },
  userCardName: { color: "#fff", fontSize: 15, fontWeight: "700", fontFamily: "Inter, sans-serif" },
  onlineRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 },
  onlineDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#22c55e" },
  onlineText: { color: "#8b93a7", fontSize: 11, fontWeight: "500", fontFamily: "Inter, sans-serif" },
  
  tokensRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#0d1220",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: "#1f2540",
  },
  tokenLabel: { color: "#8b93a7", fontSize: 10, fontWeight: "700", letterSpacing: 0.5, fontFamily: "Inter, sans-serif" },
  tokenVal: { color: "#f5b642", fontSize: 15, fontWeight: "800", marginTop: 2, fontFamily: "Inter, sans-serif" },
  tokenPlusBtn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#f97316",
    alignItems: "center",
    justifyContent: "center",
  },

  // Vertical navigation
  navItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginBottom: 6,
    position: "relative",
  },
  navItemActive: { backgroundColor: "rgba(0, 191, 255, 0.08)" },
  navItemActiveBar: {
    position: "absolute",
    left: 0,
    top: 12,
    bottom: 12,
    width: 3.5,
    backgroundColor: "#00BFFF",
    borderRadius: 2,
  },
  navText: { color: "#8b93a7", fontSize: 14, fontWeight: "700", fontFamily: "Inter, sans-serif" },
  navTextActive: { color: "#e5e3ff" },

  // Wallet
  sectionTitleSmall: { color: "#8b93a7", fontSize: 10, fontWeight: "800", letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 14, fontFamily: "Inter, sans-serif" },
  walletRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  walletLabel: { color: "#8b93a7", fontSize: 12, fontWeight: "500", fontFamily: "Inter, sans-serif" },
  walletValSmall: { fontSize: 12, fontWeight: "700", fontFamily: "Inter, sans-serif" },
  walletValSecond: { color: "#fff", fontSize: 12, fontWeight: "700", fontFamily: "Inter, sans-serif" },
  walletButtons: { flexDirection: "row", gap: 10, marginTop: 16 },
  walletBtnSmall: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  walletBtnTextSmall: { fontSize: 10, fontWeight: "800", letterSpacing: 0.5, fontFamily: "Inter, sans-serif" },

  // Sidebar bottom profile card styles
  verifiedIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(0, 218, 243, 0.1)",
    alignItems: "center",
    justifyContent: "center",
  },
  rechargeBtn: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 6,
  },
  rechargeBtnText: { color: "#0a0e1a", fontSize: 11, fontWeight: "900", letterSpacing: 0.8, fontFamily: "Inter, sans-serif" },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 18,
    paddingVertical: 4,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.03)",
  },
  logoutBtnText: { color: "rgba(255,255,255,0.4)", fontSize: 12, fontWeight: "800", letterSpacing: 0.8, fontFamily: "Inter, sans-serif" },

  // Center column
  centerColumn: { flex: 1, minWidth: 0, width: "100%", maxWidth: 1120, alignSelf: "center", gap: 16 },
  titleRowContainer: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, position: "relative", zIndex: 1000 },
  mainTitle: { color: "#FFFFFF", fontSize: 24, fontWeight: "900", letterSpacing: -0.4, flexShrink: 1, minWidth: 0 },
  subTitle: { color: "#8B8FA8", fontSize: 13, fontWeight: "500", marginTop: 3 },
  segmentedBar: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
    backgroundColor: "#0A0F1A",
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.07)",
    alignSelf: "flex-start",
  },
  segmentedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "transparent",
  },
  segmentedPillActive: {
    backgroundColor: "rgba(0, 218, 243, 0.12)",
    borderColor: "rgba(0, 218, 243, 0.35)",
  },
  segmentedText: { color: "#94A3B8", fontSize: 12.5, fontWeight: "700" },
  segmentedTextActive: { color: "#00DAF3", fontWeight: "800" },
  segmentedCount: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
    backgroundColor: "rgba(255, 255, 255, 0.06)",
  },
  segmentedCountActive: { backgroundColor: "rgba(0, 218, 243, 0.2)" },
  segmentedCountText: { color: "#64748B", fontSize: 10.5, fontWeight: "800" },
  segmentedCountTextActive: { color: "#00DAF3" },

  // Dropdown filter styles
  filterDropdown: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#141926",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#202738",
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 40,
    gap: 8,
    cursor: "pointer",
  } as any,
  filterDropdownText: { color: "#F8FAFC", fontSize: 13, fontWeight: "700", fontFamily: "Inter, sans-serif" },
  dropdownMenu: {
    position: "absolute",
    top: 48,
    right: 0,
    backgroundColor: "#141926",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#202738",
    width: 164,
    padding: 6,
    zIndex: 1001,
    ...(Platform.OS === "web" ? {
      boxShadow: "0 14px 32px rgba(0, 0, 0, 0.65)",
    } as any : {
      elevation: 20,
    }),
  },
  dropdownItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginBottom: 2,
    cursor: "pointer",
  } as any,
  dropdownItemActive: {
    backgroundColor: "#1C2233",
  },
  dropdownItemText: { color: "#94A3B8", fontSize: 13, fontWeight: "700", fontFamily: "Inter, sans-serif" },
  dropdownItemTextActive: { color: "#FFFFFF", fontWeight: "800" },

  // Stats Card Grid
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12, width: "100%" },
  statCard: {
    flex: 1,
    minWidth: 150,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#0D1320",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  statIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: "#16162A",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  statCardLabel: { color: "#8B8FA8", fontSize: 11, fontWeight: "600" },
  statCardVal: { color: "#FFFFFF", fontSize: 20, fontWeight: "800", marginTop: 2 },

  // Match History Unified Card & Rows
  historyListCard: {
    backgroundColor: "#0D1320",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    padding: 8,
  },
  matchCardRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 12,
    gap: 14,
    borderWidth: 1,
    borderColor: "transparent",
  },
  matchCardRowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.05)",
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },
  matchCardRowSelected: {
    backgroundColor: "rgba(0, 218, 243, 0.07)",
    borderColor: "rgba(0, 218, 243, 0.35)",
  },
  matchGameIconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: "#16162A",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  subtleGameTag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  subtleGameTagText: {
    color: "#94A3B8",
    fontSize: 10,
    fontWeight: "700",
  },
  outcomePillChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },

  // Match History Cards
  matchCardContainer: {
    backgroundColor: "#0D1320",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    overflow: "hidden",
  },
  matchCardContainerSelected: {
    borderColor: "#00DAF3",
    backgroundColor: "rgba(0, 218, 243, 0.04)",
  },
  matchIndicatorBar: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
  },
  matchHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingVertical: 20,
  },
  matchResultText: { fontSize: 15, fontWeight: "900", letterSpacing: 0.5, fontFamily: "Inter, sans-serif" },
  modeBadge: {
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 0.5,
    borderColor: "rgba(255, 255, 255, 0.1)",
  },
  modeBadgeText: { color: "rgba(255, 255, 255, 0.6)", fontSize: 9, fontWeight: "900", letterSpacing: 0.5, fontFamily: "Inter, sans-serif" },
  betAmountText: { color: "#f5b642", fontSize: 13, fontWeight: "800", fontFamily: "Inter, sans-serif" },
  dateText: { color: "#8b93a7", fontSize: 11, fontWeight: "600", fontFamily: "Inter, sans-serif" },

  // Match Expanded body
  matchExpandedBody: {
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.04)",
    paddingHorizontal: 24,
    paddingVertical: 24,
    backgroundColor: "rgba(0, 0, 0, 0.15)",
  },
  expandedPlayersRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 32,
    marginBottom: 24,
  },
  expandedPlayerCard: {
    width: 140,
    backgroundColor: "#0d1220",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#1f2540",
    padding: 16,
    alignItems: "center",
  },
  expandedAvatarCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#00BFFF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  expandedAvatarText: { color: "#fff", fontSize: 13, fontWeight: "900", fontFamily: "Inter, sans-serif" },
  playerNameText: { color: "#fff", fontSize: 12, fontWeight: "700", fontFamily: "Inter, sans-serif" },
  playerRoleLabel: { color: "#8b93a7", fontSize: 9, fontWeight: "600", marginTop: 2, fontFamily: "Inter, sans-serif" },
  markBlock: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 10,
  },
  markBlockX: { backgroundColor: "rgba(239, 68, 68, 0.1)", borderWidth: 0.5, borderColor: "rgba(239, 68, 68, 0.2)" },
  markBlockO: { backgroundColor: "rgba(34, 197, 94, 0.1)", borderWidth: 0.5, borderColor: "rgba(34, 197, 94, 0.2)" },
  markText: { fontSize: 14, fontWeight: "900", fontFamily: "Inter, sans-serif" },
  playerOutcomeLabel: { fontSize: 11, fontWeight: "800", fontFamily: "Inter, sans-serif" },

  vsDividerWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(0, 191, 255, 0.15)",
    borderWidth: 1.5,
    borderColor: "rgba(124, 58, 237, 0.3)",
    alignItems: "center",
    justifyContent: "center",
  },
  vsText: { color: "#FF1744", fontSize: 10, fontWeight: "900", fontFamily: "Inter, sans-serif" },

  expandedDetailsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: "#0d1220",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#1f2540",
  },
  detailMetaGroup: { alignItems: "center", flex: 1 },
  detailMetaLabel: { color: "#8b93a7", fontSize: 8, fontWeight: "700", letterSpacing: 0.5, fontFamily: "Inter, sans-serif" },
  detailMetaVal: { color: "#fff", fontSize: 11, fontWeight: "800", marginTop: 4, fontFamily: "Inter, sans-serif" },

  // Pagination Controls
  paginationRow: { flexDirection: "row", justifyContent: "center", alignItems: "center", flexWrap: "wrap", gap: 8, marginTop: 14 },
  pageBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#12172a",
    borderWidth: 1,
    borderColor: "#1f2540",
    alignItems: "center",
    justifyContent: "center",
  },
  pageBtnDisabled: { opacity: 0.4 },
  pageNumberBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#12172a",
    borderWidth: 1,
    borderColor: "#1f2540",
    alignItems: "center",
    justifyContent: "center",
  },
  pageNumberBtnActive: { backgroundColor: "#00D2FF", borderColor: "#00D2FF" },
  pageNumberText: { color: "#8b93a7", fontSize: 11, fontWeight: "700", fontFamily: "Inter, sans-serif" },
  pageNumberTextActive: { color: "#0A0D14", fontWeight: "900" },

  emptyState: { padding: 40, alignItems: "center" },
  emptyStateText: { color: "rgba(255,255,255,0.4)", fontWeight: "bold", fontSize: 13, fontFamily: "Inter, sans-serif" },

  // Right sidebar details panel
  rightSidebar: { width: "100%" },
  leaderboardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 },
  leaderboardTitle: { color: "#fff", fontSize: 15, fontWeight: "800", letterSpacing: 0.5, fontFamily: "Inter, sans-serif" },
  detailBadgeText: { fontSize: 15, fontWeight: "900", letterSpacing: 0.5, fontFamily: "Inter, sans-serif" },

  sideVsContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    backgroundColor: "#0d1220",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#1f2540",
    paddingVertical: 14,
    paddingHorizontal: 8,
    marginBottom: 20,
  },
  sideAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#00BFFF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  sideAvatarText: { color: "#fff", fontSize: 12, fontWeight: "900", fontFamily: "Inter, sans-serif" },
  sidePlayerName: { color: "#fff", fontSize: 11, fontWeight: "700", fontFamily: "Inter, sans-serif" },
  sideMarkIndicator: { color: "#8b93a7", fontSize: 9, fontWeight: "600", marginTop: 2, fontFamily: "Inter, sans-serif" },
  sideVsText: { color: "#8b93a7", fontSize: 10, fontWeight: "900", fontFamily: "Inter, sans-serif" },

  statLinesGroup: { gap: 12, marginBottom: 20 },
  statLineRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  statLineLabel: { color: "#8b93a7", fontSize: 9, fontWeight: "700", letterSpacing: 0.5, fontFamily: "Inter, sans-serif" },
  statLineVal: { color: "#fff", fontSize: 12, fontWeight: "700", fontFamily: "Inter, sans-serif" },

  boardTitleHeader: { color: "#8b93a7", fontSize: 10, fontWeight: "800", letterSpacing: 1, textTransform: "uppercase", marginBottom: 12, fontFamily: "Inter, sans-serif" },
  boardContainerCenter: { alignItems: "center", marginBottom: 24 },
  boardGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    width: 220,
    height: 220,
    gap: 8,
  },
  boardCell: {
    width: 68,
    height: 68,
    backgroundColor: "#0d1220",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#1f2540",
  },
  boardCellX: {
    backgroundColor: "rgba(239, 68, 68, 0.15)",
    borderColor: "rgba(239, 68, 68, 0.3)",
  },
  boardCellO: {
    backgroundColor: "rgba(34, 197, 94, 0.15)",
    borderColor: "rgba(34, 197, 94, 0.3)",
  },
  boardCellText: { fontSize: 24, fontWeight: "900", fontFamily: "Inter, sans-serif" },
  boardCellTextX: { color: "#ef4444" },
  boardCellTextO: { color: "#22c55e" },

  playAgainBtn: {
    backgroundColor: "#00BFFF",
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: "auto",
  },
  playAgainBtnText: { color: "#fff", fontSize: 12, fontWeight: "900", letterSpacing: 0.5, fontFamily: "Inter, sans-serif" },

  // Mobile layout helpers
  mobileHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 14,
    paddingBottom: 12,
    paddingHorizontal: 16,
  },
  mobileHeaderBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#141926",
    borderWidth: 1,
    borderColor: "#202738",
    alignItems: "center",
    justifyContent: "center",
  },
  mobileBackBtn: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  mobileTitleText: { color: "#F8FAFC", fontSize: 18, fontWeight: "700", flexShrink: 1 },
  desktopSummaryCard: {
    backgroundColor: "#141926",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#202738",
    paddingHorizontal: 20,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 20,
  },
  desktopSummaryMetricsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 24,
    borderLeftWidth: 1,
    borderLeftColor: "#202738",
    paddingLeft: 24,
    flexShrink: 0,
  },
  desktopMetricCol: {
    alignItems: "flex-end",
    gap: 2,
  },
  desktopMetricLabel: {
    color: "#94A3B8",
    fontSize: 11.5,
    fontWeight: "600",
  },
  desktopMetricValue: {
    color: "#F8FAFC",
    fontSize: 18,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  desktopSegmentedBar: {
    flexDirection: "row",
    gap: 6,
    padding: 4,
    backgroundColor: "#141926",
    borderWidth: 1,
    borderColor: "#202738",
    borderRadius: 12,
    alignSelf: "flex-start",
  },
  desktopSegmentedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 36,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  desktopMatchGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  desktopGridCard: {
    width: "49.2%",
    backgroundColor: "#141926",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#202738",
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  desktopGridCardSelected: {
    backgroundColor: "rgba(0, 210, 255, 0.08)",
    borderColor: "rgba(0, 210, 255, 0.45)",
  },
  mobileSummaryCard: {
    backgroundColor: "#141926",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#202738",
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
  },
  mobileSegmentedBar: {
    flexDirection: "row",
    gap: 4,
    padding: 4,
    backgroundColor: "#141926",
    borderWidth: 1,
    borderColor: "#202738",
    borderRadius: 12,
  },
  mobileGroupedCard: {
    backgroundColor: "#141926",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#202738",
    overflow: "hidden",
  },
  mobileGroupedRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 11,
    gap: 12,
  },
  mobileMatchRowCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#141926",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#202738",
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 10,
  },
  mobileOutcomePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
  mobileOutcomeText: { fontWeight: "900", fontSize: 10, fontFamily: "Inter, sans-serif" },
  mobileStatCard: {
    backgroundColor: "#12172a",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#1f2540",
    padding: 12,
  },
  mobileStatLabel: { color: "#8b93a7", fontSize: 8, fontWeight: "800", letterSpacing: 0.5, fontFamily: "Inter, sans-serif" },
  mobileStatVal: { color: "#fff", fontSize: 16, fontWeight: "900", marginTop: 4, fontFamily: "Inter, sans-serif" },
  replayControlsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    marginBottom: 20,
  },
  replayControlBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#12172a",
    borderWidth: 1,
    borderColor: "#1f2540",
    alignItems: "center",
    justifyContent: "center",
  },
  replayPlayBtn: {
    backgroundColor: "#22d3ee",
    borderColor: "#22d3ee",
  },
  replayStepText: {
    color: "#8b93a7",
    fontSize: 11,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 14,
    fontFamily: "Inter, sans-serif",
  },
});
