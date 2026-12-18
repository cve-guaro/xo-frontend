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
import { Choice, Phase, Pose, RoundOutcome } from '../../lib/rps/rpsTypes';
import { capitalize } from '../../lib/rps/rpsEngine';
import { rpsPalette } from './rpsDesignTokens';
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
  onLockChoice: () => void;
  onLeaveGame: () => void;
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

  // Size hands proportionally to available viewport height & HandFigure 220x380 aspect
  const reservedCenterH = isDesktop ? 235 : 265;
  const maxHandHBySpace = Math.max(150, Math.round((height - reservedCenterH) * 0.64));
  const sideTopSafe = isDesktop ? (isCompactH ? 76 : 92) : 108;
  const sideBottomSafe = isDesktop
    ? isCompactH
      ? 168
      : 196
    : phase === 'countdown'
    ? 136
    : isCompactH
    ? 258
    : 286;
  const middleSafeH = Math.max(120, height - sideTopSafe - sideBottomSafe);

  const rawHandH = isDesktop
    ? Math.min(maxHandHBySpace, height * 0.52, 420)
    : isCompactH
    ? 184
    : Math.min(228, Math.max(184, Math.round(middleSafeH * 0.54)));
  const handHeight = Math.round(rawHandH);
  const handWidth = Math.round(handHeight * (220 / 380));
  const edgeInset = isDesktop ? Math.round(handHeight * 0.24) : 20;

  const cuffFromEdge = Math.round(handHeight * 0.41);
  const topHudShift = isDesktop ? 0 : Math.max(0, sideTopSafe + 4 - (-edgeInset + cuffFromEdge));
  const bottomHudShift = isDesktop
    ? 0
    : Math.max(0, sideBottomSafe - 6 - (-edgeInset + cuffFromEdge));

  const centerFreeGap = Math.max(120, height - 2 * (handHeight - edgeInset));
  const desktopPlayShift = Math.round(Math.max(14, Math.min(82, centerFreeGap * 0.22)));
  const desktopResultShift = Math.round(Math.max(4, Math.min(48, centerFreeGap * 0.08)));

  const topPlayShift = isDesktop ? desktopPlayShift : topHudShift + 26;
  const bottomPlayShift = isDesktop ? desktopPlayShift : Math.max(bottomHudShift + 10, isCompactH ? 196 : 216);
  const topResultShift = isDesktop ? desktopResultShift : topHudShift + 20;
  const bottomResultShift = isDesktop ? desktopResultShift : Math.max(bottomHudShift - 14, isCompactH ? 175 : 193);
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
    <View style={styles.root}>
      {/* Ambient top cyan glow (Opponent) + bottom crimson glow (You) */}
      <LinearGradient
        colors={['rgba(0, 229, 255, 0.10)', 'transparent']}
        style={styles.topGlow}
        pointerEvents="none"
      />
      <LinearGradient
        colors={['transparent', 'rgba(255, 45, 77, 0.10)']}
        style={styles.bottomGlow}
        pointerEvents="none"
      />

      {/* Full-bleed stage */}
      <View style={styles.frame}>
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

        {/* Hand Stage (Opposing vertical top/bottom giant articulated hands) */}
        <View style={StyleSheet.absoluteFillObject} pointerEvents="none">
          <HandFigure
            side="top"
            pose={opponentPose}
            phase={phase}
            locked={opponentLocked}
            bothLocked={bothLocked}
            outcome={roundOutcome}
            handWidth={handWidth}
            handHeight={handHeight}
            edgeInset={edgeInset}
            mode={mode}
            hudShift={topHudShift}
            playShift={topPlayShift}
            resultShift={topResultShift}
            finalLift={finalLift}
          />
          <HandFigure
            side="bottom"
            pose={playerPose}
            phase={phase}
            locked={isLocked}
            bothLocked={bothLocked}
            outcome={roundOutcome}
            handWidth={handWidth}
            handHeight={handHeight}
            edgeInset={edgeInset}
            selectionPulse={selectionPulse}
            mode={mode}
            hudShift={bottomHudShift}
            playShift={bottomPlayShift}
            resultShift={bottomResultShift}
            finalLift={finalLift}
          />
        </View>

        {/* Edge Fades behind arms */}
        <LinearGradient
          colors={[rpsPalette.void, 'transparent']}
          style={styles.edgeFadeTop}
          pointerEvents="none"
        />
        <LinearGradient
          colors={['transparent', rpsPalette.void]}
          style={styles.edgeFadeBottom}
          pointerEvents="none"
        />

        {/* Mobile HUD Scrims (guarantee 100% readable header & bottom controls above hand sleeves) */}
        {hudVisible && !isDesktop && (
          <>
            <LinearGradient
              colors={[rpsPalette.void, 'rgba(8, 7, 15, 0.94)', 'transparent']}
              locations={[0, 0.72, 1]}
              style={styles.mobileTopScrim}
              pointerEvents="none"
            />
            <LinearGradient
              colors={['transparent', 'rgba(8, 7, 15, 0.94)', rpsPalette.void]}
              locations={[0, 0.24, 1]}
              style={[
                styles.mobileBottomScrim,
                { height: phase === 'countdown' ? 142 : isCompactH ? 264 : 292 },
              ]}
              pointerEvents="none"
            />
          </>
        )}

        {/* Mobile Top-Right Voice Controls (>=44px touch targets) */}
        {hudVisible && !isDesktop && onToggleMic && onToggleSpeaker && (
          <View style={styles.mobileVoiceCluster}>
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
                size={16}
                color={!micMuted ? '#4ade80' : rpsPalette.offwhite}
              />
            </TouchableOpacity>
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
              <>
                <View style={{ paddingHorizontal: 96, alignItems: 'center' }}>
                  <MatchMeta round={round} bestOf={bestOf} potAmount={potAmount} align="center" />
                </View>
                <PlayerIdentity
                  side="opponent"
                  name={opponentName}
                  statusText={
                    opponentSpeaking
                      ? `${oppStatusText} · Speaking`
                      : oppStatusText
                  }
                  tone={opponentLocked ? 'accent' : 'default'}
                />
              </>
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

        {/* Right Vertical ScoreBar */}
        {scoreVisible && (
          <View
            style={[
              styles.scoreLayer,
              {
                top: sideTopSafe,
                bottom: sideBottomSafe,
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
              availableHeight={middleSafeH}
            />
          </View>
        )}

        {/* Center Stage: Countdown / Shake 3-2-1 / Clash Burst / Round Result */}
        <View style={styles.centerStage} pointerEvents="none">
          <ClashBurst
            active={phase === 'roundResult'}
            outcome={roundOutcome}
            reducedMotion={reducedMotion}
          />
          {phase === 'countdown' && countdownNum > 0 && (
            <ReadyCountdownOverlay count={countdownNum} bestOf={bestOf} />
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
                      accentColor={rpsPalette.cyan}
                    />
                  )}
                  <PlayerIdentity
                    side="you"
                    name={youName}
                    statusText={isSpeaking ? `${youStatusText} · Speaking` : youStatusText}
                    tone={isLocked ? 'accent' : 'default'}
                    isDesktop
                  />
                </View>
                <View style={styles.hudActionsDesktop}>
                  {phase !== 'countdown' && (
                    <>
                      <ChoiceRow
                        selected={selectedChoice}
                        locked={isLocked}
                        disabled={phase !== 'choose'}
                        onSelect={onSelectChoice}
                      />
                      <LockInButton
                        phase={phase}
                        selected={selectedChoice}
                        locked={isLocked}
                        onLock={onLockChoice}
                      />
                    </>
                  )}
                </View>
              </View>
            ) : (
              <View style={styles.hudBottomInnerMobile}>
                {onSendEmoji && emojis.length > 0 && (
                  <EmojiBar
                    emojis={emojis}
                    onSend={onSendEmoji}
                    compact
                    renderMode="text"
                    cooldownMs={1200}
                    accentColor={rpsPalette.crimson}
                  />
                )}
                <PlayerIdentity
                  side="you"
                  name={youName}
                  statusText={isSpeaking ? `${youStatusText} · Speaking` : youStatusText}
                  tone={isLocked ? 'accent' : 'default'}
                />
                {phase !== 'countdown' && (
                  <View style={{ alignItems: 'center', gap: isCompactH ? 6 : 10 }}>
                    <ChoiceRow
                      selected={selectedChoice}
                      locked={isLocked}
                      disabled={phase !== 'choose'}
                      onSelect={onSelectChoice}
                    />
                    <LockInButton
                      phase={phase}
                      selected={selectedChoice}
                      locked={isLocked}
                      onLock={onLockChoice}
                    />
                  </View>
                )}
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
    backgroundColor: rpsPalette.void,
    alignItems: 'center',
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
    paddingBottom: 16,
    paddingHorizontal: 16,
  },
  hudBottomDesktop: {
    paddingHorizontal: 32,
    paddingBottom: 20,
  },
  hudBottomInnerMobile: {
    alignItems: 'center',
    gap: 8,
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
