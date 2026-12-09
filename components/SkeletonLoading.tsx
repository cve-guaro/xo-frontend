// components/SkeletonLoading.tsx
// Shiny shimmer animated skeleton loading placeholders for cards, tables, and views.
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, ActivityIndicatorProps, Text, View, Animated, Easing, StyleSheet, DimensionValue, Platform } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useReducedMotion } from "../lib/motion/useReducedMotion";

interface SkeletonBoxProps {
  width?: DimensionValue;
  height?: DimensionValue;
  borderRadius?: number;
  style?: any;
}

export const SkeletonBox: React.FC<SkeletonBoxProps> = ({
  width = "100%",
  height = 20,
  borderRadius = 10,
  style,
}) => {
  const shimmerAnim = useRef(new Animated.Value(0)).current;
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (reduceMotion) return;

    const animation = Animated.loop(
      Animated.timing(shimmerAnim, {
        toValue: 1,
        duration: 1400,
        easing: Easing.bezier(0.4, 0.0, 0.2, 1),
        useNativeDriver: Platform.OS !== "web",
      })
    );
    animation.start();
    return () => animation.stop();
  }, [shimmerAnim, reduceMotion]);

  const translateX = shimmerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-180, 180],
  });

  return (
    <View
      style={[
        styles.skeletonBox,
        { width, height, borderRadius },
        style,
      ]}
    >
      {!reduceMotion && (
        <Animated.View
          style={[
            StyleSheet.absoluteFillObject,
            { transform: [{ translateX }] },
          ]}
        >
          <LinearGradient
            colors={[
              "transparent",
              "rgba(255, 255, 255, 0.08)",
              "rgba(255, 255, 255, 0.18)",
              "rgba(255, 255, 255, 0.08)",
              "transparent",
            ]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      )}
    </View>
  );
};

export function LoadingSpinner(props: ActivityIndicatorProps) {
  const reduceMotion = useReducedMotion();
  const label = props.accessibilityLabel ?? "Loading";

  if (reduceMotion) {
    const diameter = typeof props.size === "number" ? props.size : props.size === "small" ? 20 : 32;
    return (
      <View
        style={[
          styles.staticSpinner,
          {
            width: diameter,
            height: diameter,
            borderRadius: diameter / 2,
            borderColor: props.color ?? "#00DAF3",
          },
          props.style,
        ]}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={label}
      />
    );
  }

  return (
    <ActivityIndicator
      {...props}
      accessibilityRole="progressbar"
      accessibilityLabel={label}
    />
  );
}

export function AdaptiveLoadingState({
  children,
  label = "Still loading",
}: React.PropsWithChildren<{ label?: string }>) {
  const [longWait, setLongWait] = useState(false);

  useEffect(() => {
    const timeout = setTimeout(() => setLongWait(true), 1500);
    return () => clearTimeout(timeout);
  }, []);

  return (
    <View
      style={styles.loadingStage}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={longWait ? label : "Loading"}
    >
      {children}
      {longWait && (
        <View style={styles.longWaitOverlay} pointerEvents="none">
          <View style={styles.longWaitIndicator}>
            <LoadingSpinner color="#00DAF3" accessibilityLabel={label} accessible={false} />
            <Text style={styles.longWaitText} accessible={false}>{label}…</Text>
          </View>
        </View>
      )}
    </View>
  );
}

// Preset: Skeleton Total Balance Card
export const SkeletonBalanceCard = () => (
  <View style={styles.cardWrapper}>
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
      <SkeletonBox width={120} height={14} borderRadius={6} />
      <SkeletonBox width={70} height={24} borderRadius={12} />
    </View>
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
      <View style={{ gap: 8 }}>
        <SkeletonBox width={160} height={32} borderRadius={8} />
        <SkeletonBox width={90} height={18} borderRadius={6} />
      </View>
      <SkeletonBox width={70} height={50} borderRadius={12} />
    </View>
  </View>
);

