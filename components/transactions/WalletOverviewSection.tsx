import React from 'react';
import { Animated, Image, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

const welcomeBannerBg = require('../../assets/images/welcome-banner-background-simple.webp');
const welcomeChestImg = require('../../assets/dashboard/welcome-bonus-chest.webp');

interface WalletOverviewSectionProps {
  availableBalance: number;
  bonusBalance: number;
  isBonusClaimed: boolean;
  isBalanceHidden: boolean;
  onToggleHide: () => void;
  onRefresh: () => void;
  walletSpinDeg: Animated.AnimatedInterpolation<string | number>;
  onDeposit: () => void;
  onWithdraw: () => void;
  onBonusPress?: () => void;
  accountBanned?: boolean;
  isCompact?: boolean;
  isEN?: boolean;
}

const fmtETB = (val: number, hidden: boolean) =>
  hidden
    ? 'ETB ••••••'
    : `ETB ${Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function WalletOverviewSection({
  availableBalance,
  bonusBalance,
  isBonusClaimed,
  isBalanceHidden,
  onToggleHide,
  onRefresh,
  walletSpinDeg,
  onDeposit,
  onWithdraw,
  onBonusPress,
  accountBanned = false,
  isCompact = false,
  isEN = true,
}: WalletOverviewSectionProps) {
  return (
    <View style={[s.sectionStack, isCompact && s.sectionStackCompact]}>
      {/* 1. TOP CLEAN BALANCE CARD (ONLY NECESSARY DATA: Balance + Deposit & Withdraw) */}
      <View style={[s.balanceCard, isCompact && s.balanceCardCompact]}>
        <LinearGradient
          colors={['rgba(0, 218, 243, 0.12)', 'rgba(13, 19, 32, 0.98)']}
          start={{ x: 0.1, y: 0 }}
          end={{ x: 0.85, y: 0.75 }}
          style={StyleSheet.absoluteFillObject}
        />

        <View style={[s.cardBodyLayout, !isCompact && s.cardBodyLayoutDesktop]}>
          <View style={[s.balanceHeroCol, !isCompact && { flex: 1 }]}>
            <View style={s.labelWithUtility}>
              <Text style={s.balanceLabel}>
                {isEN ? 'Available Balance' : 'መጫወቻ ቀሪ ሂሳብ'}
              </Text>
              <TouchableOpacity
                onPress={onToggleHide}
                style={s.inlineIconBtn}
                activeOpacity={0.75}
                accessibilityLabel="Toggle balance visibility"
              >
                <Ionicons
                  name={isBalanceHidden ? 'eye-off-outline' : 'eye-outline'}
                  size={16}
                  color="#94A3B8"
                />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={onRefresh}
                style={s.inlineIconBtn}
                activeOpacity={0.75}
                accessibilityLabel="Refresh wallet balance"
              >
                <Animated.View style={{ transform: [{ rotate: walletSpinDeg }] }}>
                  <Ionicons name="refresh" size={14} color="#94A3B8" />
                </Animated.View>
              </TouchableOpacity>
            </View>

            <Text style={[s.heroAmount, isCompact && s.heroAmountCompact]} numberOfLines={1}>
              {fmtETB(availableBalance, isBalanceHidden)}
            </Text>
          </View>

          {/* Only Essential Wallet Actions: Deposit & Withdraw */}
          <View style={[s.actionsRow, !isCompact && s.actionsRowDesktop]}>
            <TouchableOpacity
              disabled={accountBanned}
              onPress={onDeposit}
              activeOpacity={0.85}
              style={[s.depositBtn, accountBanned && s.disabledBtn]}
              accessibilityRole="button"
              accessibilityLabel={isEN ? 'Deposit' : 'ገንዘብ አስገባ'}
              accessibilityState={{ disabled: accountBanned }}
            >
              <Ionicons name="add-circle" size={18} color="#041512" />
              <Text style={s.depositBtnText}>{isEN ? 'Deposit' : 'ገንዘብ አስገባ'}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              disabled={accountBanned}
              onPress={onWithdraw}
              activeOpacity={0.85}
              style={[s.withdrawBtn, accountBanned && s.disabledBtn]}
              accessibilityRole="button"
              accessibilityLabel={isEN ? 'Withdraw' : 'ገንዘብ አውጣ'}
              accessibilityState={{ disabled: accountBanned }}
            >
              <Ionicons name="paper-plane-outline" size={17} color="#00DAF3" />
              <Text style={s.withdrawBtnText}>{isEN ? 'Withdraw' : 'ገንዘብ አውጣ'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* 2. MIDDLE BONUS CLAIMING CARD — MATCHING HOME PAGE WELCOME BONUS CARD */}
      <TouchableOpacity
        activeOpacity={0.86}
        onPress={onBonusPress}
        style={[
          s.welcomeBannerCard,
          {
            borderColor: isBonusClaimed ? 'rgba(148, 163, 184, 0.25)' : 'rgba(245, 182, 66, 0.42)',
            opacity: isBonusClaimed ? 0.92 : 1,
          },
        ]}
        accessibilityRole="button"
        accessibilityLabel="Welcome Bonus"
      >
        <Image source={welcomeBannerBg} style={[StyleSheet.absoluteFillObject, { opacity: 0.85 }]} resizeMode="cover" />

        <View style={s.welcomeLeftCluster}>
          <Image source={welcomeChestImg} style={s.welcomeChestImg} resizeMode="contain" />
          <View style={s.welcomeTextCol}>
            <View style={s.welcomeTitleRow}>
              <Text style={s.welcomeTitle}>WELCOME BONUS</Text>
              {!isBonusClaimed && (
                <View style={s.freeBadge}>
                  <Text style={s.freeBadgeText}>10 ETB FREE</Text>
                </View>
              )}
              {isBonusClaimed && bonusBalance > 0 && !isBalanceHidden && (
                <View style={s.bonusBalanceBadge}>
                  <Text style={s.bonusBalanceBadgeText}>{Number(bonusBalance).toLocaleString()} ETB</Text>
                </View>
              )}
            </View>
            <Text style={s.welcomeSubtitle} numberOfLines={2}>
              {isBonusClaimed
                ? isEN
                  ? 'You have received your welcome reward'
                  : 'የመጀመሪያ ቦነስዎን ወስደዋል'
                : isEN
                ? 'Claim your free playable gift balance'
                : 'የነጻ መጫወቻ 10 ብር ቦነስዎን ይውሰዱ'}
            </Text>
          </View>
        </View>

        <View
          style={[
            s.claimStatusPill,
            isBonusClaimed ? s.claimStatusPillDone : s.claimStatusPillReady,
          ]}
        >
          {isBonusClaimed ? (
            <>
              <Ionicons name="checkmark-circle" size={14} color="#94A3B8" />
              <Text style={s.claimStatusDoneText}>{isEN ? 'CLAIMED' : 'ተወስዷል'}</Text>
            </>
          ) : (
            <>
              <Text style={s.claimStatusReadyText}>{isEN ? 'CLAIM' : 'ውሰድ'}</Text>
              <Ionicons name="chevron-forward" size={14} color="#F5B642" />
            </>
          )}
        </View>
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  sectionStack: {
    width: '100%',
    gap: 16,
  },
  sectionStackCompact: {
    gap: 14,
  },
  balanceCard: {
    width: '100%',
    backgroundColor: '#0D1320',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 20,
    overflow: 'hidden',
    ...(Platform.OS === 'web' ? { boxShadow: '0 10px 30px rgba(0, 0, 0, 0.28)' } as any : {}),
  },
  balanceCardCompact: {
    padding: 16,
    borderRadius: 18,
  },
  cardBodyLayout: {
    gap: 16,
  },
  cardBodyLayoutDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 24,
  },
  balanceHeroCol: {
    gap: 6,
  },
  labelWithUtility: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  balanceLabel: {
    color: '#94A3B8',
    fontSize: 13.5,
    fontWeight: '600',
  },
  inlineIconBtn: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroAmount: {
    color: '#FFFFFF',
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: -0.7,
    marginTop: 2,
  },
  heroAmountCompact: {
    fontSize: 28,
    letterSpacing: -0.5,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  actionsRowDesktop: {
    minWidth: 290,
  },
  depositBtn: {
    flex: 1,
    height: 44,
    borderRadius: 13,
    backgroundColor: '#10B981',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 16,
  },
  depositBtnText: {
    color: '#041512',
    fontSize: 13.5,
    fontWeight: '800',
  },
  withdrawBtn: {
    flex: 1,
    height: 44,
    borderRadius: 13,
    backgroundColor: 'rgba(0, 218, 243, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(0, 218, 243, 0.35)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 16,
  },
  withdrawBtnText: {
    color: '#00DAF3',
    fontSize: 13.5,
    fontWeight: '800',
  },
  disabledBtn: {
    opacity: 0.45,
  },

  // ── Middle Welcome Bonus Card (matches Home Page Welcome Bonus design) ──
  welcomeBannerCard: {
    width: '100%',
    backgroundColor: '#111625',
    borderRadius: 18,
    borderWidth: 1.2,
    paddingVertical: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    position: 'relative',
    overflow: 'hidden',
  },
  welcomeLeftCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    zIndex: 2,
  },
  welcomeChestImg: {
    width: 66,
    height: 66,
  },
  welcomeTextCol: {
    flex: 1,
    gap: 3,
  },
  welcomeTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flexWrap: 'wrap',
  },
  welcomeTitle: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  freeBadge: {
    backgroundColor: 'rgba(245, 182, 66, 0.2)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 0.8,
    borderColor: 'rgba(245, 182, 66, 0.4)',
  },
  freeBadgeText: {
    color: '#F5B642',
    fontSize: 10,
    fontWeight: '900',
  },
  bonusBalanceBadge: {
    backgroundColor: 'rgba(0, 218, 243, 0.14)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 0.8,
    borderColor: 'rgba(0, 218, 243, 0.32)',
  },
  bonusBalanceBadgeText: {
    color: '#00DAF3',
    fontSize: 10,
    fontWeight: '800',
  },
  welcomeSubtitle: {
    color: '#8B93A7',
    fontSize: 11.5,
    fontWeight: '600',
  },
  claimStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 7,
    paddingHorizontal: 11,
    borderRadius: 12,
    borderWidth: 1,
    zIndex: 2,
  },
  claimStatusPillDone: {
    backgroundColor: 'rgba(148, 163, 184, 0.12)',
    borderColor: 'rgba(148, 163, 184, 0.25)',
  },
  claimStatusPillReady: {
    backgroundColor: 'rgba(245, 182, 66, 0.16)',
    borderColor: 'rgba(245, 182, 66, 0.35)',
  },
  claimStatusDoneText: {
    color: '#94A3B8',
    fontSize: 11.5,
    fontWeight: '800',
  },
  claimStatusReadyText: {
    color: '#F5B642',
    fontSize: 11.5,
    fontWeight: '800',
  },
});
