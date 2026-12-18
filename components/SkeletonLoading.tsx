// components/SkeletonLoading.tsx
// High-contrast, page-specific shimmer skeletons matching each XOET screen's exact structure.
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  ActivityIndicatorProps,
  Animated,
  DimensionValue,
  Easing,
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";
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
        duration: 1300,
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
              "rgba(255, 255, 255, 0.19)",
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
            borderColor: props.color ?? "#00E5FF",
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
            <LoadingSpinner color="#00E5FF" accessibilityLabel={label} accessible={false} />
            <Text style={styles.longWaitText} accessible={false}>{label}...</Text>
          </View>
        </View>
      )}
    </View>
  );
}

export const SkeletonBalanceCard = () => (
  <View style={styles.cardWrapper}>
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
      <SkeletonBox width={120} height={14} borderRadius={6} />
      <SkeletonBox width={70} height={24} borderRadius={12} />
    </View>
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
      <View style={{ gap: 8 }}>
        <SkeletonBox width={160} height={30} borderRadius={8} />
        <SkeletonBox width={90} height={16} borderRadius={6} />
      </View>
      <SkeletonBox width={70} height={46} borderRadius={12} />
    </View>
  </View>
);

export const SkeletonQuickTiles = () => (
  <View style={{ flexDirection: "row", gap: 10, marginTop: 8 }}>
    {[0, 1, 2].map((i) => (
      <View key={i} style={styles.tileWrapper}>
        <SkeletonBox width={40} height={40} borderRadius={12} />
        <SkeletonBox width={60} height={12} borderRadius={4} />
        <SkeletonBox width={40} height={10} borderRadius={4} />
      </View>
    ))}
  </View>
);

export const SkeletonSpinCard = () => (
  <View style={styles.spinCardWrapper}>
    <View style={{ flexDirection: "row", justifyContent: "space-between", width: "100%", marginBottom: 16 }}>
      <SkeletonBox width={110} height={20} borderRadius={6} />
      <SkeletonBox width={80} height={24} borderRadius={12} />
    </View>
    <SkeletonBox width={220} height={220} borderRadius={110} style={{ marginVertical: 12 }} />
    <SkeletonBox width="100%" height={46} borderRadius={23} style={{ marginTop: 12 }} />
  </View>
);

export const SkeletonRow = () => (
  <View style={styles.rowWrapper}>
    <SkeletonBox width={36} height={36} borderRadius={10} />
    <View style={{ flex: 1, gap: 6, marginLeft: 12 }}>
      <SkeletonBox width="56%" height={13} borderRadius={6} />
      <SkeletonBox width="38%" height={10} borderRadius={4} />
    </View>
    <SkeletonBox width={66} height={15} borderRadius={6} />
  </View>
);

// 1. Home / Gameplay Structural Skeleton
export const HomeSkeleton = () => (
  <View style={styles.routeScreen}>
    <View style={styles.headerRow}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <SkeletonBox width={38} height={38} borderRadius={19} />
        <View style={{ gap: 6 }}>
          <SkeletonBox width={108} height={13} borderRadius={6} />
          <SkeletonBox width={66} height={10} borderRadius={5} />
        </View>
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <SkeletonBox width={108} height={40} borderRadius={20} />
        <SkeletonBox width={40} height={40} borderRadius={20} />
      </View>
    </View>
    <View style={styles.segmentedSkeleton}>
      <SkeletonBox width="31%" height={36} borderRadius={10} />
      <SkeletonBox width="31%" height={36} borderRadius={10} />
      <SkeletonBox width="31%" height={36} borderRadius={10} />
    </View>
    <View style={[styles.cardWrapper, { height: 290, justifyContent: "space-between", marginTop: 0 }]}>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <SkeletonBox width={62} height={24} borderRadius={12} />
        <SkeletonBox width={78} height={24} borderRadius={12} />
      </View>
      <View style={{ gap: 12, alignItems: "center" }}>
        <SkeletonBox width={150} height={22} borderRadius={8} />
        <SkeletonBox width={210} height={13} borderRadius={6} />
        <SkeletonBox width="100%" height={48} borderRadius={14} />
      </View>
    </View>
    <SkeletonBox width="100%" height={50} borderRadius={14} />
    <SkeletonRow />
  </View>
);

