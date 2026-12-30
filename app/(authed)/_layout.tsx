import { SocketProvider, useSocket, useSocketActions, useSocketState } from "../../context/socketContext";
import { Ionicons } from "@expo/vector-icons";
import { Notification01 } from "../../components/animate-ui/icons/hugeicons/notification-01";
import { SyncIcon } from "../../components/SvgIcons";
import { Redirect, Slot, useRouter, usePathname } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { View, Platform, useWindowDimensions, Text, TouchableOpacity, Animated, Easing, StyleSheet, Image, Linking, Modal, Pressable } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useAuth } from "../../context/authContext";
import { useFeatures } from "../../context/FeatureContext";
import { WebPressable } from "../../components/WebPressable";
import { haptics } from "../../lib/haptcs";
import { playTickSound } from "../../lib/pinTickAudio";
import { useBackgroundMusic } from "../../context/BackgroundMusicProvider";
import { API_URL } from "../../config";
import { useToast } from "../../context/ToastContext";
import { BREAKPOINTS } from "../../constants/breakpoints";
import { RouteLoadingSkeleton } from "../../components/SkeletonLoading";
import BannedAccountBanner, { isAccountBanned } from "../../components/BannedAccountBanner";
import SystemTopBanner from "../../components/SystemTopBanner";
import { useReducedMotion } from "../../lib/motion/useReducedMotion";
import { colors as themeColors } from "../../theme/tokens";
import { requestWebNotificationPermission, showWebNotification } from "../../lib/webNotifications";

// Lazy load heavy components on web to optimize bundle size, evaluations, and TBT
const WebDepositModal = Platform.OS === 'web'
  ? React.lazy(() => import("../../components/WebModals").then(m => ({ default: m.WebDepositModal })))
  : require("../../components/WebModals").WebDepositModal;

const WebWithdrawModal = Platform.OS === 'web'
  ? React.lazy(() => import("../../components/WebModals").then(m => ({ default: m.WebWithdrawModal })))
  : require("../../components/WebModals").WebWithdrawModal;

const BonusLogsModal = Platform.OS === 'web'
  ? React.lazy(() => import("../../components/BonusLogsModal"))
  : require("../../components/BonusLogsModal").default;

const LogoutConfirmation = Platform.OS === 'web'
  ? React.lazy(() => import("../../components/LogoutConfirmation"))
  : require("../../components/LogoutConfirmation").default;

const WelcomeBonusModal = Platform.OS === 'web'
  ? React.lazy(() => import("../../components/WelcomeBonusModal"))
  : require("../../components/WelcomeBonusModal").default;

const NotificationsPopover = Platform.OS === 'web'
  ? React.lazy(() => import("../../components/NotificationsPopover"))
  : require("../../components/NotificationsPopover").default;

const RematchTopPopup = Platform.OS === 'web'
  ? React.lazy(() => import("../../components/game/RematchPopup"))
  : require("../../components/game/RematchPopup").default;

const IncomingInviteModal = Platform.OS === 'web'
  ? React.lazy(() => import("../../components/game/IncomingInviteModal"))
  : require("../../components/game/IncomingInviteModal").default;

const IncomingSpinInviteModal = Platform.OS === 'web'
  ? React.lazy(() => import("../../components/game/IncomingSpinInviteModal"))
  : require("../../components/game/IncomingSpinInviteModal").default;


    const SidebarItem = ({ icon, label, isActive, onPress, badge, collapsed, isDesktop, disabled }: { icon: any; label: string; isActive: boolean; onPress: () => void; badge?: string; collapsed?: boolean; isDesktop?: boolean; disabled?: boolean }) => {
  return (
    <WebPressable
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: isActive, disabled: !!disabled }}
      style={({ hovered }: { pressed: boolean; hovered: boolean }) => [
        {
          flexDirection: 'row',
          alignItems: 'center',
          minHeight: 44,
          paddingVertical: 10,
          paddingHorizontal: collapsed ? 0 : 14,
          marginHorizontal: collapsed ? 0 : 8,
          borderRadius: 8,
          justifyContent: collapsed ? 'center' : 'flex-start',
          opacity: disabled ? 0.4 : 1,
          backgroundColor: isActive
            ? 'rgba(0, 218, 243, 0.08)'
            : hovered && !disabled
              ? 'rgba(255, 255, 255, 0.03)'
              : 'transparent',
          borderLeftWidth: isActive ? 3 : 0,
          borderLeftColor: isActive ? themeColors.primary : 'transparent',
          shadowColor: isActive ? themeColors.primary : 'transparent',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: isActive ? 0.15 : 0,
          shadowRadius: 8,
          transition: 'all 0.15s ease-in-out',
        }
      ]}
    >
      <Ionicons name={icon} size={16} color={isActive ? themeColors.primary : 'rgba(229,227,255,0.5)'} style={{ marginRight: collapsed ? 0 : 10 }} />
      {!collapsed && (
        <Text
          numberOfLines={1}
          style={{
            color: isActive ? '#fff' : 'rgba(229,227,255,0.5)',
            fontSize: 12,
            fontWeight: isActive ? '800' : '600',
            letterSpacing: 0.3,
            flex: 1,
            flexShrink: 1,
          }}
        >
          {label}
        </Text>
      )}
    </WebPressable>
  );
};

const HeaderButton = ({ icon, onPress, isActive, activeColor }: { icon: any; onPress: () => void; isActive?: boolean; activeColor?: string }) => (
  <WebPressable
    onPress={onPress}
    style={({ hovered }: { pressed: boolean; hovered: boolean }) => ({
      width: 34,
      height: 34,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: isActive ? (activeColor || 'rgba(0, 218, 243, 0.12)') : hovered ? 'rgba(255,255,255,0.06)' : 'transparent',
      borderWidth: 1,
      borderColor: isActive ? (activeColor ? activeColor.replace('0.15', '0.3') : 'rgba(0, 218, 243, 0.3)') : 'transparent',
      transform: [{ scale: hovered ? 1.08 : 1 }],
      transition: 'all 0.15s ease-in-out',
    })}
  >
    <Ionicons name={icon} size={16} color={isActive ? (activeColor?.includes('16,185') ? '#10b981' : '#00daf3') : 'rgba(167,167,210,0.7)'} />
  </WebPressable>
);

