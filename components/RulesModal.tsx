// components/RulesModal.tsx — Platform rules in English & Amharic
import React, { useEffect } from 'react';
import { View, Text, Modal, TouchableOpacity, ScrollView, StyleSheet, Pressable, Platform, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/tokens';

interface Props {
  visible: boolean;
  onClose: () => void;
  language: 'en' | 'am';
}

const RULES = [
  {
    icon: 'cash-outline' as const,
    category: { en: 'Financial', am: 'ገንዘብ' },
    items: [
      { en: 'Minimum deposit: 10 ETB', am: 'ዝቅተኛ ተቀማጭ: 10 ብር' },
      { en: 'Maximum deposit: 50,000 ETB', am: 'ከፍተኛ ተቀማጭ: 50,000 ብር' },
      { en: 'Minimum withdrawal: 10 ETB', am: 'ዝቅተኛ ማውጣት: 10 ብር' },
      { en: 'Maximum withdrawal: 25,000 ETB', am: 'ከፍተኛ ማውጣት: 25,000 ብር' },
      { en: 'Deposits must be wagered (1x rollover) before withdrawing', am: 'ገንዘብ ከማውጣት በፊት ተቀማጭ መጫወት አለበት (1x ማዟሪያ)' },
      { en: 'Withdrawals over 2,000 ETB may require admin review', am: 'ከ2,000 ብር በላይ ማውጣት በአስተዳዳሪ ሊገመገም ይችላል' },
      { en: 'Bonus balance is for playing only — cannot be withdrawn', am: 'ጉርሻ ቀሪ ሂሳብ ለመጫወት ብቻ ነው — ማውጣት አይቻልም' },
      { en: 'Withdrawals are processed instantly via Chapa', am: 'ማውጣቶች በቻፓ በፍጥነት ይከናወናሉ' },
    ],
  },
  {
    icon: 'game-controller-outline' as const,
    category: { en: 'Gameplay', am: 'ጨዋታ' },
    items: [
      { en: 'Each turn has a timer (varies by room)', am: 'እያንዳንዱ ዙር ጊዜ ቆጣሪ አለው (በክፍል ይለያያል)' },
      { en: 'If time runs out, you forfeit the game', am: 'ጊዜ ካለቀ ጨዋታውን ያጣሉ' },
      { en: 'Leaving a match counts as a loss', am: 'ጨዋታ መተው እንደ ሽንፈት ይቆጠራል' },
      { en: 'If the board fills with no winner (draw), the game continues with a fresh board', am: 'ሰሌዳው ከተሞላ አሸናፊ ከሌለ (አቻ) ጨዋታው በአዲስ ሰሌዳ ይቀጥላል' },
      { en: 'House cut: Room 1: 20% (10 Birr) / 10% (others) | Room 2: 10% | Room 3: 10%', am: 'የቤት ክፍያ: ክፍል 1: 20% (10 ብር) / 10% (ሌሎች) | ክፍል 2: 10% | ክፍል 3: 10%' },
      { en: 'Room 1 has a 15-win cap for 10 & 15 Birr bet tiers', am: 'ክፍል 1 ለ10 እና 15 ብር ውርርድ 15 አሸናፊ ገደብ አለው' },
      { en: 'You can challenge friends directly via "Play With Friend"', am: 'ጓደኞችዎን በ"ከጓደኛ ጋር ጫወት" በቀጥታ መጋበዝ ይችላሉ' },
    ],
  },
  {
    icon: 'lock-closed-outline' as const,
    category: { en: 'Security', am: 'ደህንነት' },
    items: [
      { en: 'Anti-cheat protection is active at all times', am: 'ፀረ-ማታለል ጥበቃ ሁልጊዜ ንቁ ነው' },
      { en: 'All moves are validated on the server — no client spoofing', am: 'ሁሉም ጨዋታዎች በሰርቨር ተረጋግጠዋል — ማታለል አይቻልም' },
      { en: 'Suspicious activity may result in account suspension', am: 'አጠራጣሪ ድርጊት ሂሳብ ማገድ ሊያስከትል ይችላል' },
      { en: 'Your funds are secured, tracked, and audited', am: 'ገንዘብዎ ተጠብቆ ይከታተላል እና ይመረመራል' },
      { en: 'AML (Anti Money Laundering) rules are enforced', am: 'ፀረ ገንዘብ ማጠቢያ ህጎች ተግባራዊ ናቸው' },
    ],
  },
];

export default function RulesModal({ visible, onClose, language }: Props) {
  const isEN = language === 'en';
  const { width } = useWindowDimensions();
  const isCompact = width < 400;

  useEffect(() => {
    if (!visible || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, onClose]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.overlay, isCompact && { padding: 14 }]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={isEN ? 'Close rules' : 'ዝጋ'}
        />
        <View style={styles.card}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Ionicons name="book-outline" size={20} color={colors.primary} />
              <Text style={styles.title} numberOfLines={1}>{isEN ? 'Platform Rules' : 'የመድረክ ህጎች'}</Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              accessibilityRole="button"
              accessibilityLabel={isEN ? 'Close rules' : 'ዝጋ'}
            >
              <Ionicons name="close" size={20} color={colors.text} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.body} contentContainerStyle={{ paddingBottom: 20 }} showsVerticalScrollIndicator={false}>
            {RULES.map((section, si) => (
              <View key={si} style={styles.section}>
                <View style={styles.categoryHeader}>
                  <Ionicons name={section.icon} size={15} color={colors.primary} />
                  <Text style={styles.categoryTitle}>
                    {isEN ? section.category.en : section.category.am}
                  </Text>
                </View>
                {section.items.map((rule, ri) => (
                  <View key={ri} style={styles.ruleRow}>
                    <View style={styles.bullet} />
                    <Text style={styles.ruleText}>
                      {isEN ? rule.en : rule.am}
                    </Text>
                  </View>
                ))}
              </View>
            ))}

            {/* Footer */}
            <View style={styles.footer}>
              <Ionicons name="shield-checkmark" size={14} color="rgba(0,229,255,0.5)" />
              <Text style={styles.footerText}>
                {isEN
                  ? 'By playing on XOET, you agree to these rules.'
                  : 'XOET ላይ በመጫወት እነዚህን ህጎች ይስማማሉ።'}
              </Text>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '85%',
    backgroundColor: colors.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  title: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: 0.2,
    flexShrink: 1,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.cardRaised,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  body: {
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  section: {
    marginTop: 16,
  },
  categoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  categoryTitle: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  ruleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 8,
    paddingLeft: 4,
  },
  bullet: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(0,229,255,0.5)',
    marginTop: 6,
  },
  ruleText: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 18,
    flex: 1,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
  },
  footerText: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 10,
    fontWeight: '600',
    flex: 1,
  },
});
