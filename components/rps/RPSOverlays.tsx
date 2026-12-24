// components/rps/RPSOverlays.tsx
// Exact Overlays & FinalPanel bottom sheet from rock-paper-scissors-ui-design
import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Animated,
  Easing,
  Platform,
  useWindowDimensions,
  AccessibilityInfo,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RoundOutcome } from '../../lib/rps/rpsTypes';
import { rpsPalette } from './rpsDesignTokens';
import { playTickSound } from '../../lib/pinTickAudio';
import { haptics } from '../../lib/haptcs';

/* ── Reduced Motion Hook ──────────────────────────────────────────────────── */
function useReducedMotion(): boolean {
  const [reduced, setReduced] = React.useState(false);
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((val) => { if (active) setReduced(Boolean(val)); })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (val) => {
      setReduced(Boolean(val));
    });
    return () => { active = false; sub?.remove?.(); };
  }, []);
  return reduced;
}

/* ── ReadyTitle + Countdown (3 - 2 - 1) ───────────────────────────────────── */
export const ReadyCountdownOverlay: React.FC<{ count: number; bestOf: number }> = ({
  count,
  bestOf,
}) => {
  const { width, height } = useWindowDimensions();
  const isDesktop = width >= 900;
  const reducedMotion = useReducedMotion();
  const scaleAnim = useRef(new Animated.Value(0.9)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) {
      scaleAnim.setValue(1);
      opacityAnim.setValue(1);
      return;
    }
    scaleAnim.setValue(0.9);
    opacityAnim.setValue(0);
    Animated.parallel([
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 150,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 150,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start();
  }, [count, reducedMotion, scaleAnim, opacityAnim]);

  const isCompactH = height < 700;
  const titleFs = isCompactH
    ? Math.min(32, Math.max(24, height * 0.048))
    : isDesktop
    ? Math.min(50, Math.max(36, height * 0.052))
    : 36;
  const countFs = isCompactH
    ? Math.min(60, Math.max(44, height * 0.095))
    : isDesktop
    ? 84
    : 72;

  return (
    <View style={styles.centerOverlay} pointerEvents="none">
      <Text style={[styles.readyHeadline, { fontSize: titleFs, lineHeight: titleFs * 1.02 }]}>
        {isCompactH ? 'Rock · Paper · Scissors' : 'Rock\nPaper\nScissors'}
      </Text>
      <Text style={[styles.readySub, isDesktop && { fontSize: 13.5 }, isCompactH && { marginTop: 6 }]}>
        Best of {bestOf}. First to {Math.ceil(bestOf / 2)} wins.
      </Text>
      <Animated.Text
        style={[
          styles.bigCount,
          { fontSize: countFs, lineHeight: countFs * 1.08, marginTop: isCompactH ? 8 : 14 },
          { transform: [{ scale: scaleAnim }], opacity: opacityAnim },
        ]}
      >
        {count}
      </Animated.Text>
    </View>
  );
};

