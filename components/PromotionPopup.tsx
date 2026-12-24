import React, { useEffect, useState, useRef, useCallback } from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet, Animated, Easing, ActivityIndicator, Image as RNImage, Pressable, Platform, useWindowDimensions } from 'react-native';
import { useAuth } from '../context/authContext';
import { BlurView } from 'expo-blur';
import Svg, { Circle } from 'react-native-svg';
import { useReducedMotion } from '../lib/motion/useReducedMotion';
import { API_URL } from '../config';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// Emil Kowalski easing curve
const easeOut = Easing.bezier(0.23, 1, 0.32, 1);
const CIRCLE_RADIUS = 16;
const CIRCLE_CIRCUMFERENCE = 2 * Math.PI * CIRCLE_RADIUS;

const ANON_SESSION_KEY = `web_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

export default function PromotionPopup({
  config,
  visible,
  onClose,
  queueIndex = 0,
  queueTotal = 1,
}: {
  config: any;
  visible: boolean;
  onClose: () => void;
  queueIndex?: number;
  queueTotal?: number;
}) {
  const { fixUrl, user, token } = useAuth();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [countdown, setCountdown] = useState(10);
  const [imgAspect, setImgAspect] = useState(1); // default square, updated on load

  const timerAnim = useRef(new Animated.Value(1)).current;
  const enterAnim = useRef(new Animated.Value(0)).current;
  const openedAtRef = useRef<number>(Date.now());
  const viewSentForIdRef = useRef<string | null>(null);
  const endSentForIdRef = useRef<string | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const closingRef = useRef(false);

  const displayDuration = Number(config?.display_duration || 10);
  const duration = displayDuration * 1000;

  const trackEvent = useCallback(
    (eventType: 'view' | 'complete' | 'dismiss', watchSeconds = 0) => {
      const popupId = config?.id;
      if (!popupId) return;
      const viewerKey = user?.id ? `user:${user.id}` : ANON_SESSION_KEY;
      fetch(`${API_URL}/promo-popup/${encodeURIComponent(String(popupId))}/track`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          event_type: eventType,
          watch_seconds: Math.max(0, Math.round(watchSeconds)),
          viewer_key: viewerKey,
        }),
      }).catch(() => {});
    },
    [config?.id, user?.id, token],
  );

  // Measure real image dimensions to set correct aspect ratio
  useEffect(() => {
    if (config?.image_url) {
      const url = fixUrl(config.image_url) || '';
      if (url) {
        RNImage.getSize(
          url,
          (w, h) => { if (w && h) setImgAspect(w / h); },
          () => { /* fallback to 1:1 */ }
        );
      }
    }
  }, [config?.image_url]);

  const finishAndClose = useCallback((reason: 'complete' | 'dismiss') => {
    if (closingRef.current) return;
    closingRef.current = true;
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    try {
      timerAnim.stopAnimation();
    } catch {}
    if (config?.id && endSentForIdRef.current !== String(config.id)) {
      endSentForIdRef.current = String(config.id);
      const elapsedSec = Math.max(0, Math.round((Date.now() - openedAtRef.current) / 1000));
      trackEvent(reason, reason === 'complete' ? displayDuration : elapsedSec);
    }
    if (reduceMotion) {
      onClose();
      return;
    }
    let closed = false;
    const finalize = () => {
      if (closed) return;
      closed = true;
      onClose();
    };
    const fallbackTimer = setTimeout(finalize, 220);
    Animated.timing(enterAnim, {
      toValue: 0,
      duration: 150,
      easing: Easing.bezier(0.32, 0.72, 0, 1), // Fast exit
      useNativeDriver: Platform.OS !== 'web',
    }).start(() => {
      clearTimeout(fallbackTimer);
      finalize();
    });
  }, [config?.id, displayDuration, trackEvent, reduceMotion, enterAnim, timerAnim, onClose]);

  const handleClose = useCallback(() => {
    // Do not allow skipping the promo timer early while countdown is active
    if (countdown > 0 && !imageError) return;
    finishAndClose('dismiss');
  }, [finishAndClose, countdown, imageError]);

  useEffect(() => {
    if (visible && config) {
      closingRef.current = false;
      setImageLoaded(false);
      setImageError(false);
      openedAtRef.current = Date.now();
      endSentForIdRef.current = null;
      if (config.id && viewSentForIdRef.current !== `${config.id}:${queueIndex}`) {
        viewSentForIdRef.current = `${config.id}:${queueIndex}`;
        trackEvent('view', 0);
      }

      // Animate entry: opacity from 0 -> 1, scale from 0.95 -> 1
      if (reduceMotion) {
        enterAnim.setValue(1);
      } else {
        enterAnim.setValue(0);
        Animated.timing(enterAnim, {
          toValue: 1,
          duration: 280,
          easing: easeOut,
          useNativeDriver: Platform.OS !== 'web',
        }).start();
      }

      // Animate progress circle
      timerAnim.setValue(1);
      Animated.timing(timerAnim, {
        toValue: 0,
        duration: duration,
        easing: Easing.linear,
        useNativeDriver: Platform.OS !== 'web',
      }).start();

      // Countdown tick
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      let remaining = displayDuration;
      setCountdown(remaining);
      intervalRef.current = setInterval(() => {
        remaining -= 1;
        if (remaining <= 0) {
          if (intervalRef.current) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
          }
          setCountdown(0);
          finishAndClose('complete');
        } else {
          setCountdown(remaining);
        }
      }, 1000);

      return () => {
        if (intervalRef.current) {
          clearInterval(intervalRef.current);
          intervalRef.current = null;
        }
      };
    }
  }, [visible, config?.id, queueIndex]);

  useEffect(() => {
    if (!visible || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && countdown <= 0) handleClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, handleClose, countdown]);

  if (!visible || !config || !config.image_url) return null;

  const scale = enterAnim.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1] });
  const opacity = enterAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });
  const strokeDashoffset = timerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [CIRCLE_CIRCUMFERENCE, 0],
  });

  const fullImageUrl = fixUrl(config.image_url) || "";
  const isDesktop = screenWidth > 768;
  // Use most of the screen but leave padding
  const maxWidth = isDesktop ? Math.min(640, screenWidth * 0.6) : screenWidth * 0.92;
  const maxHeight = isDesktop ? screenHeight * 0.8 : screenHeight * 0.75;

  // Calculate container dimensions dynamically preserving image aspect ratio and fitting within bounds
  let calculatedWidth = maxWidth;
  let calculatedHeight = maxWidth / imgAspect;

  if (calculatedHeight > maxHeight) {
    calculatedHeight = maxHeight;
    calculatedWidth = maxHeight * imgAspect;
  }

  return (
    <Modal
      visible={true}
      transparent
      animationType="none"
      onRequestClose={() => {
        if (countdown <= 0 || imageError) handleClose();
      }}
    >
      <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill}>
        <View style={styles.overlay}>
          {/* Backdrop click intentionally blocked so users cannot bypass the timer */}
          <View style={StyleSheet.absoluteFill} />
          <Animated.View style={[styles.container, { transform: [{ scale }], opacity, width: calculatedWidth, height: calculatedHeight }]}>

            {/* The Image is the main focal point — shown in FULL without cropping */}
            <View style={[styles.imageWrapper, { width: calculatedWidth, height: calculatedHeight }]}>
              {!imageLoaded && (
                <View style={styles.loader}>
                  <ActivityIndicator size="large" color="#ffffff" />
                </View>
              )}
              <Animated.Image
                source={{ uri: fullImageUrl }}
                style={[styles.image, { opacity: imageLoaded ? 1 : 0, width: calculatedWidth, height: calculatedHeight }]}
                resizeMode="contain"
                onLoad={() => setImageLoaded(true)}
                onError={() => {
                  // Stale/broken image URL — auto-close after brief delay
                  console.warn('[PromotionPopup] Image failed to load:', fullImageUrl);
                  setImageError(true);
                  setTimeout(() => onClose(), 1500);
                }}
              />
            </View>

            {/* Single Circular Countdown Ring (non-dismissable until timer ends) */}
            <View
              style={styles.closeButton}
              accessibilityLabel={`Promotion ends in ${countdown} seconds`}
            >
              <View style={styles.svgWrapper}>
                <Svg width="40" height="40" viewBox="0 0 40 40" style={{ transform: [{ rotate: '-90deg' }] }}>
                  <Circle
                    cx="20"
                    cy="20"
                    r={CIRCLE_RADIUS}
                    stroke="rgba(255,255,255,0.22)"
                    strokeWidth="3"
                    fill="none"
                  />
                  <AnimatedCircle
                    cx="20"
                    cy="20"
                    r={CIRCLE_RADIUS}
                    stroke="#00D2FF"
                    strokeWidth="3"
                    fill="none"
                    strokeDasharray={CIRCLE_CIRCUMFERENCE}
                    strokeDashoffset={strokeDashoffset}
                    strokeLinecap="round"
                  />
                </Svg>
                <View style={styles.closeIcon}>
                  <Text style={styles.countdownNum}>{countdown > 0 ? `${countdown}s` : '×'}</Text>
                </View>
              </View>
            </View>

            {/* Clear close × button — locked while countdown ticks, clickable once finished */}
            <TouchableOpacity
              style={[styles.dismissPill, countdown > 0 && !imageError && { opacity: 0.38 }]}
              onPress={handleClose}
              disabled={countdown > 0 && !imageError}
              activeOpacity={0.82}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityState={{ disabled: countdown > 0 && !imageError }}
              accessibilityLabel={countdown > 0 ? `Close locked for ${countdown} seconds` : 'Dismiss promotion'}
            >
              <Text style={styles.dismissPillText}>×</Text>
            </TouchableOpacity>

            {/* Subtle slide indicator only when multiple active promos exist */}
            {queueTotal > 1 && (
              <View style={styles.queueBadge}>
                <Text style={styles.queueBadgeText}>
                  {queueIndex + 1} / {queueTotal}
                </Text>
              </View>
            )}

          </Animated.View>
        </View>
      </BlurView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  container: {
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: '#0a0a0f',
    elevation: 24,
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 15 },
  },
  imageWrapper: {
    backgroundColor: '#0a0a0f',
    justifyContent: 'center',
    alignItems: 'center',
  },
  image: {},
  loader: {
    position: 'absolute',
    alignSelf: 'center',
  },
  closeButton: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.52)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  dismissPill: {
    position: 'absolute',
    top: 14,
    left: 14,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(10, 13, 20, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  dismissPillText: {
    color: '#F1F5F9',
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 20,
  },
  svgWrapper: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeIcon: {
    position: 'absolute',
  },
  countdownNum: {
    color: '#F1F5F9',
    fontSize: 11,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  queueBadge: {
    position: 'absolute',
    bottom: 14,
    left: 14,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 9999,
    backgroundColor: 'rgba(10, 13, 20, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  queueBadgeText: {
    color: '#F1F5F9',
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
