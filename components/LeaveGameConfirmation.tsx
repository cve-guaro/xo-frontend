import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/authContext';
import { WebPressable } from './WebPressable';
import { useReducedMotion } from '../lib/motion';

const USE_NATIVE = Platform.OS !== 'web';

type LeaveGameConfirmationProps = {
  visible: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  stakeAmount?: number;
  potAmount?: number;
  opponentName?: string;
};

export default function LeaveGameConfirmation({
  visible,
  onCancel,
  onConfirm,
  stakeAmount = 0,
  potAmount = 0,
  opponentName,
}: LeaveGameConfirmationProps) {
  const { language } = useAuth();
  const isAM = language === 'am';
  const reducedMotion = useReducedMotion();

  const opacityAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.94)).current;

  useEffect(() => {
    if (!visible) return;
    if (reducedMotion) {
      opacityAnim.setValue(1);
      scaleAnim.setValue(1);
      return;
    }
    opacityAnim.setValue(0);
    scaleAnim.setValue(0.94);
    Animated.parallel([
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 180,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 260,
        friction: 18,
        useNativeDriver: USE_NATIVE,
      }),
    ]).start();
  }, [visible, reducedMotion, opacityAnim, scaleAnim]);

  const formattedStake = Number(stakeAmount || 0).toLocaleString();
  const formattedPot = Number(potAmount || 0).toLocaleString();
  const opp = opponentName?.trim() || (isAM ? 'ተጋጣሚ' : 'your opponent');

  const bodyText = isAM
    ? potAmount > 0
      ? `አሁን ከወጡ መደብዎን ያጣሉ እና ${formattedPot} ETB ሽልማት ለ${opp} ይሰጣል።`
      : `አሁን ከወጡ መደብዎን ያጣሉ እና ጨዋታውን ለ${opp} ይሸነፋሉ።`
    : potAmount > 0
    ? `Leaving now forfeits your stake and awards the ${formattedPot} ETB pot to ${opp}.`
    : `Leaving now forfeits your stake and awards the match to ${opp}.`;

  return (
    <Modal visible={visible} transparent animationType="none" statusBarTranslucent onRequestClose={onCancel}>
      <Animated.View style={[styles.overlay, { opacity: opacityAnim }]}>
        <Pressable style={styles.backdrop} onPress={onCancel} />
        <Animated.View
          accessibilityRole="alert"
          accessibilityViewIsModal
          style={[styles.card, { transform: [{ scale: scaleAnim }] }]}
        >
          {/* Top Row: Match Active Pill + Close Button */}
          <View style={styles.topRow}>
            <View style={styles.statusPill}>
              <Ionicons name="timer" size={13} color="#FBBF24" />
              <Text style={styles.statusPillText}>
                {isAM ? 'ጨዋታው በመካሄድ ላይ' : 'Match Active'}
              </Text>
            </View>

            <Pressable
              onPress={onCancel}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={isAM ? 'ወደ ጨዋታው ተመለስ' : 'Return to match'}
              style={({ pressed }) => [styles.closeBtn, pressed && { opacity: 0.72, transform: [{ scale: 0.94 }] }]}
            >
              <Ionicons name="close" size={16} color="#F1F5F9" />
            </Pressable>
          </View>

          {/* Title + Stake Impact Pill + Description */}
          <View style={styles.copyBlock}>
            <View style={styles.titleRow}>
              <Text style={styles.title}>
                {isAM ? 'ጨዋታውን መውጣት ይፈልጋሉ?' : 'Leave Match?'}
              </Text>
              {stakeAmount > 0 && (
                <View style={styles.penaltyPill}>
                  <Text style={styles.penaltyPillText}>{`-${formattedStake} ETB`}</Text>
                </View>
              )}
            </View>
            <Text style={styles.bodyText}>{bodyText}</Text>
          </View>

          {/* Action Buttons */}
          <View style={styles.buttonRow}>
            <WebPressable
              onPress={onCancel}
              activeScale={0.97}
              accessibilityRole="button"
              accessibilityLabel={isAM ? 'በጨዋታው ቆይ' : 'Stay in Match'}
              style={styles.stayBtn}
            >
              <Text style={styles.stayText}>{isAM ? 'በጨዋታው ቆይ' : 'Stay in Match'}</Text>
            </WebPressable>

            <WebPressable
              onPress={onConfirm}
              activeScale={0.97}
              accessibilityRole="button"
              accessibilityLabel={isAM ? 'ውጣ' : 'Leave'}
              style={styles.leaveBtn}
            >
              <Text style={styles.leaveText}>{isAM ? 'ውጣ' : 'Leave'}</Text>
            </WebPressable>
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(11, 15, 23, 0.80)',
  },
  card: {
    width: '100%',
    maxWidth: 342,
    borderRadius: 24,
    backgroundColor: '#141C2B',
    borderWidth: 1,
    borderColor: '#1E293B',
    padding: 24,
    gap: 20,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#291E0B',
  },
  statusPillText: {
    color: '#FBBF24',
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.4,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1B2538',
    borderWidth: 1,
    borderColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  copyBlock: {
    gap: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    color: '#F1F5F9',
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.25,
    flexShrink: 1,
  },
  penaltyPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#33111C',
    flexShrink: 0,
  },
  penaltyPillText: {
    color: '#FDA4AF',
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  bodyText: {
    color: '#94A3B8',
    fontSize: 13,
    lineHeight: 19,
  },
  buttonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingTop: 2,
  },
  stayBtn: {
    flex: 1,
    height: 48,
    paddingHorizontal: 16,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stayText: {
    color: '#0B0F17',
    fontSize: 14,
    fontWeight: '700',
  },
  leaveBtn: {
    height: 48,
    paddingHorizontal: 20,
    borderRadius: 16,
    backgroundColor: '#1B2538',
    borderWidth: 1,
    borderColor: 'rgba(225, 29, 72, 0.50)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  leaveText: {
    color: '#FB7185',
    fontSize: 14,
    fontWeight: '700',
  },
});