function MatchmakingGate() {
  const { onMessage } = useSocketActions();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!onMessage) return;
    const unsub = onMessage((msg) => {
      if (msg?.type === "match_found") {
        const isAlreadyInRoom = pathname.includes("/game/room");
        if (!isAlreadyInRoom) {
          const { matchId, youAre, symbol, opponentUsername, opponentAvatar, betAmount, timerDuration } = msg.payload || {};
          console.log("[GLOBAL_GATE] Match found! Redirecting to room:", matchId);
          router.replace({
            pathname: "/game/room",
            params: {
              id: String(matchId),
              symbol: symbol || youAre || "X",
              vs: opponentUsername || "Opponent",
              oppId: msg.payload?.opponentId || "",
              opponentAvatar: opponentAvatar || "",
              amount: String(betAmount || 50),
              time: String(timerDuration || 30)
            }
          } as any);
        }
      } else if (msg?.type === "rps:match_found") {
        const isAlreadyInRps = pathname.includes("/games/rps");
        if (!isAlreadyInRps) {
          const { roomId, stakeAmount, prizeAmount, youAre, opponentUsername, opponentId, feePercent, bestOf } = msg.payload || {};
          console.log("[GLOBAL_GATE] RPS Match found! Redirecting to RPS arena:", roomId);
          router.replace({
            pathname: "/(authed)/games/rps",
            params: {
              roomId: String(roomId),
              stakeAmount: String(stakeAmount || 10),
              prizeAmount: String(prizeAmount || 16),
              youAre: youAre || "p1",
              opponentUsername: opponentUsername || "Opponent",
              opponentId: opponentId || "",
              feePercent: String(feePercent || 20),
              bestOf: String(bestOf || 3),
            }
          } as any);
        }
      }
    });
    return unsub;
  }, [onMessage, pathname, router]);

  return null;
}

function GlobalNotiGate() {
  const { onMessage, ensureConnected } = useSocketActions();
  const { success, info, warning, error: toastError } = useToast();
  const { refreshProfile, token } = useAuth();

  useEffect(() => {
    if (token) ensureConnected(token).catch(() => { });
  }, [token, ensureConnected]);

  useEffect(() => {
    if (!onMessage) return;
    const unsub = onMessage((msg) => {
      const { type, payload } = msg;

      if (type === "deposit_completed") {
        success("Deposit Success!", `Your deposit of ETB ${payload?.amount || ''} has been confirmed.`, 6000);
        refreshProfile?.();
      } else if (type === "withdraw_processed") {
        if (payload?.status === 'COMPLETED') {
          success("Withdrawal Complete", `ETB ${payload?.amount || ''} has been sent to your account.`);
        } else {
          info("Withdrawal Update", `Your withdrawal status: ${payload?.status || 'Processing'}`);
        }
        refreshProfile?.();
      } else if (type === "info") {
        info(payload?.title || "Notification", payload?.message || String(payload || ""));
      } else if (type === "friend_followed") {
        info(payload?.title || "New follower", payload?.message || "A player added you as a friend.");
      } else if (type === "balance_update") {
        refreshProfile?.();
      } else if (type === "account_ban_updated") {
        refreshProfile?.(true);
        if (payload?.banned) {
          warning("Account Restricted", "Your account access has been restricted by an administrator.");
        } else {
          success("Access Restored", "Your account restriction has been lifted.");
        }
      }
    });
    return unsub;
  }, [onMessage, success, info, refreshProfile]);

  return null;
}

