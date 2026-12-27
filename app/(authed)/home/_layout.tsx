import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import { Redirect, Tabs, useRouter, usePathname, useGlobalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, View, Platform, useWindowDimensions, Text, Image, TouchableOpacity, StyleSheet , LayoutAnimation } from 'react-native';
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../../../context/authContext";
import { haptics } from "../../../lib/haptcs";
import { playTickSound } from "../../../lib/pinTickAudio";
import { WebPressable } from "../../../components/WebPressable";
import { BlurView } from "expo-blur";
import { BREAKPOINTS } from "../../../constants/breakpoints";
import { RouteLoadingSkeleton } from "../../../components/SkeletonLoading";
import { useReducedMotion } from "../../../lib/motion/useReducedMotion";
import { colors as themeColors } from "../../../theme/tokens";

const TAB_H = Platform.OS === "ios" ? 90 : 82;

const colors = {
  bg: "#0A0D14",
  bar: "#141926",
  border: "#202738",
  active: "#00E5FF",
  activeBlue: "#00E5FF",
  activeRed: "#E11D48",
  activePillBg: "#00E5FF",
  activePillBorder: "#00E5FF",
  inactive: "#94A3B8",
};

function TabButton(props: any) {
  // Strip 'href' to prevent RN Web from rendering an <a> tag that triggers a full page reload on tap.
  const { onPress, accessibilityState, href, ...rest } = props;
  const selected = !!accessibilityState?.selected;

  return (
    <WebPressable
      {...rest}
      onPress={(e) => {
        if (e && e.preventDefault) e.preventDefault();
        haptics.heavy();
        onPress?.(e);
      }}
      style={({ pressed }) => [
        {
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          paddingTop: 12,
          paddingBottom: Platform.OS === "ios" ? 32 : 14,
          opacity: pressed ? 0.85 : 1,
        },
        selected && { transform: [{ translateY: -2 }] },
      ]}
    />
  );
}

const SidebarItem = ({ icon, label, isActive, onPress }: { icon: any, label: string, isActive: boolean, onPress: () => void }) => (
  <WebPressable
    onPress={onPress}
    style={({ hovered }: { pressed: boolean; hovered: boolean }) => [
      {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 14,
        paddingHorizontal: 16,
        borderRadius: 12,
        marginBottom: 8,
        backgroundColor: isActive ? 'rgba(166,140,255,0.1)' : hovered ? 'rgba(255,255,255,0.05)' : 'transparent',
        borderLeftWidth: isActive ? 4 : 0,
        borderLeftColor: isActive ? colors.active : 'transparent',
      }
    ]}
  >
    <Ionicons name={icon} size={22} color={isActive ? colors.active : colors.inactive} />
    <Text style={{ marginLeft: 16, color: isActive ? '#e5e3ff' : 'rgba(229,227,255,0.5)', fontSize: 13, fontWeight: '700', letterSpacing: 1.5, textTransform: 'uppercase' }}>
      {label}
    </Text>
  </WebPressable>
);

