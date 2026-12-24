import React from 'react';
import { Animated, Image, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

const welcomeBannerBg = require('../../assets/promotions/promo-weekly-bg-v2.webp');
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
      {/* 1. TOP CLEAN BALANCE CARD (Mobile matches clean flat img 4; Desktop keeps banner plate) */}
      {isCompact ? (
        <View style={s.compactHeroWrap}>
          <View style={s.compactTopRow}>
            <View style={s.labelWithUtility}>
              <Text style={s.compactBalanceLabel}>
                {isEN ? 'AVAILABLE BALANCE' : 'መጫወቻ ቀሪ ሂሳብ'}
              </Text>
              <TouchableOpacity
                onPress={onToggleHide}
                style={s.inlineIconBtn}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel={isEN ? "Toggle balance visibility" : "ቀሪ ሂሳብ ደብቅ ወይም አሳይ"}
              >
                <Ionicons
                  name={isBalanceHidden ? 'eye-off-outline' : 'eye-outline'}
                  size={15}
                  color="#94A3B8"
                />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={onRefresh}
                style={s.inlineIconBtn}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel={isEN ? "Refresh wallet balance" : "ቀሪ ሂሳብ አድስ"}
              >
                <Animated.View style={{ transform: [{ rotate: walletSpinDeg }] }}>
                  <Ionicons name="refresh" size={14} color="#94A3B8" />
                </Animated.View>
              </TouchableOpacity>
            </View>
          </View>

          <Text style={s.compactHeroAmount} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
            {fmtETB(availableBalance, isBalanceHidden)}
          </Text>

          <View style={s.compactSubRow}>
            <Text style={s.compactBonusNote} numberOfLines={1}>
              {isBalanceHidden
                ? (isEN ? 'Bonus balance hidden' : 'ጉርሻ ተደብቋል')
                : (isEN
                    ? `Bonus +ETB ${Number(bonusBalance || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                    : `ጉርሻ +ETB ${Number(bonusBalance || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`)}
            </Text>
          </View>

          <View style={s.compactActionsRow}>
            <TouchableOpacity
              disabled={accountBanned}
              onPress={onDeposit}
              activeOpacity={0.85}
              style={[s.compactDepositBtn, accountBanned && s.disabledBtn]}
              accessibilityRole="button"
              accessibilityLabel={isEN ? 'Deposit' : 'ገንዘብ አስገባ'}
              accessibilityState={{ disabled: accountBanned }}
            >
              <Ionicons name="add-circle-outline" size={16} color="#04131A" />
              <Text style={s.compactDepositBtnText} numberOfLines={1}>{isEN ? 'Deposit' : 'ገንዘብ አስገባ'}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              disabled={accountBanned}
              onPress={onWithdraw}
              activeOpacity={0.85}
              style={[s.compactWithdrawBtn, accountBanned && s.disabledBtn]}
              accessibilityRole="button"
              accessibilityLabel={isEN ? 'Withdraw' : 'ገንዘብ አውጣ'}
              accessibilityState={{ disabled: accountBanned }}
            >
              <Ionicons name="paper-plane-outline" size={15} color="#E2E8F0" />
              <Text style={s.compactWithdrawBtnText} numberOfLines={1}>{isEN ? 'Withdraw' : 'ገንዘብ አውጣ'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <View style={s.balanceCard}>
          <Image
            source={welcomeBannerBg}
            style={[StyleSheet.absoluteFillObject, { opacity: 0.72 }]}
            resizeMode="cover"
          />
          <LinearGradient
            colors={['rgba(10, 13, 20, 0.76)', 'rgba(13, 19, 32, 0.45)', 'rgba(0, 145, 255, 0.16)']}
            locations={[0, 0.55, 1]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFillObject}
          />

          <View style={[s.cardBodyLayout, s.cardBodyLayoutDesktop]}>
            <View style={[s.balanceHeroCol, { flex: 1 }]}>
              <View style={s.labelWithUtility}>
                <Text style={s.balanceLabel}>
                  {isEN ? 'Available Balance' : 'መጫወቻ ቀሪ ሂሳብ'}
                </Text>
                <TouchableOpacity
                  onPress={onToggleHide}
                  style={s.inlineIconBtn}
                  activeOpacity={0.75}
                  accessibilityRole="button"
                  accessibilityLabel={isEN ? "Toggle balance visibility" : "ቀሪ ሂሳብ ደብቅ ወይም አሳይ"}
                >
                  <View style={s.inlineIconPill}>
                    <Ionicons
                      name={isBalanceHidden ? 'eye-off-outline' : 'eye-outline'}
                      size={16}
                      color="#94A3B8"
                    />
                  </View>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={onRefresh}
                  style={s.inlineIconBtn}
                  activeOpacity={0.75}
                  accessibilityRole="button"
                  accessibilityLabel={isEN ? "Refresh wallet balance" : "ቀሪ ሂሳብ አድስ"}
                >
                  <View style={s.inlineIconPill}>
                    <Animated.View style={{ transform: [{ rotate: walletSpinDeg }] }}>
                      <Ionicons name="refresh" size={14} color="#94A3B8" />
                    </Animated.View>
                  </View>
                </TouchableOpacity>
              </View>

              <Text style={s.heroAmount} numberOfLines={1}>
                {fmtETB(availableBalance, isBalanceHidden)}
              </Text>
            </View>

            {/* Only Essential Wallet Actions: Deposit & Withdraw */}
            <View style={[s.actionsRow, s.actionsRowDesktop]}>
              <TouchableOpacity
                disabled={accountBanned}
                onPress={onDeposit}
                activeOpacity={0.85}
                style={[s.depositBtn, accountBanned && s.disabledBtn]}
                accessibilityRole="button"
                accessibilityLabel={isEN ? 'Deposit' : 'ገንዘብ አስገባ'}
                accessibilityState={{ disabled: accountBanned }}
              >
                <Ionicons name="add-circle" size={18} color="#04131A" />
                <Text style={s.depositBtnText} numberOfLines={1} adjustsFontSizeToFit>{isEN ? 'Deposit' : 'ገንዘብ አስገባ'}</Text>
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
                <Ionicons name="paper-plane-outline" size={17} color="#F1F5F9" />
                <Text style={s.withdrawBtnText} numberOfLines={1} adjustsFontSizeToFit>{isEN ? 'Withdraw' : 'ገንዘብ አውጣ'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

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
        <Image source={welcomeBannerBg} style={[StyleSheet.absoluteFillObject, { opacity: 0.52 }]} resizeMode="cover" />
        <View style={[StyleSheet.absoluteFillObject, { backgroundColor: 'rgba(10, 13, 20, 0.48)' }]} />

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
    backgroundColor: '#0A0D14',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(0, 210, 255, 0.22)',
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
    width: 44,
    height: 44,
    marginVertical: -8,
    marginHorizontal: -4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineIconPill: {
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
  compactHeroWrap: {
    paddingTop: 6,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
    gap: 8,
  },
  compactTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  compactBalanceLabel: {
    color: '#94A3B8',
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  compactHeroAmount: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: -0.8,
  },
  compactSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  compactBonusNote: {
    color: '#10B981',
    fontSize: 12,
    fontWeight: '700',
  },
  compactActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  compactDepositBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: 999,
    backgroundColor: '#00D2FF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
  },
  compactDepositBtnText: {
    color: '#04131A',
    fontSize: 13,
    fontWeight: '800',
  },
  compactWithdrawBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: 999,
    backgroundColor: '#121826',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
  },
  compactWithdrawBtnText: {
    color: '#F1F5F9',
    fontSize: 13,
    fontWeight: '700',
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
    minHeight: 44,
    borderRadius: 13,
    backgroundColor: '#00D2FF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 10,
  },
  depositBtnText: {
    color: '#04131A',
    fontSize: 13.5,
    fontWeight: '800',
    flexShrink: 1,
  },
  withdrawBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 13,
    backgroundColor: '#161C28',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 10,
  },
  withdrawBtnText: {
    color: '#F1F5F9',
    fontSize: 13.5,
    fontWeight: '800',
    flexShrink: 1,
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
    minWidth: 0,
    zIndex: 2,
  },
  welcomeChestImg: {
    width: 60,
    height: 60,
    flexShrink: 0,
  },
  welcomeTextCol: {
    flex: 1,
    minWidth: 0,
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
    flexShrink: 0,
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
