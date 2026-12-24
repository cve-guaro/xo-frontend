// components/game/EmojiBar.tsx — Interactive emoji reaction bar + shared FloatingEmojiReaction
import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Animated,
  Easing,
  Image,
  Platform,
  AccessibilityInfo,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { haptics } from '../../lib/haptcs';
import { colors, radius } from '../../theme/tokens';

export const EMOJI_GIFS: Record<string, string> = {
  '👋': 'https://fonts.gstatic.com/s/e/notoemoji/latest/1f44b/512.gif',
  '🤝': 'https://fonts.gstatic.com/s/e/notoemoji/latest/1f91d/512.gif',
  '😂': 'https://fonts.gstatic.com/s/e/notoemoji/latest/1f602/512.gif',
  '🥱': 'https://fonts.gstatic.com/s/e/notoemoji/latest/1f971/512.gif',
  '🤬': 'https://fonts.gstatic.com/s/e/notoemoji/latest/1f92c/512.gif',
};

const DEFAULT_EMOJIS = Object.keys(EMOJI_GIFS);
const DEFAULT_COOLDOWN_MS = 1800;

export interface EmojiBarProps {
  onSend: (emoji: string) => void;
  disabled?: boolean;
  /** Custom emoji list; defaults to the 5 animated GIF reaction emojis. */
  emojis?: readonly string[];
  /** Cooldown between taps in milliseconds (default 1800ms). */
  cooldownMs?: number;
  /** Compact pill sizing for tight in-game HUDs while preserving >=44px touch targets. */
  compact?: boolean;
  /** Vertical column layout (e.g. right edge of mobile RPS arena). */
  vertical?: boolean;
  /** Optional accent color for active ring & cooldown sweep. */
  accentColor?: string;
  /** 'auto' uses GIF when available in EMOJI_GIFS and text otherwise; 'text' always uses crisp emoji glyph. */
  renderMode?: 'auto' | 'text' | 'gif';
}

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((val) => {
        if (mounted) setReduced(Boolean(val));
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (val) => {
      setReduced(Boolean(val));
    });
    return () => {
      mounted = false;
      sub?.remove?.();
    };
  }, []);
  return reduced;
}

