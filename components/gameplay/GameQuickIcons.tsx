import React, { useEffect, useRef } from "react";
import { Animated, Platform, View } from "react-native";
import Svg, { Path, Polygon, Circle, Rect, Line, Defs, ClipPath, G } from "react-native-svg";
import { useReducedMotion } from "../../lib/motion/useReducedMotion";

interface IconProps {
  size?: number;
  active?: boolean;
}

/** Smoothly crossfades monochrome icon (idle) into full duotone color (hover / press). */
function HoverColorIcon({
  size,
  active,
  mono,
  colored,
}: {
  size: number;
  active: boolean;
  mono: React.ReactNode;
  colored: React.ReactNode;
}) {
  const reducedMotion = useReducedMotion();
  const colorOpacity = useRef(new Animated.Value(active ? 1 : 0)).current;

  useEffect(() => {
    if (reducedMotion) {
      colorOpacity.setValue(active ? 1 : 0);
      return;
    }
    Animated.timing(colorOpacity, {
      toValue: active ? 1 : 0,
      duration: 180,
      useNativeDriver: Platform.OS !== "web",
    }).start();
  }, [active, colorOpacity, reducedMotion]);

  return (
    <View style={{ width: size, height: size, position: "relative" }}>
      <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}>
        {mono}
      </View>
      <Animated.View
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          opacity: colorOpacity,
        }}
      >
        {colored}
      </Animated.View>
    </View>
  );
}

/** Polar slice wedge helper for clean segmented wheel shapes. */
function slicePath(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const rad = (deg: number) => ((deg - 90) * Math.PI) / 180;
  const x1 = cx + r * Math.cos(rad(startDeg));
  const y1 = cy + r * Math.sin(rad(startDeg));
  const x2 = cx + r * Math.cos(rad(endDeg));
  const y2 = cy + r * Math.sin(rad(endDeg));
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${cx.toFixed(2)} ${cy.toFixed(2)} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
}

/**
 * 01 / REAL SPIN
 * Reference: Crimson 8-slice wheel with dark spokes/rim + Cobalt blue top pointer.
 */
export const RealSpinIcon: React.FC<IconProps> = ({ size = 28, active = false }) => {
  const renderSvg = (isColor: boolean) => {
    const rim = isColor ? "#262D42" : "#64748B";
    const wedge = isColor ? "#EF233C" : "#E2E8F0";
    const pointer = isColor ? "#2563EB" : "#CBD5E1";
    const cx = 16;
    const cy = 17.5;
    const r = 10.6;
    const sectors = [0, 45, 90, 135, 180, 225, 270, 315];

    return (
      <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
        {/* Outer rim ring */}
        <Circle cx={cx} cy={cy} r={12.4} fill={rim} />
        {/* 8 crisp wheel slices */}
        {sectors.map((deg, idx) => (
          <Path key={idx} d={slicePath(cx, cy, r, deg + 5, deg + 40)} fill={wedge} />
        ))}
        {/* Inner wheel hub */}
        <Circle cx={cx} cy={cy} r={3.6} fill={rim} />
        <Circle cx={cx} cy={cy} r={1.8} fill={wedge} />
        {/* Top inverted rounded triangle pointer */}
        <Path
          d="M12.2 2.4 C12.0 1.8 12.4 1.3 13.0 1.3 L19.0 1.3 C19.6 1.3 20.0 1.8 19.8 2.4 L16.8 8.3 C16.5 8.9 15.5 8.9 15.2 8.3 Z"
          fill={pointer}
          stroke="#161C28"
          strokeWidth={1.1}
        />
      </Svg>
    );
  };

  return <HoverColorIcon size={size} active={active} mono={renderSvg(false)} colored={renderSvg(true)} />;
};

/**
 * 02 / 5P ROOM
 * Reference: 3 diagonal-split player silhouettes above a 5-slice half-wheel horizon.
 */
export const FivePlayerSpinIcon: React.FC<IconProps> = ({ size = 30, active = false }) => {
  const renderSvg = (isColor: boolean, suffix: string) => {
    const primary = isColor ? "#EF233C" : "#E2E8F0";
    const secondary = isColor ? "#475569" : "#64748B";
    const cx = 16;
    const cy = 17.5;
    const r = 12.2;
    const lowerSlices: [number, number, boolean][] = [
      [94, 128, true],
      [136, 166, false],
      [174, 200, true],
      [208, 240, false],
      [248, 268, true],
    ];

    return (
      <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
        <Defs>
          <ClipPath id={`centerHead-${suffix}`}>
            <Circle cx={16} cy={5.8} r={3.1} />
          </ClipPath>
          <ClipPath id={`centerTorso-${suffix}`}>
            <Path d="M10.4 15.4 C10.4 11.7 12.7 9.6 16 9.6 C19.3 9.6 21.6 11.7 21.6 15.4 Z" />
          </ClipPath>
        </Defs>

        {/* Left player */}
        <Circle cx={7.2} cy={7.6} r={2.3} fill={primary} />
        <Path d="M3.2 15.4 C3.2 12.2 5.0 10.6 7.2 10.6 C9.4 10.6 11.2 12.2 11.2 15.4 Z" fill={secondary} />

        {/* Right player */}
        <Circle cx={24.8} cy={7.6} r={2.3} fill={primary} />
        <Path d="M20.8 15.4 C20.8 12.2 22.6 10.6 24.8 10.6 C27.0 10.6 28.8 12.2 28.8 15.4 Z" fill={secondary} />

        {/* Center player with diagonal duotone split */}
        <G clipPath={`url(#centerHead-${suffix})`}>
          <Rect x={12} y={2} width={8} height={8} fill={primary} />
          <Polygon points="19,2 20,2 20,10 13,10" fill={secondary} />
        </G>
        <G clipPath={`url(#centerTorso-${suffix})`}>
          <Rect x={9} y={9} width={14} height={8} fill={primary} />
          <Polygon points="20,9 23,9 23,17 12,17" fill={secondary} />
        </G>

        {/* Lower half segmented spin wheel */}
        {lowerSlices.map(([a, b, usePrimary], idx) => (
          <Path key={idx} d={slicePath(cx, cy, r, a, b)} fill={usePrimary ? primary : secondary} />
        ))}
      </Svg>
    );
  };

  return (
    <HoverColorIcon
      size={size}
      active={active}
      mono={renderSvg(false, "mono")}
      colored={renderSvg(true, "color")}
    />
  );
};

