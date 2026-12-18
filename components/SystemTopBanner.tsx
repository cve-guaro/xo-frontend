import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export type BannerVariant = 'light' | 'dark' | 'softIndigo' | 'indigo' | 'red' | 'amber';

export interface SystemTopBannerProps {
  variant?: BannerVariant;
  title: string;
  subtitle: string;
  actionLabel?: string;
  onActionPress?: () => void;
  dismissible?: boolean;
  onDismiss?: () => void;
  iconName?: React.ComponentProps<typeof Ionicons>['name'];
  style?: any;
}

const VARIANT_PALETTE: Record<
  BannerVariant,
  {
    bg: string;
    border: string;
    titleColor: string;
    subtitleColor: string;
    iconColor: string;
    btnBg: string;
    btnText: string;
    closeColor: string;
  }
> = {
  // 1. Light neutral bar (Platform info / verification notice)
  light: {
    bg: '#F4F6FB',
    border: '#E2E8F0',
    titleColor: '#1E293B',
    subtitleColor: '#475569',
    iconColor: '#334155',
    btnBg: '#364152',
    btnText: '#FFFFFF',
    closeColor: '#334155',
  },
  // 2. Dark charcoal bar (Scheduled maintenance / live server notice)
  dark: {
    bg: '#1E2533',
    border: 'rgba(255, 255, 255, 0.12)',
    titleColor: '#FFFFFF',
    subtitleColor: '#CBD5E1',
    iconColor: '#E2E8F0',
    btnBg: '#FFFFFF',
    btnText: '#1E2533',
    closeColor: '#CBD5E1',
  },
  // 3. Soft lavender bar (Bonus / weekly prize pool announcement)
  softIndigo: {
    bg: '#E8EDFE',
    border: '#C7D2FE',
    titleColor: '#1E2533',
    subtitleColor: '#3B4256',
    iconColor: '#4F46E5',
    btnBg: '#4F46E5',
    btnText: '#FFFFFF',
    closeColor: '#3B4256',
  },
  // 4. Solid indigo bar (Active live game / reconnect / rematch CTA)
  indigo: {
    bg: '#5246E5',
    border: '#6366F1',
    titleColor: '#FFFFFF',
    subtitleColor: 'rgba(255, 255, 255, 0.9)',
    iconColor: '#FFFFFF',
    btnBg: '#FFFFFF',
    btnText: '#4F46E5',
    closeColor: '#FFFFFF',
  },
  // 5. Vibrant red bar (Permanent ban / critical restriction)
  red: {
    bg: '#F43F5E',
    border: '#FB7185',
    titleColor: '#FFFFFF',
    subtitleColor: 'rgba(255, 255, 255, 0.92)',
    iconColor: '#FFFFFF',
    btnBg: '#FFFFFF',
    btnText: '#E11D48',
    closeColor: '#FFFFFF',
  },
  // 6. Warm amber bar (Temporary ban / time-limited suspension)
  amber: {
    bg: '#F59E0B',
    border: '#FBBF24',
    titleColor: '#111827',
    subtitleColor: 'rgba(17, 24, 39, 0.88)',
    iconColor: '#111827',
    btnBg: '#111827',
    btnText: '#FFFFFF',
    closeColor: '#111827',
  },
};

export const BANNER_SCENARIOS: Record<
  'account_info' | 'maintenance' | 'promo_bonus' | 'active_match' | 'banned_permanent' | 'banned_temporary',
  { variant: BannerVariant; purpose: string; dismissible: boolean; iconName: React.ComponentProps<typeof Ionicons>['name'] }
> = {
  account_info: {
    variant: 'light',
    purpose: 'General account tips, verification prompts, or rule updates.',
    dismissible: true,
    iconName: 'information-circle-outline',
  },
  maintenance: {
    variant: 'dark',
    purpose: 'Scheduled maintenance countdowns, payment provider notices, or engine status updates.',
    dismissible: true,
    iconName: 'construct-outline',
  },
  promo_bonus: {
    variant: 'softIndigo',
    purpose: 'Weekly leaderboard countdown reminders, welcome bonus claims, and referral campaigns.',
    dismissible: true,
    iconName: 'gift-outline',
  },
  active_match: {
    variant: 'indigo',
    purpose: 'Active match reconnect, pending friend invite, or tournament start call-to-action.',
    dismissible: true,
    iconName: 'game-controller-outline',
  },
  banned_permanent: {
    variant: 'red',
    purpose: 'Permanent account ban (non-dismissible, no close X button, Support CTA only).',
    dismissible: false,
    iconName: 'information-circle-outline',
  },
  banned_temporary: {
    variant: 'amber',
    purpose: 'Temporary account suspension with expiry timer (non-dismissible, no close X button).',
    dismissible: false,
    iconName: 'information-circle-outline',
  },
};

export default function SystemTopBanner({
  variant = 'dark',
  title,
  subtitle,
  actionLabel,
  onActionPress,
  dismissible = true,
  onDismiss,
  iconName = 'information-circle-outline',
  style,
}: SystemTopBannerProps) {
  const palette = VARIANT_PALETTE[variant] || VARIANT_PALETTE.dark;

  return (
    <View style={[s.outerWrap, style]} accessibilityRole="alert">
      <View
        style={[
          s.bar,
          {
            backgroundColor: palette.bg,
            borderColor: palette.border,
          },
        ]}
      >
        <View style={s.leftCluster}>
          <Ionicons name={iconName} size={22} color={palette.iconColor} style={s.leftIcon} />
          <View style={s.copyCol}>
            <Text style={[s.title, { color: palette.titleColor }]} numberOfLines={3}>
              {title}
            </Text>
            <Text style={[s.subtitle, { color: palette.subtitleColor }]} numberOfLines={5}>
              {subtitle}
            </Text>
          </View>
        </View>

        <View style={s.rightCluster}>
          {!!actionLabel && !!onActionPress && (
            <TouchableOpacity
              onPress={onActionPress}
              activeOpacity={0.85}
              style={[s.actionBtn, { backgroundColor: palette.btnBg }]}
              accessibilityRole="button"
              accessibilityLabel={actionLabel}
            >
              <Text style={[s.actionBtnText, { color: palette.btnText }]}>{actionLabel}</Text>
            </TouchableOpacity>
          )}

          {dismissible && !!onDismiss && (
            <TouchableOpacity
              onPress={onDismiss}
              activeOpacity={0.75}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              style={s.closeBtn}
              accessibilityRole="button"
              accessibilityLabel="Dismiss notification banner"
            >
              <Ionicons name="close" size={18} color={palette.closeColor} />
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  outerWrap: {
    width: '100%',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 6,
    zIndex: 9000,
    ...(Platform.OS === 'web' ? { position: 'relative' as const } : {}),
  },
  bar: {
    width: '100%',
    maxWidth: 1440,
    alignSelf: 'center',
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
    ...(Platform.OS === 'web'
      ? { boxShadow: '0 8px 24px rgba(0, 0, 0, 0.28)' }
      : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.22,
          shadowRadius: 10,
          elevation: 6,
        }),
  },
  leftCluster: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    flex: 1,
    minWidth: 230,
  },
  leftIcon: {
    marginTop: 1,
  },
  copyCol: {
    flex: 1,
    minWidth: 180,
  },
  title: {
    fontSize: 13.5,
    fontWeight: '800',
    lineHeight: 19,
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 17,
    marginTop: 2,
  },
  rightCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  actionBtn: {
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 10,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  actionBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
});
