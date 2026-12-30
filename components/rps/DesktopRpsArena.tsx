// components/rps/DesktopRpsArena.tsx
// Unified Phone + PC RPS Stage matching rock-paper-scissors-ui-design
import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  useWindowDimensions,
  Animated,
  Easing,
  Platform,
  AccessibilityInfo,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, G, Path, Use } from 'react-native-svg';
import { Choice, Phase, Pose, RoundOutcome } from '../../lib/rps/rpsTypes';
import { capitalize } from '../../lib/rps/rpsEngine';
import { rpsPalette, getInitials } from './rpsDesignTokens';
import { HandFigure } from './HandFigure';
import { ScoreBar, TimerBar } from './Bars';
import { ChoiceRow, LockInButton, MatchMeta, PlayerIdentity } from './ChoiceRow';
import {
  ReadyCountdownOverlay,
  RoundResultBanner,
  StrikeCountNumber,
} from './RPSOverlays';
import EmojiBar, { FloatingEmojiReaction } from '../game/EmojiBar';

interface RpsBattleStageProps {
  youAre?: 'p1' | 'p2';
  phase: Phase;
  countdownNum: number;
  shakeTick: number | null;
  round: number;
  bestOf: number;
  potAmount: number;
  scoreYou: number;
  scoreOpponent: number;
  winsNeeded: number;
  youName: string;
  opponentName: string;
  selectedChoice: Choice | null;
  selectionPulse: number;
  isLocked: boolean;
  opponentLocked: boolean;
  secondsRemaining: number;
  totalSeconds?: number;
  opponentPose: Pose;
  playerPose: Pose;
  roundOutcome?: RoundOutcome | null;
  roundMoveDesc?: string;
  onSelectChoice: (choice: Choice) => void;
  onLockChoice: (choice?: Choice) => void;
  onLeaveGame: () => void;
  language?: string;
  noChoiceSide?: 'you' | 'opponent' | 'both' | null;
  onOpenGuide?: () => void;
  emojis?: readonly string[];
  onSendEmoji?: (emoji: string) => void;
  youReaction?: { key: number; emoji: string } | null;
  opponentReaction?: { key: number; emoji: string } | null;
  micMuted?: boolean;
  speakerMuted?: boolean;
  isSpeaking?: boolean;
  opponentSpeaking?: boolean;
  voiceConnected?: boolean;
  onToggleMic?: () => void;
  onToggleSpeaker?: () => void;
}

const CourtArcs: React.FC<{ size: number; visible: boolean; playerIsRed: boolean }> = ({
  size,
  visible,
  playerIsRed,
}) => (
  <View
    pointerEvents="none"
    style={{
      position: 'absolute',
      width: size,
      height: size,
      opacity: visible ? 1 : 0,
      ...(Platform.OS === 'web' ? ({ transition: 'opacity 260ms ease' } as any) : null),
    }}
  >
    <Svg width={size} height={size} viewBox="0 0 600 600" fill="none">
      <Defs>
        <G id="rpsHalfCourt">
          <Path d="M3 300a297 297 0 0 1 594 0" strokeWidth={1.6} opacity={0.30} />
          <Path d="M17 300a283 283 0 0 1 566 0" strokeWidth={7} strokeDasharray="1.6 13.22" opacity={0.36} />
          <Path d="M32 300a268 268 0 0 1 536 0" strokeWidth={1.3} opacity={0.22} />
          <Path d="M45 148a297 297 0 0 1 33-45m444 0a297 297 0 0 1 33 45" strokeWidth={5} opacity={0.82} />
        </G>
      </Defs>
      <Use href="#rpsHalfCourt" stroke={playerIsRed ? '#24caff' : '#ff3851'} />
      <Use href="#rpsHalfCourt" stroke={playerIsRed ? '#ff3851' : '#24caff'} transform="rotate(180 300 300)" />
    </Svg>
  </View>
);

