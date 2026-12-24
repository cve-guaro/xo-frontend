// components/rps/HandFigure.tsx
// Articulated stylized SVG Hand Figure for XOET Rock Paper Scissors
import React, { memo, useEffect, useId, useRef, useState } from 'react';
import {
  View,
  StyleSheet,
  Animated,
  Easing,
  Platform,
  AccessibilityInfo,
} from 'react-native';
import Svg, {
  G,
  Rect,
  Path,
  Defs,
  RadialGradient,
  LinearGradient,
  Stop,
  Circle,
} from 'react-native-svg';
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
  hudShift?: number;
  playShift: number;
  resultShift: number;
  finalLift: number;
}

const STRIKE_DISTANCES = [26, 32, 40];

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((val) => {
        if (active) setReduced(Boolean(val));
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (val) => {
      setReduced(Boolean(val));
    });
    return () => {
      active = false;
      sub?.remove?.();
    };
  }, []);
  return reduced;
}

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
  hudShift = 0,
  playShift,
  resultShift,
  finalLift,
}: HandFigureProps) {
  const rawUid = useId();
  const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, '');
  const reducedMotion = useReducedMotion();

  const isTop = side === 'top';
  const toward = isTop ? 1 : -1;
  const useNative = Platform.OS !== 'web';

  const rimColor = isTop ? rpsPalette.cyan : rpsPalette.crimson;
  const rimDeep = isTop ? rpsPalette.cyanDeep : rpsPalette.crimsonDeep;
  const inkColor = rpsPalette.handInk;

  const resolved = pose !== 'fist' && (phase === 'roundResult' || phase === 'final');
  const isWinner = resolved && (isTop ? outcome === 'lose' : outcome === 'win');
  const isLoser = resolved && (isTop ? outcome === 'win' : outcome === 'lose');
  const isDraw = resolved && outcome === 'draw';

  // Stage vertical rest shift
  const targetStageY =
    phase === 'final'
      ? isTop
        ? -20
        : -finalLift
      : mode === 'play'
      ? toward * playShift
      : mode === 'result'
      ? toward * resultShift
      : toward * hudShift;
  const targetStageScale = phase === 'final' ? 0.8 : 1;

  // Outcome push/retract + opacity
  const targetOutcomeY =
    phase === 'final'
      ? isWinner
        ? -14
        : isLoser
        ? 22
        : 0
      : isWinner
      ? toward * 18
      : isLoser
      ? -toward * 18
      : isDraw
      ? toward * 8
      : 0;
  const targetVisualOpacity = isLoser ? 0.42 : 1;

  // Anticipation pull back when both locked / shaking
  const anticipating = (phase === 'locked' && bothLocked) || phase === 'reveal';
  const targetAnticipationY = anticipating && !reducedMotion ? -toward * 14 : 0;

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
    const durFast = reducedMotion ? 120 : 160;
    const durStage = reducedMotion ? 140 : mode === 'result' || phase === 'final' ? 280 : 200;

    Animated.parallel([
      Animated.timing(stageY, {
        toValue: targetStageY,
        duration: durStage,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: useNative,
      }),
      Animated.timing(stageScale, {
        toValue: targetStageScale,
        duration: durStage,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: useNative,
      }),
      Animated.timing(outcomeY, {
        toValue: targetOutcomeY,
        duration: durStage,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: useNative,
      }),
      Animated.timing(anticipationY, {
        toValue: targetAnticipationY,
        duration: durFast,
        easing: anticipating ? Easing.in(Easing.cubic) : Easing.out(Easing.cubic),
        useNativeDriver: useNative,
      }),
      Animated.timing(visualOpacity, {
        toValue: targetVisualOpacity,
        duration: durStage,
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
    reducedMotion,
    useNative,
    stageY,
    stageScale,
    outcomeY,
    anticipationY,
    visualOpacity,
  ]);

  // Gentle alive float when choosing / unlocked (skipped under reduced motion)
  useEffect(() => {
    const alive = (phase === 'choose' || phase === 'locked') && !locked && !reducedMotion;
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
              Animated.timing(motionX, { toValue: 8, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
              Animated.timing(motionY, { toValue: 5, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
              Animated.timing(motionRot, { toValue: 2.5, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
            ]),
            Animated.parallel([
              Animated.timing(motionX, { toValue: -8, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
              Animated.timing(motionY, { toValue: -5, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
              Animated.timing(motionRot, { toValue: -2.5, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
            ]),
            Animated.parallel([
              Animated.timing(motionX, { toValue: 0, duration: 1000, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
              Animated.timing(motionY, { toValue: 0, duration: 1000, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
              Animated.timing(motionRot, { toValue: 0, duration: 1000, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
            ]),
          ])
        )
      : Animated.loop(
          Animated.sequence([
            Animated.parallel([
              Animated.timing(motionY, { toValue: -3, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
              Animated.timing(motionRot, { toValue: -1.2, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
            ]),
            Animated.parallel([
              Animated.timing(motionY, { toValue: 3, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
              Animated.timing(motionRot, { toValue: 1.2, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
            ]),
            Animated.parallel([
              Animated.timing(motionY, { toValue: 0, duration: 800, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
              Animated.timing(motionRot, { toValue: 0, duration: 800, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
            ]),
          ])
        );

    loop.start();
    return () => loop.stop();
  }, [phase, locked, isTop, reducedMotion, useNative, motionX, motionY, motionRot]);

  // Selection pulse (tactile squeeze + bounce on move select)
  useEffect(() => {
    if (isTop || !selectionPulse || phase !== 'choose') return;
    if (reducedMotion) {
      squeezeScale.setValue(1);
      return;
    }
    Animated.sequence([
      Animated.timing(squeezeScale, { toValue: 0.94, duration: 60, easing: Easing.out(Easing.quad), useNativeDriver: useNative }),
      Animated.spring(squeezeScale, { toValue: 1, tension: 280, friction: 10, useNativeDriver: useNative }),
    ]).start();
  }, [selectionPulse, isTop, phase, reducedMotion, useNative, squeezeScale]);

  // Realistic escalating 3-beat "Rock... Paper... Scissors... SHOOT!" wrist-pivot fist shake (3000ms)
  useEffect(() => {
    if (phase !== 'reveal') {
      impactGlowOpacity.setValue(0);
      return;
    }

    if (reducedMotion) {
      motionX.setValue(0);
      motionY.setValue(0);
      motionRot.setValue(0);
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(impactGlowOpacity, { toValue: 0.45, duration: 450, useNativeDriver: useNative }),
          Animated.timing(impactGlowOpacity, { toValue: 0.1, duration: 450, useNativeDriver: useNative }),
        ])
      );
      pulse.start();
      return () => pulse.stop();
    }

    const beatConfigs = [
      { dist: 24, tilt: 5.5, sway: 4, pullMs: 280, slamMs: 145, hangMs: 70, settleMs: 410, glow: 0.58, punchScale: 1.05 },
      { dist: 34, tilt: 7.2, sway: -5, pullMs: 260, slamMs: 130, hangMs: 65, settleMs: 390, glow: 0.72, punchScale: 1.08 },
      { dist: 48, tilt: 9.5, sway: 7, pullMs: 260, slamMs: 115, hangMs: 85, settleMs: 420, glow: 0.90, punchScale: 1.12 },
    ];

    const beats = beatConfigs.map((cfg) =>
      Animated.sequence([
        // Wind-up cocking wrist back with subtle lateral torque
        Animated.parallel([
          Animated.timing(motionY, { toValue: -toward * cfg.dist * 0.92, duration: cfg.pullMs, easing: Easing.out(Easing.cubic), useNativeDriver: useNative }),
          Animated.timing(motionX, { toValue: -toward * cfg.sway, duration: cfg.pullMs, easing: Easing.out(Easing.quad), useNativeDriver: useNative }),
          Animated.timing(motionRot, { toValue: -toward * cfg.tilt * 0.85, duration: cfg.pullMs, easing: Easing.out(Easing.cubic), useNativeDriver: useNative }),
          Animated.timing(squeezeScale, { toValue: 0.93, duration: cfg.pullMs, easing: Easing.out(Easing.quad), useNativeDriver: useNative }),
        ]),
        // Brief apex hang before throw
        Animated.delay(cfg.hangMs),
        // Accelerating wrist-snap slam forward
        Animated.parallel([
          Animated.timing(motionY, { toValue: toward * cfg.dist, duration: cfg.slamMs, easing: Easing.in(Easing.cubic), useNativeDriver: useNative }),
          Animated.timing(motionX, { toValue: toward * (cfg.sway * 0.55), duration: cfg.slamMs, easing: Easing.in(Easing.quad), useNativeDriver: useNative }),
          Animated.timing(motionRot, { toValue: toward * cfg.tilt, duration: cfg.slamMs, easing: Easing.in(Easing.cubic), useNativeDriver: useNative }),
          Animated.timing(squeezeScale, { toValue: cfg.punchScale, duration: cfg.slamMs, easing: Easing.out(Easing.quad), useNativeDriver: useNative }),
          Animated.sequence([
            Animated.timing(impactGlowOpacity, { toValue: cfg.glow, duration: 55, useNativeDriver: useNative }),
            Animated.timing(impactGlowOpacity, { toValue: 0, duration: 180, useNativeDriver: useNative }),
          ]),
        ]),
        // Elastic forearm recoil & settle
        Animated.parallel([
          Animated.timing(motionY, { toValue: 0, duration: cfg.settleMs, easing: Easing.out(Easing.back(1.25)), useNativeDriver: useNative }),
          Animated.timing(motionX, { toValue: 0, duration: cfg.settleMs, easing: Easing.out(Easing.cubic), useNativeDriver: useNative }),
          Animated.timing(motionRot, { toValue: 0, duration: cfg.settleMs, easing: Easing.out(Easing.back(1.15)), useNativeDriver: useNative }),
          Animated.timing(squeezeScale, { toValue: 1, duration: Math.round(cfg.settleMs * 0.72), easing: Easing.out(Easing.cubic), useNativeDriver: useNative }),
        ]),
      ])
    );

    const seq = Animated.sequence(beats);
    seq.start();
    return () => {
      seq.stop();
      motionX.setValue(0);
    };
  }, [phase, toward, reducedMotion, useNative, motionX, motionY, motionRot, squeezeScale, impactGlowOpacity]);

  // Expressive reveal snap when transitioning into roundResult
  useEffect(() => {
    if (phase !== 'roundResult') return;
    if (reducedMotion) {
      squeezeScale.setValue(isLoser ? 0.95 : 1);
      return;
    }

    if (isLoser) {
      Animated.timing(squeezeScale, {
        toValue: 0.94,
        duration: 200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: useNative,
      }).start();
    } else {
      squeezeScale.setValue(0.86);
      Animated.spring(squeezeScale, {
        toValue: isWinner ? 1.05 : 1,
        tension: 260,
        friction: 8,
        useNativeDriver: useNative,
      }).start();
    }
  }, [phase, isWinner, isLoser, reducedMotion, useNative, squeezeScale]);

  // Reset squeezeScale when returning to choose/countdown
  useEffect(() => {
    if (phase === 'choose' || phase === 'countdown') {
      Animated.timing(squeezeScale, {
        toValue: 1,
        duration: 150,
        useNativeDriver: useNative,
      }).start();
    }
  }, [phase, useNative, squeezeScale]);

  const effectivePose: Pose = phase === 'reveal' ? 'fist' : pose;
  const isFistOrRock = effectivePose === 'fist' || effectivePose === 'rock';
  const isClenched = effectivePose === 'rock' || (effectivePose === 'fist' && locked);

  const rotDeg = motionRot.interpolate({
    inputRange: [-12, 12],
    outputRange: ['-12deg', '12deg'],
  });

  const rimGlowOpacity = isWinner ? 1 : isDraw ? 0.45 : 0;

  // Shared two-pass silhouette shapes (Pass 1: outer neon contour, Pass 2: smooth 3D ivory fill)
  const renderForearm = (isOutline: boolean) => {
    const fill = isOutline ? `url(#rimFade_${uid})` : `url(#forearmFade_${uid})`;
    const stroke = isOutline ? `url(#rimFade_${uid})` : 'none';
    const sw = isOutline ? 7 : 0;

    return (
      <Path
        d="M 83 184 C 81 235, 75 305, 71 384 L 149 384 C 145 305, 139 235, 137 184 Z"
        fill={fill}
        stroke={stroke}
        strokeWidth={sw}
        strokeLinejoin="round"
      />
    );
  };

  const renderPalm = (isOutline: boolean) => {
    const fill = isOutline ? rimColor : `url(#handBody_${uid})`;
    const stroke = isOutline ? rimColor : 'none';
    const sw = isOutline ? 7 : 0;

    return (
      <Path
        d="M 63 142 C 61 121, 73 111, 93 111 H 127 C 147 111, 159 121, 157 142 L 152 170 C 149 185, 138 192, 124 192 H 96 C 82 192, 71 185, 68 170 Z"
        fill={fill}
        stroke={stroke}
        strokeWidth={sw}
        strokeLinejoin="round"
      />
    );
  };

  const renderForearmAndPalm = (isOutline: boolean) => (
    <G>
      {renderForearm(isOutline)}
      {renderPalm(isOutline)}
    </G>
  );

  const renderPoseSilhouette = (isOutline: boolean) => {
    const fill = isOutline ? rimColor : `url(#handBody_${uid})`;
    const stroke = isOutline ? rimColor : 'none';
    const sw = isOutline ? 7 : 0;

    if (effectivePose === 'paper') {
      return (
        <G>
          {renderForearmAndPalm(isOutline)}
          {/* Fanned 4 Fingers (Pinky, Ring, Middle, Index) */}
          <G transform="rotate(-12, 73, 124)">
            <Rect x={64.5} y={62} width={17} height={66} rx={8.5} fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
          </G>
          <G transform="rotate(-4, 96, 120)">
            <Rect x={87} y={42} width={18} height={82} rx={9} fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
          </G>
          <G transform="rotate(2, 120, 118)">
            <Rect x={110.5} y={32} width={19} height={90} rx={9.5} fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
          </G>
          <G transform="rotate(9, 144, 122)">
            <Rect x={134.5} y={46} width={19} height={80} rx={9.5} fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
          </G>
          {/* Natural Outstretched Thumb with smooth webbing */}
          <Path
            d="M 148 150 C 156 135, 168 118, 179 111 C 187 106, 195 112, 192 121 C 188 134, 174 156, 152 174 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
        </G>
      );
    }

    if (effectivePose === 'scissors') {
      return (
        <G>
          {renderForearmAndPalm(isOutline)}
          {/* Curled Ring & Pinky Fingers (visible folded pads) */}
          <Rect x={62} y={114} width={22} height={30} rx={10.5} fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
          <Rect x={84} y={108} width={22} height={33} rx={10.5} fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />

          {/* Extended Middle Finger (Left arm of V) */}
          <G transform="rotate(-12, 114, 120)">
            <Rect x={104} y={32} width={20} height={92} rx={10} fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
          </G>

          {/* Extended Index Finger (Right arm of V) */}
          <G transform="rotate(13, 141, 122)">
            <Rect x={131} y={38} width={20} height={86} rx={10} fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
          </G>

          {/* Thumb folded cleanly across curled ring/pinky */}
          <Path
            d="M 155 152 C 161 134, 149 123, 129 126 L 94 134 C 84 137, 83 149, 93 155 C 107 162, 136 163, 153 159 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
        </G>
      );
    }

    // FIST / ROCK
    const knuckleLift = isClenched ? -2 : 0;
    return (
      <G>
        {renderForearmAndPalm(isOutline)}
        {/* 4 Sculpted Curled Knuckle Pads across the top of the fist */}
        <Rect x={62} y={104 + knuckleLift} width={23} height={34} rx={11} fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
        <Rect x={85} y={96 + knuckleLift} width={24} height={38} rx={11.5} fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
        <Rect x={109} y={92 + knuckleLift} width={25} height={40} rx={12} fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
        <Rect x={134} y={98 + knuckleLift} width={24} height={37} rx={11.5} fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />

        {/* Tucked Thumb clamped across front-bottom */}
        <Path
          d={
            isClenched
              ? 'M 158 148 C 164 130, 153 118, 134 122 L 102 129 C 92 132, 91 144, 102 150 C 118 158, 144 158, 157 152 Z'
              : 'M 157 152 C 164 134, 154 122, 136 125 L 108 132 C 98 135, 97 146, 107 152 C 122 159, 145 159, 156 155 Z'
          }
          fill={fill}
          stroke={stroke}
          strokeWidth={sw}
          strokeLinejoin="round"
        />
      </G>
    );
  };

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
              <RadialGradient id={`rimGlow_${uid}`} cx="50%" cy="50%" r="50%">
                <Stop offset="0%" stopColor={rimColor} stopOpacity={0.42} />
                <Stop offset="55%" stopColor={rimColor} stopOpacity={0.14} />
                <Stop offset="100%" stopColor={rimColor} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle cx={50} cy={50} r={48} fill={`url(#rimGlow_${uid})`} />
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
            <RadialGradient id={`impactGlow_${uid}`} cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor={rimColor} stopOpacity={0.55} />
              <Stop offset="100%" stopColor={rimColor} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={50} cy={50} r={48} fill={`url(#impactGlow_${uid})`} />
        </Svg>
      </Animated.View>

      <Svg width={handWidth} height={handHeight} viewBox="0 0 220 380">
        <Defs>
          <LinearGradient id={`handBody_${uid}`} x1="0.15" y1="0" x2="0.85" y2="1">
            <Stop offset="0%" stopColor="#FFFFFF" />
            <Stop offset="45%" stopColor={rpsPalette.offwhite} />
            <Stop offset="100%" stopColor="#D7D2C6" />
          </LinearGradient>
          <LinearGradient id={`forearmFade_${uid}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={rpsPalette.offwhite} stopOpacity="1" />
            <Stop offset="55%" stopColor="#E4DFD4" stopOpacity="0.96" />
            <Stop offset="85%" stopColor="#D7D2C6" stopOpacity="0.45" />
            <Stop offset="100%" stopColor="#D7D2C6" stopOpacity="0" />
          </LinearGradient>
          <LinearGradient id={`rimFade_${uid}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={rimColor} stopOpacity="1" />
            <Stop offset="55%" stopColor={rimColor} stopOpacity="0.95" />
            <Stop offset="85%" stopColor={rimColor} stopOpacity="0.4" />
            <Stop offset="100%" stopColor={rimColor} stopOpacity="0" />
          </LinearGradient>
          <LinearGradient id={`cuffGrad_${uid}`} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0%" stopColor="#121024" />
            <Stop offset="50%" stopColor="#1E1B38" />
            <Stop offset="100%" stopColor="#0E0D1C" />
          </LinearGradient>
        </Defs>

        {/* Pass 1: Continuous Neon Rim Contour */}
        {renderPoseSilhouette(true)}

        {/* Pass 2: Clean 3D Ivory Interior Fill */}
        {renderPoseSilhouette(false)}

        {/* Pass 3: Interior Anatomical Details & Cyber Wrist Cuff */}
        <G>
          {/* Forearm subtle edge shade & cyber wrist cuff */}
          <Path
            d="M 88 232 L 83 328"
            stroke="rgba(255,255,255,0.55)"
            strokeWidth={3}
            strokeLinecap="round"
          />
          <Path
            d="M 78 202 Q 110 209 142 202 L 143 224 Q 110 231 77 224 Z"
            fill={`url(#cuffGrad_${uid})`}
            stroke={rimColor}
            strokeWidth={2.2}
            strokeLinejoin="round"
          />
          {/* Cuff Neon Energy Bar */}
          <Rect x={97} y={211} width={26} height={6} rx={3} fill={rimColor} />
          <Rect x={103} y={212.5} width={14} height={3} rx={1.5} fill="#FFFFFF" opacity={0.85} />

          {/* Palm Life-line & Heel Crease */}
          <Path
            d="M 80 174 Q 108 182 138 172"
            fill="none"
            stroke={inkColor}
            strokeWidth={2.4}
            strokeLinecap="round"
          />

          {/* Pose-specific crisp details */}
          {effectivePose === 'paper' && (
            <G>
              {/* Finger separation shadows & phalanx creases */}
              <G transform="rotate(-12, 73, 124)">
                <Path d="M 68 85 Q 73 88 78 85 M 68 104 Q 73 107 78 104" stroke={inkColor} strokeWidth={1.8} strokeLinecap="round" fill="none" />
                <Rect x={68} y={66} width={10} height={8} rx={4} fill="rgba(255,255,255,0.55)" />
              </G>
              <G transform="rotate(-4, 96, 120)">
                <Path d="M 91 68 Q 96 71 101 68 M 91 90 Q 96 93 101 90" stroke={inkColor} strokeWidth={1.8} strokeLinecap="round" fill="none" />
                <Rect x={91} y={46} width={10} height={9} rx={4.5} fill="rgba(255,255,255,0.55)" />
              </G>
              <G transform="rotate(2, 120, 118)">
                <Path d="M 115 60 Q 120 63 125 60 M 115 84 Q 120 87 125 84" stroke={inkColor} strokeWidth={1.8} strokeLinecap="round" fill="none" />
                <Rect x={115} y={36} width={10} height={9} rx={4.5} fill="rgba(255,255,255,0.55)" />
              </G>
              <G transform="rotate(9, 144, 122)">
                <Path d="M 139 72 Q 144 75 149 72 M 139 94 Q 144 97 149 94" stroke={inkColor} strokeWidth={1.8} strokeLinecap="round" fill="none" />
                <Rect x={139} y={50} width={10} height={9} rx={4.5} fill="rgba(255,255,255,0.55)" />
              </G>
              {/* Thumb crease */}
              <Path d="M 164 134 Q 170 139 175 137" stroke={inkColor} strokeWidth={2} strokeLinecap="round" fill="none" />
            </G>
          )}

          {effectivePose === 'scissors' && (
            <G>
              {/* Curled ring/pinky division strokes */}
              <Path
                d="M 62 118 C 62 111, 84 111, 84 118 V 136 M 84 114 C 84 106, 106 106, 106 114 V 134"
                stroke={inkColor}
                strokeWidth={2.2}
                strokeLinecap="round"
                fill="none"
              />
              {/* Extended Middle & Index joint creases & nail highlights */}
              <G transform="rotate(-12, 114, 120)">
                <Path d="M 109 60 Q 114 63 119 60 M 109 85 Q 114 88 119 85" stroke={inkColor} strokeWidth={1.8} strokeLinecap="round" fill="none" />
                <Rect x={109} y={36} width={10} height={9} rx={4.5} fill="rgba(255,255,255,0.55)" />
              </G>
              <G transform="rotate(13, 141, 122)">
                <Path d="M 136 65 Q 141 68 146 65 M 136 89 Q 141 92 146 89" stroke={inkColor} strokeWidth={1.8} strokeLinecap="round" fill="none" />
                <Rect x={136} y={42} width={10} height={9} rx={4.5} fill="rgba(255,255,255,0.55)" />
              </G>
              {/* Tucked thumb contour line */}
              <Path
                d="M 153 152 C 159 135, 148 124, 129 127 L 95 135 C 86 138, 86 149, 95 154"
                stroke={rimDeep}
                strokeWidth={2.2}
                strokeLinecap="round"
                fill="none"
                opacity={0.55}
              />
              <Path d="M 125 136 Q 128 144 123 151" stroke={inkColor} strokeWidth={2} strokeLinecap="round" fill="none" />
            </G>
          )}

          {isFistOrRock && (
            <G>
              {/* Crisp separation lines between curled knuckle pads */}
              <Path
                d="M 85 104 V 128 M 109 98 V 126 M 134 102 V 126"
                stroke={inkColor}
                strokeWidth={2.2}
                strokeLinecap="round"
              />
              {/* Knuckle ridge arcs */}
              <Path
                d="M 67 110 Q 73 106 80 110 M 90 102 Q 97 98 104 102 M 114 98 Q 121 94 129 98 M 139 104 Q 146 100 153 104"
                stroke={inkColor}
                strokeWidth={2.2}
                strokeLinecap="round"
                fill="none"
                opacity={isClenched ? 0.85 : 0.45}
              />
              {/* Tucked thumb contour */}
              <Path
                d="M 156 148 C 162 132, 152 120, 134 123 L 103 130 C 94 133, 94 144, 104 149"
                stroke={rimDeep}
                strokeWidth={2.2}
                strokeLinecap="round"
                fill="none"
                opacity={0.55}
              />
              <Path d="M 129 132 Q 132 140 127 147" stroke={inkColor} strokeWidth={2} strokeLinecap="round" fill="none" />

              {/* Subtle Rock impact crown lines when revealed as Rock */}
              {effectivePose === 'rock' && (
                <G opacity={0.75}>
                  <Path d="M 110 76 L 110 83 M 84 82 L 88 88 M 136 82 L 132 88" stroke={rimColor} strokeWidth={2.6} strokeLinecap="round" />
                </G>
              )}
            </G>
          )}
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
