// components/rps/HandFigure.tsx
// Articulated SVG Hand Figure matching rock-paper-scissors-ui-design timeline
import React, { memo, useEffect, useRef } from 'react';
import { View, StyleSheet, Animated, Easing, Platform } from 'react-native';
import Svg, { G, Rect, Path, Defs, RadialGradient, Stop, Circle } from 'react-native-svg';
import { Pose, Phase, RoundOutcome } from '../../lib/rps/rpsTypes';
import { rpsPalette } from './rpsDesignTokens';

interface HandFigureProps {
  side: 'top' | 'bottom';
  pose: Pose;
  phase: Phase;
  locked: boolean;
  bothLocked?: boolean;
  outcome?: RoundOutcome | null;
  handWidth: number;
  handHeight: number;
  edgeInset?: number;
  selectionPulse?: number;
  mode: 'hud' | 'play' | 'result';
  playShift: number;
  resultShift: number;
  finalLift: number;
}

const FINGERS = [
  { name: 'pinky', x: 56, y: 68, w: 19, h: 62, pivotX: 65.5, pivotY: 122 },
  { name: 'ring', x: 78, y: 58, w: 19, h: 72, pivotX: 87.5, pivotY: 122 },
  { name: 'middle', x: 100, y: 51, w: 20, h: 79, pivotX: 110, pivotY: 122 },
  { name: 'index', x: 123, y: 62, w: 21, h: 68, pivotX: 133.5, pivotY: 122 },
] as const;

const ANGLES: Record<Pose, readonly number[]> = {
  fist: [70, 70, -70, -70],
  rock: [95, 95, -95, -95],
  paper: [0, 0, 0, 0],
  scissors: [95, 95, -11, 7],
};

const THUMB: Record<Pose, number> = {
  fist: 0,
  rock: -70,
  paper: 45,
  scissors: -70,
};

const STRIKE_DISTANCES = [24, 30, 36];