// 2. Game History Structural Skeleton (Matches Ring Summary + 4 Tabs + Grouped Match List)
export const HistorySkeleton = () => (
  <View style={styles.routeScreen}>
    <View style={styles.headerRow}>
      <SkeletonBox width={40} height={40} borderRadius={12} />
      <SkeletonBox width={120} height={18} borderRadius={7} />
      <SkeletonBox width={40} height={40} borderRadius={12} />
    </View>
    <View style={[styles.cardWrapper, { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 0 }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <SkeletonBox width={64} height={64} borderRadius={32} />
        <View style={{ gap: 8 }}>
          <SkeletonBox width={68} height={11} borderRadius={5} />
          <SkeletonBox width={104} height={22} borderRadius={7} />
        </View>
      </View>
      <View style={{ gap: 8, alignItems: "flex-end" }}>
        <SkeletonBox width={72} height={13} borderRadius={5} />
        <SkeletonBox width={60} height={13} borderRadius={5} />
      </View>
    </View>
    <View style={styles.segmentedSkeleton}>
      <SkeletonBox width="23%" height={34} borderRadius={8} />
      <SkeletonBox width="23%" height={34} borderRadius={8} />
      <SkeletonBox width="23%" height={34} borderRadius={8} />
      <SkeletonBox width="23%" height={34} borderRadius={8} />
    </View>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 }}>
      <SkeletonBox width={48} height={11} borderRadius={4} />
      <View style={{ flex: 1, height: 1, backgroundColor: "#202738" }} />
    </View>
    <View style={[styles.cardWrapper, { padding: 0, overflow: "hidden", marginTop: 0 }]}>
      {[0, 1, 2].map((idx) => (
        <View key={idx} style={[styles.groupedRowSkeleton, idx > 0 && styles.groupedDivider]}>
          <SkeletonBox width={34} height={34} borderRadius={10} />
          <View style={{ flex: 1, gap: 6, marginLeft: 12 }}>
            <SkeletonBox width="52%" height={13} borderRadius={5} />
            <SkeletonBox width="40%" height={10} borderRadius={4} />
          </View>
          <SkeletonBox width={58} height={14} borderRadius={5} />
        </View>
      ))}
    </View>
  </View>
);

// 3. Leaderboard Structural Skeleton (Matches Podium Circles + Ranked Pills)
export const LeaderboardSkeleton = () => (
  <View style={styles.routeScreen}>
    <View style={styles.headerRow}>
      <SkeletonBox width={40} height={40} borderRadius={12} />
      <View style={{ alignItems: "center", gap: 6 }}>
        <SkeletonBox width={140} height={16} borderRadius={6} />
        <SkeletonBox width={108} height={22} borderRadius={11} />
      </View>
      <SkeletonBox width={40} height={40} borderRadius={12} />
    </View>
    <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "center", gap: 18, paddingVertical: 14 }}>
      <View style={{ alignItems: "center", gap: 8 }}>
        <SkeletonBox width={68} height={68} borderRadius={34} />
        <SkeletonBox width={64} height={11} borderRadius={5} />
      </View>
      <View style={{ alignItems: "center", gap: 8, marginBottom: 10 }}>
        <SkeletonBox width={86} height={86} borderRadius={43} />
        <SkeletonBox width={74} height={12} borderRadius={5} />
      </View>
      <View style={{ alignItems: "center", gap: 8 }}>
        <SkeletonBox width={68} height={68} borderRadius={34} />
        <SkeletonBox width={64} height={11} borderRadius={5} />
      </View>
    </View>
    <View style={{ gap: 10 }}>
      {[0, 1, 2, 3].map((idx) => (
        <SkeletonRow key={idx} />
      ))}
    </View>
  </View>
);

// 4. Wallet / Transactions Structural Skeleton
export const WalletSkeleton = () => (
  <View style={styles.routeScreen}>
    <View style={styles.headerRow}>
      <SkeletonBox width={40} height={40} borderRadius={12} />
      <SkeletonBox width={88} height={18} borderRadius={7} />
      <View style={{ flexDirection: "row", gap: 8 }}>
        <SkeletonBox width={58} height={40} borderRadius={12} />
        <SkeletonBox width={40} height={40} borderRadius={12} />
      </View>
    </View>
    <SkeletonBalanceCard />
    <View style={{ flexDirection: "row", gap: 10 }}>
      <SkeletonBox width="48%" height={44} borderRadius={12} />
      <SkeletonBox width="48%" height={44} borderRadius={12} />
    </View>
    <SkeletonBox width="100%" height={68} borderRadius={16} />
    <View style={{ gap: 8, marginTop: 4 }}>
      {[0, 1, 2].map((idx) => (
        <SkeletonRow key={idx} />
      ))}
    </View>
  </View>
);