/* ── StrikeCountNumber (beside fists during 3-2-1 shake) ──────────────────── */
export const StrikeCountNumber: React.FC<{ value: number | null; handWidth: number }> = ({
  value,
  handWidth,
}) => {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 900;
  const reducedMotion = useReducedMotion();
  const popAnim = useRef(new Animated.Value(0.9)).current;

  useEffect(() => {
    if (value === null) return;
    if (reducedMotion) {
      popAnim.setValue(1);
      return;
    }
    popAnim.setValue(0.86);
    Animated.spring(popAnim, {
      toValue: 1,
      tension: 300,
      friction: 10,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [value, reducedMotion, popAnim]);

  if (value === null) return null;

  return (
    <Animated.Text
      pointerEvents="none"
      style={[
        styles.strikeNumber,
        {
          position: 'relative',
          left: undefined,
          textAlign: 'center',
          fontSize: isDesktop ? 92 : 74,
          textShadowColor: 'rgba(4, 7, 20, 0.85)',
          textShadowOffset: { width: 0, height: 4 },
          textShadowRadius: 16,
          transform: [{ scale: popAnim }],
        },
      ]}
    >
      {value}
    </Animated.Text>
  );
};

/* ── RoundResultBanner (clean typographic center banner) ──────────────────── */
const RESULT_LINE: Record<RoundOutcome, string> = {
  win: 'You win the round',
  lose: 'You lose the round',
  draw: 'Draw - replay the round',
};

export const RoundResultBanner: React.FC<{
  outcome: RoundOutcome;
  moveDescription: string;
}> = ({ outcome, moveDescription }) => {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 900;

  return (
    <View style={[styles.centerOverlay, { maxWidth: isDesktop ? 440 : 280 }]} pointerEvents="none">
      <Text style={[styles.resultHeadline, isDesktop && { fontSize: 24 }]}>
        {RESULT_LINE[outcome]}
      </Text>
      <Text style={[styles.resultDesc, isDesktop && { fontSize: 14 }]}>
        {moveDescription}
      </Text>
    </View>
  );
};

/* ── MatchFinalSheet (Single opaque bottom sheet, hands remain above) ──────── */
interface MatchFinalSheetProps {
  visible: boolean;
  won: boolean;
  scoreYou: number;
  scoreOpponent: number;
  stakeAmount: number;
  prizeAmount: number;
  feeAmount: number;
  onPlayAgain: () => void;
  onExit: () => void;
}

export const MatchFinalSheet: React.FC<MatchFinalSheetProps> = ({
  visible,
  won,
  scoreYou,
  scoreOpponent,
  stakeAmount,
  prizeAmount,
  feeAmount,
  onPlayAgain,
  onExit,
}) => {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 900;
  const reducedMotion = useReducedMotion();
  const slideAnim = useRef(new Animated.Value(80)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    if (reducedMotion) {
      slideAnim.setValue(0);
      opacityAnim.setValue(1);
      return;
    }
    slideAnim.setValue(80);
    opacityAnim.setValue(0);
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 180,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start();
  }, [visible, reducedMotion, slideAnim, opacityAnim]);

  if (!visible) return null;

  const potAmount = stakeAmount * 2;
  const feePct = potAmount > 0 ? Math.round((feeAmount / potAmount) * 100) : 20;

  return (
    <Animated.View
      style={[
        styles.finalSheetWrap,
        {
          opacity: opacityAnim,
          transform: [{ translateY: slideAnim }],
        },
      ]}
    >
      <View style={[styles.finalSheet, isDesktop && styles.finalSheetDesktop]}>
        {/* Column 1: Heading + Big ETB Amount */}
        <View style={isDesktop ? { flex: 1, minWidth: 160 } : undefined}>
          <View style={styles.sheetHeadingRow}>
            <Text style={styles.sheetHeadingText}>{won ? 'You won' : 'You lost'}</Text>
            <Text style={styles.sheetScoreText}>
              {scoreYou}-{scoreOpponent}
            </Text>
          </View>
          <Text
            style={[
              styles.sheetAmount,
              isDesktop && { fontSize: 44 },
              { color: won ? rpsPalette.cyan : rpsPalette.offwhite },
            ]}
          >
            {won ? `+${prizeAmount.toLocaleString()}` : `-${stakeAmount.toLocaleString()}`}{' '}
            <Text style={{ fontSize: 18 }}>ETB</Text>
          </Text>
        </View>

        {/* Column 2: Pot / Fee / Net Details */}
        <View style={[styles.sheetDetails, isDesktop && { flex: 1.1, marginTop: 0 }]}>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Pot</Text>
            <Text style={styles.detailValue}>{potAmount.toLocaleString()} ETB</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Platform fee ({feePct}%)</Text>
            <Text style={styles.detailValue}>-{feeAmount.toLocaleString()} ETB</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{won ? 'You receive' : 'Your stake'}</Text>
            <Text
              style={[
                styles.detailValue,
                { fontWeight: '800', color: won ? rpsPalette.cyan : rpsPalette.offwhite },
              ]}
            >
              {won ? `${prizeAmount.toLocaleString()} ETB` : `-${stakeAmount.toLocaleString()} ETB`}
            </Text>
          </View>
        </View>

        {/* Column 3: Play Again + Back to Games */}
        <View style={[styles.sheetActions, isDesktop && { width: 208, marginTop: 0 }]}>
          <TouchableOpacity
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Play again"
            onPress={() => {
              try { playTickSound(); } catch {}
              haptics.impact();
              onPlayAgain();
            }}
            style={styles.playAgainBtn}
          >
            <Text style={styles.playAgainText}>Play again</Text>
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Back to games"
            onPress={() => {
              try { playTickSound(); } catch {}
              haptics.tap();
              onExit();
            }}
            style={styles.backToGamesBtn}
          >
            <Text style={styles.backToGamesText}>Back to games</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Animated.View>
  );
};

/* ── RpsLeaveConfirmModal (Forfeit confirmation) ──────────────────────────── */
interface RpsLeaveConfirmModalProps {
  visible: boolean;
  stakeAmount: number;
  onStay: () => void;
  onForfeit: () => void;
}

export const RpsLeaveConfirmModal: React.FC<RpsLeaveConfirmModalProps> = ({
  visible,
  stakeAmount,
  onStay,
  onForfeit,
}) => {
  useEffect(() => {
    if (!visible || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onStay();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, onStay]);

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onStay}>
      <View style={styles.modalBackdrop}>
        <View style={styles.confirmSheet}>
          <View style={styles.confirmHeader}>
            <Text style={styles.confirmTitle}>Forfeit match?</Text>
            <TouchableOpacity
              onPress={onStay}
              style={styles.closeBtn}
              accessibilityRole="button"
              accessibilityLabel="Close dialog"
            >
              <Ionicons name="close" size={18} color={rpsPalette.textDim} />
            </TouchableOpacity>
          </View>

          <Text style={styles.confirmHelp}>
            Leaving an active match forfeits your {stakeAmount.toLocaleString()} ETB entry.
          </Text>

          <View style={styles.confirmActions}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={onForfeit}
              style={styles.forfeitBtn}
              accessibilityRole="button"
              accessibilityLabel="Forfeit match"
            >
              <Text style={styles.forfeitText}>Forfeit match</Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={onStay}
              style={styles.stayBtn}
              accessibilityRole="button"
              accessibilityLabel="Stay in match"
            >
              <Text style={styles.stayText}>Stay in match</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  centerOverlay: {
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    zIndex: 25,
    paddingHorizontal: 16,
  },
  readyHeadline: {
    color: rpsPalette.offwhite,
    fontWeight: '700',
    textAlign: 'center',
    fontFamily: 'Space Grotesk, Inter, sans-serif',
  },
  readySub: {
    color: rpsPalette.textDim,
    fontSize: 12.5,
    fontWeight: '600',
    marginTop: 10,
    textAlign: 'center',
  },
  bigCount: {
    color: rpsPalette.offwhite,
    fontSize: 76,
    fontWeight: '700',
    lineHeight: 84,
    marginTop: 14,
    fontFamily: 'Space Grotesk, Inter, sans-serif',
  },
  strikeNumber: {
    position: 'absolute',
    top: '44%',
    color: rpsPalette.offwhite,
    fontWeight: '700',
    lineHeight: 96,
    zIndex: 25,
    fontFamily: 'Space Grotesk, Inter, sans-serif',
  },
  resultHeadline: {
    color: rpsPalette.offwhite,
    fontSize: 21,
    fontWeight: '700',
    textAlign: 'center',
    fontFamily: 'Space Grotesk, Inter, sans-serif',
  },
  resultDesc: {
    color: rpsPalette.textDim,
    fontSize: 12.5,
    fontWeight: '500',
    marginTop: 6,
    textAlign: 'center',
  },
  finalSheetWrap: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 40,
    alignItems: 'center',
  },
  finalSheet: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: rpsPalette.void2,
    borderTopWidth: 1,
    borderColor: rpsPalette.line,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 20,
  },
  finalSheetDesktop: {
    maxWidth: 760,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 28,
    paddingHorizontal: 26,
    paddingVertical: 20,
  },
  sheetHeadingRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
  },
  sheetHeadingText: {
    color: rpsPalette.offwhite,
    fontSize: 22,
    fontWeight: '700',
    fontFamily: 'Space Grotesk, Inter, sans-serif',
  },
  sheetScoreText: {
    color: rpsPalette.textDim,
    fontSize: 16,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    fontFamily: 'Space Grotesk, Inter, sans-serif',
  },
  sheetAmount: {
    fontSize: 36,
    fontWeight: '800',
    marginTop: 6,
    fontVariant: ['tabular-nums'],
    fontFamily: 'Space Grotesk, Inter, sans-serif',
  },
  sheetDetails: {
    gap: 4,
    marginTop: 12,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  detailLabel: {
    color: rpsPalette.textDim,
    fontSize: 12.5,
    fontWeight: '500',
  },
  detailValue: {
    color: rpsPalette.offwhite,
    fontSize: 12.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  sheetActions: {
    gap: 6,
    marginTop: 14,
  },
  playAgainBtn: {
    minHeight: 46,
    borderRadius: 999,
    backgroundColor: rpsPalette.cyan,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  playAgainText: {
    color: rpsPalette.ink,
    fontSize: 15,
    fontWeight: '700',
    fontFamily: 'Space Grotesk, Inter, sans-serif',
  },
  backToGamesBtn: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backToGamesText: {
    color: rpsPalette.offwhite,
    fontSize: 13.5,
    fontWeight: '600',
    fontFamily: 'Space Grotesk, Inter, sans-serif',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(8, 7, 15, 0.84)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  confirmSheet: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: rpsPalette.void2,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: rpsPalette.line,
  },
  confirmHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  confirmTitle: {
    color: rpsPalette.offwhite,
    fontSize: 18,
    fontWeight: '700',
    fontFamily: 'Space Grotesk, Inter, sans-serif',
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: rpsPalette.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmHelp: {
    color: rpsPalette.textDim,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 18,
  },
  confirmActions: {
    gap: 8,
  },
  forfeitBtn: {
    minHeight: 46,
    borderRadius: 999,
    backgroundColor: rpsPalette.crimson,
    alignItems: 'center',
    justifyContent: 'center',
  },
  forfeitText: {
    color: rpsPalette.offwhite,
    fontSize: 14.5,
    fontWeight: '700',
  },
  stayBtn: {
    minHeight: 44,
    borderRadius: 999,
    backgroundColor: rpsPalette.surface,
    borderWidth: 1,
    borderColor: rpsPalette.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stayText: {
    color: rpsPalette.offwhite,
    fontSize: 14,
    fontWeight: '600',
  },
});
