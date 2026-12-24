// app/_layout.tsx
import { Platform } from "react-native";

// Prevent Chromium Edge ("Edg/") / slow FontFaceObserver 6000ms timeouts in expo-font from throwing
// uncaught errors during async route loads or leaving @expo/vector-icons unmounted.
if (Platform.OS === "web" && typeof window !== "undefined") {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const ExpoFontLoaderMod = require("expo-font/build/ExpoFontLoader");
    const loader = ExpoFontLoaderMod?.default;
    if (loader && typeof loader.loadAsync === "function" && !loader.__xoetPatched) {
      const origLoadAsync = loader.loadAsync.bind(loader);
      loader.__xoetPatched = true;
      loader.loadAsync = (fontFamilyName: string, resource: any) => {
        try {
          const res = origLoadAsync(fontFamilyName, resource);
          if (res && typeof res.catch === "function") {
            return res.catch((err: any) => {
              const msg = String(err?.message || err || "");
              if (msg.includes("timeout exceeded") || msg.includes("fontfaceobserver")) {
                return undefined;
              }
              throw err;
            });
          }
          return res;
        } catch (err: any) {
          const msg = String(err?.message || err || "");
          if (msg.includes("timeout exceeded") || msg.includes("fontfaceobserver")) {
            return Promise.resolve();
          }
          throw err;
        }
      };
    }
  } catch {}
}

// ✅ @sentry/react is browser-only — deferred and code-split so it doesn't block initial render or inflate bundle sizes.
if (Platform.OS === "web") {
  setTimeout(() => {
    import("@sentry/react")
      .then((SentryModule) => {
        const Sentry = typeof SentryModule.init === 'function'
          ? SentryModule
          : (SentryModule.default || SentryModule);
        if (typeof Sentry.init === 'function') {
          Sentry.init({
            dsn: "https://0542c52f966517870c71abc882d89ca6@o4511351046733824.ingest.us.sentry.io/4511351146872832",
            tracesSampleRate: 0.1,
          });
        } else {
          console.warn("[Sentry] init function not found on imported module:", Object.keys(SentryModule));
        }
      })
      .catch((e) => {
        console.warn("[Sentry] Failed to initialize dynamically:", e);
      });
  }, 0);
}

import { Redirect, Slot, useRootNavigationState, useSegments } from "expo-router";
import { DarkTheme, ThemeProvider } from "@react-navigation/native";
import { StatusBar } from "expo-status-bar";
import React, { PropsWithChildren, Suspense, memo, useEffect, useMemo, useRef, useState } from "react";
import { ErrorBoundary } from "../components/ErrorBoundary";
import {
  Animated,
  Dimensions,
  Image,
  LogBox,
  StyleSheet,
  Text,
  View,
  Pressable,
} from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider, useAuth, GlobalUIComponents } from "../context/authContext";
import { LinearGradient } from "expo-linear-gradient";
import { BackgroundMusicProvider, useBackgroundMusic } from "../context/BackgroundMusicProvider";
import { SparklesIcon } from "../components/SvgIcons";
import { ToastProvider } from "../context/ToastContext";
import GlobalToastContainer from "../components/GlobalToast";
import { PwaInstallBanner } from "../components/PwaInstallBanner";
import { AnimatedXoetLogo } from "../components/ui/AnimatedXoetLogo";
import { RouteLoadingSkeleton } from "../components/SkeletonLoading";
import { FeatureProvider } from "../context/FeatureContext";
import { FeatureGate } from "../components/FeatureGate";
import { SmoothScroll } from "../components/SmoothScroll";


// ✅ Suppress known-safe React Native Web deprecation warnings in browser console.
// LogBox only filters the in-app overlay; patching console.warn/error is needed for DevTools.
if (Platform.OS === 'web' && typeof console !== 'undefined') {
  const _warn = console.warn.bind(console);
  const _error = console.error.bind(console);
  const SUPPRESSED = [
    '"shadow',
    '"textShadow',
    'props.pointerEvents',
    'Invalid style property of "outline"',
    'Invalid style property of "animation"',
    'style.resizeMode is deprecated',
    'pointerEvents is deprecated',
    'Unexpected text node',
    'useNativeDriver',
    'timeout exceeded',
    'fontfaceobserver',
    'NotSupportedError',
    'no supported source was found',
    'Failed to load because no supported source',
    'aria-hidden',
    'Blocked aria-hidden',
    'collapsable',
    'WebSocket',
    'AgoraRTC',
  ];
  const isSuppressed = (...args: any[]) => { const joined = args.map((a) => String(a?.message ?? a ?? '')).join(' '); return SUPPRESSED.some((s) => joined.includes(s)); };
  console.warn = (...args: any[]) => { if (!isSuppressed(...args)) _warn(...args); };
  console.error = (...args: any[]) => { if (!isSuppressed(...args)) _error(...args); }; LogBox?.ignoreLogs?.(['timeout exceeded', 'fontfaceobserver', 'Blocked aria-hidden', 'collapsable', 'AgoraRTC']);
}

