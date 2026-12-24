// components/rps/HandFigure.tsx
// Articulated stylized SVG Hand Figure for XOET Rock Paper Scissors
import React, { memo, useEffect, useId, useRef, useState } from 'react';
import {
  View,
  Image,
  StyleSheet,
  Animated,
  Easing,
  Platform,
  AccessibilityInfo,
} from 'react-native';
import Svg, {
  Defs,
  RadialGradient,
  Stop,
  Circle,
} from 'react-native-svg';
import { Pose, Phase, RoundOutcome } from '../../lib/rps/rpsTypes';
import { rpsPalette } from './rpsDesignTokens';

const GLOVES_CYAN = require('../../assets/images/rps-gloves-cyan.webp');
const GLOVES_ROSE = require('../../assets/images/rps-gloves-rose.webp');
const SPRITE_FRAME_RATIO = 432 / 600; // exact 1296x600 sheet / 3 horizontal frames

interface HandFigureProps {
  side: 'top' | 'bottom';
  isBlue?: boolean;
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
  isBlue,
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
  const useBlueTeam = typeof isBlue === 'boolean' ? isBlue : isTop;
  const toward = isTop ? 1 : -1;
  const useNative = Platform.OS !== 'web';

  const rimColor = useBlueTeam ? '#24caff' : '#ff3851';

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
  const frameIndex = effectivePose === 'paper' ? 1 : effectivePose === 'scissors' ? 2 : 0;

  // Exact 432x600 sprite cell centered inside handWidth x handHeight
  const frameH = handHeight;
  const frameW = Math.round(frameH * SPRITE_FRAME_RATIO);
  const sheetW = frameW * 3;
  // Fist is shorter than open fingers — boost scale anchored near cuff
  const rockZoom = isFistOrRock ? 1.12 : 1;

  const rotDeg = motionRot.interpolate({
    inputRange: [-12, 12],
    outputRange: ['-12deg', '12deg'],
  });

  const rimGlowOpacity = isWinner ? 1 : isDraw ? 0.45 : 0;
  const webGlowStyle =
    Platform.OS === 'web'
      ? ({
          filter: isWinner
            ? `drop-shadow(0 0 10px ${rimColor}) drop-shadow(0 0 28px ${rimColor}66)`
            : `drop-shadow(0 0 14px ${rimColor}44)`,
        } as any)
      : {};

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
            left: (handWidth - frameW * 1.45) / 2,
            width: frameW * 1.45,
            height: handHeight * 0.86,
            opacity: rimGlowOpacity,
          }}
        >
          <Svg width="100%" height="100%" viewBox="0 0 100 100">
            <Defs>
              <RadialGradient id={`rimGlow_${uid}`} cx="50%" cy="50%" r="50%">
                <Stop offset="0%" stopColor={rimColor} stopOpacity={0.44} />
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
          left: (handWidth - frameW * 1.35) / 2,
          width: frameW * 1.35,
          height: handHeight * 0.80,
          opacity: impactGlowOpacity,
        }}
      >
        <Svg width="100%" height="100%" viewBox="0 0 100 100">
          <Defs>
            <RadialGradient id={`impactGlow_${uid}`} cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor={rimColor} stopOpacity={0.62} />
              <Stop offset="55%" stopColor={rimColor} stopOpacity={0.18} />
              <Stop offset="100%" stopColor={rimColor} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={50} cy={50} r={48} fill={`url(#impactGlow_${uid})`} />
        </Svg>
      </Animated.View>

      {/* 3D Glossy Cartoon Gloved Hand Sprite (432x600 per pose frame) */}
      <View
        style={[
          {
            position: 'absolute',
            top: 0,
            left: (handWidth - frameW) / 2,
            width: frameW,
            height: frameH,
            overflow: 'hidden',
            transform: [{ scale: rockZoom }],
          },
          Platform.OS === 'web' ? ({ transformOrigin: '50% 80%' } as any) : null,
          webGlowStyle,
        ]}
      >
        <Image
          source={useBlueTeam ? GLOVES_CYAN : GLOVES_ROSE}
          style={{
            position: 'absolute',
            top: 0,
            left: -frameIndex * frameW,
            width: sheetW,
            height: frameH,
          }}
          resizeMode="stretch"
        />
      </View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  figureWrap: {
    position: 'absolute',
  },
});