export const HandFigure = memo(function HandFigure({
  side,
  pose,
  phase,
  locked,
  bothLocked = false,
  outcome,
  handWidth,
  handHeight,
  edgeInset = 40,
  selectionPulse = 0,
  mode,
  playShift,
  resultShift,
  finalLift,
}: HandFigureProps) {
  const isTop = side === 'top';
  const toward = isTop ? 1 : -1;
  const useNative = Platform.OS !== 'web';

  const rimColor = isTop ? rpsPalette.cyan : rpsPalette.crimson;
  const fillColor = rpsPalette.offwhite;
  const inkColor = rpsPalette.handInk;

  const resolved = pose !== 'fist' && (phase === 'roundResult' || phase === 'final');
  const isWinner = resolved && (isTop ? outcome === 'lose' : outcome === 'win');
  const isLoser = resolved && (isTop ? outcome === 'win' : outcome === 'lose');
  const isDraw = resolved && outcome === 'draw';

  // Stage vertical rest shift matching --play-shift, --result-shift, --final-lift
  const targetStageY =
    phase === 'final'
      ? isTop
        ? -20
        : -finalLift
      : mode === 'play'
      ? toward * playShift
      : mode === 'result'
      ? toward * resultShift
      : 0;
  const targetStageScale = phase === 'final' ? 0.8 : 1;

  // Outcome push/retract + opacity
  const targetOutcomeY =
    phase === 'final'
      ? isWinner
        ? -12
        : isLoser
        ? 24
        : 0
      : isWinner
      ? toward * 14
      : isLoser
      ? -toward * 16
      : isDraw
      ? toward * 6
      : 0;
  const targetVisualOpacity = isLoser ? 0.4 : 1;

  // Anticipation pull back when both locked / shaking
  const anticipating = (phase === 'locked' && bothLocked) || phase === 'reveal';
  const targetAnticipationY = anticipating ? -toward * 12 : 0;

  const stageY = useRef(new Animated.Value(targetStageY)).current;
  const stageScale = useRef(new Animated.Value(targetStageScale)).current;
  const outcomeY = useRef(new Animated.Value(targetOutcomeY)).current;
  const anticipationY = useRef(new Animated.Value(targetAnticipationY)).current;
  const visualOpacity = useRef(new Animated.Value(targetVisualOpacity)).current;

  const motionY = useRef(new Animated.Value(0)).current;
  const motionX = useRef(new Animated.Value(0)).current;
  const motionRot = useRef(new Animated.Value(0)).current;
  const squeezeScale = useRef(new Animated.Value(1)).current;
  const impactGlowOpacity = useRef(new Animated.Value(0)).current;

  // Smooth stage position / outcome transitions
  useEffect(() => {
    Animated.parallel([
      Animated.timing(stageY, {
        toValue: targetStageY,
        duration: mode === 'result' || phase === 'final' ? 300 : 200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: useNative,
      }),
      Animated.timing(stageScale, {
        toValue: targetStageScale,
        duration: 300,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: useNative,
      }),
      Animated.timing(outcomeY, {
        toValue: targetOutcomeY,
        duration: 300,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: useNative,
      }),
      Animated.timing(anticipationY, {
        toValue: targetAnticipationY,
        duration: 150,
        easing: anticipating ? Easing.in(Easing.cubic) : Easing.out(Easing.cubic),
        useNativeDriver: useNative,
      }),
      Animated.timing(visualOpacity, {
        toValue: targetVisualOpacity,
        duration: 300,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: useNative,
      }),
    ]).start();
  }, [
    targetStageY,
    targetStageScale,
    targetOutcomeY,
    targetAnticipationY,
    targetVisualOpacity,
    mode,
    phase,
    anticipating,
    useNative,
    stageY,
    stageScale,
    outcomeY,
    anticipationY,
    visualOpacity,
  ]);

  // Gentle alive float when choosing / unlocked
  useEffect(() => {
    const alive = (phase === 'choose' || phase === 'locked') && !locked;
    if (!alive) {
      motionX.setValue(0);
      motionY.setValue(0);
      motionRot.setValue(0);
      return;
    }

    const loop = isTop
      ? Animated.loop(
          Animated.sequence([
            Animated.parallel([
              Animated.timing(motionX, { toValue: 10, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
              Animated.timing(motionY, { toValue: 6, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
              Animated.timing(motionRot, { toValue: 3, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
            ]),
            Animated.parallel([
              Animated.timing(motionX, { toValue: -10, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
              Animated.timing(motionY, { toValue: -6, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
              Animated.timing(motionRot, { toValue: -3, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
            ]),
            Animated.parallel([
              Animated.timing(motionX, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
              Animated.timing(motionY, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
              Animated.timing(motionRot, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
            ]),
          ])
        )
      : Animated.loop(
          Animated.sequence([
            Animated.parallel([
              Animated.timing(motionY, { toValue: -3, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
              Animated.timing(motionRot, { toValue: -1, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
            ]),
            Animated.parallel([
              Animated.timing(motionY, { toValue: 3, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
              Animated.timing(motionRot, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
            ]),
            Animated.parallel([
              Animated.timing(motionY, { toValue: 0, duration: 800, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
              Animated.timing(motionRot, { toValue: 0, duration: 800, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
            ]),
          ])
        );

    loop.start();
    return () => loop.stop();
  }, [phase, locked, isTop, useNative, motionX, motionY, motionRot]);

  // Selection pulse (tapping a move gives tactile 100ms squeeze)
  useEffect(() => {
    if (isTop || !selectionPulse || phase !== 'choose') return;
    Animated.sequence([
      Animated.timing(squeezeScale, { toValue: 0.96, duration: 55, useNativeDriver: useNative }),
      Animated.timing(squeezeScale, { toValue: 1, duration: 75, useNativeDriver: useNative }),
    ]).start();
  }, [selectionPulse, isTop, phase, useNative, squeezeScale]);

  // 3-beat rhythmic fist shake during 'reveal' (3000ms) matching strikeFrames
  useEffect(() => {
    if (phase !== 'reveal') {
      impactGlowOpacity.setValue(0);
      return;
    }

    const beats = STRIKE_DISTANCES.map((dist) =>
      Animated.sequence([
        Animated.parallel([
          Animated.timing(motionY, { toValue: -toward * dist, duration: 300, easing: Easing.out(Easing.quad), useNativeDriver: useNative }),
          Animated.timing(motionRot, { toValue: -toward, duration: 300, easing: Easing.out(Easing.quad), useNativeDriver: useNative }),
        ]),
        Animated.parallel([
          Animated.timing(motionY, { toValue: toward * dist, duration: 150, easing: Easing.in(Easing.quad), useNativeDriver: useNative }),
          Animated.timing(motionRot, { toValue: toward * 2, duration: 150, easing: Easing.in(Easing.quad), useNativeDriver: useNative }),
          Animated.sequence([
            Animated.timing(impactGlowOpacity, { toValue: 0.55, duration: 50, useNativeDriver: useNative }),
            Animated.timing(impactGlowOpacity, { toValue: 0, duration: 100, useNativeDriver: useNative }),
          ]),
        ]),
        Animated.delay(100),
        Animated.parallel([
          Animated.timing(motionY, { toValue: 0, duration: 450, easing: Easing.out(Easing.quad), useNativeDriver: useNative }),
          Animated.timing(motionRot, { toValue: 0, duration: 450, easing: Easing.out(Easing.quad), useNativeDriver: useNative }),
        ]),
      ])
    );

    const seq = Animated.sequence(beats);
    seq.start();
    return () => seq.stop();
  }, [phase, toward, useNative, motionY, motionRot, impactGlowOpacity]);

  // Rock reveal clench pulse
  useEffect(() => {
    if (pose === 'rock' && phase === 'roundResult') {
      Animated.sequence([
        Animated.timing(squeezeScale, { toValue: 1.06, duration: 80, easing: Easing.out(Easing.cubic), useNativeDriver: useNative }),
        Animated.timing(squeezeScale, { toValue: 1, duration: 100, easing: Easing.out(Easing.cubic), useNativeDriver: useNative }),
      ]).start();
    }
  }, [pose, phase, useNative, squeezeScale]);

  const effectivePose: Pose = phase === 'reveal' ? 'fist' : pose;
  const angles = effectivePose === 'fist' && locked ? ANGLES.rock : ANGLES[effectivePose];
  const thumbAngle = effectivePose === 'fist' && locked ? -15 : THUMB[effectivePose];
  const rotDeg = motionRot.interpolate({
    inputRange: [-10, 10],
    outputRange: ['-10deg', '10deg'],
  });

  const rimGlowOpacity = isWinner ? 1 : isDraw ? 0.45 : 0;

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.figureWrap,
        {
          width: handWidth,
          height: handHeight,
          left: '50%',
          marginLeft: -handWidth / 2,
          ...(isTop ? { top: -edgeInset } : { bottom: -edgeInset }),
          opacity: visualOpacity,
          transform: [
            { translateY: stageY },
            { scale: stageScale },
            { translateY: outcomeY },
            { translateY: anticipationY },
            { translateX: motionX },
            { translateY: motionY },
            { rotate: rotDeg },
            { scale: squeezeScale },
            ...(isTop ? [{ rotate: '180deg' }] : []),
          ],
        },
      ]}
    >
      {/* Winner / Draw Radial Rim Glow */}
      {(isWinner || isDraw) && (
        <View
          style={{
            position: 'absolute',
            top: -handHeight * 0.08,
            left: -handWidth * 0.18,
            width: handWidth * 1.36,
            height: handHeight * 0.84,
            opacity: rimGlowOpacity,
          }}
        >
          <Svg width="100%" height="100%" viewBox="0 0 100 100">
            <Defs>
              <RadialGradient id={`rimGlow_${side}`} cx="50%" cy="50%" r="50%">
                <Stop offset="0%" stopColor={rimColor} stopOpacity={0.36} />
                <Stop offset="100%" stopColor={rimColor} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle cx={50} cy={50} r={48} fill={`url(#rimGlow_${side})`} />
          </Svg>
        </View>
      )}

      {/* Shake Impact Glow */}
      <Animated.View
        style={{
          position: 'absolute',
          top: -handHeight * 0.08,
          left: -handWidth * 0.18,
          width: handWidth * 1.36,
          height: handHeight * 0.84,
          opacity: impactGlowOpacity,
        }}
      >
        <Svg width="100%" height="100%" viewBox="0 0 100 100">
          <Defs>
            <RadialGradient id={`impactGlow_${side}`} cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor={rimColor} stopOpacity={0.5} />
              <Stop offset="100%" stopColor={rimColor} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={50} cy={50} r={48} fill={`url(#impactGlow_${side})`} />
        </Svg>
      </Animated.View>

      <Svg width={handWidth} height={handHeight} viewBox="0 0 200 320">
        {/* Forearm */}
        <G>
          <Rect
            x={76}
            y={155}
            width={52}
            height={180}
            rx={22}
            fill={fillColor}
            stroke={rimColor}
            strokeWidth={5}
            strokeLinejoin="round"
          />
        </G>

        {/* 4 Articulated Fingers */}
        {FINGERS.map((finger, i) => {
          const rot = angles[i] || 0;
          return (
            <G key={finger.name} transform={`rotate(${rot}, ${finger.pivotX}, ${finger.pivotY})`}>
              <Rect
                x={finger.x}
                y={finger.y}
                width={finger.w}
                height={finger.h}
                rx={finger.w / 2}
                fill={fillColor}
                stroke={rimColor}
                strokeWidth={5}
                strokeLinejoin="round"
              />
              <Path
                d={`M${finger.x + 5} ${finger.y + finger.h - 18} Q${finger.x + finger.w / 2} ${finger.y + finger.h - 14} ${finger.x + finger.w - 5} ${finger.y + finger.h - 18}`}
                fill="none"
                stroke={inkColor}
                strokeWidth={2}
                strokeLinecap="round"
              />
            </G>
          );
        })}

        {/* Palm (masks curled finger shafts while open fingertips stay visible) */}
        <G>
          <Path
            d="M55 121 Q55 104 75 104 H128 Q149 104 149 124 V151 Q149 180 121 180 H82 Q55 180 55 153 Z"
            fill={fillColor}
            stroke={rimColor}
            strokeWidth={5}
            strokeLinejoin="round"
          />
          <Path
            d="M77 165 Q98 172 125 164"
            fill="none"
            stroke={inkColor}
            strokeWidth={2.5}
            strokeLinecap="round"
          />
        </G>

        {/* Thumb */}
        <G transform={`rotate(${thumbAngle}, 146, 150)`}>
          <Path
            d="M144 142 C142 127 145 111 153 103 C162 98 170 105 170 115 V144 C170 159 158 166 146 159 Z"
            fill={fillColor}
            stroke={rimColor}
            strokeWidth={5}
            strokeLinejoin="round"
          />
          <Path
            d="M149 131 Q154 137 162 135"
            fill="none"
            stroke={inkColor}
            strokeWidth={2.5}
            strokeLinecap="round"
          />
        </G>

        {/* Knuckles */}
        <G opacity={effectivePose === 'rock' ? 0.7 : locked ? 0.35 : 0}>
          <Path
            d="M68 106 Q75 102 82 106 M89 102 Q97 99 104 103 M111 101 Q119 99 126 104 M132 109 Q139 105 145 110"
            fill="none"
            stroke={inkColor}
            strokeWidth={2.75}
            strokeLinecap="round"
          />
        </G>
      </Svg>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  figureWrap: {
    position: 'absolute',
  },
});