// ✅ Handle chunk loading / dynamic import errors gracefully (e.g. after new deployments)
if (Platform.OS === 'web' && typeof window !== 'undefined') {
  // ✅ Suppress fontfaceobserver timeout errors from expo-font's web implementation.
  // Fonts are loaded via Google Fonts CSS <link> in +html.tsx — fontfaceobserver's
  // 6000ms verification timeout is harmless and can be safely ignored.
  const isFontObserverTimeout = (error: any) => {
    if (!error) return false;
    const msg = String(error.message || error);
    const stack = String(error.stack || '');
    return msg.includes('timeout exceeded') || msg.includes('fontfaceobserver') || stack.includes('fontfaceobserver');
  };

  const isChunkError = (error: any) => {
    if (!error) return false;
    const msg = String(error.message || error);
    const name = String(error.name || '');
    return (
      name === 'AsyncRequireError' ||
      name === 'ChunkLoadError' ||
      msg.includes('Loading module') ||
      msg.includes('Loading chunk') ||
      msg.includes('failed to fetch dynamically imported module') ||
      msg.includes('Failed to load resource')
    );
  };

  const reloadWithLock = () => {
    try {
      const now = Date.now();
      const lastReload = sessionStorage.getItem('last_chunk_reload');
      if (lastReload && now - Number(lastReload) < 10000) {
        console.error('[RootLayout] Prevented infinite reload loop for dynamic import error.');
        return;
      }
      sessionStorage.setItem('last_chunk_reload', String(now));
      window.location.reload();
    } catch {
      window.location.reload();
    }
  };

  window.addEventListener('error', (event: any) => {
    if (isFontObserverTimeout(event.error) || isFontObserverTimeout(event.message)) {
      event.preventDefault?.();
      event.stopImmediatePropagation?.();
      return;
    }
    if (isChunkError(event.error) || isChunkError(event.message)) {
      console.warn('[RootLayout] Dynamic import error detected. Reloading page...');
      reloadWithLock();
    }
  }, true);

  window.addEventListener('unhandledrejection', (event: any) => {
    if (isFontObserverTimeout(event.reason)) {
      event.preventDefault?.();
      event.stopImmediatePropagation?.();
      return;
    }
    if (isChunkError(event.reason)) {
      console.warn('[RootLayout] Promise rejection from dynamic import detected. Reloading page...');
      reloadWithLock();
    }
  }, true);
}



function AuthGate({ children }: PropsWithChildren) {
  const segments = useSegments();
  const navReady = useRootNavigationState()?.key != null;
  const { user, booting } = useAuth();

  const { unlockAudio } = useBackgroundMusic();

  const hasIncomingUrlToken = Platform.OS === 'web' && typeof window !== 'undefined' && (
    window.location.search.includes('token=') || window.location.search.includes('auth_token=')
  );

  // ✅ show silky loader while nav/auth are not ready or while incoming URL token hydrates
  if (!navReady || (booting && !user) || (hasIncomingUrlToken && !user)) {
    return (
      <Pressable 
        onPress={() => {
          console.log('[AUDIO] Interaction on BootSplash detected');
          unlockAudio();
        }} 
        style={{ flex: 1, cursor: Platform.OS === 'web' ? 'pointer' : 'auto' } as any}
      >
        <BootSplash status={!navReady ? "Preparing..." : "Loading..."} />
      </Pressable>
    );
  }

  const inAuth = segments[0] === "(auth)";
  const inAuthed = segments[0] === "(authed)";

  if (!user && inAuthed) return <Redirect href="/(auth)/login" />;
  if (user && inAuth) return <Redirect href="/(authed)/home/gameplay" />;

  return <>{children}</>;
}

// Capture PWA install prompt on mobile viewports where PwaInstallBanner is rendered
if (Platform.OS === 'web' && typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e: any) => {
    (window as any).deferredPrompt = e;
    if (window.innerWidth < 768) {
      e.preventDefault();
      window.dispatchEvent(new CustomEvent('pwa-prompt-ready'));
    }
  });
}

const XoetDarkTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: "#07070E",
    card: "#0B0B16",
    text: "#EDEEF4",
    border: "rgba(255, 255, 255, 0.08)",
    primary: "#00DAF3",
  },
};

