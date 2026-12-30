// app/(authed)/games/rps.tsx
// ────────────────────────────────────────────────────────────────────────────
// Rock Paper Scissors (RPS) — Real-Money Realtime Multiplayer PvP Arena
//
// Compliant with:
// - xoet-router (hard rules v2)
// - .ux-profile.md (dark neon theme, tokens only, single focal glow)
// - Server-authoritative Commit-Reveal protocol
// ────────────────────────────────────────────────────────────────────────────
import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View,
  StyleSheet,
  Platform,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

import { useAuth } from '../../../context/authContext';
import { useSocketActions } from '../../../context/socketContext';
import { useToast } from '../../../context/ToastContext';
import { colors } from '../../../theme/tokens';
import { playWinSound, playLoseSound, playTickSound, playRpsBeatSound, playRpsRevealSound } from '../../../lib/pinTickAudio';
import { triggerWinCelebration } from '../../../components/ui/confetti';
import { voiceService } from '../../../lib/voiceService';
import { AGORA_APP_ID } from '../../../config';
import { haptics } from '../../../lib/haptcs';

import {
  Choice,
  Pose,
  Phase,
  RoundOutcome,
  RPSMatchState,
} from '../../../lib/rps/rpsTypes';
import {
  BET_TIERS,
  calculatePrize,
  getMoveDescription,
} from '../../../lib/rps/rpsEngine';

import {
  MatchFinalSheet,
  RpsLeaveConfirmModal,
} from '../../../components/rps/RPSOverlays';
import DesktopRpsArena from '../../../components/rps/DesktopRpsArena';
import FriendMatchModal from '../../../components/game/FriendMatchModal';
import SearchingView from '../../../components/game/SearchingView';
import RpsBetSelectModal from '../../../components/game/RpsBetSelectModal';
import GameHowToPlayModal from '../../../components/game/GameHowToPlayModal';
import { isAccountBanned } from '../../../components/BannedAccountBanner';