export default function EmojiBar({
  onSend,
  disabled = false,
  emojis,
  cooldownMs = DEFAULT_COOLDOWN_MS,
  compact = false,
  vertical = false,
  accentColor = colors.primary,
  renderMode = 'auto',
}: EmojiBarProps) {
  const list = emojis && emojis.length > 0 ? emojis : DEFAULT_EMOJIS;
  const reducedMotion = useReducedMotion();
  const useNative = Platform.OS !== 'web';

  const [cooldown, setCooldown] = useState(false);
  const [activeEmoji, setActiveEmoji] = useState<string | null>(null);
  const [failedGifs, setFailedGifs] = useState<Record<string, boolean>>({});
  const cooldownRef = useRef(false);
  const cooldownTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scaleMapRef = useRef<Record<string, Animated.Value>>({});
  const burstAnim = useRef(new Animated.Value(0)).current;
  const [burstEmoji, setBurstEmoji] = useState<{ emoji: string; idx: number } | null>(null);
  const cooldownProgress = useRef(new Animated.Value(0)).current;

  const getScaleAnim = useCallback((emoji: string) => {
    if (!scaleMapRef.current[emoji]) {
      scaleMapRef.current[emoji] = new Animated.Value(1);
    }
    return scaleMapRef.current[emoji];
  }, []);

  useEffect(() => {
    return () => {
      if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current);
      if (activeTimerRef.current) clearTimeout(activeTimerRef.current);
    };
  }, []);

  const handlePressIn = (emoji: string) => {
    if (cooldownRef.current || disabled) return;
    const scaleAnim = getScaleAnim(emoji);
    Animated.timing(scaleAnim, {
      toValue: reducedMotion ? 0.94 : 0.84,
      duration: 70,
      easing: Easing.out(Easing.quad),
      useNativeDriver: useNative,
    }).start();
  };

  const handlePressOut = (emoji: string) => {
    const scaleAnim = getScaleAnim(emoji);
    Animated.spring(scaleAnim, {
      toValue: 1,
      tension: 260,
      friction: 14,
      useNativeDriver: useNative,
    }).start();
  };

  const handlePress = (emoji: string, idx: number) => {
    if (cooldownRef.current || disabled) return;
    cooldownRef.current = true;
    setCooldown(true);
    setActiveEmoji(emoji);
    haptics.tap();

    const scaleAnim = getScaleAnim(emoji);
    if (reducedMotion) {
      Animated.sequence([
        Animated.timing(scaleAnim, { toValue: 1.08, duration: 90, useNativeDriver: useNative }),
        Animated.timing(scaleAnim, { toValue: 1, duration: 110, useNativeDriver: useNative }),
      ]).start();
    } else {
      Animated.sequence([
        Animated.spring(scaleAnim, {
          toValue: 1.32,
          tension: 320,
          friction: 7,
          useNativeDriver: useNative,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          tension: 200,
          friction: 9,
          useNativeDriver: useNative,
        }),
      ]).start();

      // Upward mini pop burst above the tapped emoji
      setBurstEmoji({ emoji, idx });
      burstAnim.setValue(0);
      Animated.timing(burstAnim, {
        toValue: 1,
        duration: 520,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: useNative,
      }).start(({ finished }) => {
        if (finished) setBurstEmoji(null);
      });
    }

    // Cooldown progress sweep (JS-driven width scaleX)
    cooldownProgress.setValue(1);
    Animated.timing(cooldownProgress, {
      toValue: 0,
      duration: cooldownMs,
      easing: Easing.linear,
      useNativeDriver: false,
    }).start();

    onSend(emoji);

    if (activeTimerRef.current) clearTimeout(activeTimerRef.current);
    activeTimerRef.current = setTimeout(() => setActiveEmoji(null), 500);

    if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current);
    cooldownTimerRef.current = setTimeout(() => {
      cooldownRef.current = false;
      setCooldown(false);
    }, cooldownMs);
  };

  const btnSize = vertical ? 38 : compact ? 44 : 48;
  const visualCircleSize = vertical ? 32 : compact ? 36 : 44;
  const gifSize = compact ? 24 : 30;
  const textSize = vertical ? 17 : compact ? 19 : 22;

  return (
    <View
      style={[
        styles.bar,
        compact && styles.barCompact,
        vertical && styles.barVertical,
        { borderColor: cooldown ? accentColor : 'rgba(255,255,255,0.14)' },
      ]}
      accessibilityRole="toolbar"
      accessibilityLabel="Emoji reactions"
    >
      {list.map((emoji, i) => {
        const scaleAnim = getScaleAnim(emoji);
        const gifUri = renderMode !== 'text' && !failedGifs[emoji] ? EMOJI_GIFS[emoji] : undefined;
        const isLastSent = activeEmoji === emoji;
        const isMutedOut = (cooldown && !isLastSent) || disabled;

        return (
          <View key={emoji} style={styles.slotWrap}>
            {burstEmoji && burstEmoji.idx === i && !reducedMotion && (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.burstWrap,
                  {
                    opacity: burstAnim.interpolate({
                      inputRange: [0, 0.25, 1],
                      outputRange: [0.95, 1, 0],
                    }),
                    transform: [
                      {
                        translateY: burstAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [-4, -34],
                        }),
                      },
                      {
                        scale: burstAnim.interpolate({
                          inputRange: [0, 0.4, 1],
                          outputRange: [0.85, 1.3, 1.05],
                        }),
                      },
                    ],
                  },
                ]}
              >
                <Text style={styles.burstText}>{burstEmoji.emoji}</Text>
              </Animated.View>
            )}

            <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
              <Pressable
                onPressIn={() => handlePressIn(emoji)}
                onPressOut={() => handlePressOut(emoji)}
                onPress={() => handlePress(emoji, i)}
                disabled={cooldown || disabled}
                accessibilityRole="button"
                accessibilityLabel={`Send ${emoji} reaction`}
                accessibilityState={{ disabled: cooldown || disabled }}
                style={({ pressed, hovered }: any) => [
                  {
                    width: btnSize,
                    height: btnSize,
                    alignItems: 'center',
                    justifyContent: 'center',
                  },
                  Platform.OS === 'web'
                    ? ({
                        cursor: cooldown || disabled ? 'not-allowed' : 'pointer',
                        touchAction: 'manipulation',
                        WebkitTapHighlightColor: 'transparent',
                      } as any)
                    : null,
                  isMutedOut && styles.btnDisabled,
                  hovered && !cooldown && !disabled && { transform: [{ translateY: -2 }] },
                  pressed && !cooldown && !disabled && { opacity: 0.9 },
                ]}
              >
                <View
                  style={[
                    styles.visualCircle,
                    {
                      width: visualCircleSize,
                      height: visualCircleSize,
                      borderRadius: visualCircleSize / 2,
                    },
                    isLastSent && {
                      backgroundColor: 'rgba(0, 229, 255, 0.22)',
                      borderColor: accentColor,
                    },
                  ]}
                >
                  {gifUri ? (
                    <Image
                      source={{ uri: gifUri }}
                      style={{ width: gifSize, height: gifSize }}
                      resizeMode="contain"
                      onError={() => setFailedGifs((prev) => ({ ...prev, [emoji]: true }))}
                    />
                  ) : (
                    <Text style={{ fontSize: textSize, lineHeight: textSize + 4 }}>{emoji}</Text>
                  )}
                </View>
              </Pressable>
            </Animated.View>
          </View>
        );
      })}

      {/* Cooldown Sweep Bar along bottom edge */}
      {cooldown && (
        <View pointerEvents="none" style={styles.cooldownTrack}>
          <Animated.View
            style={[
              styles.cooldownFill,
              {
                backgroundColor: accentColor,
                width: cooldownProgress.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['0%', '100%'],
                }),
              },
            ]}
          />
        </View>
      )}
    </View>
  );
}