const VersusEmblem: React.FC<{ width: number }> = ({ width }) => {
  const height = Math.round(width * (82 / 152));
  return (
    <View
      pointerEvents="none"
      style={Platform.OS === 'web' ? ({ filter: 'drop-shadow(0 4px 12px rgba(4, 7, 20, 0.6))' } as any) : null}
    >
      <Svg width={width} height={height} viewBox="0 0 152 82">
        <Defs>
          <Path id="rpsVsV" d="M11 11h21l4 40 23-40h22L43 71H19Z" />
          <Path id="rpsVsS" d="M66 56h39l4-8H81l-8-9 10-20 13-8h47l-8 15H99l-4 8h29l8 9-10 19-14 9H58Z" />
        </Defs>
        <Use href="#rpsVsV" x={-4} y={3} fill="#24caff" />
        <Use href="#rpsVsS" x={3} y={3} fill="#ff3851" />
        <Use href="#rpsVsV" fill="#FFFFFF" />
        <Use href="#rpsVsS" fill="#FFFFFF" />
      </Svg>
    </View>
  );
};

const ClashBurst: React.FC<{
  active: boolean;
  outcome?: RoundOutcome | null;
  reducedMotion: boolean;
}> = ({ active, outcome, reducedMotion }) => {
  const burstAnim = useRef(new Animated.Value(0)).current;
  const useNative = Platform.OS !== 'web';

  useEffect(() => {
    if (!active || reducedMotion) {
      burstAnim.setValue(0);
      return;
    }
    burstAnim.setValue(0);
    const anim = Animated.timing(burstAnim, {
      toValue: 1,
      duration: 460,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: useNative,
    });
    anim.start();
    return () => anim.stop();
  }, [active, outcome, reducedMotion, useNative, burstAnim]);

  if (!active || reducedMotion) return null;

  const ringColor =
    outcome === 'win'
      ? rpsPalette.cyan
      : outcome === 'lose'
      ? rpsPalette.crimson
      : rpsPalette.offwhite;

  const ringScale = burstAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.35, 2.3],
  });
  const ringOpacity = burstAnim.interpolate({
    inputRange: [0, 0.2, 1],
    outputRange: [0, 0.72, 0],
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.clashBurstRing,
        {
          borderColor: ringColor,
          opacity: ringOpacity,
          transform: [{ scale: ringScale }],
        },
      ]}
    />
  );
};

