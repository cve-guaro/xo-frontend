// components/game/SpinWheel.tsx
// ────────────────────────────────────────────────────────────────────────────
// Animated multiplayer spin wheel for the Spin game.
// Receives player data + winning slice from server, then animates.
// ────────────────────────────────────────────────────────────────────────────
import React, { useRef, useEffect, useState, memo } from "react";
import { View, Animated, Easing, StyleSheet, Text, Platform } from "react-native";
import Svg, { Circle, Path, G, Rect, Line, Text as SvgText, Defs, RadialGradient, Stop, LinearGradient } from "react-native-svg";
import { initPinTickAudio, playPinTick, playWhooshSound, startSpinSoundLoop, stopSpinSoundLoop } from "../../lib/pinTickAudio";
import { useReducedMotion } from "../../lib/motion";

export const SPIN_PALETTE = [
  { name: 'Bitcoin Gold',     light: '#F59E0B', mid: '#D97706', dark: '#78350F', hex: '#F59E0B', accent: '#FEF08A' },
  { name: 'Emerald Green',    light: '#10B981', mid: '#059669', dark: '#064E3B', hex: '#10B981', accent: '#6EE7B7' },
  { name: 'Turquoise Cyan',   light: '#06B6D4', mid: '#0891B2', dark: '#0E7490', hex: '#06B6D4', accent: '#67E8F9' },
  { name: 'Bright Orange',    light: '#F97316', mid: '#EA580C', dark: '#7C2D12', hex: '#F97316', accent: '#FDBA74' },
  { name: 'Crimson Red',      light: '#EF4444', mid: '#DC2626', dark: '#7F1D1D', hex: '#EF4444', accent: '#FCA5A5' },
  { name: 'Cobalt Blue',      light: '#00A2E8', mid: '#0284C7', dark: '#0369A1', hex: '#00A2E8', accent: '#BAE6FD' },
  { name: 'Magenta Pink',     light: '#EC4899', mid: '#DB2777', dark: '#831843', hex: '#EC4899', accent: '#FBCFE8' },
  { name: 'Sea Green / Mint', light: '#14B8A6', mid: '#0D9488', dark: '#134E4A', hex: '#14B8A6', accent: '#5EEAD4' },
  { name: 'Ruby Scarlet',     light: '#E11D48', mid: '#BE123C', dark: '#881337', hex: '#E11D48', accent: '#FDA4AF' },
  { name: 'Amber Glow',       light: '#FBBF24', mid: '#D97706', dark: '#78350F', hex: '#FBBF24', accent: '#FEF3C7' },
];

export const getPlayerPalette = (player: any, idx: number, _currentUserId?: string) => {
  // Deterministic color assignment across ALL devices:
  // 1. If player has a canonical seatIndex (0 to 9), use it directly.
  if (typeof player?.seatIndex === "number" && player.seatIndex >= 0) {
    return SPIN_PALETTE[player.seatIndex % SPIN_PALETTE.length];
  }
  // 2. Use canonical slice/seat index so slices and list items match 1:1 on every device
  if (typeof idx === "number" && idx >= 0) {
    return SPIN_PALETTE[idx % SPIN_PALETTE.length];
  }
  // 3. Fallback: deterministic string hash
  const key = String(player?.userId || player?.id || player?.username || "");
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return SPIN_PALETTE[hash % SPIN_PALETTE.length];
};

type Player = {
  userId: string;
  username: string;
  seatIndex: number;
  avatar?: string | null;
  stake?: number;
  percent?: number;
  isUser?: boolean;
};

type SpinWheelProps = {
  size: number;
  players: Player[];
  isSpinning: boolean;
  winningSlice?: number | null;
  winnerId?: string | null;
  winnerName?: string | null;
  prizeAmount?: number | null;
  spinDuration?: number; // ms
  onSpinComplete?: () => void;
  status: "waiting" | "locked" | "spinning" | "resolved" | "paid" | "cancelled" | "idle";
  mode?: "5_PLAYER" | "RAIL";
  speakingUserIds?: string[];
  countdown?: number;
  countdownText?: string;
  currentUserId?: string;
  flashingUserIds?: string[];
};

const EMPTY_RAIL_SEGMENTS = 6;

const polarToCartesian = (cx: number, cy: number, r: number, angleInDegrees: number) => {
  const angleInRadians = (angleInDegrees - 90) * Math.PI / 180.0;
  return {
    x: cx + r * Math.cos(angleInRadians),
    y: cy + r * Math.sin(angleInRadians),
  };
};

const getArcPath = (cx: number, cy: number, r: number, startAngle: number, endAngle: number) => {
  if (endAngle - startAngle >= 359.9) {
    // Full circle path using two 180-deg arcs so single-player 100% slice fills properly in SVG
    return [
      "M", cx, cy - r,
      "A", r, r, 0, 1, 1, cx, cy + r,
      "A", r, r, 0, 1, 1, cx, cy - r,
      "Z",
    ].join(" ");
  }
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";
  return [
    "M", cx, cy,
    "L", start.x, start.y,
    "A", r, r, 0, largeArcFlag, 0, end.x, end.y,
    "Z",
  ].join(" ");
};