function GlobalInvitesGate() {
  const { onMessage, send } = useSocketActions();
  const { isGameActive } = useSocketState();
  const { token, user } = useAuth();
  const userBanned = isAccountBanned(user);
  const pathname = usePathname();
  const router = useRouter();
  const [rematchOffer, setRematchOffer] = useState<{ visible: boolean; fromName?: string; amount?: number; fromUserId?: string } | null>(null);
  const [incomingInvite, setIncomingInvite] = useState<any>(null);
  const [incomingSpinInvite, setIncomingSpinInvite] = useState<any>(null);

  useEffect(() => {
    if (!onMessage) return;
    const unsub = onMessage((msg) => {
      // Ignore invites if the user is actually inside the game room (room.tsx handles it)
      if (pathname.includes('/game/room')) return;

      if (msg.type === 'rematch_offer') {
        const from = msg.payload?.fromUsername || 'Opponent';
        const amt = msg.payload?.amount;
        setRematchOffer({
          visible: true,
          fromName: from,
          amount: amt,
          fromUserId: msg.payload?.fromUserId,
        });
        void showWebNotification(
          'Rematch Offer',
          `${from} wants a rematch${amt ? ` (${amt} ETB)` : ''}.`,
          { tag: 'xoet-rematch', url: '/home/gameplay' }
        );
      } else if (msg.type === 'rematch_cancelled' || msg.type === 'match_started') {
        setRematchOffer(null);
      } else if (msg.type === 'friend_invite_received') {
        const from = msg.payload?.fromUsername || 'A friend';
        const amt = msg.payload?.betAmount;
        const gType = msg.payload?.gameType || 'xo';
        setIncomingInvite({
          id: msg.payload?.fromUserId,
          username: from,
          amount: amt,
          gameType: gType,
        });
        void showWebNotification(
          'Game Invite',
          `${from} invited you to ${String(gType).toUpperCase()}${amt ? ` (${amt} ETB)` : ''}.`,
          { tag: 'xoet-invite', url: '/home/gameplay' }
        );
      } else if (msg.type === 'friend_invite_declined') {
        setIncomingInvite(null);
      } else if (msg.type === 'spin:invite_received') {
        if (!userBanned) {
          setIncomingSpinInvite(msg.payload);
          const from = msg.payload?.fromUsername || 'A friend';
          void showWebNotification(
            'Spin Invite',
            `${from} invited you to a Spin room.`,
            { tag: 'xoet-spin-invite', url: '/home/gameplay' }
          );
        }
      }
    });
    return unsub;
  }, [onMessage, isGameActive, pathname, userBanned]);

  const handleRematchAccept = useCallback(() => {
    if (!rematchOffer?.fromUserId || !token) return;
    send('rematch_response', { token, opponentId: rematchOffer.fromUserId, amount: rematchOffer.amount, accept: true });
    setRematchOffer(null);
  }, [rematchOffer, token, send]);

  const handleRematchDecline = useCallback(() => {
    if (!rematchOffer?.fromUserId || !token) return;
    send('rematch_response', { token, opponentId: rematchOffer.fromUserId, amount: rematchOffer.amount, accept: false });
    setRematchOffer(null);
  }, [rematchOffer, token, send]);

  const handleFriendAccept = useCallback(() => {
    if (!incomingInvite?.id || !token) return;
    send('friend_invite_response', {
      token,
      senderId: incomingInvite.id,
      accept: true,
      betAmount: incomingInvite.amount,
      gameType: incomingInvite.gameType || 'xo',
    });
    setIncomingInvite(null);
  }, [incomingInvite, token, send]);

  const handleFriendDecline = useCallback(() => {
    if (!incomingInvite?.id || !token) return;
    send('friend_invite_response', {
      token,
      senderId: incomingInvite.id,
      accept: false,
      betAmount: incomingInvite.amount,
      gameType: incomingInvite.gameType || 'xo',
    });
    setIncomingInvite(null);
  }, [incomingInvite, token, send]);

  const handleSpinAccept = useCallback(() => {
    if (!incomingSpinInvite || userBanned) return;
    const inv = incomingSpinInvite;
    const mode = inv.mode || '5_PLAYER';
    const stakeVal = Number(inv.entryAmount || (mode === '5_PLAYER' ? 100 : 50));
    send('spin:invite_accept', {
      inviteId: inv.inviteId,
      roundId: inv.roundId,
      targetUserId: inv.fromUserId,
      senderId: inv.fromUserId,
      fromUsername: user?.username || 'Player',
      token,
    });
    router.push({
      pathname: '/(authed)/home/spin',
      params: {
        mode,
        stake: String(stakeVal),
        ...(inv.roundId ? { roundId: String(inv.roundId) } : {}),
        autoJoin: '1',
        joinNonce: `inv_${Date.now()}`,
      },
    } as any);
    setIncomingSpinInvite(null);
  }, [incomingSpinInvite, router, send, token, user?.username, userBanned]);

  const handleSpinDecline = useCallback(() => {
    if (incomingSpinInvite) {
      send('spin:invite_decline', {
        inviteId: incomingSpinInvite.inviteId,
        roundId: incomingSpinInvite.roundId,
        targetUserId: incomingSpinInvite.fromUserId,
        senderId: incomingSpinInvite.fromUserId,
        fromUsername: user?.username || 'Player',
        token,
      });
    }
    setIncomingSpinInvite(null);
  }, [incomingSpinInvite, send, token, user?.username]);

  // Auto-expire incoming friend invite after 45 seconds
  useEffect(() => {
    if (!incomingInvite) return;
    const timer = setTimeout(() => {
      // Auto-decline so the sender gets notified
      if (incomingInvite?.id && token) {
        send('friend_invite_response', { token, senderId: incomingInvite.id, accept: false, betAmount: incomingInvite.amount });
      }
      setIncomingInvite(null);
    }, 45000);
    return () => clearTimeout(timer);
  }, [incomingInvite, token, send]);

  // Auto-expire incoming spin invite after 30 seconds
  useEffect(() => {
    if (!incomingSpinInvite) return;
    const timer = setTimeout(() => {
      setIncomingSpinInvite(null);
    }, 30000);
    return () => clearTimeout(timer);
  }, [incomingSpinInvite]);

  // If they are on an active game match room, let the match view handle popups
  if (pathname.includes('/game/room')) return null;

  return (
    <>
      {!!rematchOffer?.visible && (
        <RematchTopPopup visible fromName={rematchOffer?.fromName} amount={rematchOffer?.amount} onAccept={handleRematchAccept} onDecline={handleRematchDecline} />
      )}
      {!!incomingInvite && (
        <IncomingInviteModal invite={incomingInvite} onAccept={handleFriendAccept} onDecline={handleFriendDecline} />
      )}
      {/* Render incoming spin invite modal anywhere outside of spin routes */}
      {!pathname.includes('spin') && !!incomingSpinInvite && (
        <IncomingSpinInviteModal
          visible
          invite={incomingSpinInvite}
          onAccept={handleSpinAccept}
          onDecline={handleSpinDecline}
        />
      )}
    </>
  );
}