export default function RPSScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    roomId?: string;
    stakeAmount?: string;
    prizeAmount?: string;
    youAre?: string;
    opponentUsername?: string;
    opponentId?: string;
    feePercent?: string;
    bestOf?: string;
  }>();
  const { user, token, refreshProfile, language } = useAuth();
  const { onMessage, send, emitAck, ensureConnected } = useSocketActions();
  const toast = useToast();
  const safeGoBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(authed)/home/gameplay' as any);
    }
  }, [router]);


  // ── State ──────────────────────────────────────────────────────────────────
  const [phase, setPhase] = useState<Phase>('idle');
  const phaseRef = useRef<Phase>('idle');
  phaseRef.current = phase;
  const [selectedTier, setSelectedTier] = useState<number>(BET_TIERS[0]);

  // Match state
  const [match, setMatch] = useState<RPSMatchState | null>(null);
  const matchRef = useRef<RPSMatchState | null>(null);
  matchRef.current = match;
  const [selectedChoice, setSelectedChoice] = useState<Choice | null>(null);
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [opponentLocked, setOpponentLocked] = useState<boolean>(false);

  // Timers & Countdown
  const [countdownNum, setCountdownNum] = useState<number>(3);
  const [shakeTick, setShakeTick] = useState<number | null>(null);
  const [selectionPulse, setSelectionPulse] = useState<number>(0);
  const [secondsRemaining, setSecondsRemaining] = useState<number>(10);
  const chooseTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Overlays
  const [roundBanner, setRoundBanner] = useState<{
    outcome: RoundOutcome;
    desc: string;
  } | null>(null);
  const [showFinalSheet, setShowFinalSheet] = useState<boolean>(false);
  const showFinalSheetRef = useRef<boolean>(false);
  showFinalSheetRef.current = showFinalSheet;
  const [showLeaveConfirm, setShowLeaveConfirm] = useState<boolean>(false);
  const [showGuide, setShowGuide] = useState<boolean>(false);
  const [noChoiceSide, setNoChoiceSide] = useState<'you' | 'opponent' | 'both' | null>(null);
  const [friendModalVisible, setFriendModalVisible] = useState<boolean>(false);
  const [inviteResult, setInviteResult] = useState<any>(null);

  // Voice conversation state (Agora RTC)
  const [micMuted, setMicMuted] = useState<boolean>(true);
  const [speakerMuted, setSpeakerMuted] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [opponentSpeaking, setOpponentSpeaking] = useState<boolean>(false);
  const [voiceConnected, setVoiceConnected] = useState<boolean>(false);

  // 5-Emoji reactions state
  const RPS_EMOJIS = ['🔥', '😂', '👏', '😮', '😎'] as const;
  const [youReaction, setYouReaction] = useState<{ key: number; emoji: string } | null>(null);
  const [opponentReaction, setOpponentReaction] = useState<{ key: number; emoji: string } | null>(null);
  const lastRpsEmojiAtRef = useRef<number>(0);
  const emojiTimersRef = useRef<{
    you?: ReturnType<typeof setTimeout>;
    opponent?: ReturnType<typeof setTimeout>;
  }>({});

  const triggerRpsEmoji = useCallback((who: 'you' | 'opponent', emoji: string) => {
    if (emojiTimersRef.current[who]) {
      clearTimeout(emojiTimersRef.current[who]);
    }
    const payload = { key: Date.now() + Math.random(), emoji };
    if (who === 'you') {
      setYouReaction(payload);
      emojiTimersRef.current.you = setTimeout(() => setYouReaction(null), 1900);
    } else {
      setOpponentReaction(payload);
      emojiTimersRef.current.opponent = setTimeout(() => setOpponentReaction(null), 1900);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (emojiTimersRef.current.you) clearTimeout(emojiTimersRef.current.you);
      if (emojiTimersRef.current.opponent) clearTimeout(emojiTimersRef.current.opponent);
    };
  }, []);

  // Join Agora voice room automatically for the active RPS match
  useEffect(() => {
    const rpsRoomId = match?.roomId;
    if (!rpsRoomId) {
      setVoiceConnected(false);
      setIsSpeaking(false);
      setOpponentSpeaking(false);
      return;
    }

    const voiceUid = voiceService.stringToUid(String(user?.id || ''));
    let cancelled = false;
    let unsubscribeSpeaking: (() => void) | null = null;

    voiceService.initialize(AGORA_APP_ID).then(async (initialized) => {
      if (cancelled || !initialized) return;
      try {
        const joined = await voiceService.joinChannel(
          `rps_room_${rpsRoomId}`,
          voiceUid,
          undefined,
          token || undefined
        );
        if (cancelled) {
          voiceService.leaveChannel().catch(() => {});
          return;
        }
        if (joined) {
          setVoiceConnected(true);
          await voiceService.setMute(true);
          setMicMuted(true);
          await voiceService.muteAllRemoteUsers(false);
          setSpeakerMuted(false);

          unsubscribeSpeaking = voiceService.onSpeaking((speakers) => {
            const myVoiceStr = String(voiceUid);
            setIsSpeaking(speakers.includes(myVoiceStr));
            setOpponentSpeaking(speakers.some((s) => s !== myVoiceStr));
          });
        }
      } catch (err) {
        console.warn('[RPS Voice] joinChannel failed:', err);
      }
    });

    return () => {
      cancelled = true;
      if (unsubscribeSpeaking) unsubscribeSpeaking();
      voiceService.leaveChannel().catch(() => {});
      setVoiceConnected(false);
      setIsSpeaking(false);
      setOpponentSpeaking(false);
    };
  }, [match?.roomId, user?.id, token]);

  const handleToggleMic = useCallback(async () => {
    const nextMuted = !micMuted;
    setMicMuted(nextMuted);
    try { haptics.tap(); } catch {}
    await voiceService.setMute(nextMuted);
  }, [micMuted]);

  const handleToggleSpeaker = useCallback(async () => {
    const nextMuted = !speakerMuted;
    setSpeakerMuted(nextMuted);
    try { haptics.tap(); } catch {}
    await voiceService.muteAllRemoteUsers(nextMuted);
  }, [speakerMuted]);

  const handleSendEmoji = useCallback(
    (emoji: string) => {
      if (!match?.roomId) return;
      const now = Date.now();
      if (now - lastRpsEmojiAtRef.current < 800) return;
      lastRpsEmojiAtRef.current = now;
      try { haptics.tap(); } catch {}
      send('rps:send_emoji', { roomId: match.roomId, emoji, token });
      triggerRpsEmoji('you', emoji);
    },
    [match?.roomId, send, token, triggerRpsEmoji]
  );

  // Initialize match from route params (handles instant redirect from match_found)
  useEffect(() => {
    if (params.roomId && !match) {
      const stake = Number(params.stakeAmount) || 10;
      const prize = Number(params.prizeAmount) || 16;
      const fee = Number(params.feePercent) || 20;
      const best = Number(params.bestOf) || 3;
      setMatch({
        roomId: params.roomId,
        stakeAmount: stake,
        potAmount: stake * 2,
        feeAmount: Math.floor((stake * 2 * fee) / 100),
        feePercent: fee,
        prizeAmount: prize,
        bestOf: best,
        winsNeeded: Math.ceil(best / 2),
        youAre: (params.youAre as any) || 'p1',
        opponentId: params.opponentId || '',
        opponentUsername: params.opponentUsername || 'Opponent',
        scoreYou: 0,
        scoreOpponent: 0,
        currentRound: 1,
        yourChoice: null,
        yourLocked: false,
        opponentLocked: false,
      });
      setPhase('countdown');
      setCountdownNum(3);
    }
  }, [params.roomId, match, params.stakeAmount, params.prizeAmount, params.feePercent, params.bestOf, params.youAre, params.opponentId, params.opponentUsername]);

  // Sync with server state on mount/reconnect
  useEffect(() => {
    if (!params.roomId || !emitAck) return;
    let cancelled = false;
    (async () => {
      try {
        await ensureConnected(token || undefined);
        if (cancelled) return;
        const resp: any = await emitAck('rps:sync', { roomId: params.roomId, token });
        if (cancelled) return;
        const g = resp?.data || resp?.game;
        if (resp?.ok && g) {
          setMatch((prev) => ({
            roomId: g.roomId,
            stakeAmount: g.stakeAmount,
            potAmount: g.potAmount,
            feeAmount: Math.floor((g.stakeAmount * 2 * (g.feePercent || 20)) / 100),
            feePercent: g.feePercent || 20,
            prizeAmount: g.prizeAmount,
            bestOf: g.bestOf || 3,
            winsNeeded: g.winsNeeded || 2,
            youAre: g.youAre,
            opponentId: g.opponentId,
            opponentUsername: g.opponentUsername || 'Opponent',
            scoreYou: g.scoreYou || 0,
            scoreOpponent: g.scoreOpponent || 0,
            currentRound: g.currentRound || 1,
            yourChoice: prev?.yourChoice || null,
            yourLocked: !!g.yourLocked,
            opponentLocked: !!g.opponentLocked,
          }));
          setIsLocked(!!g.yourLocked);
          setOpponentLocked(!!g.opponentLocked);
          if (g.phase) {
            setPhase(g.phase as Phase);
            if (g.phase === 'choose') {
              const rem =
                typeof g.secondsRemaining === 'number'
                  ? Math.max(1, g.secondsRemaining)
                  : typeof g.remainingMs === 'number'
                  ? Math.max(1, Math.ceil(g.remainingMs / 1000))
                  : 10;
              startChooseTimer(rem);
            } else if (g.phase === 'final') {
              setShowFinalSheet(true);
            }
          }
        }
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, [params.roomId, emitAck, ensureConnected, token]);

  // ── Socket Message Handler ────────────────────────────────────────────────
  useEffect(() => {
    if (!onMessage) return;

    const unsubscribe = onMessage((msg) => {
      switch (msg.type) {
        case 'rps:searching': {
          setPhase('searching');
          break;
        }

        case 'rps:match_found': {
          const p = msg.payload;
          clearChooseTimer();
          setSelectedChoice(null);
          setIsLocked(false);
          setOpponentLocked(false);
          setRoundBanner(null);
          setShowFinalSheet(false);
          setShowLeaveConfirm(false);
          setMatch({
            roomId: p.roomId,
            stakeAmount: p.stakeAmount,
            potAmount: p.stakeAmount * 2,
            feeAmount: Math.floor((p.stakeAmount * 2 * p.feePercent) / 100),
            feePercent: p.feePercent,
            prizeAmount: p.prizeAmount,
            bestOf: p.bestOf || 3,
            winsNeeded: Math.ceil((p.bestOf || 3) / 2),
            youAre: p.youAre,
            opponentId: p.opponentId,
            opponentUsername: p.opponentUsername || 'Opponent',
            scoreYou: 0,
            scoreOpponent: 0,
            currentRound: 1,
            yourChoice: null,
            yourLocked: false,
            opponentLocked: false,
          });
          setPhase('countdown');
          setCountdownNum(3);
          break;
        }

        case 'rps:phase_change': {
          const nextPhase = msg.payload?.phase;
          if (nextPhase === 'countdown') {
            setPhase('countdown');
          } else if (nextPhase === 'choose') {
            setPhase('choose');
            setSelectedChoice(null);
            setIsLocked(false);
            setOpponentLocked(false);
            setRoundBanner(null);
            setNoChoiceSide(null);
            if (msg.payload?.round) {
              setMatch((prev) => prev ? { ...prev, currentRound: msg.payload.round } : null);
            }
            setSecondsRemaining(Math.round((msg.payload?.duration || 10000) / 1000));
            startChooseTimer(Math.round((msg.payload?.duration || 10000) / 1000));
          } else if (nextPhase === 'reveal') {
            const rawNoChoice = msg.payload?.noChoiceSide;
            if (rawNoChoice === 'both') {
              setNoChoiceSide('both');
            } else if (rawNoChoice === 'p1' || rawNoChoice === 'p2') {
              const isP1 = (matchRef.current?.youAre || params.youAre) === 'p1';
              setNoChoiceSide((rawNoChoice === 'p1') === isP1 ? 'you' : 'opponent');
            } else {
              setNoChoiceSide(null);
            }
            setPhase('reveal');
            clearChooseTimer();
          } else if (nextPhase === 'roundResult') {
            setPhase('roundResult');
          }
          break;
        }

        case 'rps:opponent_locked': {
          setOpponentLocked(true);
          break;
        }

        case 'rps:choice_confirmed': {
          setIsLocked(true);
          break;
        }

        case 'rps:round_reveal': {
          try { playRpsRevealSound(); } catch {}
          const p = msg.payload;
          const isP1 = (matchRef.current?.youAre || params.youAre) === 'p1';
          const yourChoice = isP1 ? p.choiceP1 : p.choiceP2;
          const oppChoice = isP1 ? p.choiceP2 : p.choiceP1;

          let outcome: RoundOutcome = 'draw';
          if (p.result === 'draw') {
            outcome = 'draw';
          } else if (p.roundWinner) {
            outcome = String(p.roundWinner) === String(user?.id) ? 'win' : 'lose';
          } else if (p.result === 'win') {
            outcome = isP1 ? 'win' : 'lose';
          } else if (p.result === 'lose') {
            outcome = isP1 ? 'lose' : 'win';
          }

          // Sound & Haptics
          if (outcome === 'win') {
            playWinSound();
            if (Platform.OS !== 'web') {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
            }
          } else if (outcome === 'lose') {
            playLoseSound();
            if (Platform.OS !== 'web') {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
            }
          }

          setMatch((prev) => {
            if (!prev) return null;
            return {
              ...prev,
              scoreYou: isP1 ? p.scoreP1 : p.scoreP2,
              scoreOpponent: isP1 ? p.scoreP2 : p.scoreP1,
              lastRound: {
                round: p.round,
                choiceYou: yourChoice,
                choiceOpponent: oppChoice,
                outcome,
              },
            };
          });

          const rawNoChoice = p.noChoiceSide;
          let mappedNoChoice: 'you' | 'opponent' | 'both' | null = null;
          if (rawNoChoice === 'both') {
            mappedNoChoice = 'both';
          } else if (rawNoChoice === 'p1' || rawNoChoice === 'p2') {
            mappedNoChoice = (rawNoChoice === 'p1') === isP1 ? 'you' : 'opponent';
          }
          setNoChoiceSide(mappedNoChoice);

          const isAm = language === 'am';
          const moveDesc = mappedNoChoice === 'opponent'
            ? (isAm ? 'ተጋጣሚው ምርጫ አላደረገም — ዙሩን አሸንፈዋል!' : 'Opponent did not choose — you win this round!')
            : mappedNoChoice === 'you'
            ? (isAm ? 'በሰዓቱ አልመረጡም — ዙሩን ተሸንፈዋል።' : 'You did not choose in time — round lost.')
            : mappedNoChoice === 'both'
            ? (isAm ? 'ሁለቱም ምርጫ አላደረጉም — ዙሩ ይደገማል።' : 'Neither player chose — replaying round.')
            : getMoveDescription(yourChoice, oppChoice);

          setRoundBanner({
            outcome,
            desc: moveDesc,
          });
          break;
        }

        case 'rps:match_result': {
          const p = msg.payload;
          const isWinner = String(p.winnerId) === String(user?.id);
          clearChooseTimer();

          if (isWinner) {
            triggerWinCelebration();
          }

          setMatch((prev) => {
            if (!prev) return null;
            return {
              ...prev,
              finalResult: {
                winnerId: p.winnerId,
                won: isWinner,
                prizeAmount: p.prizeAmount,
                feeAmount: p.feeAmount,
              },
            };
          });

          setPhase('final');
          setShowFinalSheet(true);
          refreshProfile();
          break;
        }

        case 'rps:match_cancelled': {
          if (phaseRef.current === 'final' || showFinalSheetRef.current) break;
          toast.warning('Match cancelled', msg.payload?.reason || 'The match was cancelled.');
          resetToLobby();
          refreshProfile();
          break;
        }

        case 'rps:error': {
          toast.error('Match error', msg.payload?.message || msg.payload?.code || 'Something went wrong. Please try again.');
          break;
        }

        case 'rps:emoji_received': {
          const incomingEmoji = msg.payload?.emoji;
          if (typeof incomingEmoji === 'string' && incomingEmoji.length > 0) {
            triggerRpsEmoji('opponent', incomingEmoji);
          }
          break;
        }

        case 'friend_invite_result': {
          setInviteResult(msg.payload);
          break;
        }

        case 'friend_invite_declined': {
          const byUsername = msg.payload?.byUsername;
          toast.info(
            'Challenge declined',
            `${byUsername || 'Your friend'} declined the match challenge.`
          );
          setInviteResult((prev: any) => ({
            ...prev,
            declined: true,
            declinedByUsername: byUsername,
          }));
          break;
        }
      }
    });

    return () => unsubscribe();
  }, [onMessage, user?.id]);

  // ── Choose Phase Timer ────────────────────────────────────────────────────
  const startChooseTimer = (seconds: number) => {
    clearChooseTimer();
    let remaining = seconds;
    setSecondsRemaining(remaining);

    chooseTimerRef.current = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearChooseTimer();
        setSecondsRemaining(0);
        return;
      }
      if (remaining <= 3) {
        playTickSound();
      }
      setSecondsRemaining(remaining);
    }, 1000);
  };

  const clearChooseTimer = () => {
    if (chooseTimerRef.current) {
      clearInterval(chooseTimerRef.current);
      chooseTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearChooseTimer();
  }, []);

  // ── Countdown Tick ────────────────────────────────────────────────────────
  useEffect(() => {
    if (phase === 'countdown' && countdownNum > 1) {
      const timer = setTimeout(() => {
        playTickSound();
        setCountdownNum((prev) => Math.max(1, prev - 1));
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [phase, countdownNum]);

  // ── 3-2-1 Strike Beat Counter during Reveal Shake (3000ms) ────────────────
  useEffect(() => {
    if (phase !== 'reveal') {
      setShakeTick(null);
      return;
    }
    setShakeTick(null);
    const t1 = setTimeout(() => { setShakeTick(3); playRpsBeatSound(3); }, 430);
    const t2 = setTimeout(() => { setShakeTick(2); playRpsBeatSound(2); }, 1380);
    const t3 = setTimeout(() => { setShakeTick(1); playRpsBeatSound(1); }, 2280);
    const t4 = setTimeout(() => setShakeTick(null), 2950);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, [phase]);

  // ── Actions ───────────────────────────────────────────────────────────────
  const handleFindMatch = async (overrideStake?: number) => {
    const stakeToCheck = typeof overrideStake === 'number' ? overrideStake : selectedTier;
    const totalBalance = (user?.available_balance || 0) + (user?.bonus_balance || 0);
    if (totalBalance < stakeToCheck) {
      toast.warning(
        'Insufficient balance',
        `You need at least ${stakeToCheck} ETB to join. Available: ${totalBalance} ETB.`
      );
      return;
    }

    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }

    setPhase('searching');
    const connected = await ensureConnected(token || undefined);
    if (!connected) {
      setPhase('idle');
      toast.error('Connection failed', 'Could not connect to game server.');
      return;
    }
    const resp = await emitAck('rps:find_match', { stakeAmount: stakeToCheck, token });
    if (!resp?.ok) {
      setPhase('idle');
      const code = resp?.error || '';
      const msg = code === 'INSUFFICIENT_BALANCE'
        ? `You need at least ${stakeToCheck} ETB to join.`
        : code === 'ALREADY_IN_GAME'
        ? 'Finish your active game first.'
        : (resp?.message || code || 'Could not start matchmaking.');
      toast.error('Matchmaking failed', msg);
    }
  };

  const handleCancelSearch = () => {
    send('rps:cancel_search');
    resetToLobby();
  };

  const handleSendInvite = (targetUsername: string, betAmount: number) => {
    send('friend_invite', { token, targetUsername, betAmount, gameType: 'rps' });
  };

  const handleLockChoice = (choiceToLock?: Choice) => {
    const choice = choiceToLock || selectedChoice;
    if (!match?.roomId || !choice || isLocked) return;
    try { playTickSound(); } catch {}
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    setSelectedChoice(choice);
    setIsLocked(true);
    send('rps:lock_choice', {
      roomId: match.roomId,
      choice,
      token,
    });
  };

  const confirmForfeitAndLeave = () => {
    setShowLeaveConfirm(false);
    if (match?.roomId) {
      send('rps:leave', { roomId: match.roomId });
    }
    resetToLobby();
    safeGoBack();
  };

  const handleLeaveGame = () => {
    if (phase !== 'idle' && phase !== 'searching' && phase !== 'final') {
      setShowLeaveConfirm(true);
    } else {
      if (phase === 'searching') {
        send('rps:cancel_search');
      }
      resetToLobby();
      safeGoBack();
    }
  };

  const resetToLobby = () => {
    clearChooseTimer();
    setPhase('idle');
    setMatch(null);
    setSelectedChoice(null);
    setIsLocked(false);
    setOpponentLocked(false);
    setRoundBanner(null);
    setShowFinalSheet(false);
    setShowLeaveConfirm(false);
    setYouReaction(null);
    setOpponentReaction(null);
    voiceService.leaveChannel().catch(() => {});
  };

  // ── Poses for Hand Figures (kept fist until simultaneous reveal) ──────────
  const getPlayerPose = (): Pose => {
    if ((phase === 'roundResult' || phase === 'final') && match?.lastRound) {
      return match.lastRound.choiceYou;
    }
    return 'fist';
  };

  const getOpponentPose = (): Pose => {
    if ((phase === 'roundResult' || phase === 'final') && match?.lastRound) {
      return match.lastRound.choiceOpponent;
    }
    return 'fist';
  };

  // ── Render: Searching State (Standard XOET Radar Scan View) ───────────────
  if (phase === 'searching') {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bgDeep }}>
        <SearchingView
          onCancel={handleCancelSearch}
          betMin={selectedTier}
          betMax={selectedTier}
          gameType="rps"
        />
      </View>
    );
  }

  // ── Render: Idle / Pre-match State (Clean Popup Modal, No Foreign Lobby) ──
  if (phase === 'idle') {
    const totalBalance = (user?.available_balance || 0) + (user?.bonus_balance || 0);
    const banned = isAccountBanned(user);

    return (
      <SafeAreaView style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <RpsBetSelectModal
          visible={true}
          onClose={() => safeGoBack()}
          onConfirm={(stake: number) => {
            if (banned) {
              toast.error('Account restricted', 'Your account is banned and cannot play games.');
              return;
            }
            setSelectedTier(stake);
            void handleFindMatch(stake);
          }}
          onOpenFriendMatch={(stake?: number) => {
            if (banned) {
              toast.error('Account restricted', 'Your account is banned and cannot play games.');
              return;
            }
            if (typeof stake === 'number') setSelectedTier(stake);
            setFriendModalVisible(true);
          }}
          disabled={banned}
          userBalance={totalBalance}
          language={language || "en"}
          defaultAmount={selectedTier}
        />
        <FriendMatchModal
          visible={friendModalVisible}
          onClose={() => { setFriendModalVisible(false); setInviteResult(null); }}
          onSendInvite={handleSendInvite}
          inviteResult={inviteResult}
          gameType="rps"
        />
      </SafeAreaView>
    );
  }

  // ── Render: Live Match Stage (Unified rock-paper-scissors-ui-design) ───────
  const { fee, prize } = calculatePrize(match?.stakeAmount || selectedTier);

  const StageRoot = Platform.OS === 'web' ? View : SafeAreaView;

  return (
    <StageRoot style={styles.container}>
      <DesktopRpsArena
        youAre={((match?.youAre || params.youAre) === 'p2' ? 'p2' : 'p1')}
        phase={phase}
        countdownNum={countdownNum}
        shakeTick={shakeTick}
        round={match?.currentRound || 1}
        bestOf={match?.bestOf || 3}
        potAmount={calculatePrize(match?.stakeAmount || selectedTier).pot}
        scoreYou={match?.scoreYou || 0}
        scoreOpponent={match?.scoreOpponent || 0}
        winsNeeded={match?.winsNeeded || 2}
        youName={user?.display_name || user?.username || 'You'}
        opponentName={match?.opponentUsername || 'Opponent'}
        selectedChoice={selectedChoice}
        selectionPulse={selectionPulse}
        isLocked={isLocked}
        opponentLocked={opponentLocked}
        secondsRemaining={secondsRemaining}
        totalSeconds={10}
        opponentPose={getOpponentPose()}
        playerPose={getPlayerPose()}
        roundOutcome={match?.lastRound?.outcome}
        roundMoveDesc={roundBanner?.desc}
        onSelectChoice={(choice) => {
          setSelectedChoice(choice);
          setSelectionPulse((v) => v + 1);
        }}
        onLockChoice={(choice) => handleLockChoice(choice)}
        onLeaveGame={handleLeaveGame}
        language={language || 'en'}
        noChoiceSide={noChoiceSide}
        onOpenGuide={() => setShowGuide(true)}
        emojis={RPS_EMOJIS}
        onSendEmoji={handleSendEmoji}
        youReaction={youReaction}
        opponentReaction={opponentReaction}
        micMuted={micMuted}
        speakerMuted={speakerMuted}
        isSpeaking={isSpeaking}
        opponentSpeaking={opponentSpeaking}
        voiceConnected={voiceConnected}
        onToggleMic={handleToggleMic}
        onToggleSpeaker={handleToggleSpeaker}
      />

      {/* Forfeit Confirmation Modal */}
      <RpsLeaveConfirmModal
        visible={showLeaveConfirm}
        stakeAmount={match?.stakeAmount || selectedTier}
        onStay={() => setShowLeaveConfirm(false)}
        onForfeit={confirmForfeitAndLeave}
      />

      {/* Final Payout Sheet */}
      <MatchFinalSheet
        visible={showFinalSheet}
        won={match?.finalResult?.won ?? false}
        scoreYou={match?.scoreYou || 0}
        scoreOpponent={match?.scoreOpponent || 0}
        stakeAmount={match?.stakeAmount || selectedTier}
        prizeAmount={match?.finalResult?.prizeAmount || prize}
        feeAmount={match?.finalResult?.feeAmount || fee}
        onPlayAgain={() => {
          const stakeToPlay = match?.stakeAmount || selectedTier;
          setSelectedTier(stakeToPlay);
          resetToLobby();
          handleFindMatch(stakeToPlay);
        }}
        onExit={() => {
          setShowFinalSheet(false);
          resetToLobby();
          router.replace('/(authed)/home/gameplay' as any);
        }}
      />

      <GameHowToPlayModal
        visible={showGuide}
        game="rps"
        language={language || 'en'}
        onClose={() => setShowGuide(false)}
      />
    </StageRoot>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    backgroundColor: '#08070f',
    ...(Platform.OS === 'web' ? ({ height: '100dvh', minHeight: '100dvh' } as any) : {}),
  },
});