// Image 2 Separated Bounded Slice Helper (draws distinct plaque/wedge with angular gaps)
const getSeparatedSlicePath = (
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startAngle: number,
  endAngle: number,
  gapDeg: number = 1.4
) => {
  const span = endAngle - startAngle;
  const actualGap = Math.min(gapDeg, span * 0.15);
  const a1 = startAngle + actualGap;
  const a2 = endAngle - actualGap;
  const largeArcFlag = (a2 - a1) <= 180 ? "0" : "1";

  const pOuterStart = polarToCartesian(cx, cy, outerR, a1);
  const pOuterEnd = polarToCartesian(cx, cy, outerR, a2);
  const pInnerEnd = polarToCartesian(cx, cy, innerR, a2);
  const pInnerStart = polarToCartesian(cx, cy, innerR, a1);

  return [
    "M", pInnerStart.x, pInnerStart.y,
    "L", pOuterStart.x, pOuterStart.y,
    "A", outerR, outerR, 0, largeArcFlag, 1, pOuterEnd.x, pOuterEnd.y,
    "L", pInnerEnd.x, pInnerEnd.y,
    "A", innerR, innerR, 0, largeArcFlag, 0, pInnerStart.x, pInnerStart.y,
    "Z",
  ].join(" ");
};

const SpinWheel = memo(function SpinWheel({
  size,
  players,
  isSpinning,
  winningSlice,
  winnerId,
  winnerName,
  prizeAmount,
  spinDuration = 5000,
  onSpinComplete,
  status,
  mode = "RAIL",
  speakingUserIds = [],
  countdown,
  countdownText,
  currentUserId,
  flashingUserIds = [],
}: SpinWheelProps) {
  const rotation = useRef(new Animated.Value(0)).current;
  const needleAnim = useRef(new Animated.Value(0)).current;
  const currentAngleRef = useRef(0);
  const idleAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const hasSpunRef = useRef(false);
  const listenerIdRef = useRef<string | null>(null);
  const spinAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const targetAngleRef = useRef<number>(0);
  const resolvedSliceIdxRef = useRef<number>(-1);
  const [winningSliceFinal, setWinningSliceFinal] = useState<number | null>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    initPinTickAudio();
    const id = rotation.addListener(({ value }) => {
      currentAngleRef.current = value;
    });
    return () => {
      rotation.removeListener(id);
    };
  }, [rotation]);

  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.44;
  const is5Player = mode === "5_PLAYER";

  // Real active players only (zero demo fallbacks)
  const activePlayers = React.useMemo(() => (players && players.length > 0 ? players : []), [players]);
  const hasRealPlayers = activePlayers.length > 0;
  const playerCount = is5Player ? 5 : (hasRealPlayers ? activePlayers.length : EMPTY_RAIL_SEGMENTS);
  const angleStep = 360 / playerCount;

  const hasStakes = activePlayers.some(p => (p as any).stake && (p as any).stake > 0);
  const totalStake = activePlayers.reduce((sum, p) => sum + Number((p as any).stake || 0), 0);

  // Pre-calculate slices cleanly, centering slice 0 directly at 12 o'clock (0 deg)
  const slices = React.useMemo(() => {
    const slice0Angle = (hasStakes && totalStake > 0 && !is5Player && hasRealPlayers)
      ? ((Number((activePlayers[0] as any)?.stake || 0) / totalStake) * 360)
      : angleStep;
    let currentAngle = -slice0Angle / 2;
    return Array.from({ length: playerCount }).map((_, idx) => {
      const startAngle = currentAngle;
      const angle = (hasStakes && totalStake > 0 && !is5Player && hasRealPlayers)
        ? (Number((activePlayers[idx] as any)?.stake || 0) / totalStake) * 360
        : angleStep;
      const endAngle = startAngle + angle;
      currentAngle = endAngle;
      return { idx, startAngle, angle, endAngle };
    });
  }, [playerCount, hasStakes, totalStake, activePlayers, angleStep, is5Player, hasRealPlayers]);

  // Reset wheel upright and centered at 12 o'clock ONLY when in "waiting" state for a new round
  useEffect(() => {
    if (status === "waiting" && !isSpinning) {
      if (idleAnimRef.current) {
        idleAnimRef.current.stop();
        idleAnimRef.current = null;
      }
      rotation.setValue(0);
      currentAngleRef.current = 0;
      hasSpunRef.current = false;
      setWinningSliceFinal(null);
    }
  }, [status, isSpinning, rotation]);

  // Trigger spin animation — executes whenever isSpinning or status === "spinning"
  useEffect(() => {
    if ((isSpinning || status === "spinning") && !hasSpunRef.current) {
      hasSpunRef.current = true;

      // Stop idle animation immediately
      if (idleAnimRef.current) {
        idleAnimRef.current.stop();
        idleAnimRef.current = null;
      }

      // Resolve target slice. Prefer server winningSlice, fallback to winnerId lookup, or default to 0
      let resolvedSliceIdx = -1;
      const validSliceCount = slices.length > 0 ? slices.length : 1;
      if (typeof winningSlice === "number" && winningSlice >= 0 && winningSlice < validSliceCount) {
        resolvedSliceIdx = winningSlice;
      } else if (winnerId && players && players.length > 0) {
        const winnerPlayer = players.find(p => String(p.userId) === String(winnerId));
        if (winnerPlayer) {
          const sIdx = (is5Player && typeof winnerPlayer.seatIndex === "number" && winnerPlayer.seatIndex >= 0)
            ? winnerPlayer.seatIndex
            : players.indexOf(winnerPlayer);
          if (sIdx >= 0 && sIdx < validSliceCount) {
            resolvedSliceIdx = sIdx;
          }
        }
      }
      // Guaranteed safe fallback to slice 0 so the wheel never freezes
      if (resolvedSliceIdx < 0 || resolvedSliceIdx >= validSliceCount) {
        resolvedSliceIdx = 0;
      }

      initPinTickAudio();
      playWhooshSound();

      // Track each of the 20 rim pins passing the top needle (every 18 degrees)
      const PIN_COUNT = 20;
      const pinAngle = 360 / PIN_COUNT; // 18 degrees
      let lastPinHit = Math.floor(currentAngleRef.current / pinAngle);
      let lastTickTs = 0;

      if (listenerIdRef.current !== null) {
        rotation.removeListener(listenerIdRef.current);
      }

      const listenerId = rotation.addListener(({ value }) => {
        const pinHit = Math.floor(value / pinAngle);
        if (pinHit > lastPinHit) {
          lastPinHit = pinHit;
          const now = Date.now();
          // Rate-limit needle jiggle and tick clicks to prevent JS thread freeze
          if (now - lastTickTs > 38) {
            lastTickTs = now;
            playPinTick(0.85);

            needleAnim.setValue(1);
            Animated.timing(needleAnim, {
              toValue: 0,
              duration: 40,
              useNativeDriver: Platform.OS !== "web",
            }).start();
          }
        }
      });
      listenerIdRef.current = listenerId;

      // Calculate exact center angle of winning slice from precomputed slices
      const targetSlice = slices[resolvedSliceIdx] || { startAngle: 0, endAngle: 360 / validSliceCount };
      const sliceCenterAngle = (targetSlice.startAngle + targetSlice.endAngle) / 2;

      // Start seamlessly from current idle drift position
      const curAngle = currentAngleRef.current;
      const baseRevs = Math.ceil(curAngle / 360) * 360;
      const fullRotations = reducedMotion ? 1 : 8; // calm settle under reduced motion
      const finalStopAngle = ((360 - sliceCenterAngle) % 360 + 360) % 360;
      const targetAngle = baseRevs + fullRotations * 360 + finalStopAngle;
      targetAngleRef.current = targetAngle;
      resolvedSliceIdxRef.current = resolvedSliceIdx;

      const anim = reducedMotion
        ? Animated.timing(rotation, {
            toValue: targetAngle,
            duration: 320,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: Platform.OS !== "web",
          })
        : Animated.sequence([
            Animated.timing(rotation, {
              toValue: curAngle - 6,
              duration: 200,
              easing: Easing.bezier(0.4, 0, 0.2, 1),
              useNativeDriver: Platform.OS !== "web",
            }),
            Animated.timing(rotation, {
              toValue: targetAngle,
              duration: Math.max(spinDuration - 200, 2000),
              easing: Easing.bezier(0.12, 0.9, 0.2, 1),
              useNativeDriver: Platform.OS !== "web",
            }),
          ]);
      spinAnimRef.current = anim;

      anim.start(({ finished }) => {
        if (finished) {
          if (listenerIdRef.current !== null) {
            rotation.removeListener(listenerIdRef.current);
            listenerIdRef.current = null;
          }
          stopSpinSoundLoop();
          setWinningSliceFinal(resolvedSliceIdx);
          onSpinComplete?.();
        }
      });
    }

    return () => {
      // Do not reset rotation on unmount/re-render; only clean up active audio/listeners
      if (listenerIdRef.current !== null) {
        rotation.removeListener(listenerIdRef.current);
        listenerIdRef.current = null;
      }
    };
  }, [isSpinning, winningSlice, winnerId, status, players, hasStakes, totalStake, angleStep, is5Player, spinDuration, onSpinComplete, slices, rotation, reducedMotion]);

  // Tab-switch / background recovery: immediate catch-up when browser returns to tab
  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        const isEnded = status === "resolved" || status === "paid" || (!isSpinning && status !== "spinning");
        if (isEnded && hasSpunRef.current) {
          if (spinAnimRef.current) {
            spinAnimRef.current.stop();
            spinAnimRef.current = null;
          }
          if (listenerIdRef.current !== null) {
            rotation.removeListener(listenerIdRef.current);
            listenerIdRef.current = null;
          }
          stopSpinSoundLoop();
          if (targetAngleRef.current > 0) {
            rotation.setValue(targetAngleRef.current);
            currentAngleRef.current = targetAngleRef.current;
          }
          if (resolvedSliceIdxRef.current >= 0) {
            setWinningSliceFinal(resolvedSliceIdxRef.current);
          }
          onSpinComplete?.();
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [status, isSpinning, onSpinComplete, rotation]);

  // Active winner state: NEVER reveal/highlight winner while the wheel is still spinning!
  const wheelStillSpinning = Boolean(isSpinning || (status === "spinning" && winningSliceFinal === null));
  const hasWinner = !wheelStillSpinning && (winningSliceFinal !== null || status === "resolved" || status === "paid");
  const activeWinningSlice = hasWinner
    ? (typeof winningSliceFinal === "number" && winningSliceFinal >= 0
        ? winningSliceFinal
        : typeof winningSlice === "number" && winningSlice >= 0
        ? winningSlice
        : null)
    : null;

  const winningPlayer = (typeof activeWinningSlice === "number" && activeWinningSlice >= 0 && activeWinningSlice < activePlayers.length)
    ? activePlayers[activeWinningSlice]
    : (winnerId ? activePlayers.find(p => String(p.userId) === String(winnerId)) : null);

  const winnerDisplayName = winnerName || (winningPlayer as any)?.username || (winningPlayer as any)?.display_name || (winningPlayer ? `user_${(activeWinningSlice || 0) + 1}` : "WINNER");
  const winnerPrize = prizeAmount || (totalStake > 0 ? totalStake : (is5Player ? 500 : 1000));

  const activeRotateStyle = rotation.interpolate({
    inputRange: [0, 360],
    outputRange: ["0deg", "360deg"],
  });

  const needleRotate = needleAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "-13deg"],
  });
  const needlePivotY = cy - r * 1.16;

  // Collapsed/hidden layouts can briefly report a negative size (window tab-switch
  // on web reports width ≈ 1). Rendering the SVG with a negative size spams
  // "attribute r: A negative value is not valid" and breaks the wheel — skip it.
  if (!size || size <= 0) return null;

  return (
    <View style={[styles.container, { width: size, height: size }]} pointerEvents="none">
      {/* Subtle Ambient Background Accent (No heavy drop shadow) */}
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          width: size * 1.1,
          height: size * 1.1,
          left: -size * 0.05,
          top: -size * 0.05,
          borderRadius: (size * 1.1) / 2,
          backgroundColor: hasWinner
            ? "rgba(250, 204, 21, 0.12)"
            : status === "locked"
            ? "rgba(244, 63, 94, 0.08)"
            : (isSpinning || status === "spinning")
            ? "rgba(242, 193, 78, 0.08)"
            : "rgba(56, 189, 248, 0.05)",
          zIndex: 0,
        }}
      />

      {/* Animated wheel */}
      <Animated.View
        style={{
          transform: [{ rotate: activeRotateStyle }],
          width: size,
          height: size,
          zIndex: 2,
          ...(Platform.OS === "web" ? ({ willChange: "transform", touchAction: "pan-y" } as any) : {}),
        }}
      >
        <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <Defs>
            <RadialGradient id="spinGlow" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor="#00BFFF" stopOpacity={0.25} />
              <Stop offset="100%" stopColor="#00BFFF" stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id="centerHubGrad" cx="50%" cy="50%" r="50%" fx="30%" fy="30%">
              <Stop offset="0%" stopColor="#ffffff" />
              <Stop offset="35%" stopColor="#fde047" />
              <Stop offset="75%" stopColor="#ca8a04" />
              <Stop offset="100%" stopColor="#854d0e" />
            </RadialGradient>
            <RadialGradient id="wheelGlow" cx="50%" cy="50%" r="50%" fx="50%" fy="50%">
              <Stop offset="0%" stopColor="#FF1744" stopOpacity={0.35} />
              <Stop offset="70%" stopColor="#FF1744" stopOpacity={0.10} />
              <Stop offset="100%" stopColor="#FF1744" stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id="goldRimGrad" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor="#92400e" />
              <Stop offset="25%" stopColor="#d97706" />
              <Stop offset="65%" stopColor="#b45309" />
              <Stop offset="100%" stopColor="#78350f" />
            </RadialGradient>
            <LinearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor="#fde047" />
              <Stop offset="50%" stopColor="#ca8a04" />
              <Stop offset="100%" stopColor="#854d0e" />
            </LinearGradient>

            {/* Red Stadium Pill Gradients (Rail Spin Mode) */}
            <LinearGradient id="redPillGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor="#1e1b2e" />
              <Stop offset="50%" stopColor="#121629" />
              <Stop offset="100%" stopColor="#090c18" />
            </LinearGradient>
            <RadialGradient id="redPillGlow" cx="50%" cy="50%" r="50%">
              <Stop offset="25%" stopColor="#ef4444" stopOpacity={0.45} />
              <Stop offset="100%" stopColor="#ef4444" stopOpacity={0} />
            </RadialGradient>

            {/* Arcade Metallic Dark-Navy Bezel + Glowing Crimson LED Bulbs */}
            <LinearGradient id="arcadeBezelGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor="#2D3A54" />
              <Stop offset="45%" stopColor="#161F33" />
              <Stop offset="100%" stopColor="#0B101D" />
            </LinearGradient>
            <RadialGradient id="arcadeLedGrad" cx="35%" cy="35%" r="65%">
              <Stop offset="0%" stopColor="#FFD6DC" />
              <Stop offset="55%" stopColor="#FF4D67" />
              <Stop offset="100%" stopColor="#9F1239" />
            </RadialGradient>
            <RadialGradient id="arcadeInnerShadow" cx="50%" cy="50%" r="50%">
              <Stop offset="76%" stopColor="#000000" stopOpacity={0} />
              <Stop offset="95%" stopColor="#000000" stopOpacity={0.38} />
              <Stop offset="100%" stopColor="#000000" stopOpacity={0.68} />
            </RadialGradient>
            <LinearGradient id="arcadeWheelGloss" x1="0%" y1="0%" x2="0%" y2="55%">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.20} />
              <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={0} />
            </LinearGradient>
            <RadialGradient id="arcadeCenterHub" cx="35%" cy="25%" r="75%">
              <Stop offset="0%" stopColor="#182238" />
              <Stop offset="70%" stopColor="#0E1525" />
              <Stop offset="100%" stopColor="#070B14" />
            </RadialGradient>

            {/* Per-slice radial gradient matching player's distinct palette */}
            <RadialGradient id="emptySliceGrad" cx="50%" cy="50%" r="50%">
              <Stop offset="15%" stopColor="#080e1c" />
              <Stop offset="70%" stopColor="#0d172a" />
              <Stop offset="100%" stopColor="#132038" />
            </RadialGradient>
            <RadialGradient id="active5pSliceGrad" cx="50%" cy="50%" r="50%">
              <Stop offset="15%" stopColor="#7f1d1d" />
              <Stop offset="65%" stopColor="#dc2626" />
              <Stop offset="100%" stopColor="#b91c1c" />
            </RadialGradient>

            {slices.map(({ idx }) => {
              const player = is5Player
                ? (players.find(p => p.seatIndex === idx) || (players[idx]?.seatIndex === undefined ? players[idx] : undefined))
                : activePlayers[idx];
              const pal = getPlayerPalette(player, idx, currentUserId);
              return (
                <RadialGradient key={`sliceGrad_${idx}`} id={`sliceGrad_${idx}`} cx="50%" cy="50%" r="50%">
                  <Stop offset="10%" stopColor={pal.light} />
                  <Stop offset="58%" stopColor={pal.mid} />
                  <Stop offset="100%" stopColor={pal.dark} />
                </RadialGradient>
              );
            })}
          </Defs>

          {/* Outer Metallic Dark-Navy Bezel + Backing Plate */}
          <Circle cx={cx} cy={cy} r={r * 1.095} fill="url(#arcadeBezelGrad)" />
          <Circle cx={cx} cy={cy} r={r * 1.095} fill="none" stroke="rgba(148,163,184,0.22)" strokeWidth={1.2} />
          <Circle cx={cx} cy={cy} r={r} fill="#0A0D14" />

          {/* Slices (Bounded, Separated Slices matching Image 2 Inspiration) */}
          <G>
            {slices.map(({ idx, startAngle, angle, endAngle }) => {
              const sliceInnerR = r * 0.35;
              const sliceOuterR = r * 0.97;
              const sliceGap = 1.4;
              const textAngle = startAngle + angle / 2;
              
              let player: Player | undefined;
              if (is5Player) {
                player = players.find(p => p.seatIndex === idx) || (players[idx]?.seatIndex === undefined ? players[idx] : undefined);
              } else if (hasRealPlayers) {
                player = activePlayers[idx];
              }

              const isEmptySeat = !player;
              const pal = getPlayerPalette(player, idx, currentUserId);
              const rawPlayerName = player ? ((player as any).display_name || player.username || `player_${idx + 1}`) : "";
              const cleanUsername = String(rawPlayerName).trim().slice(0, 10);
              const initialChar = (cleanUsername.charAt(0) || "P").toUpperCase();
              const rawStake = Number((player as any)?.stake || 100);
              const seatFill = isEmptySeat
                ? (idx % 2 === 0 ? "#0c1528" : "#101b33")
                : `url(#sliceGrad_${idx})`;

              const percentStr = is5Player
                ? "20%"
                : ((player as any)?.percent
                  ? `${(player as any).percent}%`
                  : (totalStake > 0 && (player as any)?.stake)
                  ? `${Math.round(((player as any).stake / totalStake) * 100)}%`
                  : `${Math.round(100 / Math.max(1, activePlayers.length))}%`);

              const isWinningSlice = Boolean(hasWinner && activeWinningSlice === idx);
              const sliceOpacity = hasWinner ? (isWinningSlice ? 1.0 : 0.25) : 1.0;
              const isFlashing = Boolean(player && flashingUserIds.includes(String(player.userId)));

              // Visual center point of this slice wedge
              const midR = is5Player
                ? r * 0.69
                : (hasRealPlayers && activePlayers.length === 1)
                ? r * 0.58
                : r * 0.63;
              const centerPos = polarToCartesian(cx, cy, midR, textAngle);

              // Radial text rotation (keeps single-player 12 o'clock upright)
              const normAngle = ((textAngle % 360) + 360) % 360;
              const rot = (normAngle > 90 && normAngle < 270) ? normAngle - 180 : normAngle;

              return (
                <G key={idx} opacity={sliceOpacity}>
                  {/* Slice Segment */}
                  <Path
                    d={is5Player
                      ? getSeparatedSlicePath(cx, cy, sliceInnerR, sliceOuterR, startAngle, endAngle, sliceGap)
                      : getArcPath(cx, cy, r, startAngle, endAngle)}
                    fill={seatFill}
                    stroke={isWinningSlice ? "#facc15" : is5Player ? (isEmptySeat ? "#24324d" : "rgba(255, 255, 255, 0.35)") : (isEmptySeat ? "#18243d" : "#070b18")}
                    strokeWidth={isWinningSlice ? 2.5 : is5Player ? 1.4 : 1.6}
                  />

                  {/* Inset Arc Accent (Top Edge Highlight) */}
                  {is5Player && !isEmptySeat && (
                    <Path
                      d={getSeparatedSlicePath(cx, cy, sliceOuterR - 3.5, sliceOuterR - 0.5, startAngle, endAngle, sliceGap)}
                      fill="rgba(255, 255, 255, 0.28)"
                    />
                  )}

                  {/* Reaction Flash Glow when this player adds a bet */}
                  {isFlashing && (
                    <Path
                      d={getArcPath(cx, cy, r, startAngle, endAngle)}
                      fill="#ffffff"
                      opacity={0.35}
                    />
                  )}

                  {/* Slices Content */}
                  {isEmptySeat ? (
                    <G transform={`translate(${centerPos.x}, ${centerPos.y}) rotate(${rot})`}>
                      <SvgText
                        x={0}
                        y={0}
                        fill="#475569"
                        fontSize={Math.min(size * 0.032, 10.5)}
                        fontWeight="700"
                        fontFamily="Inter, sans-serif"
                        textAnchor="middle"
                        alignmentBaseline="middle"
                        letterSpacing={0.6}
                      >
                        {is5Player ? "OPEN" : "WAIT"}
                      </SvgText>
                    </G>
                  ) : is5Player ? (
                    (() => {
                      const wedgeScale = Math.min(1, size / 310);
                      const maxPillW = Math.round(86 * wedgeScale);
                      const minPillW = Math.round(48 * wedgeScale);
                      const pillW = Math.min(Math.max(cleanUsername.length * 6.4 * wedgeScale + 14, minPillW), maxPillW);
                      const badgeFs = Math.min(size * 0.032, 10.5);
                      const stakeFs = Math.min(size * 0.034, 11);
                      return (
                        <G transform={`translate(${centerPos.x}, ${centerPos.y}) rotate(${rot})`}>
                          {isWinningSlice && (
                            <Path
                              d="M -7 -36 L -9 -45 L -3 -41 L 0 -48 L 3 -41 L 9 -45 L 7 -36 Z"
                              fill="#facc15"
                              stroke="#ca8a04"
                              strokeWidth={0.8}
                            />
                          )}

                          {/* Player monogram circle */}
                          <Circle cx={0} cy={-15} r={Math.min(size * 0.04, 12)} fill="rgba(7, 11, 24, 0.78)" stroke="rgba(255,255,255,0.85)" strokeWidth={1.4} />
                          <SvgText
                            x={0}
                            y={-14.5}
                            fill="#ffffff"
                            fontSize={Math.min(size * 0.033, 11)}
                            fontWeight="800"
                            fontFamily="'Plus Jakarta Sans', 'Inter', system-ui, sans-serif"
                            textAnchor="middle"
                            alignmentBaseline="central"
                          >
                            {initialChar}
                          </SvgText>

                          {/* Crisp dark pill badge for username (zero stroke distortion) */}
                          <Rect
                            x={-pillW / 2}
                            y={-1}
                            width={pillW}
                            height={15}
                            rx={7.5}
                            fill="rgba(7, 11, 24, 0.72)"
                            stroke="rgba(255, 255, 255, 0.16)"
                            strokeWidth={0.8}
                          />
                          <SvgText
                            x={0}
                            y={6.8}
                            fill="#ffffff"
                            fontSize={badgeFs}
                            fontWeight="700"
                            fontFamily="'Plus Jakarta Sans', 'Inter', system-ui, sans-serif"
                            textAnchor="middle"
                            alignmentBaseline="central"
                            letterSpacing={0.2}
                          >
                            {cleanUsername}
                          </SvgText>

                          {/* Sharp shadowed gold stake */}
                          <SvgText
                            x={0.6}
                            y={21.6}
                            fill="rgba(0, 0, 0, 0.65)"
                            fontSize={stakeFs}
                            fontWeight="800"
                            fontFamily="'Plus Jakarta Sans', 'Inter', system-ui, sans-serif"
                            textAnchor="middle"
                            alignmentBaseline="central"
                          >
                            {rawStake} ETB
                          </SvgText>
                          <SvgText
                            x={0}
                            y={21}
                            fill="#fde047"
                            fontSize={stakeFs}
                            fontWeight="800"
                            fontFamily="'Plus Jakarta Sans', 'Inter', system-ui, sans-serif"
                            textAnchor="middle"
                            alignmentBaseline="central"
                          >
                            {rawStake} ETB
                          </SvgText>
                        </G>
                      );
                    })()
                  ) : (
                    /* Rail Mode Clean Typography — Name & Amount ONLY (percentages removed per request) */
                    (() => {
                      if (angle < 12) return null;
                      const isTinySlice = angle < 28;
                      const isCompactSlice = angle < 48;
                      const wedgeScale = Math.min(1, size / 300);
                      const shortName = cleanUsername.length > 8 ? `${cleanUsername.slice(0, 7)}…` : cleanUsername;
                      const labelText = isCompactSlice ? shortName : cleanUsername;
                      const pillW = Math.min(Math.max(labelText.length * 6.2 * wedgeScale + 14, Math.round(44 * wedgeScale)), Math.round((isCompactSlice ? 76 : 98) * wedgeScale));
                      const stakeFs = Math.min(size * (isTinySlice ? 0.030 : isCompactSlice ? 0.033 : 0.044), isTinySlice ? 9.5 : isCompactSlice ? 10.5 : 14);
                      const nameFs = Math.min(size * (isCompactSlice ? 0.028 : 0.034), isCompactSlice ? 9.5 : 11);
                      if (isTinySlice) {
                        return (
                          <G transform={`translate(${centerPos.x}, ${centerPos.y}) rotate(${rot})`}>
                            {isWinningSlice && (
                              <Path
                                d="M -6 -20 L -8 -27 L -2 -24 L 0 -29 L 2 -24 L 8 -27 L 6 -20 Z"
                                fill="#facc15"
                                stroke="#ca8a04"
                                strokeWidth={0.8}
                              />
                            )}
                            <SvgText
                              x={0}
                              y={0}
                              fill="#ffffff"
                              fontSize={stakeFs}
                              fontWeight="800"
                              fontFamily="'Lexend', 'Inter', system-ui, sans-serif"
                              textAnchor="middle"
                              alignmentBaseline="central"
                            >
                              {rawStake}
                            </SvgText>
                          </G>
                        );
                      }
                      if (isCompactSlice) {
                        return (
                          <G transform={`translate(${centerPos.x}, ${centerPos.y}) rotate(${rot})`}>
                            {isWinningSlice && (
                              <Path
                                d="M -6 -24 L -8 -32 L -2 -28 L 0 -34 L 2 -28 L 8 -32 L 6 -24 Z"
                                fill="#facc15"
                                stroke="#ca8a04"
                                strokeWidth={0.8}
                              />
                            )}
                            <SvgText
                              x={0}
                              y={-9}
                              fill="#ffffff"
                              fontSize={stakeFs}
                              fontWeight="800"
                              fontFamily="'Lexend', 'Inter', system-ui, sans-serif"
                              textAnchor="middle"
                              alignmentBaseline="central"
                            >
                              {rawStake} ETB
                            </SvgText>
                            <Rect
                              x={-pillW / 2}
                              y={2}
                              width={pillW}
                              height={15}
                              rx={7.5}
                              fill="rgba(10, 13, 20, 0.78)"
                              stroke="rgba(255, 255, 255, 0.16)"
                              strokeWidth={0.8}
                            />
                            <SvgText
                              x={0}
                              y={9.5}
                              fill="#ffffff"
                              fontSize={nameFs}
                              fontWeight="700"
                              fontFamily="'Inter', system-ui, sans-serif"
                              textAnchor="middle"
                              alignmentBaseline="central"
                            >
                              {labelText}
                            </SvgText>
                          </G>
                        );
                      }
                      return (
                        <G transform={`translate(${centerPos.x}, ${centerPos.y}) rotate(${rot})`}>
                          {isWinningSlice && (
                            <Path
                              d="M -7 -29 L -9 -38 L -3 -34 L 0 -41 L 3 -34 L 9 -38 L 7 -29 Z"
                              fill="#facc15"
                              stroke="#ca8a04"
                              strokeWidth={0.8}
                            />
                          )}

                          <SvgText
                            x={0.8}
                            y={-9.2}
                            fill="rgba(0, 0, 0, 0.55)"
                            fontSize={stakeFs}
                            fontWeight="900"
                            fontFamily="'Lexend', 'Inter', system-ui, sans-serif"
                            textAnchor="middle"
                            alignmentBaseline="central"
                          >
                            {rawStake} ETB
                          </SvgText>
                          <SvgText
                            x={0}
                            y={-10}
                            fill="#ffffff"
                            fontSize={stakeFs}
                            fontWeight="900"
                            fontFamily="'Lexend', 'Inter', system-ui, sans-serif"
                            textAnchor="middle"
                            alignmentBaseline="central"
                          >
                            {rawStake} ETB
                          </SvgText>

                          {/* Username inside crisp dark-navy pill */}
                          <Rect
                            x={-pillW / 2}
                            y={2}
                            width={pillW}
                            height={17}
                            rx={8.5}
                            fill="rgba(10, 13, 20, 0.80)"
                            stroke="rgba(255, 255, 255, 0.18)"
                            strokeWidth={0.8}
                          />
                          <SvgText
                            x={0}
                            y={10.5}
                            fill="#ffffff"
                            fontSize={nameFs}
                            fontWeight="700"
                            fontFamily="'Inter', system-ui, sans-serif"
                            textAnchor="middle"
                            alignmentBaseline="central"
                            letterSpacing={0.2}
                          >
                            {cleanUsername}
                          </SvgText>
                        </G>
                      );
                    })()
                  )}
                </G>
              );
            })}
          </G>

          {/* Recessed Inner Vignette, Top Gloss & 3D Metallic Beveled Dividers */}
          <Circle cx={cx} cy={cy} r={r} fill="url(#arcadeInnerShadow)" />
          <Circle cx={cx} cy={cy} r={r * 0.99} fill="url(#arcadeWheelGloss)" />
          {activePlayers.length > 1 && slices.map(({ idx, startAngle }) => {
            const pEdge = polarToCartesian(cx, cy, r, startAngle);
            const pRivet = polarToCartesian(cx, cy, r * 0.97, startAngle);
            return (
              <G key={`spoke_${idx}`}>
                <Line x1={cx} y1={cy} x2={pEdge.x} y2={pEdge.y} stroke="#0A0D14" strokeWidth={5.2} strokeLinecap="round" />
                <Line x1={cx} y1={cy} x2={pEdge.x} y2={pEdge.y} stroke="#94A3B8" strokeWidth={2.2} strokeLinecap="round" />
                <Line x1={cx} y1={cy} x2={pEdge.x} y2={pEdge.y} stroke="#FFFFFF" strokeOpacity={0.5} strokeWidth={0.8} strokeLinecap="round" />
                <Circle cx={pRivet.x} cy={pRivet.y} r={Math.max(size * 0.015, 3.5)} fill="#141B2D" stroke="#CBD5E1" strokeWidth={1.2} />
              </G>
            );
          })}

          {/* 24 Glowing Crimson LED Bulbs around the Metallic Dark-Navy Bezel */}
          <Circle cx={cx} cy={cy} r={r} stroke="#0A0D14" strokeWidth={2.2} fill="none" />
          <G>
            {Array.from({ length: 24 }).map((_, i) => {
              const angle = i * (360 / 24);
              const pos = polarToCartesian(cx, cy, r * 1.05, angle);
              const bulbR = Math.max(size * 0.013, 3.2);
              return (
                <G key={`led_${i}`}>
                  <Circle
                    cx={pos.x}
                    cy={pos.y}
                    r={bulbR * 1.75}
                    fill="#FF4D67"
                    opacity={0.28}
                  />
                  <Circle
                    cx={pos.x}
                    cy={pos.y}
                    r={bulbR}
                    fill="url(#arcadeLedGrad)"
                    stroke="#9F1239"
                    strokeWidth={0.7}
                  />
                </G>
              );
            })}
          </G>

        </Svg>
      </Animated.View>

      {/* Glossy Arcade Center Hub Disc (both Real & 5P Spin) */}
      <View style={[StyleSheet.absoluteFillObject, { pointerEvents: "none", zIndex: 6, alignItems: "center", justifyContent: "center" }]} pointerEvents="none">
        {(() => {
          const hubRadius = Math.max(r * 0.34, 34);
          const hubStroke = "#FF4D67";

          return (
            <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
              <Defs>
                <RadialGradient id="hubRimGlow" cx="50%" cy="50%" r="50%">
                  <Stop offset="60%" stopColor={hubStroke} stopOpacity={0.35} />
                  <Stop offset="100%" stopColor={hubStroke} stopOpacity={0} />
                </RadialGradient>
              </Defs>

              <Circle cx={cx} cy={cy} r={hubRadius * 1.32} fill="url(#hubRimGlow)" />
              <Circle cx={cx} cy={cy} r={hubRadius} fill="url(#arcadeCenterHub)" stroke={hubStroke} strokeWidth={3} />

              {is5Player ? (
                isSpinning || status === "spinning" ? (
                  <SvgText
                    x={cx}
                    y={cy}
                    fill="#FF667D"
                    fontSize={Math.max(hubRadius * 0.34, 13)}
                    fontWeight="800"
                    fontFamily="'Lexend', 'Inter', sans-serif"
                    textAnchor="middle"
                    alignmentBaseline="central"
                    letterSpacing={0.8}
                  >
                    SPIN!
                  </SvgText>
                ) : status === "locked" ? (
                  <SvgText
                    x={cx}
                    y={cy}
                    fill="#10B981"
                    fontSize={Math.max(hubRadius * 0.30, 12)}
                    fontWeight="800"
                    fontFamily="'Lexend', 'Inter', sans-serif"
                    textAnchor="middle"
                    alignmentBaseline="central"
                  >
                    LOCKED
                  </SvgText>
                ) : (
                  <G>
                    <SvgText
                      x={cx}
                      y={cy - 7}
                      fill="#FFFFFF"
                      fontSize={Math.max(hubRadius * 0.24, 9.5)}
                      fontWeight="800"
                      fontFamily="'Lexend', 'Inter', sans-serif"
                      textAnchor="middle"
                      alignmentBaseline="central"
                      letterSpacing={0.6}
                    >
                      5-PLAYER
                    </SvgText>
                    <SvgText
                      x={cx}
                      y={cy + 8}
                      fill="#FF667D"
                      fontSize={Math.max(hubRadius * 0.27, 11)}
                      fontWeight="800"
                      fontFamily="'Lexend', 'Inter', sans-serif"
                      textAnchor="middle"
                      alignmentBaseline="central"
                    >
                      {totalStake > 0 ? `${totalStake} ETB` : `${activePlayers.length}/5`}
                    </SvgText>
                  </G>
                )
              ) : (
                (() => {
                  const rawText = isSpinning || status === "spinning"
                    ? "SPIN!"
                    : status === "locked"
                    ? "00:00"
                    : countdownText || (countdown !== undefined ? `00:${String(countdown).padStart(2, "0")}` : "00:11");
                  const isWaiting = rawText === "WAITING" || rawText.includes("WAIT");
                  const displayStr = isWaiting ? "WAIT" : rawText;
                  return (
                    <SvgText
                      x={cx}
                      y={cy + 1}
                      fill={isSpinning || status === "spinning" ? "#FF667D" : "#FFFFFF"}
                      fontSize={Math.max(hubRadius * 0.44, 15)}
                      fontWeight="800"
                      fontFamily="'Lexend', 'Inter', sans-serif"
                      textAnchor="middle"
                      alignmentBaseline="central"
                      letterSpacing={0.4}
                    >
                      {displayStr}
                    </SvgText>
                  );
                })()
              )}
            </Svg>
          );
        })()}
      </View>

      {/* Arcade Shield Top Pointer with Glowing Gem */}
      <Animated.View
        style={[
          StyleSheet.absoluteFillObject,
          {
            pointerEvents: "none",
            zIndex: 10,
            transform: Platform.OS === "web"
              ? [{ rotate: needleRotate }]
              : [
                  { translateX: cx },
                  { translateY: needlePivotY },
                  { rotate: needleRotate },
                  { translateX: -cx },
                  { translateY: -needlePivotY },
                ],
            ...(Platform.OS === "web" ? ({ transformOrigin: `${cx}px ${needlePivotY}px` } as any) : {}),
          },
        ]}
        pointerEvents="none"
      >
        <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          {(() => {
            const pScale = size / 276;
            const pw = 34 * pScale;
            const px = cx - pw / 2;
            const py = Math.max(0, cy - r * 1.12);
            const strokeCol = "#FF4D67";
            return (
              <G transform={`translate(${px}, ${py}) scale(${pScale})`}>
                <Path
                  d="M17 34L3 14V4C3 2.34315 4.34315 1 6 1H28C29.6569 1 31 2.34315 31 4V14L17 34Z"
                  fill="#141B2D"
                  stroke={strokeCol}
                  strokeWidth={2.5}
                />
                <Circle cx={17} cy={12} r={4.5} fill={strokeCol} />
              </G>
            );
          })()}
        </Svg>
      </Animated.View>
    </View>
  );
});

export default SpinWheel;

const styles = StyleSheet.create({
  container: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  glow: {
    position: "absolute",
    backgroundColor: "rgba(124, 58, 237, 0.12)",
  },
  pointer: {
    position: "absolute",
    zIndex: 10,
  },
});
