import ResultOverlay from "../../../components/game/ResultOverlay";
import LeaveGameConfirmation from "../../../components/LeaveGameConfirmation";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useIsFocused } from "@react-navigation/native";
import { playTickSound, playWinSound, playLoseSound } from "../../../lib/pinTickAudio";
import { triggerWinCelebration } from "../../../components/ui/confetti";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  BackHandler,
  Dimensions,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  Vibration,
  View,
  useWindowDimensions,
  AppState,
  Easing,
} from "react-native";
import Toast from "../../../components/Toast";
import { useAuth } from "../../../context/authContext";
import { useSocketActions } from "../../../context/socketContext";
import FlashToast, { MatchFoundToastHandle } from "../../../components/game/FlashToast";
import RematchTopPopup from "../../../components/game/RematchPopup";
import { voiceService } from "../../../lib/voiceService";
import { AGORA_APP_ID } from "../../../config";

import { SafeAreaView } from "react-native-safe-area-context";
import { useBackgroundMusic } from "../../../context/BackgroundMusicProvider";
import { haptics } from "../../../lib/haptcs";
import { WebPressable } from "../../../components/WebPressable";
import { RematchOfferModal } from "../../../components/game/RematchOfferModal";
import { FloatingEmojiReaction } from "../../../components/game/EmojiBar";
import {
  XO_PALETTE,
  XoBoardGrid,
  XoDesktopPlayerCard,
  XoMatchHeader,
  XoPrizePill,
  XoReactionBar,
  XoRoomTopBar,
} from "../../../components/game/XoBattleComponents";
import GameHowToPlayModal from "../../../components/game/GameHowToPlayModal";
import { colors } from "../../../theme/tokens";
import { useReducedMotion } from "../../../lib/motion";

const { width } = Dimensions.get("window");
const BOARD_SIZE = 3;
const CELL = Math.max(54, Math.floor((width - 64) / BOARD_SIZE) - 6);
const GLASS_BG = "rgba(12,16,28,0.62)";
const GLASS_BG_SOFT = "rgba(12,16,28,0.42)";
const GLASS_BORDER = "rgba(255,255,255,0.10)";
const GLASS_BORDER_SOFT = "rgba(255,255,255,0.08)";
const TEXT_MAIN = "rgba(255,255,255,0.94)";
const TEXT_SUB = "rgba(255,255,255,0.60)";


type Timers = { X: number; O: number };
type BoardCell = "X" | "O" | "_";
function isXO(v: any): v is "X" | "O" {
  return v === "X" || v === "O";
}

const EMPTY_BOARD: BoardCell[] = ["_", "_", "_", "_", "_", "_", "_", "_", "_"];

function calculateWinAmount(amount: number) {
  const cut = amount === 10 ? 0.2 : 0.1; // 20% cut for 10 Birr, 10% cut for others
  return Math.floor(amount * 2 * (1 - cut));
}

