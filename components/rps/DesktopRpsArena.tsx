// components/rps/DesktopRpsArena.tsx
// Unified Phone + PC RPS Stage matching rock-paper-scissors-ui-design
import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  useWindowDimensions,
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
}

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
}) => {
  const { width, height } = useWindowDimensions();
  const isDesktop = width >= 900;
  const isCompactH = height < 700;

  // Size hands proportionally to available viewport height so center overlays & open poses ALWAYS fit cleanly
  const reservedCenterH = isDesktop ? 235 : 265;
  const maxHandHBySpace = Math.max(150, Math.round((height - reservedCenterH) * 0.64));
  const rawHandH = isDesktop
    ? Math.min(maxHandHBySpace, height * 0.52, 420)
    : Math.min(maxHandHBySpace, width * 0.58 * (320 / 200), 360);
  const handHeight = Math.round(rawHandH);
  const handWidth = Math.round(handHeight * (200 / 320));
  const edgeInset = Math.round(handHeight * 0.22);

  const centerFreeGap = Math.max(120, height - 2 * (handHeight - edgeInset));
  const playShift = Math.round(Math.max(14, Math.min(82, centerFreeGap * 0.22)));
  const resultShift = Math.round(Math.max(4, Math.min(48, centerFreeGap * 0.08)));
  const finalLift = Math.round(isDesktop ? Math.max(70, Math.min(140, height * 0.16)) : Math.max(90, Math.min(170, height * 0.2)));

  // Dedicated vertical safe zone between Top Header HUD and Bottom Controls HUD so TimerBar & ScoreBar NEVER overlap Scissors or Identity
  const sideTopSafe = isDesktop ? (isCompactH ? 76 : 92) : 104;
  const sideBottomSafe = isDesktop ? (isCompactH ? 168 : 196) : 206;
  const middleSafeH = Math.max(140, height - sideTopSafe - sideBottomSafe);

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

      {/* Full-bleed stage (no vertical edge band on wide monitors; HUD aligns cleanly within maxWidth) */}
      <View style={styles.frame}>
        {/* Quiet Exit / Leave match button */}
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
            playShift={playShift}
            resultShift={resultShift}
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
            playShift={playShift}
            resultShift={resultShift}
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
                    statusText={oppStatusText}
                    tone={opponentLocked ? 'accent' : 'default'}
                    isDesktop
                  />
                </View>
                <MatchMeta round={round} bestOf={bestOf} potAmount={potAmount} align="right" />
              </>
            ) : (
              <>
                <MatchMeta round={round} bestOf={bestOf} potAmount={potAmount} align="center" />
                <PlayerIdentity
                  side="opponent"
                  name={opponentName}
                  statusText={oppStatusText}
                  tone={opponentLocked ? 'accent' : 'default'}
                />
              </>
            )}
          </View>
        )}

        {/* Left Vertical TimerBar (clamped inside vertical safe zone between header & bottom controls) */}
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

        {/* Right Vertical ScoreBar (clamped strictly above ChoiceRow / Scissors on all screen heights) */}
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

        {/* Center Stage: Countdown / Shake 3-2-1 / Reveal / Round Result */}
        <View style={styles.centerStage} pointerEvents="none">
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

        {/* Bottom HUD: PlayerIdentity + ChoiceRow + LockInButton */}
        {hudVisible && (
          <View style={[styles.hudBottom, isDesktop && styles.hudBottomDesktop]}>
            {isDesktop ? (
              <View style={styles.hudBottomInnerDesktop}>
                <PlayerIdentity
                  side="you"
                  name={youName}
                  statusText={youStatusText}
                  tone={isLocked ? 'accent' : 'default'}
                  isDesktop
                />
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
                <PlayerIdentity
                  side="you"
                  name={youName}
                  statusText={youStatusText}
                  tone={isLocked ? 'accent' : 'default'}
                />
                {phase !== 'countdown' && (
                  <View style={{ alignItems: 'center', gap: 10 }}>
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
    width: 40,
    height: 40,
    borderRadius: 20,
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
    paddingBottom: 18,
    paddingHorizontal: 16,
  },
  hudBottomDesktop: {
    paddingHorizontal: 32,
    paddingBottom: 20,
  },
  hudBottomInnerMobile: {
    alignItems: 'center',
    gap: 10,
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
});