// 5. Profile Structural Skeleton (Matches Profile Card + Friends Horizontal Row + Preferences)
export const ProfileSkeleton = () => (
  <View style={styles.routeScreen}>
    <View style={styles.headerRow}>
      <SkeletonBox width={40} height={40} borderRadius={12} />
      <SkeletonBox width={96} height={18} borderRadius={7} />
      <SkeletonBox width={62} height={40} borderRadius={12} />
    </View>
    <View style={[styles.cardWrapper, { marginTop: 0 }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        <SkeletonBox width={52} height={52} borderRadius={26} />
        <View style={{ flex: 1, gap: 8 }}>
          <SkeletonBox width="55%" height={16} borderRadius={6} />
          <SkeletonBox width="35%" height={12} borderRadius={5} />
        </View>
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 16 }}>
        <SkeletonBox width={110} height={16} borderRadius={6} />
        <View style={{ flexDirection: "row", gap: 8 }}>
          <SkeletonBox width={36} height={36} borderRadius={18} />
          <SkeletonBox width={36} height={36} borderRadius={18} />
          <SkeletonBox width={36} height={36} borderRadius={18} />
        </View>
      </View>
    </View>
    <View style={{ flexDirection: "row", gap: 16, paddingVertical: 8 }}>
      {[0, 1, 2, 3].map((idx) => (
        <View key={idx} style={{ alignItems: "center", gap: 6 }}>
          <SkeletonBox width={56} height={56} borderRadius={28} />
          <SkeletonBox width={58} height={11} borderRadius={5} />
        </View>
      ))}
    </View>
    <View style={[styles.cardWrapper, { padding: 0, overflow: "hidden", marginTop: 0 }]}>
      {[0, 1, 2].map((idx) => (
        <View key={idx} style={[styles.groupedRowSkeleton, idx > 0 && styles.groupedDivider]}>
          <SkeletonBox width={34} height={34} borderRadius={17} />
          <SkeletonBox width="60%" height={14} borderRadius={5} style={{ marginLeft: 12 }} />
        </View>
      ))}
    </View>
  </View>
);

export const RouteLoadingSkeleton = ({ route }: { route?: string | null }) => {
  const path = String(route || "").toLowerCase();
  let content: React.ReactNode = <HomeSkeleton />;

  if (path.includes("history")) {
    content = <HistorySkeleton />;
  } else if (path.includes("leaderboard")) {
    content = <LeaderboardSkeleton />;
  } else if (path.includes("transactions") || path.includes("wallet")) {
    content = <WalletSkeleton />;
  } else if (path.includes("account") || path.includes("profile")) {
    content = <ProfileSkeleton />;
  }

  return <AdaptiveLoadingState label="Loading page">{content}</AdaptiveLoadingState>;
};

const styles = StyleSheet.create({
  skeletonBox: {
    backgroundColor: "#1C2233",
    borderWidth: 1,
    borderColor: "#263047",
    overflow: "hidden",
    position: "relative",
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  segmentedSkeleton: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: "#141926",
    borderWidth: 1,
    borderColor: "#202738",
    borderRadius: 12,
    padding: 4,
  },
  groupedRowSkeleton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  groupedDivider: {
    borderTopWidth: 1,
    borderTopColor: "#202738",
  },
  cardWrapper: {
    backgroundColor: "#141926",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#202738",
    marginTop: 8,
  },
  tileWrapper: {
    flex: 1,
    backgroundColor: "#141926",
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: "#202738",
  },
  spinCardWrapper: {
    backgroundColor: "#141926",
    borderRadius: 20,
    padding: 20,
    alignItems: "center",
    marginTop: 16,
    borderWidth: 1,
    borderColor: "#202738",
  },
  rowWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#141926",
    borderRadius: 14,
    padding: 12,
    marginVertical: 2,
    borderWidth: 1,
    borderColor: "#202738",
  },
  routeScreen: {
    flex: 1,
    width: "100%",
    minHeight: Platform.OS === "web" ? ("100vh" as any) : undefined,
    backgroundColor: "#0A0D14",
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 110,
    gap: 14,
  },
  loadingStage: {
    flex: 1,
    width: "100%",
    minHeight: Platform.OS === "web" ? ("100%" as any) : undefined,
    backgroundColor: "#0A0D14",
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
    backgroundColor: "rgba(20, 25, 38, 0.94)",
    borderWidth: 1,
    borderColor: "rgba(0, 229, 255, 0.35)",
  },
  longWaitText: {
    color: "#CBD5E1",
    fontSize: 13,
    fontWeight: "600",
  },
  staticSpinner: {
    borderWidth: 2,
    opacity: 0.75,
  },
});