const OfflineNoticeBar = memo(function OfflineNoticeBar() {
  const [isOffline, setIsOffline] = useState(
    Platform.OS === "web" && typeof navigator !== "undefined" ? !navigator.onLine : false
  );

  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    const goOffline = () => setIsOffline(true);
    const goOnline = () => setIsOffline(false);
    window.addEventListener("offline", goOffline);
    window.addEventListener("online", goOnline);
    return () => {
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("online", goOnline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <View style={styles.offlineBanner} accessibilityLiveRegion="polite">
      <Text style={styles.offlineBannerText}>
        Offline mode — Reconnect to play live games or sync wallet
      </Text>
    </View>
  );
});

function RootLayout() {
  useEffect(() => {
    if (Platform.OS === 'web') {
      document.title = "XO Ethiopia - Play Tic-Tac-Toe for Real Money";
      document.getElementById("xoet-static-loader")?.remove();

      // Ensure standard 100% natural browser zoom
      if (typeof document !== 'undefined') {
        document.body.style.zoom = '1.0';
      }
    }

    if (Platform.OS === 'web' && 'serviceWorker' in navigator) {
      const registerSW = () => {
        const hadController = Boolean(navigator.serviceWorker.controller);
        let refreshing = false;
        navigator.serviceWorker.addEventListener('controllerchange', () => {
          if (!hadController || refreshing) return;
          refreshing = true;
          try {
            if (window.sessionStorage.getItem('xoet_sw_reloaded') === '1') return;
            window.sessionStorage.setItem('xoet_sw_reloaded', '1');
          } catch {}
          window.location.reload();
        });

        navigator.serviceWorker.register('/service-worker.js', { updateViaCache: 'none' })
          .then((registration) => {
            registration.update().catch(() => {});
            if (registration.waiting) {
              registration.waiting.postMessage({ type: 'SKIP_WAITING' });
            }
            registration.addEventListener('updatefound', () => {
              const newWorker = registration.installing;
              if (newWorker) {
                newWorker.addEventListener('statechange', () => {
                  if (newWorker.state === 'activated' && hadController && !refreshing) {
                    newWorker.postMessage?.({ type: 'SKIP_WAITING' });
                  }
                });
              }
            });
          })
          .catch((err) => {
            console.error('ServiceWorker registration failed: ', err);
          });
      };

      if (document.readyState === 'complete') {
        registerSW();
      } else {
        window.addEventListener('load', registerSW, { once: true });
      }
    }
  }, []);

  return (
    <ErrorBoundary>
    <AuthProvider>
      <FeatureProvider>
        <BackgroundMusicProvider>
          <ToastProvider>
            <SmoothScroll>
              <SafeAreaProvider style={{ flex: 1, backgroundColor: '#07070E', ...(Platform.OS === 'web' ? { height: '100dvh', maxHeight: '100dvh', width: '100%' } : {}) } as any}>
                <StatusBar style="light" />
                <ThemeProvider value={XoetDarkTheme}><AuthGate>
                  <FeatureGate>
                    <OfflineNoticeBar />
                    <Suspense fallback={<RouteLoadingSkeleton />}>
                      <Slot />
                    </Suspense>
                    <GlobalUIComponents />
                    <GlobalToastContainer />
                    {Platform.OS === 'web' && <PwaInstallBanner />}
                  </FeatureGate>
                </AuthGate></ThemeProvider>
              </SafeAreaProvider>
            </SmoothScroll>
          </ToastProvider>
        </BackgroundMusicProvider>
      </FeatureProvider>
    </AuthProvider>
    </ErrorBoundary>
  );
}

export default RootLayout;

/* ----------------------------- Silky Boot Splash ---------------------------- */

const BootSplash = memo(function BootSplash({ status }: { status: string }) {
  const fade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fade, {
      toValue: 1,
      duration: 220,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
    return () => {
      fade.stopAnimation();
    };
  }, [fade]);

  return (
    <View style={styles.bootRoot} accessibilityRole="progressbar" accessibilityLabel={status}>
      <Animated.View style={{ opacity: fade, alignItems: "center", justifyContent: "center" }}>
        <AnimatedXoetLogo maxWidth={240} />
      </Animated.View>
      <Text style={styles.bootStatus} accessibilityLiveRegion="polite">{status}</Text>
    </View>
  );
});

const styles = StyleSheet.create({
  bootRoot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#04040a",
    gap: 16,
  },
  offlineBanner: {
    backgroundColor: "#F59E0B",
    paddingVertical: 6,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 9999,
  },
  offlineBannerText: {
    color: "#0A0D14",
    fontSize: 12,
    fontWeight: "800",
    textAlign: "center",
  },
  bootStatus: {
    color: "#94a3b8",
    fontSize: 14,
    fontWeight: "500",
  },
  logoFrame: {
    width: 92,
    height: 92,
    borderRadius: 24,
    overflow: "hidden",
    backgroundColor: "#0c0c16",
    borderWidth: 1.5,
    borderColor: "rgba(0, 218, 243, 0.4)",
    shadowColor: "#00daf3",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 24,
    elevation: 8,
  },
  logo: {
    width: "100%",
    height: "100%",
  },
});
