// components/rps/ChoiceRow.tsx
// Exact MatchMeta, PlayerIdentity, circular ChoiceRow discs, and LockInButton from RPS design
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform, useWindowDimensions } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Feather, Ionicons } from '@expo/vector-icons';
import Svg, { Path, Rect } from 'react-native-svg';
import { Choice, Phase } from '../../lib/rps/rpsTypes';
import { capitalize } from '../../lib/rps/rpsEngine';
import { rpsPalette, getInitials } from './rpsDesignTokens';

/* ── MatchMeta ──────────────────────────────────────────────────────────────── */
export function MatchMeta({
  round,
  bestOf,
  potAmount,
  align = 'center',
}: {
  round: number;
  bestOf: number;
  potAmount: number;
  align?: 'center' | 'right';
}) {
  return (
    <View style={{ alignItems: align === 'right' ? 'flex-end' : 'center' }}>
      <Text style={[styles.metaRound, align === 'right' && { fontSize: 14 }]}>
        Round {round} of {bestOf}
      </Text>
      <Text style={[styles.metaPot, align === 'right' && { fontSize: 13 }]}>
        Pot {potAmount.toLocaleString()} ETB
      </Text>
    </View>
  );
}

/* ── PlayerIdentity ─────────────────────────────────────────────────────────── */
export function PlayerIdentity({
  side,
  isBlue,
  name,
  statusText,
  tone = 'default',
  isDesktop = false,
}: {
  side: 'opponent' | 'you';
  isBlue?: boolean;
  name: string;
  statusText?: string;
  tone?: 'default' | 'accent';
  isDesktop?: boolean;
}) {
  const isOpp = side === 'opponent';
  const useBlueTeam = typeof isBlue === 'boolean' ? isBlue : isOpp;
  const avatarBg = useBlueTeam ? '#24caff' : '#ff3851';
  const statusColor =
    tone === 'accent'
      ? useBlueTeam
        ? '#24caff'
        : '#ff3851'
      : rpsPalette.textDim;

  return (
    <View style={styles.playerIdentity}>
      <View
        style={[
          styles.avatarCircle,
          { backgroundColor: avatarBg },
          isDesktop && { width: 40, height: 40, borderRadius: 20 },
        ]}
      >
        <Text style={[styles.avatarText, isDesktop && { fontSize: 12.5 }]}>
          {getInitials(name)}
        </Text>
      </View>
      <View style={[styles.identityMeta, isDesktop && { maxWidth: 240 }]}>
        <Text numberOfLines={1} style={[styles.playerName, isDesktop && { fontSize: 16 }]}>
          {isOpp ? name : `You, ${name}`}
        </Text>
        {statusText ? (
          <Text numberOfLines={1} style={[styles.playerStatus, { color: statusColor }, isDesktop && { fontSize: 13 }]}>
            {statusText}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/* ── ChoiceRow (Circular 68x68 discs) ───────────────────────────────────────── */
interface ChoiceRowProps {
  selected: Choice | null;
  locked: boolean;
  disabled: boolean;
  language?: string;
  onSelect: (choice: Choice) => void;
  onConfirmLock?: (choice: Choice) => void;
}

const CHOICES: { id: Choice; labelEn: string; labelAm: string }[] = [
  { id: 'rock', labelEn: 'Rock', labelAm: 'ድንጋይ' },
  { id: 'paper', labelEn: 'Paper', labelAm: 'ወረቀት' },
  { id: 'scissors', labelEn: 'Scissors', labelAm: 'መቀስ' },
];

export const ChoiceRow: React.FC<ChoiceRowProps> = ({
  selected,
  locked,
  disabled,
  language = 'en',
  onSelect,
  onConfirmLock,
}) => {
  const { width, height } = useWindowDimensions();
  const isDesktop = width >= 900;
  const isCompactH = height < 700;
  const isAm = language === 'am';
  const discSize = isDesktop ? 66 : isCompactH ? 50 : 58;
  const handlePress = (choice: Choice) => {
    if (disabled || locked) return;
    if (selected === choice && onConfirmLock) {
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
      onConfirmLock(choice);
      return;
    }
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
    onSelect(choice);
  };

  return (
    <View style={styles.choiceRow} accessibilityRole="radiogroup">
      {CHOICES.map((item) => {
        const isSelected = selected === item.id;
        const label = isAm ? item.labelAm : item.labelEn;
        return (
          <TouchableOpacity
            key={item.id}
            activeOpacity={0.85}
            disabled={disabled || locked}
            onPress={() => handlePress(item.id)}
            style={[
              styles.choiceWrap,
              !isDesktop && { width: isCompactH ? 72 : 82, minHeight: 78, gap: 4, paddingVertical: 2 },
              (disabled || locked) && !isSelected && { opacity: 0.45 },
            ]}
            accessibilityRole="radio"
            accessibilityState={{ selected: isSelected, disabled: disabled || locked }}
            accessibilityLabel={
              isSelected && !locked && onConfirmLock
                ? `${label} — ${isAm ? 'ለማረጋገጥ እንደገና ይንኩ' : 'tap again to choose'}`
                : label
            }
          >
            <View
              style={[
                styles.disc,
                { width: discSize, height: discSize, borderRadius: discSize / 2 },
                isSelected && !locked && {
                  backgroundColor: '#E11D48',
                  borderColor: '#FF8A98',
                },
                isSelected && locked && {
                  backgroundColor: '#10B981',
                  borderColor: '#6EE7B7',
                },
              ]}
            >
              {item.id === 'rock' ? (
                <Svg width={isDesktop ? 26 : isCompactH ? 21 : 24} height={isDesktop ? 26 : isCompactH ? 21 : 24} viewBox="0 0 24 24" fill="none">
                  <Rect x="4.5" y="7.5" width="3.5" height="6" rx="1.75" stroke={locked && isSelected ? '#052017' : rpsPalette.offwhite} strokeWidth={1.9} />
                  <Rect x="8" y="6" width="3.75" height="7" rx="1.85" stroke={locked && isSelected ? '#052017' : rpsPalette.offwhite} strokeWidth={1.9} />
                  <Rect x="11.75" y="6.2" width="3.75" height="6.8" rx="1.85" stroke={locked && isSelected ? '#052017' : rpsPalette.offwhite} strokeWidth={1.9} />
                  <Rect x="15.5" y="7.5" width="3.5" height="5.8" rx="1.75" stroke={locked && isSelected ? '#052017' : rpsPalette.offwhite} strokeWidth={1.9} />
                  <Path
                    d="M5 13.5V16.2C5 18.8 7.1 20.5 9.8 20.5H14.5C17.2 20.5 19 18.7 19 16V12.5"
                    stroke={locked && isSelected ? '#052017' : rpsPalette.offwhite}
                    strokeWidth={1.9}
                    strokeLinecap="round"
                  />
                  <Path
                    d="M11 13.2H15.8C17.1 13.2 18 14.1 18 15.2"
                    stroke={locked && isSelected ? '#052017' : rpsPalette.offwhite}
                    strokeWidth={1.9}
                    strokeLinecap="round"
                  />
                </Svg>
              ) : item.id === 'paper' ? (
                <Ionicons name="hand-left-outline" size={isDesktop ? 25 : isCompactH ? 20 : 23} color={locked && isSelected ? '#052017' : rpsPalette.offwhite} />
              ) : (
                <Feather name="scissors" size={isDesktop ? 24 : isCompactH ? 19 : 22} color={locked && isSelected ? '#052017' : rpsPalette.offwhite} />
              )}
            </View>
            {isSelected && onConfirmLock ? (
              <View
                style={[
                  styles.inlineConfirmPill,
                  locked && { backgroundColor: '#10B981' },
                ]}
              >
                <Feather name={locked ? 'check' : 'lock'} size={10} color={locked ? '#052017' : '#FFFFFF'} />
                <Text style={[styles.inlineConfirmText, locked && { color: '#052017' }]}>
                  {locked
                    ? isAm
                      ? 'ተረጋግጧል'
                      : 'Locked'
                    : isAm
                    ? 'ምረጥ'
                    : 'Choose'}
                </Text>
              </View>
            ) : (
              <Text style={[styles.choiceLabel, isSelected && { color: '#ff667d' }]}>
                {label}
              </Text>
            )}
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

/* ── LockInButton (Rose pill -> soft Locked in) ─────────────────────────────── */
interface LockInButtonProps {
  phase: Phase;
  selected: Choice | null;
  locked: boolean;
  onLock: () => void;
}

export const LockInButton: React.FC<LockInButtonProps> = ({
  phase,
  selected,
  locked,
  onLock,
}) => {
  const { width, height } = useWindowDimensions();
  const isDesktop = width >= 900;
  const isCompactH = height < 700;
  if (phase !== 'choose' && phase !== 'locked') return null;

  const isDisabled = locked || !selected || phase !== 'choose';

  const handleLock = () => {
    if (isDisabled) return;
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    onLock();
  };

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      disabled={isDisabled}
      onPress={handleLock}
      style={[
        styles.primaryBtn,
        !isDesktop && { minHeight: isCompactH ? 38 : 42, minWidth: 168, paddingHorizontal: 20 },
        !locked && !selected && { backgroundColor: '#334155', borderColor: 'rgba(148, 163, 184, 0.28)' },
        locked && styles.primaryBtnLocked,
      ]}
      accessibilityRole="button"
      accessibilityLabel={locked ? 'Locked in' : selected ? `Lock in ${capitalize(selected)}` : 'Pick a move'}
    >
      {locked ? (
        <>
          <Feather name="check" size={16} color="#052017" />
          <Text style={[styles.primaryBtnText, { color: '#052017' }]}>Locked in</Text>
        </>
      ) : (
        <>
          <Feather name="lock" size={14} color={selected ? '#FFFFFF' : '#CBD5E1'} />
          <Text style={[styles.primaryBtnText, !selected && { color: '#CBD5E1' }, !isDesktop && { fontSize: 14 }]}>
            {selected ? 'Lock in' : 'Pick a move'}
          </Text>
        </>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  metaRound: {
    color: rpsPalette.offwhite,
    fontSize: 12,
    fontWeight: '700',
    fontFamily: 'Space Grotesk, Inter, sans-serif',
  },
  metaPot: {
    color: rpsPalette.textDim,
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  playerIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 44,
  },
  avatarCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: rpsPalette.void,
    fontSize: 10.5,
    fontWeight: '800',
    fontFamily: 'Space Grotesk, Inter, sans-serif',
  },
  identityMeta: {
    minWidth: 0,
    maxWidth: 168,
    flexShrink: 1,
  },
  playerName: {
    color: rpsPalette.offwhite,
    fontSize: 12.5,
    fontWeight: '700',
    fontFamily: 'Space Grotesk, Inter, sans-serif',
  },
  playerStatus: {
    fontSize: 10.5,
    fontWeight: '600',
    marginTop: 1,
  },
  choiceRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'center',
    gap: 6,
  },
  choiceWrap: {
    width: 88,
    minHeight: 102,
    alignItems: 'center',
    paddingVertical: 4,
    gap: 7,
  },
  disc: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: '#1E2534',
    borderWidth: 2,
    borderColor: 'rgba(148, 163, 184, 0.34)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceLabel: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '600',
  },
  inlineConfirmPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: '#E11D48',
  },
  inlineConfirmText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  primaryBtn: {
    minHeight: 48,
    minWidth: 184,
    paddingHorizontal: 24,
    borderRadius: 999,
    backgroundColor: '#ff3851',
    borderWidth: 1,
    borderColor: 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnLocked: {
    backgroundColor: '#10B981',
    borderColor: 'transparent',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    fontFamily: 'Space Grotesk, Inter, sans-serif',
  },
});
