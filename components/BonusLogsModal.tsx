import React, { useState, useEffect, useCallback, memo } from 'react';
import { View, Text, TouchableOpacity, TextInput, ActivityIndicator, StyleSheet, ScrollView, Modal, Pressable, Platform, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuth } from '../context/authContext';
import { API_URL } from '../config';
import { colors } from '../theme/tokens';

const BonusLogsModal = memo(function BonusLogsModal({ 
  visible, 
  onClose, 
  language 
}: { 
  visible: boolean; 
  onClose: () => void; 
  language: string;
}) {
  const isEN = language === "en";
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;
  const { token, showAlert } = useAuth();
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [promoCode, setPromoCode] = useState("");
  const [redeeming, setRedeeming] = useState(false);

  const fetchLogs = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const r = await fetch(`${API_URL}/user/bonus-logs`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await r.json();
      if (data.ok) setLogs(data.logs || []);
    } catch (e) {
      console.error("[logs] fetch error", e);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (visible) {
      fetchLogs();
    }
  }, [visible, fetchLogs]);

  useEffect(() => {
    if (!visible || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, onClose]);

  const handleRedeem = async () => {
    if (!promoCode.trim() || !token) return;
    setRedeeming(true);
    try {
      const res = await fetch(`${API_URL}/user/promocodes/redeem`, {
        method: 'POST',
        headers: { 
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ code: promoCode.trim() })
      });
      const data = await res.json();
      if (res.ok) {
        showAlert(isEN ? "Success" : "ተሳክቷል", isEN ? `Successfully redeemed Gift!` : `የስጦታ ኮዱ ተቀባይነት አግኝቷል!`);
        setPromoCode("");
        fetchLogs(); // refresh list
      } else {
        showAlert(isEN ? "Redemption Failed" : "መቀበል አልተቻለም", data.error || (isEN ? "Invalid or expired code" : "የተሳሳተ ወይም ጊዜው ያለፈበት ኮድ"));
      }
    } catch (e) {
      showAlert(isEN ? "Error" : "ስህተት", isEN ? "Network failure" : "የኔትወርክ ችግር");
    } finally {
      setRedeeming(false);
    }
  };

  useEffect(() => {
    if (visible && token) {
      setLoading(true);
      fetch(`${API_URL}/user/bonus-logs`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      .then(r => r.json())
      .then(data => {
        if (data.ok) setLogs(data.logs || []);
      })
      .finally(() => setLoading(false));
    }
  }, [visible, token]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.modalOverlay, isDesktop && { justifyContent: 'center', alignItems: 'center' }]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={isEN ? "Close modal" : "ዝጋ"}
        />
        <View style={[styles.bonusSheet, isDesktop && { width: '90%', maxWidth: 480, alignSelf: 'center', borderRadius: 24 }]}>
          {!isDesktop && <View style={styles.bonusSheetHandle} />}
          <View style={styles.bonusHeader}>

            <View style={styles.bonusIconBox}>
              <LinearGradient colors={["#00daf3", "#00838F"]} style={StyleSheet.absoluteFill} />
              <Ionicons name="gift-outline" size={20} color="#0B0B0F" />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.bonusSheetTitle}>{isEN ? "Bonus Tracking Log" : "የቦነስ መከታተያ ታሪክ"}</Text>
              <Text style={styles.bonusSheetSub}>{isEN ? "View your reward history" : "የሽልማት ታሪክዎን ይመልከቱ"}</Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.bonusCloseBtn}
              accessibilityRole="button"
              accessibilityLabel={isEN ? "Close" : "ዝጋ"}
            >
              <Ionicons name="close" size={20} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          {/* Promo Code Input Section */}
          <View style={styles.promoInputBox}>
            <TextInput
              style={styles.promoInput}
              placeholder={isEN ? "ENTER GIFT CODE" : "የስጦታ ኮድ ያስገቡ"}
              placeholderTextColor="rgba(0,218,243,0.3)"
              autoCapitalize="characters"
              value={promoCode}
              onChangeText={setPromoCode}
            />
            <TouchableOpacity 
              onPress={handleRedeem}
              disabled={redeeming || !promoCode.trim()}
              style={[styles.promoBtn, (!promoCode.trim() || redeeming) && { opacity: 0.5 }]}
              accessibilityRole="button"
              accessibilityLabel={isEN ? "Redeem gift code" : "የስጦታ ኮድ ተቀበል"}
            >
              <LinearGradient colors={["#00daf3", "#00a3ff"]} style={styles.promoBtnInner}>
                {redeeming ? <ActivityIndicator size="small" color="#0B0B0F" /> : <Ionicons name="gift" size={18} color="#0B0B0F" />}
              </LinearGradient>
            </TouchableOpacity>
          </View>
          <Text style={styles.promoHint}>{isEN ? "Have a voucher? Claim it here." : "የስጦታ ኮድ አሎት? እዚህ ይቀበሉ::"}</Text>

          <View style={styles.bonusList}>
            {loading ? (
              <ActivityIndicator color="#00daf3" style={{ marginVertical: 40 }} />
            ) : logs.length === 0 ? (
              <View style={styles.emptyBonus}>
                <Ionicons name="calendar-outline" size={40} color="rgba(166,139,255,0.1)" />
                <Text style={styles.emptyBonusText}>{isEN ? "No logs recorded yet." : "እስካሁን ምንም ታሪክ የለም"}</Text>
              </View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 360 }}>
                {logs.map((log, i) => (
                  <View key={i} style={styles.bonusItem}>
                    <View style={styles.bonusItemLeft}>
                      <Text style={styles.bonusItemReason}>{log.reason}</Text>
                      <Text style={styles.bonusItemDate}>{log.created_at && !isNaN(new Date(log.created_at).getTime()) ? new Date(log.created_at).toLocaleString() : '—'}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end', flexShrink: 0 }}>
                      <Text style={styles.bonusItemAmount}>+ETB {Number(log.amount || 0).toFixed(2)}</Text>
                      <Text style={{ color: '#34d399', fontSize: 10, fontWeight: '700', marginTop: 2 }}>{isEN ? 'CLAIMED' : 'ተወስዷል'}</Text>
                    </View>
                  </View>
                ))}
              </ScrollView>
            )}
          </View>

          <TouchableOpacity
            onPress={onClose}
            style={styles.bonusDoneBtn}
            accessibilityRole="button"
            accessibilityLabel={isEN ? "Close" : "ዝጋ"}
          >
            <LinearGradient colors={["#00daf3", "#00a3ff"]} style={styles.bonusDoneInner}>
              <Text style={styles.bonusDoneText}>{isEN ? "Close" : "ዝጋ"}</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "flex-end",
  },
  bonusSheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '90%',
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  bonusSheetHandle: {
    width: 40,
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 16,
  },
  bonusHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
  bonusIconBox: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0 },
  bonusSheetTitle: { color: colors.text, fontSize: 18, fontWeight: '800' },
  bonusSheetSub: { color: colors.textMuted, fontSize: 12, fontWeight: '600', marginTop: 2 },
  bonusCloseBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.cardRaised, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  bonusList: { flexShrink: 1 },
  emptyBonus: { alignItems: 'center', justifyContent: 'center', paddingVertical: 48 },
  emptyBonusText: { color: colors.textMuted, marginTop: 12, fontWeight: '700', fontSize: 13 },
  bonusItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  bonusItemLeft: { flex: 1, minWidth: 0 },
  bonusItemReason: { color: colors.text, fontSize: 14, fontWeight: '700' },
  bonusItemDate: { color: colors.textMuted, fontSize: 11, marginTop: 4, fontWeight: '600' },
  bonusItemAmount: { color: colors.primary, fontSize: 15, fontWeight: '800' },
  bonusDoneBtn: { marginTop: 16, borderRadius: 12, overflow: 'hidden' },
  bonusDoneInner: { minHeight: 46, paddingVertical: 12, alignItems: 'center', justifyContent: 'center' },
  bonusDoneText: { color: colors.bgDeep, fontSize: 14, fontWeight: '800' },
  promoInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(0,218,243,0.15)',
    paddingLeft: 16,
    paddingRight: 6,
    height: 54,
    marginBottom: 8,
  },
  promoInput: {
    flex: 1,
    color: '#fff',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 2,
  },
  promoBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    overflow: 'hidden',
  },
  promoBtnInner: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  promoHint: {
    color: 'rgba(0,218,243,0.4)',
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 24,
    textTransform: 'uppercase',
  },
});

export default BonusLogsModal;