export const DesktopRpsArena: React.FC<RpsBattleStageProps> = ({
  youAre = 'p1',
  phase,
  countdownNum,
  shakeTick,
  round,
  bestOf,
  potAmount,
  scoreYou,
  scoreOpponent,
  winsNeeded,
  youName,
  opponentName,
  selectedChoice,
  selectionPulse,
  isLocked,
  opponentLocked,
  secondsRemaining,
  totalSeconds = 10,
  opponentPose,
  playerPose,
  roundOutcome,
  roundMoveDesc,
  onSelectChoice,
  onLockChoice,
  onLeaveGame,
  language = 'en',
  noChoiceSide = null,
  onOpenGuide,
  emojis = [],
  onSendEmoji,
  youReaction,
  opponentReaction,
  micMuted = true,
  speakerMuted = false,
  isSpeaking = false,
  opponentSpeaking = false,
  voiceConnected = false,
  onToggleMic,
  onToggleSpeaker,
}) => {
  const { width, height } = useWindowDimensions();
  const isDesktop = width >= 900;
  const isCompactH = height < 700;

  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((val) => { if (active) setReducedMotion(Boolean(val)); })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (val) => {
      setReducedMotion(Boolean(val));
    });
    return () => {
      active = false;
      sub?.remove?.();
    };
  }, []);

  // Size hands cleanly so BOTH hands frame VS with maximum vertical space (compact corner HUD on mobile)
  const reservedCenterH = isDesktop ? 225 : 170;
  const maxHandHBySpace = Math.max(140, Math.round((height - reservedCenterH) * 0.62));
  const sideTopSafe = isDesktop ? (isCompactH ? 76 : 92) : 68;
  const sideBottomSafe = isDesktop
    ? isCompactH
      ? 156
      : 184
    : phase === 'countdown'
    ? 86
    : isCompactH
    ? 136
    : 152;
  const middleSafeH = Math.max(180, height - sideTopSafe - sideBottomSafe);

  const arenaMidY = isDesktop
    ? Math.round(height / 2)
    : Math.round(sideTopSafe + middleSafeH / 2);

  const rawHandH = isDesktop
    ? Math.min(maxHandHBySpace, height * 0.48, 400)
    : Math.min(244, Math.max(168, Math.round(middleSafeH * 0.45)));
  const handHeight = Math.round(rawHandH);
  const handWidth = Math.round(handHeight * (432 / 600));
  const edgeInset = isDesktop ? Math.round(handHeight * 0.22) : 14;
  const courtSize = Math.round(
    Math.min(width * (isDesktop ? 0.66 : 0.84), isDesktop ? height * 0.72 : middleSafeH * 0.88, 560)
  );
  const vsWidth = Math.round(
    isDesktop ? Math.min(134, Math.max(94, width * 0.11)) : Math.min(86, Math.max(60, width * 0.20))
  );
  const vsHalfGap = isDesktop ? Math.round(vsWidth * 0.34 + 16) : Math.round(vsWidth * 0.28 + 12);

  // Anchor top & bottom knuckles symmetrically above/below VS so they NEVER overlap VS or EmojiBar
  const topHudShift = isDesktop
    ? 0
    : Math.round((arenaMidY - vsHalfGap) - (-edgeInset + handHeight));
  const bottomHudShift = isDesktop
    ? 0
    : Math.round((height - (-edgeInset + handHeight)) - (arenaMidY + vsHalfGap));

  const centerFreeGap = Math.max(120, height - 2 * (handHeight - edgeInset));
  const desktopPlayShift = Math.round(Math.max(14, Math.min(76, centerFreeGap * 0.20)));
  const desktopResultShift = Math.round(Math.max(4, Math.min(44, centerFreeGap * 0.08)));

  const topPlayShift = isDesktop ? desktopPlayShift : topHudShift + 18;
  const bottomPlayShift = isDesktop ? desktopPlayShift : bottomHudShift + 18;
  const topResultShift = isDesktop ? desktopResultShift : topHudShift + 12;
  const bottomResultShift = isDesktop ? desktopResultShift : bottomHudShift + 12;
  const finalLift = Math.round(
    isDesktop
      ? Math.max(70, Math.min(130, height * 0.15))
      : isCompactH
      ? 185
      : Math.max(195, Math.min(220, height * 0.26))
  );

  const bothLocked = isLocked && opponentLocked;
  const mode: 'hud' | 'play' | 'result' =
    (phase === 'locked' && bothLocked) || phase === 'reveal'
      ? 'play'
      : phase === 'roundResult' || phase === 'final'
      ? 'result'
      : 'hud';

  const hudVisible = mode === 'hud' && phase !== 'final';
  const scoreVisible = mode !== 'play';

  // Consistent Red vs Blue sides across BOTH phones: P1 is ALWAYS Red/Rose, P2 is ALWAYS Blue/Cyan
  const playerIsRed = youAre !== 'p2';
  const oppIsBlue = playerIsRed;
  const topBg = playerIsRed ? '#0a192e' : '#240e16';
  const bottomBg = playerIsRed ? '#240e16' : '#0a192e';
  const topScrimMid = playerIsRed ? 'rgba(10, 25, 46, 0.90)' : 'rgba(36, 14, 22, 0.90)';
  const bottomScrimMid = playerIsRed ? 'rgba(36, 14, 22, 0.90)' : 'rgba(10, 25, 46, 0.90)';
  const topGlowColor = playerIsRed ? 'rgba(36, 202, 255, 0.14)' : 'rgba(255, 56, 81, 0.14)';
  const bottomGlowColor = playerIsRed ? 'rgba(255, 56, 81, 0.14)' : 'rgba(36, 202, 255, 0.14)';
  const youAccent = playerIsRed ? '#ff3851' : '#24caff';
  const oppAccent = playerIsRed ? '#24caff' : '#ff3851';

  // Scale mobile hands UP big and full-screen during shake & reveal (play / result)
  const fullScreenAction = !isDesktop && mode !== 'hud';
  const activeHandH = fullScreenAction ? Math.round(Math.min(height * 0.44, 340)) : handHeight;
  const activeHandW = Math.round(activeHandH * (432 / 600));
  const activeEdgeInset = fullScreenAction ? Math.round(activeHandH * 0.08) : edgeInset;
  const mobileActionShift = Math.round((height / 2 - 44) - (-activeEdgeInset + activeHandH));
  const effectiveTopPlayShift = isDesktop ? topPlayShift : mobileActionShift;
  const effectiveBottomPlayShift = isDesktop ? bottomPlayShift : mobileActionShift;
  const effectiveTopResultShift = isDesktop ? topResultShift : Math.round(mobileActionShift - 6);
  const effectiveBottomResultShift = isDesktop ? bottomResultShift : Math.round(mobileActionShift - 6);
  const splitY = isDesktop || fullScreenAction ? Math.round(height / 2) : arenaMidY;

  const oppStatusText =
    phase === 'countdown'
      ? 'Ready'
      : phase === 'choose' || phase === 'locked'
      ? opponentLocked
        ? 'Locked in'
        : 'Choosing...'
      : undefined;

  const youStatusText =
    phase === 'choose'
      ? selectedChoice
        ? `${capitalize(selectedChoice)} selected`
        : 'Make your move'
      : phase === 'locked'
      ? 'Locked in'
      : undefined;

  return (
    <View style={[styles.root, { backgroundColor: bottomBg }]}>
      {/* Two-Tone Split Half-Court Arena (P1 Red/Rose vs P2 Blue/Cyan across BOTH phones) */}
      <View
        style={[
          styles.topHalfBg,
          { backgroundColor: topBg, bottom: undefined, height: splitY },
        ]}
        pointerEvents="none"
      />
      <View
        style={[
          styles.bottomHalfBg,
          { backgroundColor: bottomBg, top: splitY },
        ]}
        pointerEvents="none"
      />
      <LinearGradient
        colors={[topGlowColor, 'transparent']}
        style={styles.topGlow}
        pointerEvents="none"
      />
      <LinearGradient
        colors={['transparent', bottomGlowColor]}
        style={styles.bottomGlow}
        pointerEvents="none"
      />

      {/* Full-bleed stage */}
      <View style={styles.frame}>
        {/* Half-Court Arcs & Midline (fades cleanly during throw/shake) */}
        <View
          style={[
            styles.courtLayer,
            !isDesktop && !fullScreenAction && { top: sideTopSafe, bottom: sideBottomSafe },
          ]}
          pointerEvents="none"
        >
          <CourtArcs size={courtSize} visible={mode !== 'play'} playerIsRed={playerIsRed} />
          <View
            style={[
              styles.midlineRow,
              {
                width: Math.round(Math.min(width * 0.78, courtSize * 1.15)),
                opacity: mode !== 'play' ? 1 : 0,
              },
            ]}
          >
            <View style={styles.midlineDash} />
            <View style={{ width: vsWidth + 32 }} />
            <View style={styles.midlineDash} />
          </View>
        </View>

        {/* Quiet Exit / Leave match button (>=44px touch target) */}
        <TouchableOpacity
          onPress={onLeaveGame}
          style={[
            styles.backBtn,
            isDesktop ? { top: isCompactH ? 16 : 24, left: 24 } : { top: 14, left: 14 },
          ]}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Leave match"
        >
          <Feather name="arrow-left" size={18} color={rpsPalette.offwhite} />
        </TouchableOpacity>

        {onOpenGuide && (
          <TouchableOpacity
            onPress={onOpenGuide}
            style={[
              styles.backBtn,
              isDesktop ? { top: isCompactH ? 16 : 24, left: 76 } : { top: 14, left: 66 },
            ]}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="How to play"
          >
            <Feather name="help-circle" size={17} color={rpsPalette.offwhite} />
          </TouchableOpacity>
        )}

        {/* Hand Stage (always ABOVE court arcs zIndex:1, BELOW center VS zIndex:22 & HUD zIndex:30) */}
        <View style={[StyleSheet.absoluteFillObject, { zIndex: 4 }]} pointerEvents="none">
          <HandFigure
            side="top"
            isBlue={oppIsBlue}
            pose={opponentPose}
            phase={noChoiceSide === 'opponent' || noChoiceSide === 'both' ? 'choose' : phase}
            locked={opponentLocked}
            bothLocked={bothLocked && !noChoiceSide}
            outcome={roundOutcome}
            handWidth={activeHandW}
            handHeight={activeHandH}
            edgeInset={activeEdgeInset}
            mode={mode}
            hudShift={topHudShift}
            playShift={effectiveTopPlayShift}
            resultShift={effectiveTopResultShift}
            finalLift={finalLift}
          />
          <HandFigure
            side="bottom"
            isBlue={!playerIsRed}
            pose={playerPose}
            phase={noChoiceSide === 'you' || noChoiceSide === 'both' ? 'choose' : phase}
            locked={isLocked}
            bothLocked={bothLocked && !noChoiceSide}
            outcome={roundOutcome}
            handWidth={activeHandW}
            handHeight={activeHandH}
            edgeInset={activeEdgeInset}
            selectionPulse={selectionPulse}
            mode={mode}
            hudShift={bottomHudShift}
            playShift={effectiveBottomPlayShift}
            resultShift={effectiveBottomResultShift}
            finalLift={finalLift}
          />
        </View>

        {/* Edge Fades behind arms matching split half-court colors */}
        <LinearGradient
          colors={[topBg, 'transparent']}
          style={styles.edgeFadeTop}
          pointerEvents="none"
        />
        <LinearGradient
          colors={['transparent', bottomBg]}
          style={styles.edgeFadeBottom}
          pointerEvents="none"
        />

        {/* Mobile HUD Scrims (guarantee 100% readable header & bottom controls above hand sleeves) */}
        {hudVisible && !isDesktop && (
          <>
            <LinearGradient
              colors={[topBg, topScrimMid, 'transparent']}
              locations={[0, 0.72, 1]}
              style={styles.mobileTopScrim}
              pointerEvents="none"
            />
            <LinearGradient
              colors={['transparent', bottomScrimMid, bottomBg]}
              locations={[0, 0.24, 1]}
              style={[
                styles.mobileBottomScrim,
                { height: phase === 'countdown' ? 92 : isCompactH ? 148 : 164 },
              ]}
              pointerEvents="none"
            />
          </>
        )}

        {/* Mobile Top-Left Opponent Avatar Badge (right next to Back button) */}
        {hudVisible && !isDesktop && (
          <View
            style={[
              styles.mobileCornerAvatar,
              { top: 18, left: 64, backgroundColor: oppAccent },
            ]}
            accessibilityLabel={`${opponentName}${opponentLocked ? ' locked in' : ''}`}
          >
            <Text style={styles.mobileCornerAvatarText}>{getInitials(opponentName)}</Text>
            {opponentLocked && (
              <View style={styles.mobileAvatarLockedDot} />
            )}
          </View>
        )}

        {/* Mobile Top-Right Speaker Button only (Mic moved to bottom-right corner) */}
        {hudVisible && !isDesktop && onToggleSpeaker && (
          <View style={styles.mobileVoiceCluster}>
            <TouchableOpacity
              onPress={onToggleSpeaker}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel={speakerMuted ? 'Unmute opponent audio' : 'Mute opponent audio'}
              style={[
                styles.voiceBtn,
                speakerMuted && styles.voiceBtnMutedRemote,
              ]}
            >
              <Feather
                name={speakerMuted ? 'volume-x' : 'volume-2'}
                size={16}
                color={speakerMuted ? '#fda4af' : rpsPalette.offwhite}
              />
            </TouchableOpacity>
          </View>
        )}

        {/* Mobile Right-Side Vertical Emoji Bar (above bottom-right Mic button) */}
        {hudVisible && !isDesktop && onSendEmoji && emojis.length > 0 && (
          <View style={[styles.mobileVerticalEmojiWrap, { bottom: phase === 'countdown' ? 76 : 68 }]}>
            <EmojiBar
              emojis={emojis}
              onSend={onSendEmoji}
              compact
              vertical
              renderMode="text"
              cooldownMs={1200}
              accentColor={youAccent}
            />
          </View>
        )}

        {/* Opponent Floating Emoji Reaction */}
        <FloatingEmojiReaction
          reaction={opponentReaction || null}
          senderLabel={opponentName}
          side="opponent"
          accentColor={rpsPalette.cyan}
          style={
            isDesktop
              ? { top: 88, left: 32 }
              : { top: isCompactH ? 174 : 202, alignSelf: 'center' }
          }
        />

        {/* Your Floating Emoji Reaction */}
        <FloatingEmojiReaction
          reaction={youReaction || null}
          senderLabel="You"
          side="you"
          accentColor={rpsPalette.cyan}
          style={
            isDesktop
              ? { bottom: 138, left: 32 }
              : { bottom: phase === 'countdown' ? 148 : isCompactH ? 344 : 374, alignSelf: 'center' }
          }
        />

        {/* Top HUD Header: MatchMeta + Opponent PlayerIdentity */}
        {hudVisible && (
          <View
            style={[
              styles.hudHeader,
              isDesktop && styles.hudHeaderDesktop,
            ]}
          >
            {isDesktop ? (
              <>
                <View style={{ paddingLeft: 56 }}>
                  <PlayerIdentity
                    side="opponent"
                    isBlue={oppIsBlue}
                    name={opponentName}
                    statusText={
                      opponentSpeaking
                        ? `${oppStatusText} · Speaking`
                        : oppStatusText
                    }
                    tone={opponentLocked ? 'accent' : 'default'}
                    isDesktop
                  />
                </View>
                <View style={styles.desktopHeaderRight}>
                  {onToggleMic && onToggleSpeaker && (
                    <View style={styles.desktopVoicePill}>
                      <View
                        style={[
                          styles.voiceDot,
                          (isSpeaking || opponentSpeaking)
                            ? styles.voiceDotSpeaking
                            : voiceConnected
                            ? styles.voiceDotConnected
                            : styles.voiceDotIdle,
                        ]}
                      />
                      <TouchableOpacity
                        onPress={onToggleMic}
                        activeOpacity={0.75}
                        hitSlop={4}
                        accessibilityRole="button"
                        accessibilityLabel={micMuted ? 'Unmute microphone' : 'Mute microphone'}
                        style={[
                          styles.voiceBtnDesktop,
                          !micMuted && styles.voiceBtnLive,
                        ]}
                      >
                        <Feather
                          name={micMuted ? 'mic-off' : 'mic'}
                          size={14}
                          color={!micMuted ? '#4ade80' : rpsPalette.offwhite}
                        />
                        <Text
                          style={[
                            styles.voiceBtnLabel,
                            !micMuted && { color: '#4ade80' },
                          ]}
                        >
                          {micMuted ? 'Mic off' : 'Mic live'}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={onToggleSpeaker}
                        activeOpacity={0.75}
                        hitSlop={4}
                        accessibilityRole="button"
                        accessibilityLabel={speakerMuted ? 'Unmute opponent audio' : 'Mute opponent audio'}
                        style={[
                          styles.voiceBtnDesktopIcon,
                          speakerMuted && styles.voiceBtnMutedRemote,
                        ]}
                      >
                        <Feather
                          name={speakerMuted ? 'volume-x' : 'volume-2'}
                          size={14}
                          color={speakerMuted ? '#fda4af' : rpsPalette.offwhite}
                        />
                      </TouchableOpacity>
                    </View>
                  )}
                  <MatchMeta round={round} bestOf={bestOf} potAmount={potAmount} align="right" />
                </View>
              </>
            ) : (
              <View style={{ paddingHorizontal: 104, alignItems: 'center', marginTop: 4 }}>
                <MatchMeta round={round} bestOf={bestOf} potAmount={potAmount} align="center" />
              </View>
            )}
          </View>
        )}

        {/* Left Vertical TimerBar */}
        {hudVisible && (phase === 'choose' || phase === 'locked') && (
          <View
            style={[
              styles.timerLayer,
              {
                top: sideTopSafe,
                bottom: sideBottomSafe,
                left: isDesktop ? 32 : 12,
                justifyContent: 'center',
              },
            ]}
            pointerEvents="none"
          >
            <TimerBar
              secondsRemaining={secondsRemaining}
              totalSeconds={totalSeconds}
              availableHeight={middleSafeH}
            />
          </View>
        )}

        {/* Right Vertical ScoreBar (shifted up on mobile to leave space for vertical EmojiBar) */}
        {scoreVisible && (
          <View
            style={[
              styles.scoreLayer,
              {
                top: sideTopSafe,
                bottom: isDesktop ? sideBottomSafe : (hudVisible ? Math.round(height * 0.40) : sideBottomSafe),
                right: isDesktop ? 32 : 12,
                justifyContent: 'center',
              },
            ]}
            pointerEvents="none"
          >
            <ScoreBar
              scoreYou={scoreYou}
              scoreOpponent={scoreOpponent}
              winsNeeded={winsNeeded}
              youName={youName}
              opponentName={opponentName}
              availableHeight={isDesktop ? middleSafeH : Math.max(120, Math.round(height * 0.42 - sideTopSafe))}
              playerIsRed={playerIsRed}
            />
          </View>
        )}

        {/* Center Stage: Countdown / Shake 3-2-1 / Clash Burst / Round Result */}
        <View
          style={[
            styles.centerStage,
            !isDesktop && !fullScreenAction && { top: sideTopSafe, bottom: sideBottomSafe },
          ]}
          pointerEvents="none"
        >
          <ClashBurst
            active={phase === 'roundResult'}
            outcome={roundOutcome}
            reducedMotion={reducedMotion}
          />
          {phase === 'countdown' && countdownNum > 0 && (
            <ReadyCountdownOverlay count={countdownNum} bestOf={bestOf} />
          )}
          {(phase === 'idle' || phase === 'choose' || (phase === 'locked' && !bothLocked)) && (
            <VersusEmblem width={vsWidth} />
          )}
          {phase === 'reveal' && shakeTick !== null && (
            <StrikeCountNumber value={shakeTick} handWidth={handWidth} />
          )}
          {phase === 'reveal' && shakeTick === null && (
            <Text style={[styles.revealWord, isDesktop && { fontSize: 40 }]}>Reveal</Text>
          )}
          {phase === 'roundResult' && roundOutcome && (
            <RoundResultBanner
              outcome={roundOutcome}
              moveDescription={roundMoveDesc || ''}
            />
          )}
        </View>

        {/* Bottom HUD: PlayerIdentity + Interactive EmojiBar + ChoiceRow + LockInButton */}
        {hudVisible && (
          <View style={[styles.hudBottom, isDesktop && styles.hudBottomDesktop]}>
            {isDesktop ? (
              <View style={styles.hudBottomInnerDesktop}>
                <View style={styles.desktopLeftBottomStack}>
                  {onSendEmoji && emojis.length > 0 && (
                    <EmojiBar
                      emojis={emojis}
                      onSend={onSendEmoji}
                      compact
                      renderMode="text"
                      cooldownMs={1200}
                      accentColor={youAccent}
                    />
                  )}
                  <PlayerIdentity
                    side="you"
                    isBlue={!playerIsRed}
                    name={youName}
                    statusText={isSpeaking ? `${youStatusText} · Speaking` : youStatusText}
                    tone={isLocked ? 'accent' : 'default'}
                    isDesktop
                  />
                </View>
                <View style={styles.hudActionsDesktop}>
                  {phase !== 'countdown' && (
                    <ChoiceRow
                      selected={selectedChoice}
                      locked={isLocked}
                      disabled={phase !== 'choose'}
                      language={language}
                      onSelect={onSelectChoice}
                      onConfirmLock={(c) => onLockChoice(c)}
                    />
                  )}
                </View>
              </View>
            ) : (
              <View style={styles.hudBottomInnerMobile}>
                {phase !== 'countdown' && (
                  <ChoiceRow
                    selected={selectedChoice}
                    locked={isLocked}
                    disabled={phase !== 'choose'}
                    language={language}
                    onSelect={onSelectChoice}
                    onConfirmLock={(c) => onLockChoice(c)}
                  />
                )}
                {/* Bottom Corner Row: Your Avatar (left) | Lock In (center) | Mic (right) */}
                <View style={styles.mobileBottomCornerRow}>
                  <View
                    style={[
                      styles.mobileCornerAvatarBottom,
                      { backgroundColor: youAccent },
                    ]}
                    accessibilityLabel={`You, ${youName}${isLocked ? ' locked in' : ''}`}
                  >
                    <Text style={styles.mobileCornerAvatarText}>{getInitials(youName)}</Text>
                    {isSpeaking && <View style={styles.mobileAvatarSpeakingRing} />}
                  </View>

                  <View style={{ flex: 1, alignItems: 'center', paddingHorizontal: 8 }}>
                    {phase !== 'countdown' && (
                      <LockInButton
                        phase={phase}
                        selected={selectedChoice}
                        locked={isLocked}
                        onLock={onLockChoice}
                      />
                    )}
                  </View>

                  {onToggleMic ? (
                    <TouchableOpacity
                      onPress={onToggleMic}
                      activeOpacity={0.75}
                      accessibilityRole="button"
                      accessibilityLabel={micMuted ? 'Unmute microphone' : 'Mute microphone'}
                      style={[
                        styles.voiceBtn,
                        !micMuted && styles.voiceBtnLive,
                      ]}
                    >
                      <Feather
                        name={micMuted ? 'mic-off' : 'mic'}
                        size={17}
                        color={!micMuted ? '#4ade80' : rpsPalette.offwhite}
                      />
                    </TouchableOpacity>
                  ) : (
                    <View style={{ width: 44 }} />
                  )}
                </View>
              </View>
            )}
          </View>
        )}
      </View>
    </View>
  );
};

