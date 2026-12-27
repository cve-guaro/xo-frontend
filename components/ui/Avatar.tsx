import React, { useState, useMemo, useId, useEffect } from 'react';
import { View, Image, StyleSheet, StyleProp, ViewStyle, ImageStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Circle, Rect, Text as SvgText } from 'react-native-svg';
import { API_URL } from '../../config';

export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | number;

export interface AvatarProps {
  uri?: string | null;
  name?: string | null;
  size?: AvatarSize;
  showOnlineDot?: boolean;
  style?: StyleProp<ViewStyle>;
  imageStyle?: StyleProp<ImageStyle>;
  cacheKey?: string | number;
}

const SIZE_MAP: Record<string, { size: number; fontSize: number }> = {
  xs: { size: 24, fontSize: 10 },
  sm: { size: 32, fontSize: 12 },
  md: { size: 40, fontSize: 14 },
  lg: { size: 48, fontSize: 18 },
  xl: { size: 64, fontSize: 24 },
  '2xl': { size: 96, fontSize: 36 },
};

// Deterministic vibrant palettes for generated custom SVG avatars
const AVATAR_PALETTES: Array<[string, string, string]> = [
  ['#0EA5E9', '#0369A1', '#38BDF8'], // Sky/Cyan
  ['#10B981', '#047857', '#34D399'], // Emerald
  ['#F59E0B', '#B45309', '#FBBF24'], // Amber/Gold
  ['#EC4899', '#9D174D', '#F472B6'], // Pink
  ['#8B5CF6', '#5B21B6', '#A78BFA'], // Violet
  ['#F97316', '#C2410C', '#FB923C'], // Orange
  ['#14B8A6', '#0F766E', '#2DD4BF'], // Teal
  ['#EF4444', '#B91C1C', '#F87171'], // Crimson
];

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

/**
 * Universal single-source avatar URL resolver.
 * Handles null, relative paths (/uploads/...), local hosts, and cache-busting.
 */
export function resolveAvatarUrl(rawUrl?: string | null, apiBase: string = API_URL): string | null {
  if (!rawUrl) return null;
  let url = String(rawUrl).trim();
  if (!url) return null;

  // Relative backend path
  if (url.startsWith('/')) {
    url = `${apiBase.replace(/\/+$/, '')}${url}`;
  }

  // Swap localhost / 127.0.0.1 for current apiBase host if on a different device
  if (url.match(/https?:\/\/(localhost|127\.0\.0\.1)(:[0-9]+)?/i)) {
    url = url.replace(/https?:\/\/(localhost|127\.0\.0\.1)(:[0-9]+)?/gi, apiBase.replace(/\/+$/, ''));
  }

  return url;
}

/**
 * Extracts 1-2 clean alphanumeric uppercase initials (never punctuation like "(" in "Guest 2 (Sara)").
 */
export function getInitials(name?: string | null): string {
  if (!name) return 'P';
  const cleaned = String(name)
    .trim()
    .replace(/^@/, '')
    .replace(/[()[\]{}.,!?;:'"`~@#$%^&*+=<>\/\\|_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return 'P';
  const parts = cleaned.split(' ').filter((p) => /[a-zA-Z0-9\u1200-\u137F]/.test(p));
  if (parts.length === 0) return 'P';
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  // Prefer letter parts when names include numbers (e.g. "Guest 2 Sara" -> "GS")
  const alphaParts = parts.filter((p) => /^[a-zA-Z\u1200-\u137F]/.test(p));
  const pick = alphaParts.length >= 2 ? alphaParts : parts;
  return `${pick[0][0]}${pick[pick.length - 1][0]}`.toUpperCase();
}

export default function Avatar({
  uri,
  name,
  size = 'md',
  showOnlineDot = false,
  style,
  imageStyle,
  cacheKey,
}: AvatarProps) {
  const [hasError, setHasError] = useState(false);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');

  const { dimension, fontSize, dotSize } = useMemo(() => {
    let s = 40;
    let fs = 14;
    if (typeof size === 'number') {
      s = size;
      fs = Math.max(10, Math.round(size * 0.36));
    } else if (SIZE_MAP[size]) {
      s = SIZE_MAP[size].size;
      fs = SIZE_MAP[size].fontSize;
    }
    const ds = Math.max(9, Math.round(s * 0.27));
    return { dimension: s, fontSize: fs, dotSize: ds };
  }, [size]);

  const resolvedUri = useMemo(() => {
    const base = resolveAvatarUrl(uri);
    if (!base) return null;
    if (cacheKey) {
      const sep = base.includes('?') ? '&' : '?';
      return `${base}${sep}t=${cacheKey}`;
    }
    return base;
  }, [uri, cacheKey]);

  useEffect(() => {
    setHasError(false);
  }, [resolvedUri]);

  const initials = useMemo(() => getInitials(name), [name]);
  const seed = useMemo(() => hashSeed(String(name || 'player')), [name]);
  const [c1, c2, cAccent] = AVATAR_PALETTES[seed % AVATAR_PALETTES.length];
  const decoX = 16 + (seed % 68);
  const decoY = 14 + ((seed >> 4) % 36);
  const gradId = `av_g_${uid}`;

  const showImage = Boolean(resolvedUri && !hasError);

  return (
    <View
      style={[
        styles.container,
        {
          width: dimension,
          height: dimension,
          borderRadius: dimension / 2,
        },
        style,
      ]}
      accessibilityRole="image"
      accessibilityLabel={name ? `${name}'s avatar` : 'User avatar'}
    >
      {showImage ? (
        <Image
          source={{ uri: resolvedUri! }}
          style={[
            styles.image,
            {
              width: dimension,
              height: dimension,
              borderRadius: dimension / 2,
            },
            imageStyle,
          ]}
          onError={() => setHasError(true)}
          resizeMode="cover"
        />
      ) : (
        <View
          style={[
            styles.fallbackCircle,
            {
              width: dimension,
              height: dimension,
              borderRadius: dimension / 2,
              overflow: 'hidden',
            },
          ]}
        >
          <Svg width={dimension} height={dimension} viewBox="0 0 100 100">
            <Defs>
              <LinearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0%" stopColor={c1} />
                <Stop offset="100%" stopColor={c2} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100" height="100" rx="50" fill={`url(#${gradId})`} />
            {/* Subtle deterministic geometric character accents */}
            <Circle cx={decoX} cy={decoY} r="28" fill={cAccent} opacity={0.26} />
            <Circle cx={100 - decoX} cy={88} r="32" fill="#0A0D14" opacity={0.18} />
            <SvgText
              x="50"
              y="54"
              fill="#FFFFFF"
              fontSize={initials.length === 1 ? 44 : 38}
              fontWeight="800"
              textAnchor="middle"
              alignmentBaseline="central"
              fontFamily="'Inter', system-ui, sans-serif"
            >
              {initials}
            </SvgText>
          </Svg>
        </View>
      )}

      {showOnlineDot && (
        <View
          style={[
            styles.onlineDot,
            {
              width: dotSize,
              height: dotSize,
              borderRadius: dotSize / 2,
              right: 0,
              bottom: 0,
            },
          ]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    backgroundColor: '#0d1326',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'visible',
  },
  image: {
    backgroundColor: '#0d1326',
  },
  fallbackCircle: {
    backgroundColor: '#161b2e',
    justifyContent: 'center',
    alignItems: 'center',
  },
  onlineDot: {
    position: 'absolute',
    backgroundColor: '#14C38E',
    borderWidth: 2,
    borderColor: '#0A0D14',
    zIndex: 10,
  },
});