/* ── Shared FloatingEmojiReaction (for RPS, XO Room, and overlays) ─────────── */
export interface FloatingEmojiReactionProps {
  reaction: { key: number | string; emoji: string } | null;
  senderLabel: string;
  /** 'you' uses crimson/primary glow and rises upward; 'opponent' uses cyan glow and bounces in. */
  side?: 'you' | 'opponent';
  accentColor?: string;
  durationMs?: number;
  useGif?: boolean;
  style?: StyleProp<ViewStyle>;
}

export const FloatingEmojiReaction: React.FC<FloatingEmojiReactionProps> = ({
  reaction,
  senderLabel,
  side = 'you',
  accentColor,
  durationMs = 1850,
  useGif = false,
  style,
}) => {
  const reducedMotion = useReducedMotion();
  const useNative = Platform.OS !== 'web';
  const [gifFailed, setGifFailed] = useState(false);

  const popAnim = useRef(new Animated.Value(0)).current;
  const arcAnim = useRef(new Animated.Value(0)).current;
  const ringAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    setGifFailed(false);
    if (!reaction) return;

    popAnim.setValue(0);
    arcAnim.setValue(0);
    ringAnim.setValue(0);

    if (reducedMotion) {
      popAnim.setValue(1);
      Animated.timing(arcAnim, {
        toValue: 1,
        duration: durationMs,
        easing: Easing.linear,
        useNativeDriver: useNative,
      }).start();
      return;
    }

    const anim = Animated.parallel([
      Animated.spring(popAnim, {
        toValue: 1,
        tension: 240,
        friction: 8,
        useNativeDriver: useNative,
      }),
      Animated.timing(arcAnim, {
        toValue: 1,
        duration: durationMs,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: useNative,
      }),
      Animated.timing(ringAnim, {
        toValue: 1,
        duration: 460,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: useNative,
      }),
    ]);
    anim.start();

    return () => anim.stop();
  }, [reaction?.key, durationMs, reducedMotion, useNative, popAnim, arcAnim, ringAnim]);

  if (!reaction) return null;

  const isOpponent = side === 'opponent';
  const toneColor = accentColor || (isOpponent ? colors.primary : '#FF2D4D');
  const tintBg = isOpponent ? 'rgba(0, 218, 243, 0.16)' : 'rgba(255, 45, 77, 0.16)';
  const gifUri = useGif && !gifFailed ? EMOJI_GIFS[reaction.emoji] : undefined;

  const bubbleOpacity = arcAnim.interpolate({
    inputRange: [0, 0.1, 0.76, 1],
    outputRange: [0, 1, 1, 0],
  });

  const bubbleScale = reducedMotion
    ? 1
    : Animated.multiply(
        popAnim.interpolate({
          inputRange: [0, 0.7, 1],
          outputRange: [0.45, 1.12, 1],
        }),
        arcAnim.interpolate({
          inputRange: [0, 0.8, 1],
          outputRange: [1, 1, 0.88],
        })
      );

  const translateY = reducedMotion
    ? 0
    : arcAnim.interpolate({
        inputRange: [0, 0.25, 0.7, 1],
        outputRange: isOpponent ? [-18, 6, 14, 22] : [18, -8, -18, -28],
      });

  const translateX = reducedMotion
    ? 0
    : arcAnim.interpolate({
        inputRange: [0, 0.35, 0.7, 1],
        outputRange: isOpponent ? [0, -8, 5, -2] : [0, 8, -5, 2],
      });

  const emojiRotate = reducedMotion
    ? '0deg'
    : popAnim.interpolate({
        inputRange: [0, 0.5, 0.8, 1],
        outputRange: [isOpponent ? '12deg' : '-12deg', isOpponent ? '-8deg' : '8deg', '3deg', '0deg'],
      });

  const ringScale = ringAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.88, 1.38],
  });
  const ringOpacity = ringAnim.interpolate({
    inputRange: [0, 0.2, 1],
    outputRange: [0.7, 0.5, 0],
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.reactionWrap,
        style,
        {
          opacity: bubbleOpacity,
          transform: [
            { translateX },
            { translateY },
            { scale: bubbleScale as any },
          ],
        },
      ]}
    >
      {/* Expanding pulse halo on spawn */}
      {!reducedMotion && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.reactionRing,
            {
              borderColor: toneColor,
              opacity: ringOpacity,
              transform: [{ scale: ringScale }],
            },
          ]}
        />
      )}

      <View
        style={[
          styles.reactionPill,
          {
            borderColor: toneColor,
            backgroundColor: 'rgba(13, 17, 34, 0.94)',
            ...(Platform.OS === 'web'
              ? ({ boxShadow: `0 6px 24px ${tintBg}, 0 0 14px ${tintBg}` } as any)
              : {
                  shadowColor: toneColor,
                  shadowOffset: { width: 0, height: 4 },
                  shadowOpacity: 0.35,
                  shadowRadius: 12,
                  elevation: 10,
                }),
          },
        ]}
      >
        <View style={[styles.reactionEmojiBadge, { backgroundColor: tintBg }]}>
          <Animated.View style={{ transform: [{ rotate: emojiRotate }] }}>
            {gifUri ? (
              <Image
                source={{ uri: gifUri }}
                style={{ width: 28, height: 28 }}
                resizeMode="contain"
                onError={() => setGifFailed(true)}
              />
            ) : (
              <Text style={styles.reactionEmojiGlyph}>{reaction.emoji}</Text>
            )}
          </Animated.View>
        </View>
        <View style={styles.reactionMeta}>
          <View style={[styles.reactionDot, { backgroundColor: toneColor }]} />
          <Text style={styles.reactionSender} numberOfLines={1}>
            {senderLabel}
          </Text>
        </View>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(16, 16, 31, 0.92)',
    borderRadius: radius.pill,
    alignSelf: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    overflow: 'visible',
    position: 'relative',
  },
  barCompact: {
    gap: 2,
    paddingVertical: 3,
    paddingHorizontal: 8,
  },
  barVertical: {
    flexDirection: 'column',
    gap: 2,
    paddingVertical: 6,
    paddingHorizontal: 3,
    borderRadius: 999,
  },
  slotWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  visualCircle: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
  },
  btnDisabled: {
    opacity: 0.38,
  },
  burstWrap: {
    position: 'absolute',
    top: -6,
    zIndex: 30,
  },
  burstText: {
    fontSize: 20,
  },
  cooldownTrack: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 2,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
  },
  cooldownFill: {
    height: '100%',
    borderRadius: 2,
  },

  /* FloatingEmojiReaction */
  reactionWrap: {
    position: 'absolute',
    zIndex: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reactionRing: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: radius.pill,
    borderWidth: 1.5,
  },
  reactionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 6,
    paddingRight: 12,
    paddingVertical: 5,
    borderRadius: radius.pill,
    borderWidth: 1.5,
  },
  reactionEmojiBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reactionEmojiGlyph: {
    fontSize: 22,
    lineHeight: 26,
  },
  reactionMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  reactionDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  reactionSender: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '700',
    maxWidth: 112,
  },
});