export default function AuthedLayout() {
  const { user, token, logout, language, switchLanguage, t, refreshProfile, fixUrl } = useAuth();
  const toast = useToast();
  const { isPlaying, toggleMusic, unlockAudio } = useBackgroundMusic();
  const reducedMotion = useReducedMotion();
  const isEN = language === "en";
  const router = useRouter();
  const pathname = usePathname();
  const { width } = useWindowDimensions();
  const isDesktop = Platform.OS === "web" && width >= BREAKPOINTS.DESKTOP;
  const isTablet = Platform.OS === "web" && width >= BREAKPOINTS.TABLET && width < BREAKPOINTS.DESKTOP;
  const isGameplayRoute = pathname.includes("/home/gameplay") || pathname === "/home";
  const isHistoryRoute = pathname.includes("/home/history") || pathname === "/games";
  const isLeaderboardRoute = pathname.includes("/home/leaderboard");
  const isAccountRoute = pathname.includes("/home/account");
  const isSpinRoute = pathname.includes("spin");
  const isTransactionsRoute = pathname.includes("/home/transactions");
  const isBonusesRoute = pathname.includes("/home/bonuses");
  const isAdminRoute = pathname.includes("/admin");
  const isGameRoute = pathname.includes("/game/") || pathname.includes("/games/") || pathname.includes("rps");
  const showRightSidebar = isDesktop && !isGameplayRoute && !isHistoryRoute && !isLeaderboardRoute && !isAccountRoute && !isSpinRoute && !isAdminRoute && !isTransactionsRoute && !isBonusesRoute && !isGameRoute;
  const showLeftSidebar = (isDesktop || isTablet) && !isHistoryRoute && !isLeaderboardRoute && !isAccountRoute && !isSpinRoute && !isAdminRoute && !isTransactionsRoute && !isBonusesRoute && !isGameRoute;
  const isAccountPage = pathname.includes("/home/account");
  const isMissingProfile = user ? (!user.username || !user.display_name) : false;
  const isMobile = width < BREAKPOINTS.TABLET;
  const showResponsiveLayout = Platform.OS === 'web' && (isDesktop || isTablet);

  const [depositVisible, setDepositVisible] = useState(false);
  const [withdrawVisible, setWithdrawVisible] = useState(false);
  const [bonusModalVisible, setBonusModalVisible] = useState(false);
  const [logoutVisible, setLogoutVisible] = useState(false);
  const [welcomeBonusVisible, setWelcomeBonusVisible] = React.useState(false);
  const [notificationsVisible, setNotificationsVisible] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  // PWA Install state for desktop
  const [deferredPrompt, setDeferredPrompt] = useState<any>(
    Platform.OS === 'web' && typeof window !== 'undefined' ? (window as any).deferredPrompt : null
  );
  const [pwaModalVisible, setPwaModalVisible] = useState(false);
  const [isPwaInstalled, setIsPwaInstalled] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;

    const checkPwaInstalled = async () => {
      const isStandalone = window.matchMedia('(display-mode: standalone)').matches ||
        (navigator as any).standalone;
      if (isStandalone) return true;

      if ((navigator as any).getInstalledRelatedApps) {
        try {
          const relatedApps = await (navigator as any).getInstalledRelatedApps();
          if (relatedApps && relatedApps.length > 0) {
            return true;
          }
        } catch (e) {
          console.log('[PWA Layout] getInstalledRelatedApps error:', e);
        }
      }
      return false;
    };

    const handleCheck = () => {
      checkPwaInstalled().then(installed => {
        setIsPwaInstalled(installed);
      });
    };

    handleCheck();

    const handleAppInstalled = () => {
      setIsPwaInstalled(true);
    };
    window.addEventListener('appinstalled', handleAppInstalled);

    const mediaQuery = window.matchMedia('(display-mode: standalone)');
    const handleMediaChange = (e: MediaQueryListEvent) => {
      setIsPwaInstalled(e.matches);
    };

    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', handleMediaChange);
    } else {
      mediaQuery.addListener(handleMediaChange);
    }

    // Event listeners (appinstalled + mediaQuery change) fully cover install detection.
    // Removed: 3-second setInterval polling — was ~20 async calls/min for no benefit.

    return () => {
      window.removeEventListener('appinstalled', handleAppInstalled);
      if (mediaQuery.removeEventListener) {
        mediaQuery.removeEventListener('change', handleMediaChange);
      } else {
        mediaQuery.removeListener(handleMediaChange);
      }
    };
  }, []);

  const appPulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!deferredPrompt || reducedMotion) {
      appPulseAnim.setValue(1);
      return;
    }
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(appPulseAnim, {
          toValue: 1.06,
          duration: 1000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(appPulseAnim, {
          toValue: 1.0,
          duration: 1000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: Platform.OS !== 'web',
        }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [deferredPrompt, reducedMotion]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !pwaModalVisible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPwaModalVisible(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pwaModalVisible]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;

    const handleReady = () => {
      setDeferredPrompt((window as any).deferredPrompt);
    };

    window.addEventListener('pwa-prompt-ready', handleReady);

    // Check if already available
    if ((window as any).deferredPrompt) {
      setDeferredPrompt((window as any).deferredPrompt);
    }

    return () => {
      window.removeEventListener('pwa-prompt-ready', handleReady);
    };
  }, []);

  const handleAppDownload = useCallback(async () => {
    haptics.selection("soft");

    const isTelegram = Platform.OS === 'web' && typeof navigator !== 'undefined' && /telegram/i.test(navigator.userAgent);
    if (isTelegram) {
      setPwaModalVisible(true);
      return;
    }

    // Try PWA install prompt first (web only)
    if (Platform.OS === 'web' && deferredPrompt) {
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then((choiceResult: any) => {
        if (choiceResult.outcome === 'accepted') {
          console.log('User accepted the PWA install prompt');
        }
        setDeferredPrompt(null);
        if (typeof window !== 'undefined') (window as any).deferredPrompt = null;
      });
      return;
    }

    // Web fallback -> show beautiful instruction modal instead of redirecting directly to APK
    if (Platform.OS === 'web') {
      setPwaModalVisible(true);
      return;
    }

    // Fallback to APK download URL
    try {
      const url = 'https://xoethiopia.com/xoet.apk';
      await Linking.openURL(url);
    } catch (e) {
      Linking.openURL('https://xoethiopia.com').catch(() => { });
    }
  }, [deferredPrompt]);

  const [appConfig, setAppConfig] = React.useState<{ current_giveaway_version?: number; welcome_bonus_active?: boolean }>({});

  // Load Global App Config (Giveaway version, etc)
  useEffect(() => {
    if (token) {
      fetch(`${API_URL}/account/config`, {
        headers: { Authorization: `Bearer ${token}` }
      })
        .then(res => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json();
        })
        .then(data => {
          if (data && typeof data === 'object') setAppConfig(data);
        })
        .catch(err => console.log("[CONFIG] skip:", err.message));
    }
  }, [token]);

  // Web Audio Unlock on first interaction removed since expo-audio handles this natively.

  // Welcome Bonus Logic (Strictly for New Registrations + Session Gated)
  useEffect(() => {
    if (!user || isMissingProfile) return;

    const userVersion = (user as any)?.claimed_giveaway_version || 0;
    const globalVersion = appConfig.current_giveaway_version || 0;
    const isBonusActive = appConfig.welcome_bonus_active !== false;

    // Strict "Newness" check: only show to brand new players (first 24h)
    const isNewUser = (user as any)?.new_user === true;
    const createdAt = (user as any)?.created_at ? new Date((user as any).created_at).getTime() : 0;
    const isRecent = (Date.now() - createdAt) < 86400000; // 24 hours

    if (isBonusActive && userVersion < globalVersion && (isNewUser || isRecent)) {
      // Session Gate: ensure it only pops ONCE per active session
      if (Platform.OS === 'web') {
        if (sessionStorage.getItem('xoet_welcome_seen')) return;
      }

      const timer = setTimeout(() => {
        setWelcomeBonusVisible(true);
        if (Platform.OS === 'web') sessionStorage.setItem('xoet_welcome_seen', 'true');
      }, 2500); // Wait for dashboard to settle
      return () => clearTimeout(timer);
    }
  }, [user, isMissingProfile, appConfig]);

  const handleCloseWelcomeBonus = useCallback(async () => {
    setWelcomeBonusVisible(false);
    haptics.success();

    // Optimistically update local user state if possible, though refreshProfile is safer
    try {
      await fetch(`${API_URL}/account/welcome-seen`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });
      await refreshProfile?.();
    } catch (e) {
      console.error("[onboarding] failed to mark welcome bonus as seen:", e);
    }
  }, [token, refreshProfile]);

  const playTabSound = useCallback(() => {
    if (!isPlaying) return;
    try {
      playTickSound();
    } catch {}
  }, [isPlaying]);

  const handleToggleSound = useCallback(() => {
    haptics.selection("soft");
    toggleMusic();
  }, [toggleMusic]);

  const handleLanguageToggle = useCallback(() => {
    haptics.selection("soft");
    switchLanguage();
  }, [switchLanguage]);

  const navigateTo = useCallback((path: string) => {
    playTabSound();
    router.push(path as any);
  }, [playTabSound, router]);

  const isBanned = isAccountBanned(user);
  const { isMaintenanceMode } = useFeatures();

  if (!user) return <Redirect href="/(auth)/login" />;

  // ✅ Mandatory Onboarding: If user has no username/display_name, force them to account page
  if (isMissingProfile && !isAccountPage && !isAdminRoute) {
    return <Redirect href="/(authed)/home/account" />;
  }

  return (
    <SocketProvider token={token || undefined}>
      <MatchmakingGate />
      <GlobalNotiGate />
      <NotificationsPopover visible={notificationsVisible} onClose={() => setNotificationsVisible(false)} onUnreadCountChange={setUnreadCount} />
      <WelcomeBonusModal visible={welcomeBonusVisible} onClose={handleCloseWelcomeBonus} />
      <View style={{ flex: 1, backgroundColor: '#0A0D14', padding: showResponsiveLayout && !isAdminRoute && !isGameplayRoute && !isHistoryRoute && !isLeaderboardRoute && !isAccountRoute && !isSpinRoute && !isTransactionsRoute && !isBonusesRoute && !isGameRoute ? 12 : 0 }}>
        {!isAdminRoute && isBanned && <BannedAccountBanner />}
        {!isAdminRoute && !isBanned && isMaintenanceMode && (
          <SystemTopBanner
            variant="dark"
            iconName="construct-outline"
            title={isEN ? "Scheduled maintenance active" : "የሲስተም ጥገና በመካሄድ ላይ ነው"}
            subtitle={isEN ? "New matches are temporarily paused while maintenance is underway." : "ጥገና በመካሄድ ላይ ስለሆነ አዲስ ጨዋታዎች ለጊዜው ቆመዋል።"}
            dismissible={false}
          />
        )}
        {isAdminRoute || isGameplayRoute || isHistoryRoute || isLeaderboardRoute || isAccountRoute || isSpinRoute || isTransactionsRoute || isBonusesRoute || isGameRoute ? (
          <React.Suspense fallback={<RouteLoadingSkeleton route={pathname} />}>
            <Slot />
          </React.Suspense>
        ) : showResponsiveLayout ? (
          <View style={{ flex: 1, gap: 16 }}>
            {/* Top Header Panel Card */}
            <View style={{
              height: 64,
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              paddingHorizontal: 16,
              backgroundColor: '#0A0D14',
              borderRadius: 12,
              borderWidth: 1,
              borderColor: '#202738',
            }}>
              {/* Left section: XO Logo and Brand text */}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 6 }}>
                <Image source={require("../../assets/images/icon.jpg")} style={{ width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: themeColors.primary }} />
                <Text style={{ fontSize: 20, fontWeight: '900', letterSpacing: 0.8, color: themeColors.primary }}>
                  XO ET
                </Text>
              </View>

              {/* Right section: Balance, utilities, PWA download, and profile */}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                {/* Balance + Refresh button */}
                <View style={{ backgroundColor: '#18181b', paddingHorizontal: 12, paddingVertical: 5, minHeight: 40, borderRadius: 14, flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: '#27272a', marginRight: 4 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                    <Ionicons name="wallet" size={12} color={themeColors.primary} />
                    <Text style={{ fontWeight: '700', color: '#e5e3ff', fontSize: 13 }}>ETB {Number(user?.available_balance ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>
                    {Number((user as any)?.bonus_balance ?? 0) > 0 && (
                      <TouchableOpacity
                        onPress={() => router.replace("/(authed)/home/bonuses" as any)}
                        accessibilityRole="button"
                        accessibilityLabel={isEN ? "Open bonuses page" : "የቦነስ ገጽ ክፈት"}
                        hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                        style={{ marginLeft: 5, backgroundColor: 'rgba(0,218,243,0.15)', paddingHorizontal: 6, paddingVertical: 3, borderRadius: 6, borderWidth: 1, borderColor: 'rgba(0,218,243,0.3)', flexDirection: 'row', alignItems: 'center', gap: 3 }}
                      >
                        <Ionicons name="gift" size={10} color={themeColors.primary} />
                      </TouchableOpacity>
                    )}
                  </View>
                  <TouchableOpacity
                    onPress={() => refreshProfile?.()}
                    accessibilityRole="button"
                    accessibilityLabel={isEN ? "Refresh balance" : "ሂሳብ አድስ"}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    style={{ width: 28, height: 28, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <SyncIcon size={12} color={themeColors.primary} />
                  </TouchableOpacity>
                </View>

                {/* APP Download Button */}
                {!isPwaInstalled && (
                  <Animated.View style={{ transform: [{ scale: appPulseAnim }] }}>
                    <TouchableOpacity
                      onPress={handleAppDownload}
                      accessibilityRole="button"
                      accessibilityLabel={isEN ? "Install app" : "መተግበሪያ ጫን"}
                      hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                      style={{
                        flexDirection: 'row',
                        minHeight: 36,
                        paddingHorizontal: 12,
                        borderRadius: 12,
                        backgroundColor: themeColors.primary,
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 5,
                        marginRight: 4,
                        shadowColor: deferredPrompt ? themeColors.primary : 'transparent',
                        shadowOffset: { width: 0, height: 0 },
                        shadowOpacity: deferredPrompt ? 0.6 : 0,
                        shadowRadius: deferredPrompt ? 8 : 0,
                      }}
                    >
                      <Ionicons name="cloud-download-outline" size={13} color="#0B0B0F" />
                      <Text style={{ color: "#0B0B0F", fontSize: 10, fontWeight: '900' }}>APP</Text>
                    </TouchableOpacity>
                  </Animated.View>
                )}

                {/* Utilities */}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <TouchableOpacity
                    onPress={handleToggleSound}
                    accessibilityRole="button"
                    accessibilityLabel={isPlaying ? "Mute background music" : "Unmute background music"}
                    style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: '#18181b', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: isPlaying ? 'rgba(0, 218, 243, 0.4)' : '#27272a' }}
                  >
                    <Ionicons name={isPlaying ? "volume-high-outline" : "volume-mute-outline"} size={18} color={isPlaying ? themeColors.primary : '#a8a7d4'} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleLanguageToggle}
                    accessibilityRole="button"
                    accessibilityLabel={isEN ? "Switch language to Amharic" : "Switch language to English"}
                    style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: '#18181b', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#27272a' }}
                  >
                    <Ionicons name="globe-outline" size={16} color="#cbd5e1" />
                  </TouchableOpacity>
                  <View
                    accessibilityLabel={isEN ? "Notifications" : "ማሳወቂያዎች"}
                    style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: '#18181b', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#27272a' }}
                  >
                    <Notification01
                      size={18}
                      color="#cbd5e1"
                      unreadCount={unreadCount}
                      style={{ width: 44, height: 44 }}
                      onPress={() => {
                        void requestWebNotificationPermission();
                        setNotificationsVisible(true);
                      }}
                    />
                  </View>
                </View>
                <View style={{ width: 1, height: 20, backgroundColor: 'rgba(68,68,107,0.2)', marginHorizontal: 4 }} />
                {/* Profile Link */}
                <TouchableOpacity
                  onPress={() => navigateTo('/(authed)/home/account')}
                  accessibilityRole="button"
                  accessibilityLabel={isEN ? "View profile" : "መገለጫ እይ"}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 6, minHeight: 44 }}
                >
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={{ fontWeight: '600', fontSize: 12, color: '#e5e3ff' }}>{user?.username || 'Profile'}</Text>
                    <Text style={{ fontWeight: '800', fontSize: 9, color: '#00daf3', letterSpacing: 0.5 }}>LEVEL 24</Text>
                  </View>
                  {(user as any)?.avatar ? (
                    <Image source={{ uri: fixUrl((user as any).avatar) || undefined }} style={{ width: 30, height: 30, borderRadius: 14, borderWidth: 1, borderColor: '#00daf3' }} />
                  ) : (
                    <View style={{ width: 30, height: 30, borderRadius: 14, backgroundColor: '#00daf3', alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ color: '#0B0B0F', fontWeight: '800', fontSize: 12 }}>
                        {(user?.username || user?.id || 'U').charAt(0).toUpperCase()}
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
              </View>
            </View>

            {/* Content Row: Sidebar + Content */}
            <View style={{ flex: 1, flexDirection: 'row', gap: 12 }}>
              {/* Left Sidebar */}
              {showLeftSidebar && (
                <View style={{
                  width: isDesktop ? 250 : 72,
                  backgroundColor: '#111115',
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: 'rgba(255, 255, 255, 0.05)',
                  paddingBottom: 8,
                  paddingTop: 12,
                  flexDirection: 'column',
                }}>
                  <View style={{ flex: 1 }}>
                    <SidebarItem isDesktop={isDesktop} collapsed={!isDesktop} icon="game-controller-outline" label={isEN ? "Home" : "መነሻ"} isActive={pathname.includes('/home/gameplay')} onPress={() => navigateTo('/(authed)/home/gameplay')} />
                    <SidebarItem isDesktop={isDesktop} collapsed={!isDesktop} icon="time-outline" label={isEN ? "History" : "ታሪክ"} isActive={pathname.includes('/games') || pathname.includes('/home/history')} onPress={() => navigateTo('/(authed)/games')} />
                    <SidebarItem isDesktop={isDesktop} collapsed={!isDesktop} icon="trophy-outline" label={isEN ? "Leaderboard" : "ደረጃዎች"} isActive={pathname.includes('/home/leaderboard')} onPress={() => navigateTo('/(authed)/home/leaderboard')} />
                    <SidebarItem isDesktop={isDesktop} collapsed={!isDesktop} icon="person-outline" label={isEN ? "Profile" : "መገለጫ"} isActive={pathname.includes('/home/account')} onPress={() => navigateTo('/(authed)/home/account')} />

                    <View style={{ height: 12 }} />
                    {isDesktop && <Text style={{ paddingHorizontal: 20, color: 'rgba(255,255,255,0.3)', fontSize: 9, fontWeight: '800', letterSpacing: 1, marginBottom: 6 }}>WALLET</Text>}

                    <SidebarItem isDesktop={isDesktop} collapsed={!isDesktop} icon="wallet-outline" label={isEN ? "Deposit" : "ገንዘብ አስገባ"} isActive={depositVisible} disabled={isBanned} onPress={() => { if (!isBanned) setDepositVisible(true); }} />
                    <SidebarItem isDesktop={isDesktop} collapsed={!isDesktop} icon="cash-outline" label={isEN ? "Withdraw" : "ገንዘብ አውጣ"} isActive={withdrawVisible} disabled={isBanned} onPress={() => { if (!isBanned) setWithdrawVisible(true); }} />

                    {(user?.role === 'admin' || user?.role === 'superadmin' || user?.role === 'maintenance' || user?.role === 'maintenance_admin') && (
                      <>
                        <View style={{ height: 12 }} />
                        <SidebarItem isDesktop={isDesktop} collapsed={!isDesktop} icon="shield-half-outline" label="Admin Center" isActive={isAdminRoute} onPress={() => navigateTo('/(authed)/admin')} />
                      </>
                    )}
                  </View>
                </View>
              )}

              {/* Slot content */}
              <View style={{ flex: 1, backgroundColor: '#111115', borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.05)', overflow: 'hidden' }}>
                <React.Suspense fallback={<RouteLoadingSkeleton />}>
                  <Slot />
                </React.Suspense>
              </View>
            </View>
          </View>
        ) : (
            <View style={{ flex: 1, flexDirection: (isDesktop || isTablet) ? 'row' : 'column' }}>
            {/* Left Sidebar — desktop only (≥1024px) or tablet (collapsed) */}
            {showLeftSidebar && (
              <View style={{
                width: isDesktop ? 250 : 72,
                height: '100%',
                backgroundColor: '#09090b',
                borderRightWidth: 1,
                borderRightColor: 'rgba(39, 39, 42, 0.4)',
                zIndex: 60,
                paddingBottom: 10,
                flexDirection: 'column',
              }}>
                {/* Header Spacer (Push contents below top header) */}
                <View style={{ height: 60 }} />

                <View style={{ flex: 1 }}>
                  <SidebarItem isDesktop={isDesktop} collapsed={!isDesktop} icon="game-controller-outline" label={isEN ? "Home" : "መነሻ"} isActive={pathname.includes('/home/gameplay')} onPress={() => navigateTo('/(authed)/home/gameplay')} />
                  <SidebarItem isDesktop={isDesktop} collapsed={!isDesktop} icon="time-outline" label={isEN ? "History" : "ታሪክ"} isActive={pathname.includes('/games') || pathname.includes('/home/history')} onPress={() => navigateTo('/(authed)/games')} />
                  <SidebarItem isDesktop={isDesktop} collapsed={!isDesktop} icon="trophy-outline" label={isEN ? "Leaderboard" : "ደረጃዎች"} isActive={pathname.includes('/home/leaderboard')} onPress={() => navigateTo('/(authed)/home/leaderboard')} />
                  <SidebarItem isDesktop={isDesktop} collapsed={!isDesktop} icon="person-outline" label={isEN ? "Profile" : "መገለጫ"} isActive={pathname.includes('/home/account')} onPress={() => navigateTo('/(authed)/home/account')} />

                  <View style={{ height: 12 }} />
                  {isDesktop && <Text style={{ paddingHorizontal: 20, color: 'rgba(255,255,255,0.3)', fontSize: 9, fontWeight: '800', letterSpacing: 1, marginBottom: 6 }}>WALLET</Text>}

                  <SidebarItem isDesktop={isDesktop} collapsed={!isDesktop} icon="wallet-outline" label={isEN ? "Deposit" : "ገንዘብ አስገባ"} isActive={depositVisible} disabled={isBanned} onPress={() => { if (!isBanned) setDepositVisible(true); }} />
                  <SidebarItem isDesktop={isDesktop} collapsed={!isDesktop} icon="cash-outline" label={isEN ? "Withdraw" : "ገንዘብ አውጣ"} isActive={withdrawVisible} disabled={isBanned} onPress={() => { if (!isBanned) setWithdrawVisible(true); }} />

                  {(user?.role === 'admin' || user?.role === 'superadmin' || user?.role === 'maintenance' || user?.role === 'maintenance_admin' || (user as any)?.is_superadmin || (user as any)?.is_admin) && (
                    <>
                      <View style={{ height: 12 }} />
                      <SidebarItem isDesktop={isDesktop} collapsed={!isDesktop} icon="shield-half-outline" label={isEN ? "Admin Center" : "አስተዳዳሪ"} isActive={isAdminRoute} onPress={() => navigateTo('/(authed)/admin')} />
                    </>
                  )}
                </View>
              </View>
            )}

            <View style={{ flex: 1, backgroundColor: '#0A0D14', overflow: 'hidden', paddingTop: (isDesktop || isTablet) && !isAdminRoute ? 72 : 0 }}>
              <React.Suspense fallback={<RouteLoadingSkeleton route={pathname} />}>
                <Slot />
              </React.Suspense>
            </View>
          </View>
        )}

        {/* Render gates after main views so zIndex works correctly on Web */}
        <React.Suspense fallback={null}>
          <GlobalInvitesGate />
          {/* Global Modals for Web — rendered lazily only when opened */}
          {Platform.OS === 'web' && depositVisible && (
            <WebDepositModal visible onClose={() => setDepositVisible(false)} user={user} token={token || undefined} onSuccess={refreshProfile} />
          )}
          {Platform.OS === 'web' && withdrawVisible && (
            <WebWithdrawModal visible onClose={() => setWithdrawVisible(false)} user={user} token={token || undefined} onSuccess={refreshProfile} />
          )}
          {Platform.OS === 'web' && bonusModalVisible && (
            <BonusLogsModal visible onClose={() => setBonusModalVisible(false)} language={language} />
          )}
          {logoutVisible && (
            <LogoutConfirmation
              visible
              onCancel={() => setLogoutVisible(false)}
              onConfirm={async () => {
                setLogoutVisible(false);
                await logout();
              }}
            />
          )}
          {welcomeBonusVisible && (
            <WelcomeBonusModal
              visible
              onClose={handleCloseWelcomeBonus}
            />
          )}
          {notificationsVisible && (
            <NotificationsPopover
              visible
              onClose={() => setNotificationsVisible(false)}
              onUnreadCountChange={setUnreadCount}
            />
          )}
        </React.Suspense>

        {/* PWA Install Instructions Modal */}
        <Modal
          visible={pwaModalVisible}
          animationType={reducedMotion ? "none" : "fade"}
          transparent
          onRequestClose={() => setPwaModalVisible(false)}
        >
          <Pressable
            onPress={() => setPwaModalVisible(false)}
            style={{
              flex: 1,
              backgroundColor: 'rgba(0,0,0,0.85)',
              justifyContent: 'center',
              alignItems: 'center',
              padding: 16
            }}
          >
            <Pressable
              onPress={(e) => e.stopPropagation()}
              style={{
                backgroundColor: '#0c0c1f',
                borderWidth: 1,
                borderColor: 'rgba(0,218,243,0.2)',
                borderRadius: 20,
                padding: 20,
                width: '100%',
                maxWidth: 400,
                shadowColor: '#000',
                shadowOpacity: 0.5,
                shadowRadius: 20,
                elevation: 10
              }}
            >
              {/* Header */}
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <Text style={{ color: '#fff', fontSize: 16, fontWeight: '900', flex: 1, marginRight: 8 }}>Install XOET Web App</Text>
                <TouchableOpacity
                  onPress={() => setPwaModalVisible(false)}
                  accessibilityRole="button"
                  accessibilityLabel="Close install instructions"
                  style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Ionicons name="close" size={22} color="rgba(255,255,255,0.6)" />
                </TouchableOpacity>
              </View>

              {/* Device specific instructions */}
              <View style={{ marginBottom: 24 }}>
                {Platform.OS === 'web' && typeof navigator !== 'undefined' && /telegram/i.test(navigator.userAgent) ? (
                  // Telegram Browser Instructions
                  <View style={{ gap: 12 }}>
                    <Text style={{ color: '#00daf3', fontWeight: '800', fontSize: 14 }}>Telegram Browser Detected:</Text>
                    <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 13, lineHeight: 18 }}>
                      Telegram's in-app browser has sandbox restrictions that prevent installing web apps or downloading files directly.
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
                      <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,218,243,0.15)', alignItems: 'center', justifyContent: 'center' }}>
                        <Text style={{ color: '#00daf3', fontSize: 12, fontWeight: '800' }}>1</Text>
                      </View>
                      <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 13, flex: 1 }}>
                        Tap the <Text style={{ color: '#00daf3', fontWeight: 'bold' }}>three dots</Text> at the top right of this screen.
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
                      <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,218,243,0.15)', alignItems: 'center', justifyContent: 'center' }}>
                        <Text style={{ color: '#00daf3', fontSize: 12, fontWeight: '800' }}>2</Text>
                      </View>
                      <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 13, flex: 1 }}>
                        Select <Text style={{ color: '#00daf3', fontWeight: 'bold' }}>"Open in Browser"</Text> or <Text style={{ color: '#00daf3', fontWeight: 'bold' }}>"Open in Chrome/Safari"</Text>.
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
                      <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,218,243,0.15)', alignItems: 'center', justifyContent: 'center' }}>
                        <Text style={{ color: '#00daf3', fontSize: 12, fontWeight: '800' }}>3</Text>
                      </View>
                      <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 13, flex: 1 }}>
                        Once opened in your system browser, click the download button again.
                      </Text>
                    </View>
                  </View>
                ) : Platform.OS === 'web' && typeof navigator !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent) ? (
                  // iOS Safari Instructions
                  <View style={{ gap: 12 }}>
                    <Text style={{ color: '#00daf3', fontWeight: '800', fontSize: 14 }}>Instructions for iOS Safari:</Text>
                    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
                      <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,218,243,0.15)', alignItems: 'center', justifyContent: 'center' }}>
                        <Text style={{ color: '#00daf3', fontSize: 12, fontWeight: '800' }}>1</Text>
                      </View>
                      <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 13, flex: 1 }}>
                        Tap the <Text style={{ color: '#00daf3', fontWeight: 'bold' }}>Share</Text> button in Safari (box with an arrow pointing up at the bottom).
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
                      <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,218,243,0.15)', alignItems: 'center', justifyContent: 'center' }}>
                        <Text style={{ color: '#00daf3', fontSize: 12, fontWeight: '800' }}>2</Text>
                      </View>
                      <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 13, flex: 1 }}>
                        Scroll down the share menu and select <Text style={{ color: '#00daf3', fontWeight: 'bold' }}>"Add to Home Screen"</Text>.
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
                      <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,218,243,0.15)', alignItems: 'center', justifyContent: 'center' }}>
                        <Text style={{ color: '#00daf3', fontSize: 12, fontWeight: '800' }}>3</Text>
                      </View>
                      <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 13, flex: 1 }}>
                        Tap <Text style={{ color: '#00daf3', fontWeight: 'bold' }}>"Add"</Text> in the top right corner to complete installation.
                      </Text>
                    </View>
                  </View>
                ) : (
                  // Android / Desktop Instructions
                  <View style={{ gap: 12 }}>
                    <Text style={{ color: '#00daf3', fontWeight: '800', fontSize: 14 }}>How to Install:</Text>
                    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
                      <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,218,243,0.15)', alignItems: 'center', justifyContent: 'center' }}>
                        <Text style={{ color: '#00daf3', fontSize: 12, fontWeight: '800' }}>1</Text>
                      </View>
                      <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 13, flex: 1 }}>
                        Open your browser's menu (three dots icon in Chrome) and select <Text style={{ color: '#00daf3', fontWeight: 'bold' }}>"Add to Home Screen"</Text> or <Text style={{ color: '#00daf3', fontWeight: 'bold' }}>"Install App"</Text>.
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
                      <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,218,243,0.15)', alignItems: 'center', justifyContent: 'center' }}>
                        <Text style={{ color: '#00daf3', fontSize: 12, fontWeight: '800' }}>2</Text>
                      </View>
                      <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 13, flex: 1 }}>
                        On desktop, look for the <Text style={{ color: '#00daf3', fontWeight: 'bold' }}>Install icon</Text> in the browser address bar next to the URL.
                      </Text>
                    </View>
                  </View>
                )}
              </View>

              {/* Fallback to Android APK */}
              <View style={{ borderTopWidth: 1, borderColor: 'rgba(255,255,255,0.06)', paddingTop: 16 }}>
                {Platform.OS === 'web' && typeof navigator !== 'undefined' && /telegram/i.test(navigator.userAgent) ? (
                  <>
                    <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 11, fontWeight: '700', marginBottom: 12, textAlign: 'center', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                      Android Users (Via Telegram Channel)
                    </Text>
                    <TouchableOpacity
                      onPress={() => {
                        Linking.openURL('https://t.me/xoethiopia1').catch(() => { });
                      }}
                      accessibilityRole="button"
                      accessibilityLabel="Get APK from Telegram channel"
                      style={{
                        backgroundColor: '#0088cc',
                        borderRadius: 12,
                        minHeight: 44,
                        paddingVertical: 12,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 8
                      }}
                    >
                      <Ionicons name="paper-plane-outline" size={18} color="#fff" />
                      <Text style={{ color: '#fff', fontSize: 13, fontWeight: '800' }}>Get APK from Channel</Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <>
                    <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 11, fontWeight: '700', marginBottom: 12, textAlign: 'center', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                      Android Users (Direct APK)
                    </Text>
                    <TouchableOpacity
                      onPress={() => {
                        Linking.openURL('https://xoethiopia.com/xoet.apk').catch(() => { });
                      }}
                      accessibilityRole="button"
                      accessibilityLabel="Download Android APK"
                      style={{
                        backgroundColor: themeColors.danger,
                        borderRadius: 12,
                        minHeight: 44,
                        paddingVertical: 12,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 8
                      }}
                    >
                      <Ionicons name="cloud-download-outline" size={18} color="#fff" />
                      <Text style={{ color: '#fff', fontSize: 13, fontWeight: '800' }}>Download Android APK</Text>
                    </TouchableOpacity>
                  </>
                )}
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      </View>
    </SocketProvider>
  );
}