// Preset: Skeleton Quick Action Cards (3 Tiles)
export const SkeletonQuickTiles = () => (
  <View style={{ flexDirection: "row", gap: 10, marginTop: 8 }}>
    <View style={styles.tileWrapper}>
      <SkeletonBox width={40} height={40} borderRadius={12} />
      <SkeletonBox width={60} height={12} borderRadius={4} />
      <SkeletonBox width={40} height={10} borderRadius={4} />
    </View>
    <View style={styles.tileWrapper}>
      <SkeletonBox width={40} height={40} borderRadius={12} />
      <SkeletonBox width={60} height={12} borderRadius={4} />
      <SkeletonBox width={40} height={10} borderRadius={4} />
    </View>
    <View style={styles.tileWrapper}>
      <SkeletonBox width={40} height={40} borderRadius={12} />
      <SkeletonBox width={60} height={12} borderRadius={4} />
      <SkeletonBox width={40} height={10} borderRadius={4} />
    </View>
  </View>
);

// Preset: Skeleton Spin Card
export const SkeletonSpinCard = () => (
  <View style={styles.spinCardWrapper}>
    <View style={{ flexDirection: "row", justifyContent: "space-between", width: "100%", marginBottom: 16 }}>
      <SkeletonBox width={110} height={20} borderRadius={6} />
      <SkeletonBox width={80} height={24} borderRadius={12} />
    </View>
    <SkeletonBox width={240} height={240} borderRadius={120} style={{ marginVertical: 12 }} />
    <SkeletonBox width="100%" height={46} borderRadius={23} style={{ marginTop: 12 }} />
  </View>
);

// Preset: Skeleton List Row
export const SkeletonRow = () => (
  <View style={styles.rowWrapper}>
    <SkeletonBox width={36} height={36} borderRadius={18} />
    <View style={{ flex: 1, gap: 6, marginLeft: 12 }}>
      <SkeletonBox width="60%" height={14} borderRadius={6} />
      <SkeletonBox width="40%" height={10} borderRadius={4} />
    </View>
    <SkeletonBox width={70} height={16} borderRadius={6} />
  </View>
);

const styles = StyleSheet.create({
  skeletonBox: {
    backgroundColor: "#171a33",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.06)",
    overflow: "hidden",
    position: "relative",
  },
  cardWrapper: {
    backgroundColor: "#0f1224",
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    marginTop: 8,
  },
  tileWrapper: {
    flex: 1,
    backgroundColor: "#0f1224",
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 8,
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  spinCardWrapper: {
    backgroundColor: "#0f1224",
    borderRadius: 24,
    padding: 20,
    alignItems: "center",
    marginTop: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  rowWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#0f1224",
    borderRadius: 14,
    padding: 12,
    marginVertical: 4,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.07)",
  },
  routeScreen: {
    flex: 1,
    width: "100%",
    minHeight: Platform.OS === "web" ? ("100vh" as any) : undefined,
    backgroundColor: "#060714",
    paddingHorizontal: 18,
    paddingTop: 22,
    paddingBottom: 110,
    gap: 14,
  },
  routeContent: {
    gap: 12,
  },
  loadingStage: {
    flex: 1,
    width: "100%",
    minHeight: Platform.OS === "web" ? ("100%" as any) : undefined,
    backgroundColor: "#060714",
    position: "relative",
  },
  longWaitOverlay: {
    position: "absolute",
    top: 18,
    left: 0,
    right: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  longWaitIndicator: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "rgba(15, 18, 36, 0.92)",
    borderWidth: 1,
    borderColor: "rgba(0, 218, 243, 0.28)",
  },
  longWaitText: {
    color: "#C7C7D1",
    fontSize: 14,
    fontWeight: "500",
  },
  staticSpinner: {
    borderWidth: 2,
    opacity: 0.75,
  },
});

export const RouteLoadingSkeleton = () => (
  <AdaptiveLoadingState label="Loading page">
    <View style={styles.routeScreen}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <SkeletonBox width={38} height={38} borderRadius={19} />
          <View style={{ gap: 6 }}>
            <SkeletonBox width={110} height={14} borderRadius={6} />
            <SkeletonBox width={72} height={10} borderRadius={5} />
          </View>
        </View>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <SkeletonBox width={36} height={36} borderRadius={12} />
          <SkeletonBox width={36} height={36} borderRadius={12} />
        </View>
      </View>
      <SkeletonBalanceCard />
      <SkeletonQuickTiles />
      <View style={styles.routeContent}>
        <SkeletonBox width="100%" height={180} borderRadius={18} />
      </View>
      <SkeletonRow />
      <SkeletonRow />
    </View>
  </AdaptiveLoadingState>
);
