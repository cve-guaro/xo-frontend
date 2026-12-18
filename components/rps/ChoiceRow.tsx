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
  name,
  statusText,
  tone = 'default',
  isDesktop = false,
}: {
  side: 'opponent' | 'you';
  name: string;
  statusText?: string;
  tone?: 'default' | 'accent';
  isDesktop?: boolean;
}) {
  const isOpp = side === 'opponent';
  const avatarBg = isOpp ? rpsPalette.crimson : rpsPalette.cyan;
  const statusColor =
    tone === 'accent'
      ? isOpp
        ? rpsPalette.crimson
        : rpsPalette.cyan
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
  onSelect: (choice: Choice) => void;
}

const CHOICES: { id: Choice; label: string }[] = [
  { id: 'rock', label: 'Rock' },
  { id: 'paper', label: 'Paper' },
  { id: 'scissors', label: 'Scissors' },
];

export const ChoiceRow: React.FC<ChoiceRowProps> = ({
  selected,
  locked,
  disabled,
  onSelect,
}) => {
  const { height } = useWindowDimensions();
  const isCompactH = height < 680;
  const discSize = isCompactH ? 56 : 68;
  const handlePress = (choice: Choice) => {
    if (disabled || locked) return;
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
    onSelect(choice);
  };

  return (
    <View style={styles.choiceRow} accessibilityRole="radiogroup">
      {CHOICES.map((item) => {
        const isSelected = selected === item.id;
        return (
          <TouchableOpacity
            key={item.id}
            activeOpacity={0.85}
            disabled={disabled || locked}
            onPress={() => handlePress(item.id)}
            style={[
              styles.choiceWrap,
              isCompactH && { width: 76, minHeight: 84, gap: 5 },
              (disabled || locked) && { opacity: 0.45 },
            ]}
            accessibilityRole="radio"
            accessibilityState={{ selected: isSelected, disabled: disabled || locked }}
            accessibilityLabel={item.label}
          >
            <View
              style={[
                styles.disc,
                { width: discSize, height: discSize, borderRadius: discSize / 2 },
                isSelected && {
                  backgroundColor: rpsPalette.cyanSoft,
                  borderColor: rpsPalette.cyan,
                },
              ]}
            >
              {item.id === 'rock' ? (
                <Svg width={isCompactH ? 23 : 26} height={isCompactH ? 23 : 26} viewBox="0 0 24 24" fill="none">
                  <Rect x="4.5" y="7.5" width="3.5" height="6" rx="1.75" stroke={rpsPalette.offwhite} strokeWidth={1.9} />
                  <Rect x="8" y="6" width="3.75" height="7" rx="1.85" stroke={rpsPalette.offwhite} strokeWidth={1.9} />
                  <Rect x="11.75" y="6.2" width="3.75" height="6.8" rx="1.85" stroke={rpsPalette.offwhite} strokeWidth={1.9} />
                  <Rect x="15.5" y="7.5" width="3.5" height="5.8" rx="1.75" stroke={rpsPalette.offwhite} strokeWidth={1.9} />
                  <Path
                    d="M5 13.5V16.2C5 18.8 7.1 20.5 9.8 20.5H14.5C17.2 20.5 19 18.7 19 16V12.5"
                    stroke={rpsPalette.offwhite}
                    strokeWidth={1.9}
                    strokeLinecap="round"
                  />
                  <Path
                    d="M11 13.2H15.8C17.1 13.2 18 14.1 18 15.2"
                    stroke={rpsPalette.offwhite}
                    strokeWidth={1.9}
                    strokeLinecap="round"
                  />
                </Svg>
              ) : item.id === 'paper' ? (
                <Ionicons name="hand-left-outline" size={isCompactH ? 21 : 25} color={rpsPalette.offwhite} />
              ) : (
                <Feather name="scissors" size={isCompactH ? 20 : 24} color={rpsPalette.offwhite} />
              )}
            </View>
            <Text style={[styles.choiceLabel, isSelected && { color: rpsPalette.cyan }]}>
              {item.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

/* ── LockInButton (Offwhite pill -> Crimson-soft Locked in) ─────────────────── */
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
  const { height } = useWindowDimensions();
  const isCompactH = height < 680;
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
        isCompactH && { minHeight: 46, minWidth: 176 },
        locked && styles.primaryBtnLocked,
        !locked && !selected && { opacity: 0.32 },
      ]}
      accessibilityRole="button"
      accessibilityLabel={locked ? 'Locked in' : selected ? `Lock in ${capitalize(selected)}` : 'Pick a move'}
    >
      {locked ? (
        <>
          <Feather name="check" size={17} color={rpsPalette.cyan} />
          <Text style={[styles.primaryBtnText, { color: rpsPalette.cyan }]}>Locked in</Text>
        </>
      ) : (
        <>
          <Feather name="lock" size={15} color={rpsPalette.ink} />
          <Text style={styles.primaryBtnText}>{selected ? 'Lock in' : 'Pick a move'}</Text>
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
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: rpsPalette.surface,
    borderWidth: 2,
    borderColor: rpsPalette.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceLabel: {
    color: rpsPalette.textDim,
    fontSize: 12.5,
    fontWeight: '600',
  },
  primaryBtn: {
    minHeight: 52,
    minWidth: 190,
    paddingHorizontal: 26,
    borderRadius: 999,
    backgroundColor: rpsPalette.cyan,
    borderWidth: 1,
    borderColor: 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnLocked: {
    backgroundColor: rpsPalette.cyanSoft,
    borderColor: rpsPalette.cyan,
  },
  primaryBtnText: {
    color: rpsPalette.ink,
    fontSize: 15.5,
    fontWeight: '700',
    fontFamily: 'Space Grotesk, Inter, sans-serif',
  },
});