export default function AuthedLayout() {
  const { user, language, logout, activeGameMode } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const hasPrefetchedScreens = useRef(false);
  const isSpinMode = activeGameMode === 'spin';
  const isInGameRoom = pathname.includes('/spin') || pathname.includes('/room') || pathname.includes('/waiting');
  const { width } = useWindowDimensions();
  const isDesktop = Platform.OS === "web" && width >= BREAKPOINTS.TABLET;
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const isEN = language !== "am";

  const [switchingTo, setSwitchingTo] = useState<string | null>(null);
  const switchTimerRef = useRef<any>(null);

  const navigateTab = useCallback(
    (targetPath: "/(authed)/home/gameplay" | "/(authed)/home/history" | "/(authed)/home/leaderboard" | "/(authed)/home/transactions") => {
      try { playTickSound(); } catch {}
      haptics.tap();
      const shortPath = targetPath.replace("/(authed)", "");
      if (pathname === shortPath) return;
      router.replace(targetPath as any);
    },
    [pathname, router]
  );

  // Warm sibling tab chunks in the background after initial paint so tab switches feel instant
  useEffect(() => {
    if (hasPrefetchedScreens.current) return;
    hasPrefetchedScreens.current = true;
    const t = setTimeout(() => {
      const prefetch = (router as any)?.prefetch;
      if (typeof prefetch === "function") {
        ["/(authed)/home/history", "/(authed)/home/leaderboard", "/(authed)/home/transactions", "/(authed)/home/account", "/(authed)/home/bonuses"].forEach((p) => {
          try { prefetch.call(router, p); } catch {}
        });
      }
    }, 800);
    return () => clearTimeout(t);
  }, [router]);

  useEffect(() => {
    return () => {
      if (switchTimerRef.current) clearTimeout(switchTimerRef.current);
    };
  }, []);

  const getTabTitle = useCallback(
    (routeName: string) => {
      if (language === "am") {
        if (routeName === "gameplay") return "ጨዋታ";
        if (routeName === "account") return "መለያ";
        if (routeName === "transactions") return "ክፍያዎች";
      }
      if (routeName === "gameplay") return "Play";
      if (routeName === "account") return "Account";
      if (routeName === "transactions") return "Payments";
      return routeName;
    },
    [language]
  );

  const baseScreenOptions = useMemo(
    () =>
      ({
        headerShown: false,
        tabBarHideOnKeyboard: true,

        tabBarActiveTintColor: colors.active,
        tabBarInactiveTintColor: colors.inactive,

        tabBarShowLabel: false,
        sceneStyle: { backgroundColor: "#0A0D14" },
        lazy: true,

        tabBarLabelStyle: {
          display: "none",
        },

        tabBarStyle: {
          display: isDesktop ? "none" : "flex",
          backgroundColor: "#0A0D14",
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: TAB_H,
          paddingTop: 4,
          paddingBottom: Platform.OS === "ios" ? 32 : 16,
          zIndex: 9999,
          elevation: 9999,
        },

      }) as const,
    [isDesktop]
  );

  const renderIcon = useCallback((routeName: string, focused: boolean) => {
    let iconName: keyof typeof Ionicons.glyphMap = "ellipse";
    if (routeName === "gameplay") iconName = focused ? "game-controller" : "game-controller-outline";
    if (routeName === "account") iconName = focused ? "person" : "person-outline";
    if (routeName === "transactions") iconName = focused ? "wallet" : "wallet-outline";

    return (
      <View
        style={{
          width: 44,
          height: 32,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 16,
          backgroundColor: focused ? colors.activePillBg : "transparent",
          borderWidth: focused ? 1 : 0,
          borderColor: focused ? colors.activePillBorder : "transparent",
        }}
      >
        <Ionicons name={iconName} size={22} color={focused ? colors.active : colors.inactive} />
      </View>
    );
  }, []);

  if (!user) return <Redirect href="/(auth)/login" />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <React.Suspense fallback={<RouteLoadingSkeleton route={switchingTo || pathname} />}>
        <Tabs
          initialRouteName="gameplay"
          screenOptions={({ route }) => ({
            ...baseScreenOptions,
            tabBarStyle: { display: "none" }, // completely hide default bar
          })}
        >
          <Tabs.Screen name="gameplay" options={{ title: getTabTitle("gameplay") }} />
          <Tabs.Screen name="history" options={{ title: language === 'am' ? 'ታሪክ' : 'History' }} />
          <Tabs.Screen name="leaderboard" options={{ title: language === 'am' ? 'ሊደርቦርድ' : 'Leaderboard' }} />
          <Tabs.Screen name="transactions" options={{ title: getTabTitle("transactions") }} />
          <Tabs.Screen name="account" options={{ title: getTabTitle("account") }} />
          <Tabs.Screen name="bonuses" options={{ href: null, title: language === 'am' ? 'ቦነሶች' : 'Bonus Collector' }} />
        </Tabs>
      </React.Suspense>

      {false && switchingTo && !isDesktop && !isInGameRoom && (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "#0A0D14",
            zIndex: 9000,
          }}
        >
          <RouteLoadingSkeleton route={switchingTo} />
        </View>
      )}

      {/* Floating Rounded Pill Bottom Nav — Matches History HTML Design Across All Tabs */}
      {!isDesktop && !isInGameRoom && (() => {
        const isWalletPage = pathname === '/home/transactions';
        const isHistoryPage = pathname === '/home/history';
        const isLeaderboardPage = pathname === '/home/leaderboard';
        const isGameplayPage = pathname === '/home/gameplay' || pathname.includes('spin');

        const activeBg = isSpinMode ? colors.activeRed : "#00E5FF";
        const activeFg = isSpinMode ? "#FFFFFF" : "#0A0D14";

        return (
          <View
            pointerEvents="box-none"
            style={{
              position: 'absolute',
              bottom: Platform.OS === 'web' ? 16 : Math.max(insets.bottom + 8, 16),
              left: 0,
              right: 0,
              zIndex: 9999,
              elevation: 9999,
              paddingHorizontal: 16,
              alignItems: 'center',
            }}
          >
            <View style={{
              width: '100%',
              maxWidth: 384,
              backgroundColor: '#141926',
              borderWidth: 1,
              borderColor: '#202738',
              borderRadius: 9999,
              paddingHorizontal: 14,
              paddingVertical: 6,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-around',
              ...(Platform.OS === 'web' ? ({ boxShadow: '0 8px 28px rgba(0, 0, 0, 0.45)' } as any) : {}),
            }}>

              {/* 1. Home / Games Tab */}
              <TouchableOpacity
                onPress={() => {
                  if (!isGameplayPage) navigateTab('/(authed)/home/gameplay');
                }}
                style={s.navItem}
                activeOpacity={0.85}
                accessibilityRole="tab"
                accessibilityState={{ selected: isGameplayPage }}
                accessibilityLabel={isEN ? "Home" : "መነሻ"}
              >
                <View style={[
                  s.navItemBox,
                  reducedMotion && Platform.OS === 'web' && ({ transition: 'none' } as any),
                  isGameplayPage && { backgroundColor: activeBg, paddingHorizontal: 14 },
                ]}>
                  <MaterialIcons
                    name="sports-esports"
                    size={isGameplayPage ? 19 : 22}
                    color={isGameplayPage ? activeFg : "#94A3B8"}
                  />
                  {isGameplayPage && (
                    <Text numberOfLines={1} style={[s.activeNavText, { color: activeFg }]}>
                      {isEN ? "Home" : "መነሻ"}
                    </Text>
                  )}
                </View>
              </TouchableOpacity>

              {/* 2. History Tab */}
              <TouchableOpacity
                onPress={() => {
                  if (!isHistoryPage) navigateTab('/(authed)/home/history');
                }}
                style={s.navItem}
                activeOpacity={0.85}
                accessibilityRole="tab"
                accessibilityState={{ selected: isHistoryPage }}
                accessibilityLabel={isEN ? "History" : "ታሪክ"}
              >
                <View style={[
                  s.navItemBox,
                  reducedMotion && Platform.OS === 'web' && ({ transition: 'none' } as any),
                  isHistoryPage && { backgroundColor: activeBg, paddingHorizontal: 14 },
                ]}>
                  <MaterialIcons
                    name="history"
                    size={isHistoryPage ? 19 : 22}
                    color={isHistoryPage ? activeFg : "#94A3B8"}
                  />
                  {isHistoryPage && (
                    <Text numberOfLines={1} style={[s.activeNavText, { color: activeFg }]}>
                      {isEN ? "History" : "ታሪክ"}
                    </Text>
                  )}
                </View>
              </TouchableOpacity>

              {/* 3. Leaderboard Tab */}
              <TouchableOpacity
                onPress={() => {
                  if (!isLeaderboardPage) navigateTab('/(authed)/home/leaderboard');
                }}
                style={s.navItem}
                activeOpacity={0.85}
                accessibilityRole="tab"
                accessibilityState={{ selected: isLeaderboardPage }}
                accessibilityLabel={isEN ? "Leaderboard" : "ደረጃዎች"}
              >
                <View style={[
                  s.navItemBox,
                  reducedMotion && Platform.OS === 'web' && ({ transition: 'none' } as any),
                  isLeaderboardPage && { backgroundColor: activeBg, paddingHorizontal: 14 },
                ]}>
                  <MaterialIcons
                    name="military-tech"
                    size={isLeaderboardPage ? 19 : 22}
                    color={isLeaderboardPage ? activeFg : "#94A3B8"}
                  />
                  {isLeaderboardPage && (
                    <Text numberOfLines={1} style={[s.activeNavText, { color: activeFg }]}>
                      {isEN ? "Rank" : "ደረጃ"}
                    </Text>
                  )}
                </View>
              </TouchableOpacity>

              {/* 4. Wallet Tab */}
              <TouchableOpacity
                onPress={() => {
                  if (!isWalletPage) navigateTab('/(authed)/home/transactions');
                }}
                style={s.navItem}
                activeOpacity={0.85}
                accessibilityRole="tab"
                accessibilityState={{ selected: isWalletPage }}
                accessibilityLabel={isEN ? "Wallet" : "ክፍያዎች"}
              >
                <View style={[
                  s.navItemBox,
                  reducedMotion && Platform.OS === 'web' && ({ transition: 'none' } as any),
                  isWalletPage && { backgroundColor: activeBg, paddingHorizontal: 14 },
                ]}>
                  <MaterialIcons
                    name="wallet"
                    size={isWalletPage ? 19 : 22}
                    color={isWalletPage ? activeFg : "#94A3B8"}
                  />
                  {isWalletPage && (
                    <Text numberOfLines={1} style={[s.activeNavText, { color: activeFg }]}>
                      {isEN ? "Wallet" : "ክፍያ"}
                    </Text>
                  )}
                </View>
              </TouchableOpacity>
            </View>
          </View>
        );
      })()}
    </View>
  );
}

const s = StyleSheet.create({
  navItem: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  navItemActive: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  navItemBox: {
    height: 38,
    minWidth: 40,
    borderRadius: 9999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    ...(Platform.OS === 'web' ? {
      transition: 'all 180ms ease-out',
    } as any : {}),
  },
  activeNavText: {
    fontSize: 13,
    fontWeight: '700',
    marginLeft: 6,
    flexShrink: 1,
  },
});


export const TAB_BAR_HEIGHT = TAB_H + 30;