/**
 * 03 / RPS 1v1
 * Reference: Diagonal-split Paper card, faceted Fist/Rock, and geometric Scissors.
 */
export const RpsBattleIcon: React.FC<IconProps> = ({ size = 28, active = false }) => {
  const renderSvg = (isColor: boolean, suffix: string) => {
    const primary = isColor ? "#FBBF24" : "#E2E8F0";
    const secondary = isColor ? "#475569" : "#64748B";
    const cut = "#161C28";

    return (
      <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
        <Defs>
          <ClipPath id={`paper-${suffix}`}>
            <Rect x={3.8} y={3.8} width={10.2} height={12.6} rx={1.6} />
          </ClipPath>
        </Defs>

        {/* Top-left Paper card with diagonal split + 3 ruled lines */}
        <G clipPath={`url(#paper-${suffix})`}>
          <Rect x={3.8} y={3.8} width={10.2} height={12.6} fill={primary} />
          <Polygon points="3.8,6.5 14,16.4 3.8,16.4" fill={secondary} />
          <Line x1={5.8} y1={8.2} x2={11.8} y2={8.2} stroke={cut} strokeWidth={1.4} strokeLinecap="round" />
          <Line x1={5.8} y1={11.0} x2={11.8} y2={11.0} stroke={cut} strokeWidth={1.4} strokeLinecap="round" />
          <Line x1={5.8} y1={13.8} x2={9.8} y2={13.8} stroke={cut} strokeWidth={1.4} strokeLinecap="round" />
        </G>

        {/* Bottom-left Rock fist */}
        <Polygon points="3.8,24.8 6.8,19.4 13.2,19.2 15.6,23.8 11.4,27.8 5.2,27.8" fill={primary} />
        <Polygon points="4.2,26.8 9.2,23.2 13.8,25.8 8.2,28.8" fill={secondary} />

        {/* Right Scissors blades & finger rings */}
        <Polygon points="21.0,16.2 15.2,6.4 17.6,5.6 22.8,14.5" fill={secondary} />
        <Polygon points="21.2,16.5 26.8,6.4 24.4,5.4 19.6,14.8" fill={primary} />
        <Circle cx={18.4} cy={23.6} r={3.2} stroke={secondary} strokeWidth={2.4} fill={cut} />
        <Circle cx={25.8} cy={23.6} r={3.2} stroke={primary} strokeWidth={2.4} fill={cut} />
        <Circle cx={21.4} cy={16.1} r={1.1} fill={cut} />
      </Svg>
    );
  };

  return (
    <HoverColorIcon
      size={size}
      active={active}
      mono={renderSvg(false, "mono")}
      colored={renderSvg(true, "color")}
    />
  );
};

/**
 * 04 / XO BATTLE
 * Reference: 2x2 grid with Cobalt Blue X & O and Crimson Red hollow squares.
 */
export const XoBattleIcon: React.FC<IconProps> = ({ size = 26, active = false }) => {
  const renderSvg = (isColor: boolean) => {
    const xoColor = isColor ? "#3B82F6" : "#E2E8F0";
    const boxColor = isColor ? "#EF233C" : "#94A3B8";

    return (
      <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
        {/* Top-Left: X */}
        <Line x1={5.5} y1={5.5} x2={13.5} y2={13.5} stroke={xoColor} strokeWidth={3} strokeLinecap="round" />
        <Line x1={13.5} y1={5.5} x2={5.5} y2={13.5} stroke={xoColor} strokeWidth={3} strokeLinecap="round" />

        {/* Top-Right: Square */}
        <Rect x={18.5} y={5.5} width={8} height={8} rx={0.8} stroke={boxColor} strokeWidth={2.8} />

        {/* Bottom-Left: Square */}
        <Rect x={5.5} y={18.5} width={8} height={8} rx={0.8} stroke={boxColor} strokeWidth={2.8} />

        {/* Bottom-Right: O */}
        <Circle cx={22.5} cy={22.5} r={4.3} stroke={xoColor} strokeWidth={2.8} />
      </Svg>
    );
  };

  return <HoverColorIcon size={size} active={active} mono={renderSvg(false)} colored={renderSvg(true)} />;
};
