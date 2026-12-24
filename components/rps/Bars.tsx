// components/rps/Bars.tsx
// Vertical TimerBar (left) & Segmented ScoreBar (right) matching RPS design spec
import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { rpsPalette, getInitials } from './rpsDesignTokens';

interface TimerBarProps {
  secondsRemaining: number;
  totalSeconds: number;
  availableHeight?: number;
}

export const TimerBar: React.FC<TimerBarProps> = ({ secondsRemaining, totalSeconds, availableHeight }) => {
  const { height } = useWindowDimensions();
  const fraction = Math.max(0, Math.min(1, secondsRemaining / Math.max(1, totalSeconds)));
  const isLow = secondsRemaining <= 3;
  const maxBySafe = availableHeight ? Math.max(84, availableHeight - 28) : 280;
  const trackH = Math.min(260, Math.round(height * 0.34), maxBySafe);

  const scaleAnim = useRef(new Animated.Value(fraction)).current;

  useEffect(() => {
    Animated.timing(scaleAnim, {
      toValue: fraction,
      duration: 180,
      useNativeDriver: false,
    }).start();
  }, [fraction, scaleAnim]);

  const fillHeight = scaleAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, trackH],
  });

  return (
    <View
      style={styles.timerContainer}
      accessibilityRole="timer"
      accessibilityLabel={`Timer: ${secondsRemaining} seconds`}
    >
      <View style={[styles.barTrack, { height: trackH }]}>
        <Animated.View style={[styles.timerFillWrap, { height: fillHeight }]}>
          <LinearGradient
            colors={
              isLow
                ? [rpsPalette.crimson, rpsPalette.crimsonDeep]
                : [rpsPalette.offwhite, 'rgba(244, 241, 234, 0.78)']
            }
            style={StyleSheet.absoluteFillObject}
          />
        </Animated.View>
      </View>
      <Text
        style={[
          styles.timerNumber,
          { color: isLow ? rpsPalette.crimson : rpsPalette.offwhite },
        ]}
      >
        {secondsRemaining}
      </Text>
    </View>
  );
};

interface ScoreBarProps {
  scoreYou: number;
  scoreOpponent: number;
  winsNeeded: number;
  youName: string;
  opponentName: string;
  availableHeight?: number;
  playerIsRed?: boolean;
}

export const ScoreBar: React.FC<ScoreBarProps> = ({
  scoreYou,
  scoreOpponent,
  winsNeeded,
  youName,
  opponentName,
  availableHeight,
  playerIsRed = true,
}) => {
  const oppMain = playerIsRed ? '#24caff' : '#ff3851';
  const oppDeep = playerIsRed ? '#00a9bd' : '#c2153a';
  const youMain = playerIsRed ? '#ff3851' : '#24caff';
  const youDeep = playerIsRed ? '#c2153a' : '#00a9bd';
  const { height } = useWindowDimensions();
  const maxSegBySafe = availableHeight
    ? Math.max(14, Math.floor((availableHeight - 104) / Math.max(2, winsNeeded * 2)))
    : 64;
  const baseSegH = height < 700 ? Math.max(18, Math.round(height * 0.04)) : Math.min(60, Math.round(height * 0.075));
  const segH = Math.min(baseSegH, maxSegBySafe);

  return (
    <View
      style={styles.scoreContainer}
      accessibilityLabel={`Match score: you ${scoreYou}, opponent ${scoreOpponent}. First to ${winsNeeded}.`}
    >
      {/* Opponent Mini Avatar */}
      <View style={[styles.miniAvatar, { backgroundColor: oppMain }]}>
        <Text style={styles.miniAvatarText}>{getInitials(opponentName)}</Text>
      </View>

      {/* Opponent Segments (top down) */}
      <View style={styles.segmentsCol}>
        {Array.from({ length: winsNeeded }).map((_, i) => {
          const filled = scoreOpponent > i;
          return (
            <View key={`opp-seg-${i}`} style={[styles.segTrack, { height: segH }]}>
              {filled && (
                <LinearGradient
                  colors={[oppMain, oppDeep]}
                  style={StyleSheet.absoluteFillObject}
                />
              )}
            </View>
          );
        })}
      </View>

      {/* Divider */}
      <View style={styles.divider} />

      {/* Your Segments (bottom up) */}
      <View style={[styles.segmentsCol, { flexDirection: 'column-reverse' }]}>
        {Array.from({ length: winsNeeded }).map((_, i) => {
          const filled = scoreYou > i;
          return (
            <View key={`you-seg-${i}`} style={[styles.segTrack, { height: segH }]}>
              {filled && (
                <LinearGradient
                  colors={[youDeep, youMain]}
                  style={StyleSheet.absoluteFillObject}
                />
              )}
            </View>
          );
        })}
      </View>

      {/* Your Mini Avatar */}
      <View style={[styles.miniAvatar, { backgroundColor: youMain }]}>
        <Text style={styles.miniAvatarText}>{getInitials(youName)}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  timerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  barTrack: {
    width: 10,
    borderRadius: 999,
    backgroundColor: rpsPalette.surface,
    borderWidth: 1,
    borderColor: rpsPalette.lineSoft,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  timerFillWrap: {
    width: '100%',
    borderRadius: 999,
    overflow: 'hidden',
  },
  timerNumber: {
    fontSize: 18,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    fontFamily: 'Space Grotesk, Inter, sans-serif',
  },
  scoreContainer: {
    alignItems: 'center',
    gap: 8,
  },
  miniAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniAvatarText: {
    color: rpsPalette.void,
    fontSize: 9.5,
    fontWeight: '800',
    fontFamily: 'Space Grotesk, Inter, sans-serif',
  },
  segmentsCol: {
    gap: 6,
    paddingVertical: 2,
  },
  segTrack: {
    width: 10,
    borderRadius: 999,
    backgroundColor: rpsPalette.surface,
    borderWidth: 1,
    borderColor: rpsPalette.lineSoft,
    overflow: 'hidden',
  },
  divider: {
    width: 16,
    height: 1,
    backgroundColor: rpsPalette.line,
    marginVertical: 2,
  },
});