export default function GameRoom() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    id?: string;
    symbol?: "X" | "O" | string;
    vs?: string;
    oppId?: string;
    amount?: string;
    _k?: string;
    time?: string;
  }>();

  const { user, token, language, switchLanguage, t, refreshProfile, fixUrl } = useAuth();
  const { onMessage, send, emitAck, setIsGameActive, ensureConnected } = useSocketActions();

  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const isLandscape = windowWidth > windowHeight && windowHeight < 500;
  const isDesktop = windowWidth >= 900 && !isLandscape;
  
  // Fit cleanly inside both narrow phones (360-390px) AND PC browser screens (1280x600 - 1920x1080) inside 100dvh
  const boardHorizontalPad = isDesktop ? 620 : 32;
  const boardVerticalReserve = isLandscape ? 180 : isDesktop ? 210 : 350;
  const maxBoardCap = isLandscape ? 260 : isDesktop ? 468 : 336;
  const minBoardCap = isLandscape ? 180 : isDesktop ? 280 : 236;
  const boardOuterSize = Math.max(
    minBoardCap,
    Math.min(windowWidth - boardHorizontalPad, windowHeight - boardVerticalReserve, maxBoardCap)
  );

  const matchId = useMemo(() => String(params?.id || ""), [params?.id]);
  const amountParam = useMemo(() => String(params?.amount || "0"), [params?.amount]);
  const timerParam = useMemo(() => {
    const tVal = Number(params?.time);
    return isNaN(tVal) ? 30 : tVal;
  }, [params?.time]);

  // ---- derived from params ----
  const initialParamSymbol = useMemo<"X" | "O">(
    () => (isXO(params?.symbol) ? (params!.symbol as "X" | "O") : "X"),
    [params?.symbol]
  );
  const initialOpponent = useMemo(() => String(params?.vs || "Opponent"), [params?.vs]);
  const initialOpponentId = useMemo(() => String(params?.oppId || params?.vs || ""), [params?.oppId, params?.vs]);

  // ---------- stable refs ----------
  const mySymbolRef = useRef<"X" | "O">("X");
  const opponentRef = useRef<string>("Opponent");
  const opponentIdRef = useRef<string>("");
  const languageRef = useRef(language);
  const tRef = useRef(t);
  const gameEndedRef = useRef(false);
  const forfeitedRef = useRef(false);
  const matchIdRef = useRef(matchId);

  useEffect(() => {
    matchIdRef.current = matchId;
  }, [matchId]);

  const toastRef = useRef<MatchFoundToastHandle>(null);
  const isFocused = useIsFocused();
  const reducedMotion = useReducedMotion();

  const DEFAULT_TIMERS: Timers = { X: timerParam, O: timerParam };

  useEffect(() => {
    languageRef.current = language;
    tRef.current = t;
  }, [language, t]);

  // ---------- sounds ----------
  const { isPlaying: bgMusicOn, toggleMusic: toggleGlobalMusic, unlockAudio } = useBackgroundMusic();
  const soundOnRef = useRef(bgMusicOn);

  // Sync with global music state
  useEffect(() => {
    soundOnRef.current = bgMusicOn;
  }, [bgMusicOn]);

  const playClick = useCallback(() => { if (soundOnRef.current) playTickSound(); }, []);
  const playWin = useCallback(() => { if (soundOnRef.current) playWinSound(); }, []);
  const playLose = useCallback(() => { if (soundOnRef.current) playLoseSound(); }, []);
  const playXO = useCallback(() => { if (soundOnRef.current) playTickSound(); }, []);

  // ---------- game state ----------
  const [mySymbol, setMySymbol] = useState<"X" | "O">(initialParamSymbol);
  const [opponent, setOpponent] = useState<string>(initialOpponent);
  const [opponentId, setOpponentId] = useState<string>(initialOpponentId);

  const [timers, setTimers] = useState<Timers>({ ...DEFAULT_TIMERS });
  const [turn, setTurn] = useState<"X" | "O">("X");
  const [board, setBoard] = useState<BoardCell[]>(() => [...EMPTY_BOARD]);
  const boardRef = useRef<BoardCell[]>(board);
  useEffect(() => {
    boardRef.current = board;
  }, [board]);

  const currentRoundRef = useRef<number>(1);

  const [locked, setLocked] = useState(false);
  const [rematchOffer, setRematchOffer] = useState<{ visible: boolean; fromName?: string; amount?: number; fromUserId?: string } | null>(null);
  const [waitingForRematch, setWaitingForRematch] = useState(false);

  // IMPORTANT: ref-only syncing gate (no UI)
  const syncingRef = useRef<boolean>(true);

  // auto-unlock timer to prevent “stuck syncing” if server delays
  const syncUnlockTimerRef = useRef<any>(null);
  const startSyncGuard = useCallback((ms = 1200) => {
    syncingRef.current = true;
    if (syncUnlockTimerRef.current) clearTimeout(syncUnlockTimerRef.current);
    syncUnlockTimerRef.current = setTimeout(() => {
      // if server never sent state, don't block user forever
      syncingRef.current = false;
    }, ms);
  }, []);
  const stopSyncGuard = useCallback(() => {
    syncingRef.current = false;
    if (syncUnlockTimerRef.current) clearTimeout(syncUnlockTimerRef.current);
    syncUnlockTimerRef.current = null;
  }, []);


  // Toast
  const [toast, setToast] = useState<{
    msg: string;
    color?: string;
    icon?: React.ComponentProps<typeof Ionicons>["name"];
    onHide?: () => void;
  } | null>(null);

  // Result overlay
  const [result, setResult] = useState<{ visible: boolean; outcome: "win" | "lose"; amount: number }>({
    visible: false,
    outcome: "win",
    amount: 0,
  });
  const resultVisibleRef = useRef(false);
  useEffect(() => {
    resultVisibleRef.current = result.visible;
  }, [result.visible]);

  // Leave game confirmation
  const [leaveConfirmVisible, setLeaveConfirmVisible] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    setIsGameActive(true);
    return () => {
      setIsGameActive(false);
      if (token) send("leave_room", { token });
    };
  }, [setIsGameActive, token, send]);

  // Draw flash
  const [drawFlash, setDrawFlash] = useState(false);
  const drawOpacity = useRef(new Animated.Value(0)).current;

  // Game start alert
  const [gameStartAlert, setGameStartAlert] = useState(false);
  const gameStartScale = useRef(new Animated.Value(0.8)).current;
  const gameStartOpacity = useRef(new Animated.Value(0)).current;

  // Vibration guard
  const vibrationRef = useRef(false);

  // Emoji state (5 quick reactions)
  const XO_EMOJIS = ["😂", "🔥", "👏", "😮", "😎"] as const;
  const [youReaction, setYouReaction] = useState<{ key: number; emoji: string } | null>(null);
  const [opponentReaction, setOpponentReaction] = useState<{ key: number; emoji: string } | null>(null);
  const lastEmojiAtRef = useRef<number>(0);
  const youEmojiTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const oppEmojiTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (youEmojiTimerRef.current) clearTimeout(youEmojiTimerRef.current);
      if (oppEmojiTimerRef.current) clearTimeout(oppEmojiTimerRef.current);
    };
  }, []);

  const triggerFloatingEmoji = useCallback(
    (emoji: string, from: "me" | "opponent") => {
      const next = { key: Date.now() + Math.random(), emoji };
      if (from === "me") {
        if (youEmojiTimerRef.current) clearTimeout(youEmojiTimerRef.current);
        setYouReaction(next);
        youEmojiTimerRef.current = setTimeout(() => setYouReaction(null), 1900);
      } else {
        if (oppEmojiTimerRef.current) clearTimeout(oppEmojiTimerRef.current);
        setOpponentReaction(next);
        oppEmojiTimerRef.current = setTimeout(() => setOpponentReaction(null), 1900);
      }
    },
    []
  );

  const handleSendEmoji = useCallback(
    (emoji: string) => {
      if (!matchId || matchId === "undefined") return;
      const now = Date.now();
      if (now - lastEmojiAtRef.current < 800) return;
      lastEmojiAtRef.current = now;
      try {
        haptics.tap();
      } catch {}
      send("send_emoji", { matchId, emoji });
      triggerFloatingEmoji(emoji, "me");
    },
    [matchId, send, triggerFloatingEmoji]
  );

  // Voice chat state
  const [micMuted, setMicMuted] = useState(true);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [opponentSpeaking, setOpponentSpeaking] = useState(false);
  const [voiceConnected, setVoiceConnected] = useState(false);

  // Initialize and join Agora voice channel on match start
  useEffect(() => {
    if (!matchId || matchId === "undefined") return;
    let cancelled = false;
    const voiceUid = voiceService.stringToUid(user?.id || "");
    let unsubscribeSpeaking: (() => void) | null = null;

    voiceService.initialize(AGORA_APP_ID).then(async (initialized) => {
      if (!initialized || cancelled) return;
      try {
        const joined = await voiceService.joinChannel(`xo_${matchId}`, voiceUid, undefined, token || undefined);
        if (cancelled) {
          if (joined) voiceService.leaveChannel();
          return;
        }
        if (joined) {
          setVoiceConnected(true);
          await voiceService.setMute(true);
          if (cancelled) {
            voiceService.leaveChannel();
            return;
          }
          setMicMuted(true);

          unsubscribeSpeaking = voiceService.onSpeaking((speakers) => {
            const selfUidStr = String(voiceUid);
            const mySpeaking = speakers.some(s => String(s) === selfUidStr);
            const oppSpeaking = speakers.some(s => String(s) !== selfUidStr);
            setIsSpeaking(mySpeaking);
            setOpponentSpeaking(oppSpeaking);
          });
        }
      } catch (e) {
        console.warn("[XO Voice] Join channel failed:", e);
      }
    }).catch(() => {});

    return () => {
      cancelled = true;
      if (unsubscribeSpeaking) unsubscribeSpeaking();
      voiceService.leaveChannel();
      setVoiceConnected(false);
      setIsSpeaking(false);
      setOpponentSpeaking(false);
    };
  }, [matchId, user?.id, token]);

  const toggleMic = useCallback(async () => {
    try {
      const next = !micMuted;
      await voiceService.setMute(next);
      setMicMuted(next);
    } catch (e) {
      console.warn("[XO Voice] Toggle mic failed:", e);
    }
  }, [micMuted]);

  const toggleSpeaker = useCallback(async () => {
    try {
      const next = !speakerMuted;
      if (opponentId) {
        const oppUid = voiceService.stringToUid(opponentId);
        await voiceService.muteRemoteUser(oppUid, next);
      }
      setSpeakerMuted(next);
    } catch (e) {
      console.warn("[XO Voice] Toggle speaker failed:", e);
    }
  }, [speakerMuted, opponentId]);

  // Win line & outcome showcase state
  const [winLine, setWinLine] = useState<number[] | null>(null);
  const [matchWinner, setMatchWinner] = useState<"X" | "O" | "draw" | null>(null);
  const [winPrize, setWinPrize] = useState<number | null>(null);
  const winLineAnim = useRef(new Animated.Value(0)).current;

  // Smooth screen entrance
  const screenEnter = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  useEffect(() => {
    if (reducedMotion) {
      screenEnter.setValue(1);
      return;
    }
    screenEnter.setValue(0);
    Animated.timing(screenEnter, {
      toValue: 1,
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== "web",
    }).start();
  }, [matchId, reducedMotion, screenEnter]);

  // Navigation guard
  const handledNavigateRef = useRef(false);
  const safeReplace = useCallback(
    (pathOrObj: any) => {
      if (handledNavigateRef.current) return;
      handledNavigateRef.current = true;
      router.replace(pathOrObj);
    },
    [router]
  );

  // ---------- helpers ----------
  const hideResultOverlay = useCallback(() => {
    setResult({ visible: false, outcome: "win", amount: 0 });
  }, []);

  const resetForNewGame = useCallback(
    (opts?: { keepIdentity?: boolean; nextIdentity?: { symbol?: "X" | "O"; oppName?: string; oppId?: string } }) => {
      setBoard([...EMPTY_BOARD]);
      setTimers({ ...DEFAULT_TIMERS });
      setTurn("X");
      setLocked(false);
      handledNavigateRef.current = false;
      setRematchOffer(null);
      setWaitingForRematch(false);
      console.log("[GAME] Board reset and unlocked for new match - ID:", matchId);

      // start “sync gate” until server state arrives
      startSyncGuard(1200);

      // overlays / ui
      setToast(null);
      setDrawFlash(false);
      drawOpacity.setValue(0);

      setGameStartAlert(false);
      gameStartScale.setValue(0.8);
      gameStartOpacity.setValue(0);

      setResult({ visible: false, outcome: "win", amount: 0 });
      setWinLine(null);
      setMatchWinner(null);
      setWinPrize(null);

      handledNavigateRef.current = false;

      if (!opts?.keepIdentity) {
        const nextSymbol = opts?.nextIdentity?.symbol ?? initialParamSymbol;
        const nextOppName = opts?.nextIdentity?.oppName ?? initialOpponent;
        const nextOppId = opts?.nextIdentity?.oppId ?? initialOpponentId;

        setMySymbol(nextSymbol);
        mySymbolRef.current = nextSymbol;

        setOpponent(nextOppName);
        opponentRef.current = nextOppName;

        setOpponentId(nextOppId);
        opponentIdRef.current = nextOppId;
      }
    },
    [
      drawOpacity,
      gameStartOpacity,
      gameStartScale,
      initialOpponent,
      initialOpponentId,
      initialParamSymbol,
      startSyncGuard,
    ]
  );

  const hideAllOverlays = useCallback(() => {
    setResult({ visible: false, outcome: "win", amount: 0 });
    setToast(null);
    setGameStartAlert(false);
    setDrawFlash(false);
    drawOpacity.setValue(0);
  }, [drawOpacity]);

  useFocusEffect(
    useCallback(() => {
      // when screen focuses, start a short sync gate until first server state arrives
      startSyncGuard(1200);
      handledNavigateRef.current = false;

      // Lazy load background music on focus/mount
      try {
        unlockAudio();
      } catch (e) {}

      // Force state hydration for race conditions and reconnects
      if (token && matchId && matchId !== "undefined") {
        try {
          send("reconnect_match", { token, matchId });
        } catch {}
      }

      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        setLeaveConfirmVisible(true);
        return true;
      });

      return () => {
        sub.remove();
        hideAllOverlays();
        stopSyncGuard();
        resetForNewGame({ keepIdentity: false });
      };
    }, [matchId, resetForNewGame, send, token, router, hideAllOverlays, startSyncGuard, stopSyncGuard])
  );

  // keep refs in sync
  useEffect(() => {
    mySymbolRef.current = mySymbol;
  }, [mySymbol]);
  useEffect(() => {
    opponentRef.current = opponent;
  }, [opponent]);
  useEffect(() => {
    opponentIdRef.current = opponentId;
  }, [opponentId]);

  // Guard bad params
  useEffect(() => {
    if (!matchId || matchId === "undefined") router.replace("/home/gameplay");
  }, [matchId, router]);

  useEffect(() => {
    toastRef.current?.show({ amount: parseInt(amountParam), seconds: 3, opponentName: "...", message: "Opponent found!" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchId]);

  // IMPORTANT: when matchId changes, re-arm syncing gate
  useEffect(() => {
    gameEndedRef.current = false;
    forfeitedRef.current = false;
    hideResultOverlay();
    resetForNewGame({
      keepIdentity: false,
      nextIdentity: { symbol: initialParamSymbol, oppName: initialOpponent, oppId: initialOpponentId },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchId]);

  // turn banner legible contrast opacity
  const bannerGlowOpacity = 1;

  const triggerDrawFlash = useCallback(() => {
    setDrawFlash(true);
    drawOpacity.setValue(0);
    Animated.sequence([
      Animated.timing(drawOpacity, { toValue: 1, duration: 150, useNativeDriver: Platform.OS !== 'web' }),
      Animated.timing(drawOpacity, { toValue: 0, delay: 700, duration: 150, useNativeDriver: Platform.OS !== 'web' }),
    ]).start(() => setDrawFlash(false));
  }, [drawOpacity]);

  const triggerVibration = useCallback(() => {
    if (vibrationRef.current) return;
    vibrationRef.current = true;
    Vibration.vibrate([0, 500, 200, 500]);
    setTimeout(() => {
      vibrationRef.current = false;
    }, 2000);
  }, []);

  const showGameStartAlert = useCallback(async () => {
    setGameStartAlert(true);
    await playXO();

    gameStartScale.setValue(0.8);
    gameStartOpacity.setValue(0);

    Animated.parallel([
      Animated.spring(gameStartScale, { toValue: 1, tension: 100, friction: 8, useNativeDriver: Platform.OS !== 'web' }),
      Animated.timing(gameStartOpacity, { toValue: 1, duration: 200, useNativeDriver: Platform.OS !== 'web' }),
    ]).start();

    setTimeout(() => {
      Animated.parallel([
        Animated.timing(gameStartScale, { toValue: 1.1, duration: 150, useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(gameStartOpacity, { toValue: 0, duration: 150, useNativeDriver: Platform.OS !== 'web' }),
      ]).start(() => setGameStartAlert(false));
    }, 500);
  }, [gameStartOpacity, gameStartScale, playXO]);

  // ---------- Health check and Visibility auto-reconnect ----------
  useEffect(() => {
    if (!isFocused || !matchId) return;
    let cancelled = false;
    let redirectTimer: ReturnType<typeof setTimeout> | null = null;

    const runHealthCheck = async () => {
      if (cancelled || gameEndedRef.current || resultVisibleRef.current) return;
      try {
        const connected = await ensureConnected();
        if (cancelled || !connected || gameEndedRef.current || resultVisibleRef.current) return;

        // Fetch fresh game state
        const res = await emitAck("get_game_state", { token, matchId }, 4000);
        if (cancelled || gameEndedRef.current || resultVisibleRef.current) return;
        if (res && res.ok && res.data) {
          const p = res.data;
          // Sync state
          if (Array.isArray(p.board) && p.board.length === 9) {
            setBoard(p.board as BoardCell[]);
            boardRef.current = p.board as BoardCell[];
          }
          if (isXO(p.turn)) setTurn(p.turn);
          if (p.timers) setTimers(p.timers);
          if (isXO(p.symbol)) {
            setMySymbol(p.symbol);
            mySymbolRef.current = p.symbol;
          }
          if (p.opponentUsername) setOpponent(p.opponentUsername);
          if (p.opponentId) setOpponentId(p.opponentId);
          setLocked(false);
          stopSyncGuard();
        } else if (res && !res.ok) {
          const err = String(res.error || "").toLowerCase();
          if (err.includes("not found") || err.includes("expired") || err.includes("invalid")) {
            console.log("[HEALTH_CHECK] Game invalid/expired. Redirecting.");
            setToast({
              msg: languageRef.current === "en" ? "Game expired or refunded." : "ጨዋታው አልቋል ወይም ተመላሽ ተደርጓል።",
              color: "#ff6b6b",
              icon: "alert-circle"
            });
            refreshProfile?.();
            if (redirectTimer) clearTimeout(redirectTimer);
            redirectTimer = setTimeout(() => {
              if (!cancelled) safeReplace("/home/gameplay");
            }, 2000);
          }
        }
      } catch (err) {
        console.warn("[HEALTH_CHECK] Error running checks:", err);
      }
    };

    // Run health check every 5 seconds
    const interval = setInterval(runHealthCheck, 5000);

    // Listen for visibility changes (App coming to foreground)
    const handleAppState = (nextState: string) => {
      if (nextState === "active") {
        console.log("[AppState] Game Room active. Reconnecting socket and fetching state...");
        send("reconnect_match", { token, matchId });
        runHealthCheck();
      }
    };
    const sub = AppState.addEventListener("change", handleAppState);

    // Initial check
    runHealthCheck();

    return () => {
      cancelled = true;
      clearInterval(interval);
      if (redirectTimer) clearTimeout(redirectTimer);
      sub.remove();
    };
  }, [isFocused, matchId, token, ensureConnected, emitAck, send, refreshProfile, safeReplace, stopSyncGuard]);

  // ---------- socket subscription ----------
  useEffect(() => {
    if (!matchId) return;

    const off = onMessage((msg: any) => {
      try {
        const type = msg?.type;
        const p = msg?.payload ?? {};

        // Any real match state should stop syncing gate
        const unlockIfState = () => stopSyncGuard();

        switch (type) {
          case "move_made": {
            // Ignore moves from a previous round (prevents stale board overwrite after draw)
            const moveRound = typeof p.round === "number" ? p.round : 1;
            if (moveRound < currentRoundRef.current) break;

            const nextBoard = Array.isArray(p.board) ? p.board : null;
            const nextTurn = isXO(p.turn) ? p.turn : null;
            const tmr = p?.timers;

            if (nextBoard && nextBoard.length === 9) {
              setBoard(nextBoard as BoardCell[]);
              boardRef.current = nextBoard as BoardCell[];
            }
            if (nextTurn) setTurn(nextTurn);
            if (tmr && typeof tmr.X === "number" && typeof tmr.O === "number") setTimers({ X: tmr.X, O: tmr.O });

            setLocked(false);
            unlockIfState();
            break;
          }

          case "timer_update": {
            const tmr = p?.timers;
            if (tmr && typeof tmr.X === "number" && typeof tmr.O === "number") setTimers({ X: tmr.X, O: tmr.O });
            unlockIfState();
            break;
          }

          case "resume_game":
          case "reconnected": {
            // sync full state
            const b = Array.isArray(p.board) && p.board.length === 9 ? (p.board as BoardCell[]) : null;
            const tr = isXO(p.turn) ? p.turn : null;
            const tmr = p?.timers;

            if (b) setBoard(b);
            if (tr) setTurn(tr);
            if (tmr && typeof tmr.X === "number" && typeof tmr.O === "number") setTimers({ X: tmr.X, O: tmr.O });

            if (isXO(p.symbol)) {
              setMySymbol(p.symbol);
              mySymbolRef.current = p.symbol;
            }
            if (typeof p.opponentUsername === "string" && p.opponentUsername.trim()) {
              setOpponent(p.opponentUsername);
              opponentRef.current = p.opponentUsername;
            }
            if (typeof p.opponentId === "string" && p.opponentId.trim()) {
              setOpponentId(p.opponentId);
              opponentIdRef.current = p.opponentId;
            }

            setLocked(false);
            hideResultOverlay(); // prevent stuck end overlay after reconnect
            unlockIfState();

            if (type === "reconnected") {
              setToast({
                msg: languageRef.current === "en" ? "Reconnected and synced." : "እንደገና ተገናኝቷል.",
                color: "#00e5ff",
                icon: "cloud-done",
              });
            }
            break;
          }

          case "new_round": {
            resetForNewGame({ keepIdentity: true });

            // Track current round so stale move_made events are ignored
            const newRound = typeof p.roundNumber === "number" ? p.roundNumber : (currentRoundRef.current + 1);
            currentRoundRef.current = newRound;

            // Ensure the board is always empty for a new round
            const b = ([...EMPTY_BOARD] as BoardCell[]);
            boardRef.current = b;
            const tr = isXO(p.turn) ? p.turn : "X";
            const tmr = p?.timers;

            setBoard(b);
            setTurn(tr);
            if (tmr && typeof tmr.X === "number" && typeof tmr.O === "number") setTimers({ X: tmr.X, O: tmr.O });

            if (isXO(p.symbol)) {
              setMySymbol(p.symbol);
              mySymbolRef.current = p.symbol;
            }
            if (typeof p.opponentUsername === "string" && p.opponentUsername.trim()) {
              setOpponent(p.opponentUsername);
              opponentRef.current = p.opponentUsername;
            }
            if (typeof p.opponentId === "string" && p.opponentId.trim()) {
              setOpponentId(p.opponentId);
              opponentIdRef.current = p.opponentId;
            }

            unlockIfState();
            showGameStartAlert();
            break;
          }

          case "match_starting": {
            // Just an informational event
            break;
          }

          case "match_started": {
            gameEndedRef.current = false;
            const b = Array.isArray(p.board) && p.board.length === 9 ? (p.board as BoardCell[]) : null;
            const tr = isXO(p.turn) ? p.turn : "X";
            const tmr = p?.timers;

            if (b) setBoard(b);
            setTurn(tr);
            if (tmr && typeof tmr.X === "number" && typeof tmr.O === "number") setTimers({ X: tmr.X, O: tmr.O });

            setIsGameActive(true);
            setLocked(false);
            unlockIfState();
            break;
          }

          case "match_found": {
            gameEndedRef.current = false;
            setWaitingForRematch(false);
            setRematchOffer(null);
            // new match => gate until we receive state on the new screen
            resetForNewGame({ keepIdentity: false });

            const { matchId: newMatchId, symbol, opponentId: oppId, opponentUsername, betAmount } = p || {};
            if (!newMatchId) {
              safeReplace("/home/gameplay");
              break;
            }

            // IMPORTANT: when navigating to new match, set syncing true
            startSyncGuard(1200);
            setLocked(false);

            safeReplace({
              pathname: "/game/room",
              params: {
                id: String(newMatchId),
                symbol: String(symbol || ""),
                vs: String(opponentUsername || ""),
                oppId: String(oppId || ""),
                amount: String(betAmount ?? params?.amount ?? ""),
                _k: String(Date.now()),
              },
            } as any);

            setTimeout(() => {
              showGameStartAlert();
            }, 250);

            break;
          }

          case "game_won": {
            const winnerSymbol = isXO(p.winnerSymbol) ? p.winnerSymbol : null;
            if (!winnerSymbol) return;
            gameEndedRef.current = true;

            const me = mySymbolRef.current;
            const meWon = winnerSymbol === me;

            triggerVibration();
            if (meWon) {
              playWin();
              triggerWinCelebration();
            } else {
              playLose();
            }

            // Detect winning line from board
            const WIN_COMBOS = [
              [0,1,2],[3,4,5],[6,7,8], // rows
              [0,3,6],[1,4,7],[2,5,8], // cols
              [0,4,8],[2,4,6]          // diags
            ];
            const currentBoard = boardRef.current;
            const wl = WIN_COMBOS.find(combo => {
              const [a,b,c] = combo;
              return currentBoard[a] !== '_' && currentBoard[a] === currentBoard[b] && currentBoard[b] === currentBoard[c];
            });
            if (wl) {
              setWinLine(wl);
              winLineAnim.setValue(0);
              Animated.timing(winLineAnim, { toValue: 1, duration: 250, useNativeDriver: false }).start();
            }

            const amt = Number(params?.amount ?? 0) || 0;
            const resolvedPrize = Number(p?.prizeAmount || calculateWinAmount(amt) || amt) || 0;
            setMatchWinner(winnerSymbol);
            setWinPrize(resolvedPrize);

            // Delay result overlay to show win line & concave bridge animation first
            setTimeout(() => {
              setResult({ visible: true, outcome: meWon ? "win" : "lose", amount: meWon ? (p?.prizeAmount || amt) : amt });
            }, wl ? 2000 : 800);

            setToast({
              msg: meWon ? tRef.current("victory") : tRef.current("defeat"),
              color: meWon ? "#00ffae" : "#ff6b6b",
              icon: meWon ? "trophy" : "close-circle",
            });

            refreshProfile?.();
            setIsGameActive(false);
            setLocked(true);
            unlockIfState();
            break;
          }

          case "game_draw": {
            setMatchWinner("draw");
            triggerDrawFlash();
            setToast({ msg: tRef.current("draw"), color: "#ffd700", icon: "shuffle" });
            refreshProfile?.();
            setIsGameActive(false);
            setLocked(true);
            unlockIfState();
            break;
          }

          case "opponent_forfeited": {
            gameEndedRef.current = true;
            triggerVibration();
            playWin();

            const amt = Number(params?.amount ?? 0) || 0;
            const resolvedPrize = Number(p.prizeAmount || calculateWinAmount(amt) || amt) || 0;
            setMatchWinner(mySymbolRef.current);
            setWinPrize(resolvedPrize);
            setResult({ visible: true, outcome: "win", amount: p.prizeAmount || amt });

            setToast({
              msg: languageRef.current === "en" ? "Opponent forfeited. You win." : "ተጋጣሚው ወጥቷል። አሸንፈዋል።",
              color: "#00ffae",
              icon: "checkmark-done",
            });

            refreshProfile?.();
            setIsGameActive(false);
            setLocked(true);
            unlockIfState();
            break;
          }

          case "match_starting": {
            const delay = p?.startingInMs || 3000;
            setToast({
              msg: languageRef.current === "en" ? `Match starting in ${Math.round(delay / 1000)}s...` : `ጨዋታ በ ${Math.round(delay / 1000)} ሰከንድ ይጀምራል...`,
              color: "#00daf3",
              icon: "hourglass",
            });
            setLocked(false);
            setRematchOffer(null);
            setWaitingForRematch(false);
            stopSyncGuard(); // Force unlock when starting
            break;
          }

          case "rematch_offer": {
            setRematchOffer({
              visible: true,
              fromName: p.fromUsername || "Opponent",
              fromUserId: p.fromUserId,
              amount: p.amount,
            });
            // Close the Game Over / Victory screen so they can see the board and the rematch popup!
            setResult(r => ({ ...r, visible: false }));
            setToast({ msg: `${p.fromUsername || "Opponent"} wants a rematch!`, color: "#00E5FF", icon: "refresh" });
            break;
          }

          case "rematch_waiting": {
            setWaitingForRematch(true);
            setToast({ msg: "Waiting for opponent to accept rematch...", color: "#00E5FF", icon: "time" });
            break;
          }

          case "rematch_result": {
            setWaitingForRematch(false);
            if (!p.accepted) {
              const declinedMsg = languageRef.current === 'am'
                ? `${opponentRef.current || 'ተጋጣሚ'} እንደገና መጫወትን አልተቀበለም`
                : `${opponentRef.current || 'Opponent'} declined the rematch`;
              setToast({ msg: declinedMsg, color: "#FF4B4B", icon: "walk" });
              setResult((r) => ({ ...r, visible: true }));
              break;
            }
            if (p.error) {
              setToast({
                msg: String(p.error),
                color: "#FF4B4B",
                icon: "alert-circle",
              });
              setResult((r) => ({ ...r, visible: true }));
              break;
            }
            if (p.matchId && String(p.matchId) !== matchIdRef.current) {
              gameEndedRef.current = false;
              setRematchOffer(null);
              resetForNewGame({ keepIdentity: false });
              startSyncGuard(1200);
              setLocked(false);
              safeReplace({
                pathname: "/game/room",
                params: {
                  id: String(p.matchId),
                  symbol: String(p.youAre || ""),
                  vs: String(opponentRef.current || ""),
                  oppId: String(opponentIdRef.current || ""),
                  amount: String(params?.amount ?? ""),
                  _k: String(Date.now()),
                },
              } as any);
            }
            break;
          }

          case "rematch_cancelled": {
             setWaitingForRematch(false);
             setRematchOffer(null);
             setToast({ msg: "Opponent left the match.", color: "#00daf3", icon: "walk" });
             break;
          }

          case "error": {
            const m = p?.message || "Unknown error";
            setLocked(false);
            setWaitingForRematch(false);
            stopSyncGuard();

            setToast({
              msg: languageRef.current === "en" ? `Error: ${m}` : `ስህተት: ${m}`,
              color: "#ff6b6b",
              icon: "alert-circle",
            });

            if (
              !gameEndedRef.current &&
              !resultVisibleRef.current &&
              (m.toLowerCase().includes("invalid game") || m.toLowerCase().includes("game expired"))
            ) {
              refreshProfile?.();
              setTimeout(() => {
                if (!gameEndedRef.current && !resultVisibleRef.current) {
                  safeReplace("/home/gameplay");
                }
              }, 2000);
            }
            break;
          }

          case "emoji_received": {
            const incomingEmoji = msg.payload?.emoji;
            if (typeof incomingEmoji === "string" && incomingEmoji.length > 0) {
              triggerFloatingEmoji(incomingEmoji, "opponent");
            }
            break;
          }

          default:
            break;
        }
      } catch {}
    });

    return () => {
      try {
        off?.();
      } catch {}
    };
  }, [
    hideResultOverlay,
    matchId,
    onMessage,
    params?.amount,
    playLose,
    playWin,
    refreshProfile,
    resetForNewGame,
    safeReplace,
    setIsGameActive,
    showGameStartAlert,
    startSyncGuard,
    stopSyncGuard,
    token,
    triggerDrawFlash,
    triggerFloatingEmoji,
    triggerVibration,
  ]);

  // ---------- actions ----------
  const isMyTurn = useMemo(() => isXO(turn) && turn === mySymbol, [turn, mySymbol]);

  const handleToggleSound = useCallback(async () => {
    playClick();
    try {
      await toggleGlobalMusic();
    } catch (e) {}
  }, [playClick, toggleGlobalMusic]);

  const handleLanguageToggle = useCallback(async () => {
    playClick();
    await switchLanguage();
  }, [playClick, switchLanguage]);

  const goProfile = useCallback(async () => {
    playClick();
    router.replace("/home/profile" as any);
  }, [playClick, router]);

  const leaveMatch = useCallback(async () => {
    playClick();
    // If the game is already over (result shown / board locked after win/lose/draw),
    // skip the forfeit warning and go home directly
    if (result.visible || locked) {
      try {
        if (opponentId) send("cancel_rematch", { token, opponentId });
      } catch {}
      
      setResult((r) => ({ ...r, visible: false }));
      safeReplace("/home/gameplay");
      return;
    }
    setLeaveConfirmVisible(true);
  }, [playClick, result.visible, locked, opponentId, send, token, safeReplace]);

  const confirmLeaveMatch = useCallback(async () => {
    try {
      if (opponentId) send("cancel_rematch", { token, opponentId });
    } catch {}
    try {
      send("leave_match", { token, matchId });
    } catch {}
    
    safeReplace("/home/gameplay");
  }, [matchId, safeReplace, send, token, opponentId]);

  const makeMove = useCallback(
    async (index: number) => {
      if (!matchId) return;

      // gate until we have at least some server state
      if (syncingRef.current) return;

      if (locked || !isMyTurn || board[index] !== "_") return;

      setLocked(true);
      playXO();
      haptics.tap();

      // Immediate optimistic update for zero-latency, silky game feel
      const optimisticBoard = [...board] as BoardCell[];
      optimisticBoard[index] = mySymbol;
      setBoard(optimisticBoard);
      boardRef.current = optimisticBoard;

      try {
        send("make_move", { matchId, index, symbol: mySymbol });
      } catch {
        setLocked(false);
      }
    },
    [board, isMyTurn, locked, matchId, mySymbol, playXO, send]
  );

  const goHome = useCallback(async () => {
    await playClick();
    try {
      if (opponentId) send("cancel_rematch", { token, opponentId });
    } catch {}
    
    setResult((r) => ({ ...r, visible: false }));
    safeReplace("/home/gameplay");
  }, [playClick, safeReplace, send, token, opponentId]);

  const handlePlayAgain = useCallback(async () => {
    await playClick();
    const amt = Number(params?.amount ?? 0);

    // Check balance before allowing rematch
    const userBalance = Number(user?.available_balance ?? 0) + Number(user?.bonus_balance ?? 0);
    if (userBalance < amt) {
      setToast({ msg: `Insufficient balance (ETB ${userBalance.toLocaleString()}) for this rematch`, color: "#FF4B4B", icon: "alert-circle" });
      return;
    }

    setResult((r) => ({ ...r, visible: false }));

    try {
      if (opponentId) {
        setWaitingForRematch(true);
        const res = await emitAck("rematch_request", { token, opponentId, amount: amt }, 6000);
        if (res && res.ok === false) {
          setWaitingForRematch(false);
          setResult((r) => ({ ...r, visible: true }));
          setToast({ msg: res.error || "Could not send rematch request", color: "#FF4B4B", icon: "alert-circle" });
          return;
        }
        setToast({ msg: "Rematch offer sent!", color: "#00daf3", icon: "paper-plane" });
      } else {
        // Fallback: If for some reason opponentId is lost
        router.replace({
          pathname: "/game/waiting",
          params: {
            amount: String(amt),
            token: String(token || ""),
            _k: String(Date.now()),
          },
        } as any);
      }
    } catch (e) {
      console.log("Play again error:", e);
    }
  }, [params?.amount, playClick, router, send, token, opponentId, user?.available_balance, user?.bonus_balance]);

  const handleAcceptRematch = useCallback(async () => {
    await playClick();
    try {
      send("rematch_response", { token, opponentId: rematchOffer?.fromUserId, accept: true, amount: rematchOffer?.amount });
      setRematchOffer(null);
    } catch (e) { console.log(e); }
  }, [playClick, send, token, rematchOffer]);

  const handleDeclineRematch = useCallback(async () => {
    await playClick();
    try {
      send("rematch_response", { token, opponentId: rematchOffer?.fromUserId, accept: false, amount: rematchOffer?.amount });
      setRematchOffer(null);
    } catch (e) { console.log(e); }
  }, [playClick, send, token, rematchOffer]);

  const handleCancelRematch = useCallback(async () => {
    await playClick();
    try {
      send("cancel_rematch", { token, opponentId });
      setWaitingForRematch(false);
    } catch (e) { console.log(e); }
  }, [playClick, send, token, opponentId]);
  const betLabel = useMemo(() => {
    const amount = Number(params?.amount ?? 0);
    if (!amount) return "";
    return `WIN ETB ${calculateWinAmount(amount)}`;
  }, [params?.amount]);

  const getMyTimerColor = useCallback(
    (time: number) => {
      if (isMyTurn) {
        if (time <= 10) return "#ff6b6b";
        if (time <= 20) return "#ffa726";
      }
      return "#00e5ff";
    },
    [isMyTurn]
  );

  const getOpponentTimerColor = useCallback(
    (time: number) => {
      if (!isMyTurn) {
        if (time <= 10) return "#ff6b6b";
        if (time <= 20) return "#ffa726";
      }
      return "#00e5ff";
    },
    [isMyTurn]
  );

  const meName = user?.username || (language === "en" ? "You" : "እርስዎ");
  const meNumber = (user as any)?.number ? `+${(user as any).number}` : "";
  const oppName = opponent || (language === "en" ? "Opponent" : "ተጫዋች");

  const onAcceptRematch = useCallback(() => {
    if (!rematchOffer?.fromUserId) return;
    send("rematch_response", {
      token,
      opponentId: rematchOffer.fromUserId,
      amount: rematchOffer.amount,
      accept: true,
    });
    setRematchOffer(null);
  }, [rematchOffer, token, send]);

  const onDeclineRematch = useCallback(() => {
    if (!rematchOffer?.fromUserId) return;
    send("rematch_response", {
      token,
      opponentId: rematchOffer.fromUserId,
      amount: rematchOffer.amount,
      accept: false,
    });
    setRematchOffer(null);
  }, [rematchOffer, token, send]);

  // ---------- Render ----------
  const MainWrapper = Platform.OS === 'web' ? View : SafeAreaView;

  // Guard: If we don't have a valid matchId yet, show a loader.
  // We check for falsy AND for literal "undefined"/"null" strings which can happen during transition races.
  if (!matchId || matchId === "undefined" || matchId === "null") {
    return (
      <View style={[styles.container, { backgroundColor: '#060814', justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#00daf3" />
        <Text style={{ color: '#fff', marginTop: 16, fontWeight: '600' }}>Initializing Game Room...</Text>
      </View>
    );
  }

  const displayPrize = winPrize ?? calculateWinAmount(Number(amountParam) || 0);
  const stakeNum = Number(amountParam) || 0;
  const oppSymbol: "X" | "O" = mySymbol === "X" ? "O" : "X";

  return (
    <View style={[styles.container, { backgroundColor: XO_PALETTE.surface }]}>
      {Platform.OS !== "web" && <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />}

      <FlashToast amount={parseInt(amountParam)} ref={toastRef} message={language === "am" ? "ተጋጣሚ ተገኝቷል" : "Match Found"} />

      <MainWrapper style={styles.safe}>
        {/* Floating Emoji Reactions */}
        <FloatingEmojiReaction
          reaction={opponentReaction}
          senderLabel={oppName}
          side="opponent"
          accentColor={oppSymbol === "X" ? XO_PALETTE.xMain : XO_PALETTE.oMain}
          style={isDesktop ? { top: 88, left: "12%" } : { top: 108, left: 24 }}
        />
        <FloatingEmojiReaction
          reaction={youReaction}
          senderLabel={language === "am" ? "እርስዎ" : "You"}
          side="you"
          accentColor={mySymbol === "X" ? XO_PALETTE.xMain : XO_PALETTE.oMain}
          style={isDesktop ? { top: 88, right: "12%" } : { top: 108, right: 24 }}
        />

        <Animated.View
          style={{
            flex: 1,
            width: "100%",
            maxWidth: isDesktop ? 1120 : 452,
            alignSelf: "center",
            paddingHorizontal: isDesktop ? 32 : 16,
            paddingTop: isDesktop ? 14 : Platform.OS === "web" ? 16 : 10,
            paddingBottom: isDesktop ? 14 : Platform.OS === "web" ? 16 : 12,
            justifyContent: "space-between",
            opacity: screenEnter,
            transform: [
              {
                translateY: screenEnter.interpolate({
                  inputRange: [0, 1],
                  outputRange: [10, 0],
                }),
              },
            ],
          }}
        >
          {isDesktop ? (
            <>
              {/* DESKTOP TOP ROOM BAR */}
              <XoRoomTopBar
                matchId={matchId}
                language={language}
                matchWinner={matchWinner}
                bgMusicOn={bgMusicOn}
                isDesktop
                onToggleSound={handleToggleSound}
                onToggleLanguage={handleLanguageToggle}
                onOpenGuide={() => setShowGuide(true)}
              />

              {/* DESKTOP 3-COLUMN ARENA: Opponent | Board + Prize Pill + Reactions | You */}
              <View
                style={{
                  flex: 1,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: Math.max(24, Math.min(48, Math.round((windowWidth - 820) * 0.1))),
                  paddingVertical: 8,
                }}
              >
                <View style={{ flex: 1, alignItems: "flex-end", justifyContent: "center" }}>
                  <XoDesktopPlayerCard
                    name={oppName}
                    isMe={false}
                    symbol={oppSymbol}
                    avatar={(params as any)?.opponentAvatar}
                    stakeAmount={stakeNum}
                    prizeAmount={displayPrize}
                    time={timers[oppSymbol]}
                    active={matchWinner === null && turn === oppSymbol}
                    won={matchWinner === oppSymbol}
                    gameOver={matchWinner !== null}
                    language={language}
                    audioActive={!speakerMuted}
                    speaking={opponentSpeaking}
                    onToggleAudio={toggleSpeaker}
                  />
                </View>

                <View style={{ alignItems: "center", justifyContent: "center", gap: 10 }}>
                  <View style={{ marginBottom: -18, zIndex: 10 }}>
                    <XoPrizePill
                      matchWinner={matchWinner}
                      mySymbol={mySymbol}
                      prizeAmount={displayPrize}
                      oppName={oppName}
                      language={language}
                      large
                    />
                  </View>

                  <XoBoardGrid
                    board={board}
                    boardOuterSize={boardOuterSize}
                    isMyTurn={isMyTurn}
                    mySymbol={mySymbol}
                    winLine={winLine}
                    onPressCell={makeMove}
                  />

                  {!result.visible && !waitingForRematch && (
                    <XoReactionBar
                      width={boardOuterSize}
                      language={language}
                      isDesktop
                      onSend={handleSendEmoji}
                    />
                  )}
                </View>

                <View style={{ flex: 1, alignItems: "flex-start", justifyContent: "center" }}>
                  <XoDesktopPlayerCard
                    name={meName}
                    isMe
                    symbol={mySymbol}
                    avatar={user?.avatar}
                    stakeAmount={stakeNum}
                    prizeAmount={displayPrize}
                    time={timers[mySymbol]}
                    active={matchWinner === null && turn === mySymbol}
                    won={matchWinner === mySymbol}
                    gameOver={matchWinner !== null}
                    language={language}
                    audioActive={!micMuted}
                    speaking={isSpeaking}
                    onToggleAudio={toggleMic}
                  />
                </View>
              </View>

              {/* DESKTOP FOOTER: Centered Leave Match Button */}
              <View style={{ alignItems: "center", paddingTop: 4 }}>
                <WebPressable
                  onPress={leaveMatch}
                  activeScale={0.98}
                  accessibilityRole="button"
                  accessibilityLabel={t("leave_match")}
                  style={{
                    width: "100%",
                    maxWidth: 280,
                    height: 46,
                    borderRadius: 16,
                    backgroundColor: XO_PALETTE.surfaceHigh,
                    borderWidth: 1,
                    borderColor: "rgba(225, 29, 72, 0.50)",
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                  }}
                >
                  <Ionicons name="log-out-outline" size={18} color={XO_PALETTE.xSoft} />
                  <Text style={{ color: XO_PALETTE.xSoft, fontSize: 14.5, fontWeight: "600" }}>
                    {language === "am" ? "ጨዋታውን ውጣ" : "Leave Match"}
                  </Text>
                </WebPressable>
              </View>
            </>
          ) : (
            <>
              {/* MOBILE TOP: Room Header + Unified Split VS Card + Overlapping Prize/Winner Pill */}
              <XoMatchHeader
                matchId={matchId}
                language={language}
                stakeAmount={stakeNum}
                prizeAmount={displayPrize}
                mySymbol={mySymbol}
                turn={turn}
                matchWinner={matchWinner}
                myName={meName}
                myAvatar={user?.avatar}
                oppName={oppName}
                oppAvatar={(params as any)?.opponentAvatar}
                myTime={timers[mySymbol]}
                oppTime={timers[oppSymbol]}
                speakerMuted={speakerMuted}
                micMuted={micMuted}
                voiceConnected={voiceConnected}
                isSpeaking={isSpeaking}
                opponentSpeaking={opponentSpeaking}
                bgMusicOn={bgMusicOn}
                onToggleSpeaker={toggleSpeaker}
                onToggleMic={toggleMic}
                onToggleSound={handleToggleSound}
                onToggleLanguage={handleLanguageToggle}
                onOpenGuide={() => setShowGuide(true)}
              />

              {/* MOBILE CENTER: Clean Tile XO Board + Concave Bridges + Strike Line + Quick Reaction Bar */}
              <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 14, paddingVertical: 10 }}>
                <XoBoardGrid
                  board={board}
                  boardOuterSize={boardOuterSize}
                  isMyTurn={isMyTurn}
                  mySymbol={mySymbol}
                  winLine={winLine}
                  onPressCell={makeMove}
                />

                {!result.visible && !waitingForRematch && (
                  <XoReactionBar
                    width={boardOuterSize}
                    language={language}
                    onSend={handleSendEmoji}
                  />
                )}
              </View>

              {/* MOBILE FOOTER: Full-Width Leave Match Button */}
              <View style={{ paddingTop: 4 }}>
                <WebPressable
                  onPress={leaveMatch}
                  activeScale={0.98}
                  accessibilityRole="button"
                  accessibilityLabel={t("leave_match")}
                  style={{
                    width: "100%",
                    height: 48,
                    borderRadius: 16,
                    backgroundColor: XO_PALETTE.surfaceHigh,
                    borderWidth: 1,
                    borderColor: "rgba(225, 29, 72, 0.50)",
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                  }}
                >
                  <Ionicons name="log-out-outline" size={18} color={XO_PALETTE.xSoft} />
                  <Text style={{ color: XO_PALETTE.xSoft, fontSize: 15, fontWeight: "600" }}>
                    {language === "am" ? "ጨዋታውን ውጣ" : "Leave Match"}
                  </Text>
                </WebPressable>
              </View>
            </>
          )}
        </Animated.View>

        <GameStartAlert
          visible={isFocused && gameStartAlert}
          scale={gameStartScale}
          opacity={gameStartOpacity}
          language={language}
          betAmount={params?.amount}
        />

        <Toast
          visible={isFocused && !!toast}
          message={toast?.msg || ""}
          color={toast?.color}
          icon={toast?.icon as any}
          onHide={() => setToast(null)}
        />

        {drawFlash && (
          <Animated.View pointerEvents="none" style={[styles.drawFlash, { opacity: drawOpacity }]}>
            <View style={[styles.drawFlashInner, { backgroundColor: XO_PALETTE.surfaceCard, borderColor: "rgba(245, 158, 11, 0.35)" }]}>
              <Ionicons name="shuffle" size={18} color={XO_PALETTE.amberSoft} />
              <Text style={styles.drawFlashText}>
                {language === "en" ? "Draw — next round…" : "ተመሳሳይ — ቀጣዩ ሙከራ…"}
              </Text>
            </View>
          </Animated.View>
        )}

        <ResultOverlay
          key={`result-${matchId}`}
          visible={isFocused && result.visible}
          outcome={result.outcome}
          amount={result.amount}
          onHome={goHome}
          onPlayAgain={handlePlayAgain}
          insufficientBalance={(Number(user?.available_balance ?? 0) + Number(user?.bonus_balance ?? 0)) < Number(params?.amount ?? 0)}
        />

        <RematchOfferModal
          visible={isFocused && rematchOffer?.visible === true}
          fromName={rematchOffer?.fromName}
          amount={rematchOffer?.amount}
          onAccept={handleAcceptRematch}
          onDecline={handleDeclineRematch}
        />

        {waitingForRematch && (
          <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 99999, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(3, 7, 18, 0.74)', paddingHorizontal: 16 }}>
            <View style={{ width: '100%', maxWidth: 400, backgroundColor: '#101624', borderRadius: 18, padding: 20, borderWidth: 1, borderColor: 'rgba(148, 163, 184, 0.16)' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 18 }}>
                <View style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: '#161E31', alignItems: 'center', justifyContent: 'center' }}>
                  <ActivityIndicator size="small" color="#00D2FF" />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={{ color: '#F8FAFC', fontSize: 15.5, fontWeight: '700' }}>
                    {language === 'am' ? 'የዳግም ጨዋታ ምላሽ በመጠበቅ ላይ...' : 'Waiting for rematch response'}
                  </Text>
                  <Text style={{ color: '#94A3B8', fontSize: 12.5, fontWeight: '500', marginTop: 2 }}>
                    {language === 'am' ? 'ጥያቄዎ ተልኳል። እባክዎ ይጠብቁ።' : 'Offer sent. Waiting for opponent to accept.'}
                  </Text>
                </View>
              </View>
              <WebPressable
                onPress={handleCancelRematch}
                activeScale={0.97}
                accessibilityRole="button"
                accessibilityLabel={language === 'am' ? 'የዳግም ጨዋታ ጥያቄ ሰርዝ' : 'Cancel rematch request'}
                style={{ height: 44, borderRadius: 12, backgroundColor: '#1E293B', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.08)', alignItems: 'center', justifyContent: 'center' }}
              >
                <Text style={{ color: '#F8FAFC', fontWeight: '700', fontSize: 13.5 }}>{language === 'am' ? 'ጥያቄ ሰርዝ' : 'Cancel request'}</Text>
              </WebPressable>
            </View>
          </View>
        )}

        <LeaveGameConfirmation
          visible={leaveConfirmVisible}
          onCancel={() => setLeaveConfirmVisible(false)}
          onConfirm={confirmLeaveMatch}
          stakeAmount={stakeNum}
          potAmount={displayPrize}
          opponentName={oppName}
        />
        <GameHowToPlayModal
          visible={showGuide}
          game="xo"
          language={language}
          onClose={() => setShowGuide(false)}
        />
      </MainWrapper>
    </View>
  );
}

// ---------------- Game Start Alert Component ----------------
function GameStartAlert({
  visible,
  scale,
  opacity,
  language,
  betAmount,
}: {
  visible: boolean;
  scale: Animated.Value;
  opacity: Animated.Value;
  language: string;
  betAmount?: string;
}) {
  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="none" presentationStyle="overFullScreen">
      <View style={styles.gameStartOverlay}>
        <Animated.View style={[styles.gameStartAlert, { transform: [{ scale }], opacity }]}>
          <View style={[styles.gameStartGradient, { backgroundColor: '#764ba2' }]}>
            <View style={styles.gameStartIconContainer}>
              <View style={[styles.gameStartIconBackground, { backgroundColor: '#ffd700' }]}>
                <Ionicons name="play" size={32} color="#764ba2" />
              </View>
            </View>

            <View style={styles.gameStartContent}>
              <Text style={styles.gameStartTitle}>{language === "en" ? "Game Started" : "ጨዋታው ጀምሯል"}</Text>
              <Text style={styles.gameStartSubtitle}>{language === "en" ? "Good luck" : "መልካም ዕድል"}</Text>

              {betAmount && (
                <View style={styles.betAmountContainer}>
                  <Ionicons name="trophy" size={14} color="#ffd700" />
                  <Text style={styles.betAmountText}>ETB {betAmount}</Text>
                </View>
              )}
            </View>

            <View style={styles.gameStartDecor1} />
            <View style={styles.gameStartDecor2} />
            <View style={styles.gameStartDecor3} />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

// ---------------- Styles ----------------
const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: "100%",
    backgroundColor: "#0c0c1f",
    ...(Platform.OS === "web" ? ({ height: "100dvh", maxHeight: "100dvh", minHeight: "100dvh" } as any) : {}),
  },
  backgroundImage: { flex: 1, width: "100%", height: "100%" },
  safe: { flex: 1, backgroundColor: "transparent" },

  glowBg: {
    position: 'absolute',
    borderRadius: 999,
    opacity: 0.15,
  },

  topBar: { 
    flexDirection: "row", 
    alignItems: "flex-start", 
    justifyContent: 'space-between',
    gap: 6, 
    marginHorizontal: 8,
    marginTop: 8,
  },

  playerCard: {
    flex: 1,
    borderRadius: 16,
    padding: 6,
    overflow: "hidden",
    backgroundColor: "rgba(17,17,40,0.6)",
    borderWidth: 1,
    borderColor: "rgba(166,139,255,0.15)",
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },

  playerCardActive: {
    borderColor: "rgba(166,139,255,0.4)",
    backgroundColor: "rgba(28,28,60,0.8)",
  },

  playerAccentWash: {
    position: "absolute",
    top: -18,
    left: -18,
    width: 120,
    height: 120,
    borderRadius: 999,
    opacity: 0.9,
  },

  playerRow: { flexDirection: "row", alignItems: "center", gap: 8 },

  avatarRing: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },

  avatarRingInner: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  avatarCore: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },

  statusDot: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.35)",
  },

  playerTextCol: { flex: 1, minWidth: 0 },

  playerName: {
    color: "#fff",
    fontWeight: "900",
    fontSize: 12,
    letterSpacing: 0.1,
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
    flexShrink: 1,
  },

  playerMetaRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 3 },

  playerSub: {
    color: "rgba(168,167,212,0.7)",
    fontSize: 11,
    fontWeight: "700",
  },

  symbolPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
  },

  symbolText: { fontWeight: "900", fontSize: 13, letterSpacing: 0.5 },

  timerPill: {
    marginTop: 12,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    backgroundColor: 'rgba(0,0,0,0.2)',
  },

  timerText: {
    fontWeight: "900",
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },

  turnDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginLeft: 6,
    opacity: 1,
    shadowColor: '#fff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 4,
  },


  betWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    flexShrink: 0,
  },

  betPill: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.2)",
    backgroundColor: "#141B2D",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },

  betText: {
    color: "#F8FAFC",
    fontWeight: "700",
    fontSize: 10.5,
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },

  turnBanner: {
    marginTop: 10,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginHorizontal: 16,
  },

  turnText: {
    fontWeight: "900",
    flex: 1,
    fontSize: 14,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },

  boardSection: {
    marginTop: 10,
    paddingHorizontal: 16,
  },

  boardContainer: {
    padding: 20,
    borderRadius: 24,
    backgroundColor: '#101624',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.14)',
    position: 'relative',
    overflow: 'hidden',
  },

  boardGlowLayer: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(166,139,255,0.02)',
  },

  mainBoard: {
    flexDirection: 'column',
    justifyContent: 'space-between',
    gap: 12,
  },

  boardRow: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },

  cell: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: 20,
    backgroundColor: 'rgba(11, 11, 30, 0.6)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? { 
      transition: 'transform 0.16s cubic-bezier(0.16, 1, 0.3, 1), background-color 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease',
      touchAction: 'manipulation',
      userSelect: 'none',
      WebkitTapHighlightColor: 'transparent',
    } as any : {})
  },

  cellEmptyActive: {
    borderColor: 'rgba(0, 218, 243, 0.25)',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    ...(Platform.OS === 'web' ? { cursor: 'pointer' } as any : {})
  },

  cellText: {
    fontWeight: '900',
  },
  turnCellDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#00daf3',
    shadowColor: '#00daf3',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 10,
    elevation: 5,
    margin: 'auto',
    alignSelf: 'center',
    ...(Platform.OS === 'web' ? { animationKeyframes: 'turnDotPulse', animationDuration: '2s', animationIterationCount: 'infinite', animationTimingFunction: 'ease-in-out' } as any : {})
  },

  neonOText: {
    color: '#00daf3',
    fontSize: 56,
    fontWeight: '900',
    textShadowColor: 'rgba(0, 218, 243, 0.8)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 20,
  },

  neonXText: {
    color: '#fd6f85',
    fontSize: 56,
    fontWeight: '900',
    textShadowColor: 'rgba(253, 111, 133, 0.8)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 20,
  },
  neonOShadow: {
    textShadowColor: 'rgba(0, 218, 243, 0.8)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 20,
  },
  neonXShadow: {
    textShadowColor: 'rgba(253, 111, 133, 0.8)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 20,
  },


  oMobileText: { color: "#00daf3", fontSize: 48, fontWeight: '900' },
  xMobileText: { color: "#fd6f85", fontSize: 48, fontWeight: '900' },

  bottomBar: {
    marginTop: 'auto',
    marginBottom: 10,
    paddingTop: 4,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: 'center',
    gap: 12,
    marginHorizontal: 16,
  },

  iconMini: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(28,28,60,0.6)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    alignItems: 'center',
    justifyContent: 'center',
  },

  languageBtn: {
    height: 44,
    paddingHorizontal: 20,
    borderRadius: 22,
    backgroundColor: "rgba(0, 218, 243, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(0, 218, 243, 0.3)",
    alignItems: "center",
    justifyContent: "center",
  },

  languageText: { color: "#E2E8F0", fontWeight: "700", fontSize: 13, letterSpacing: 0.5 },

  leaveBtn: {
    height: 44,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: "#E11D48",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  leaveText: { color: "#FFFFFF", fontWeight: "700", fontSize: 13 },

  drawFlash: { position: "absolute", left: 16, right: 16, top: 16, alignItems: "center" },
  drawFlashInner: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },
  drawFlashText: { color: "#E5E7EB", fontWeight: "800" },

  gameStartOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: "100%",
    height: "100%",
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 999999,
  },
  gameStartAlert: {
    width: 280,
    maxWidth: "90%",
    borderRadius: 24,
    overflow: "hidden",
  },
  gameStartGradient: { padding: 24, alignItems: "center", position: "relative" },
  gameStartIconContainer: { marginBottom: 16 },
  gameStartIconBackground: {
    width: 70,
    height: 70,
    borderRadius: 35,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#ffd700",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
  },
  gameStartContent: { alignItems: "center" },
  gameStartTitle: {
    color: "#fff",
    fontSize: 24,
    fontWeight: "900",
    marginBottom: 4,
    textAlign: "center",
    textShadowColor: "rgba(0, 0, 0, 0.3)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  gameStartSubtitle: {
    color: "rgba(255, 255, 255, 0.9)",
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 12,
    textAlign: "center",
  },
  betAmountContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.15)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  betAmountText: { color: "#ffd700", fontSize: 14, fontWeight: "800" },
  gameStartDecor1: {
    position: "absolute",
    top: -20,
    right: -20,
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
  },
  gameStartDecor2: {
    position: "absolute",
    bottom: -30,
    left: -30,
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "rgba(255, 255, 255, 0.05)",
  },
  gameStartDecor3: {
    position: "absolute",
    top: "50%",
    left: "10%",
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
  },
});