export default DesktopRpsArena;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#240e16',
    alignItems: 'center',
  },
  topHalfBg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: '50%',
    backgroundColor: '#0a192e',
  },
  bottomHalfBg: {
    position: 'absolute',
    top: '50%',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#240e16',
  },
  courtLayer: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  midlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    ...(Platform.OS === 'web' ? ({ transition: 'opacity 260ms ease' } as any) : null),
  },
  midlineDash: {
    flex: 1,
    height: 1,
    backgroundColor: 'rgba(214, 229, 252, 0.18)',
  },
  topGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '42%',
  },
  bottomGlow: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '42%',
  },
  frame: {
    flex: 1,
    width: '100%',
    position: 'relative',
    overflow: 'hidden',
  },
  backBtn: {
    position: 'absolute',
    zIndex: 45,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: rpsPalette.surface2,
    borderWidth: 1,
    borderColor: rpsPalette.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  edgeFadeTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 64,
    zIndex: 8,
  },
  edgeFadeBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 64,
    zIndex: 8,
  },
  mobileTopScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 118,
    zIndex: 25,
  },
  mobileBottomScrim: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 25,
  },
  hudHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 30,
    alignItems: 'center',
    gap: 8,
    paddingTop: 14,
    paddingHorizontal: 16,
  },
  hudHeaderDesktop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingTop: 24,
    paddingHorizontal: 32,
  },
  timerLayer: {
    position: 'absolute',
    zIndex: 20,
  },
  scoreLayer: {
    position: 'absolute',
    zIndex: 20,
  },
  centerStage: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clashBurstRing: {
    position: 'absolute',
    width: 110,
    height: 110,
    borderRadius: 55,
    borderWidth: 2.5,
  },
  revealWord: {
    color: rpsPalette.offwhite,
    fontSize: 32,
    fontWeight: '700',
    fontFamily: 'Space Grotesk, Inter, sans-serif',
  },
  hudBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 30,
    paddingBottom: 10,
    paddingHorizontal: 14,
  },
  hudBottomDesktop: {
    paddingHorizontal: 32,
    paddingBottom: 20,
  },
  hudBottomInnerMobile: {
    alignItems: 'center',
    gap: 6,
    width: '100%',
  },
  mobileBottomCornerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    paddingTop: 2,
  },
  mobileCornerAvatar: {
    position: 'absolute',
    zIndex: 45,
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileCornerAvatarBottom: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileCornerAvatarText: {
    color: rpsPalette.void,
    fontSize: 12,
    fontWeight: '800',
    fontFamily: 'Space Grotesk, Inter, sans-serif',
  },
  mobileAvatarLockedDot: {
    position: 'absolute',
    top: -1,
    right: -1,
    width: 11,
    height: 11,
    borderRadius: 5.5,
    backgroundColor: '#10B981',
    borderWidth: 2,
    borderColor: '#0A0D14',
  },
  mobileAvatarSpeakingRing: {
    position: 'absolute',
    inset: -3,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#4ade80',
  },
  mobileVerticalEmojiWrap: {
    position: 'absolute',
    right: 10,
    zIndex: 35,
  },
  hudBottomInnerDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 24,
  },
  hudActionsDesktop: {
    alignItems: 'flex-start',
    gap: 10,
  },
  desktopLeftBottomStack: {
    alignItems: 'flex-start',
    gap: 10,
  },
  desktopHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  desktopVoicePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: rpsPalette.surface2,
    borderWidth: 1,
    borderColor: rpsPalette.line,
  },
  mobileVoiceCluster: {
    position: 'absolute',
    top: 14,
    right: 14,
    zIndex: 45,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  voiceBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: rpsPalette.surface2,
    borderWidth: 1,
    borderColor: rpsPalette.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceBtnDesktopIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: rpsPalette.surface2,
    borderWidth: 1,
    borderColor: rpsPalette.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceBtnDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: rpsPalette.line,
  },
  voiceBtnLive: {
    backgroundColor: 'rgba(34, 197, 94, 0.16)',
    borderColor: 'rgba(34, 197, 94, 0.55)',
  },
  voiceBtnMutedRemote: {
    backgroundColor: 'rgba(244, 63, 94, 0.16)',
    borderColor: 'rgba(244, 63, 94, 0.45)',
  },
  voiceBtnLabel: {
    color: rpsPalette.offwhite,
    fontSize: 12,
    fontWeight: '700',
  },
  voiceDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  voiceDotSpeaking: {
    backgroundColor: '#4ade80',
  },
  voiceDotConnected: {
    backgroundColor: '#38bdf8',
  },
  voiceDotIdle: {
    backgroundColor: '#64748b',
  },
});
