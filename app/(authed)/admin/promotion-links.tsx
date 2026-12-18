// app/(authed)/admin/promotion-links.tsx — Promotions + Notifications
// Redesigned to match reference PromotionsPanel + NotificationsPanel layout.
// Uses real backend APIs for promotion links, promo popups, and bulk SMS.
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, TextInput, Image,
  ActivityIndicator, StyleSheet, Platform, Modal, useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../../context/authContext';
import { API_URL } from '../../../config';
import { useAdminTheme } from '../../../constants/adminTheme';
import {
  AdminPanel, AdminPill, AdminButton, AdminMeter, AdminPager,
} from '../../../components/admin/ui';

/* ── helpers ─────────────────────────────────────────── */
const fmtInt = (n: number) => n.toLocaleString('en-US');
const fmtETB = (n: number) => `ETB ${fmtInt(n)}`;
const fmtDay = (iso: string) => {
  if (!iso) return '--';
  const d = new Date(iso);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};
const timeSince = (iso?: string) => {
  if (!iso) return '--';
  const d = Date.now() - new Date(iso).getTime();
  if (d < 60000) return 'Just now';
  if (d < 3600000) return `${Math.floor(d / 60000)}m ago`;
  if (d < 86400000) return `${Math.floor(d / 3600000)}h ago`;
  return `${Math.floor(d / 86400000)}d ago`;
};

/* ── types ───────────────────────────────────────────── */
interface PromotionLink {
  id: string;
  code: string;
  name: string;
  bonus_amount: number;
  created_at: string;
  expires_at: string | null;
  is_active: boolean;
  total_claims: number;
  total_registrations: number;
}

interface SmsHistoryItem {
  id: string;
  message: string;
  target_count: number;
  sent_count: number;
  status: string;
  created_at: string;
  admin_name?: string;
}

/* ── audiences ──────────────────────────────────────── */
const AUDIENCES: { key: string; label: string }[] = [
  { key: 'all', label: 'All players' },
  { key: 'active7', label: 'Active last 7 days' },
  { key: 'depositors', label: 'Funded wallets' },
  { key: 'dormant', label: 'Dormant / losing streak' },
];

const BALANCE_RANGES: { key: string; label: string }[] = [
  { key: 'all', label: 'Any balance' },
  { key: '0-100', label: '0 - 100 ETB' },
  { key: '100-1000', label: '100 - 1,000 ETB' },
  { key: '1000-10000', label: '1,000 - 10,000 ETB' },
  { key: '10000-100000', label: '10,000+ ETB' },
];

/* ════════════════════════════════════════════════════════════════════ */
export default function PromotionLinks() {
  const { width } = useWindowDimensions();
  const isMobile = width < 768;
  const isWide = width >= 1024;
  const { theme: C, isDark } = useAdminTheme();
  const { token, isSuperAdmin, showAlert } = useAuth();
  const headers = useMemo(
    () => ({ Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'x-platform': 'web' }),
    [token],
  );

  /* ── tab state ─────────────────────────────────────── */
  type Tab = 'promos' | 'popups' | 'notifications';
  const [tab, setTab] = useState<Tab>('promos');

  /* ══════════ PROMO POPUP STATE ═══════════ */
  const [popups, setPopups] = useState<any[]>([]);
  const [popupsLoading, setPopupsLoading] = useState(false);
  const [reachPopup, setReachPopup] = useState<any | null>(null);
  const [popupImageUrl, setPopupImageUrl] = useState('');
  const [popupDuration, setPopupDuration] = useState('10');
  const [popupDays, setPopupDays] = useState('7');
  const [popupUploading, setPopupUploading] = useState(false);
  const [popupSaving, setPopupSaving] = useState(false);
  const [popupErr, setPopupErr] = useState<string | null>(null);

  const [editingPopup, setEditingPopup] = useState<any | null>(null);
  const [editImageUrl, setEditImageUrl] = useState('');
  const [editDuration, setEditDuration] = useState('10');
  const [editExpiryDate, setEditExpiryDate] = useState(''); // YYYY-MM-DD or '' for never
  const [editIsActive, setEditIsActive] = useState(true);
  const [editUploading, setEditUploading] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const [editErr, setEditErr] = useState<string | null>(null);

  const fmtTimeLeft = (expiresAt?: string | null) => {
    if (!expiresAt) return 'No expiry';
    const diff = new Date(expiresAt).getTime() - Date.now();
    if (Number.isNaN(diff)) return '--';
    if (diff <= 0) {
      const agoDays = Math.floor(Math.abs(diff) / 86400000);
      return agoDays >= 1 ? `Expired ${agoDays}d ago` : 'Expired';
    }
    const daysLeft = Math.floor(diff / 86400000);
    const hrsLeft = Math.floor((diff % 86400000) / 3600000);
    if (daysLeft > 0) return `${daysLeft}d ${hrsLeft}h left`;
    const minsLeft = Math.max(1, Math.floor((diff % 3600000) / 60000));
    return hrsLeft > 0 ? `${hrsLeft}h ${minsLeft}m left` : `${minsLeft}m left`;
  };

  const getPopupStateInfo = (pp: any) => {
    const expMs = pp?.expires_at ? new Date(pp.expires_at).getTime() : null;
    const startMs = pp?.starts_at ? new Date(pp.starts_at).getTime() : null;
    const nowMs = Date.now();
    const state = pp?.state || (
      expMs !== null && expMs <= nowMs
        ? 'expired'
        : !pp?.is_active
        ? 'paused'
        : startMs !== null && startMs > nowMs
        ? 'scheduled'
        : 'live'
    );
    if (state === 'live') return { label: 'Live', tone: 'positive' as const };
    if (state === 'scheduled') return { label: 'Scheduled', tone: 'brand' as const };
    if (state === 'expired') return { label: 'Expired', tone: 'danger' as const };
    return { label: 'Paused', tone: 'muted' as const };
  };

  const fetchPopups = useCallback(async () => {
    try {
      setPopupsLoading(true);
      const res = await fetch(`${API_URL}/admin/promo-popup`, {
        headers: { Authorization: `Bearer ${token}`, 'x-platform': 'web' },
      });
      if (res.ok) {
        const d = await res.json();
        setPopups(d.popups || []);
      }
    } catch (e) { console.error('[admin/popups]', e); }
    finally { setPopupsLoading(false); }
  }, [token]);

  useEffect(() => {
    if (tab === 'popups') fetchPopups();
  }, [tab, fetchPopups]);

  const handleUploadPopupImage = async (file: File, target: 'create' | 'edit' = 'create') => {
    try {
      if (target === 'edit') {
        setEditUploading(true);
        setEditErr(null);
      } else {
        setPopupUploading(true);
        setPopupErr(null);
      }
      const form = new FormData();
      form.append('image', file);
      const res = await fetch(`${API_URL}/admin/upload-promo`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'x-platform': 'web' },
        body: form,
      });
      const data = await res.json();
      if (res.ok && data.url) {
        if (target === 'edit') setEditImageUrl(data.url);
        else setPopupImageUrl(data.url);
      } else {
        if (target === 'edit') setEditErr(data.error || 'Image upload failed');
        else setPopupErr(data.error || 'Image upload failed');
      }
    } catch {
      if (target === 'edit') setEditErr('Image upload failed');
      else setPopupErr('Image upload failed');
    } finally {
      if (target === 'edit') setEditUploading(false);
      else setPopupUploading(false);
    }
  };

  const openEditPopup = (pp: any) => {
    setEditingPopup(pp);
    setEditImageUrl(pp.image_url || '');
    setEditDuration(String(pp.display_duration || 10));
    setEditExpiryDate(pp.expires_at ? new Date(pp.expires_at).toISOString().slice(0, 10) : '');
    setEditIsActive(Boolean(pp.is_active));
    setEditErr(null);
  };

  const saveEditPopup = async () => {
    if (!editingPopup) return;
    if (!editImageUrl.trim()) {
      setEditErr('Image URL is required');
      return;
    }
    const cleanDuration = Number(editDuration);
    if (!Number.isFinite(cleanDuration) || cleanDuration < 3 || cleanDuration > 60) {
      setEditErr('Timer must be between 3 and 60 seconds');
      return;
    }
    let nextExpiresAt: string | null = null;
    if (editExpiryDate.trim()) {
      const parsed = new Date(`${editExpiryDate.trim()}T23:59:59.000Z`);
      if (Number.isNaN(parsed.getTime())) {
        setEditErr('Use YYYY-MM-DD for expiry date, or clear it for no expiry');
        return;
      }
      nextExpiresAt = parsed.toISOString();
    }
    try {
      setEditSaving(true);
      setEditErr(null);
      const res = await fetch(`${API_URL}/admin/promo-popup/${editingPopup.id}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          image_url: editImageUrl.trim(),
          display_duration: Math.round(cleanDuration),
          expires_at: nextExpiresAt,
          is_active: editIsActive,
        }),
      });
      const d = await res.json();
      if (res.ok && d.ok) {
        setEditingPopup(null);
        fetchPopups();
        showAlert('Saved', 'Promo popup updated cleanly.');
      } else {
        setEditErr(d.error || 'Failed to update promo popup');
      }
    } catch {
      setEditErr('Network error');
    } finally {
      setEditSaving(false);
    }
  };

  const createAndActivatePopup = async () => {
    if (!popupImageUrl.trim()) {
      setPopupErr('Please upload an image or enter an image URL');
      return;
    }
    try {
      setPopupSaving(true);
      setPopupErr(null);
      const res = await fetch(`${API_URL}/admin/promo-popup`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          image_url: popupImageUrl.trim(),
          display_duration: Math.max(3, Math.min(60, Number(popupDuration) || 10)),
          expires_at: popupDays ? new Date(Date.now() + Number(popupDays) * 86400000).toISOString() : null,
          is_active: true,
        }),
      });
      const d = await res.json();
      if (res.ok && d.ok) {
        setPopupImageUrl('');
        fetchPopups();
        showAlert('Success', 'Promo popup published live to users.');
      } else {
        setPopupErr(d.error || 'Failed to save promo popup');
      }
    } catch {
      setPopupErr('Network error');
    } finally {
      setPopupSaving(false);
    }
  };

  const togglePopupActive = async (popup: any) => {
    try {
      await fetch(`${API_URL}/admin/promo-popup/${popup.id}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ is_active: !popup.is_active }),
      });
      fetchPopups();
    } catch (e) { console.error('[admin/popup/toggle]', e); }
  };

  const deletePopup = async (id: string) => {
    try {
      await fetch(`${API_URL}/admin/promo-popup/${id}`, {
        method: 'DELETE',
        headers,
      });
      fetchPopups();
    } catch (e) { console.error('[admin/popup/delete]', e); }
  };

  /* ══════════ PROMO STATE ═══════════ */
  const [links, setLinks] = useState<PromotionLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [code, setCode] = useState('');
  const [gift, setGift] = useState('100');
  const [cap, setCap] = useState('1000');
  const [days, setDays] = useState('14');
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const PER_PAGE = 10;

  const fetchLinks = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/admin/promotion-links`, {
        headers: { Authorization: `Bearer ${token}`, 'x-platform': 'web' },
      });
      if (res.ok) {
        const data = await res.json();
        setLinks(Array.isArray(data) ? data : (data.links || []));
      }
    } catch (e) { console.error('[admin/promotion]', e); }
    finally { setLoading(false); }
  }, [token]);

  useEffect(() => { fetchLinks(); }, [fetchLinks]);

  const createPromo = async () => {
    if (!code.trim()) { setError('Code is required'); return; }
    try {
      const res = await fetch(`${API_URL}/admin/promotion-links`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          name: code,
          bonus_amount: Number(gift),
          code: code.trim().toUpperCase(),
          expires_at: days ? new Date(Date.now() + Number(days) * 86400000).toISOString() : null,
        }),
      });
      if (res.ok) {
        setCode(''); setError(null);
        fetchLinks();
      } else {
        const d = await res.json();
        setError(d.error || 'Failed to create');
      }
    } catch { setError('Network error'); }
  };

  const togglePromo = async (link: PromotionLink) => {
    try {
      await fetch(`${API_URL}/admin/promotion-links/${link.id}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ is_active: !link.is_active }),
      });
      fetchLinks();
    } catch (e) { console.error('[admin/promo/toggle]', e); }
  };

  const now = Date.now();
  const live = links.filter(p => p.is_active && (!p.expires_at || new Date(p.expires_at).getTime() > now));
  const totalClaims = links.reduce((s, p) => s + (p.total_claims || 0), 0);
  const paged = links.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const totalPages = Math.max(1, Math.ceil(links.length / PER_PAGE));

  /* ══════════ NOTIFICATION / SMS STATE ═══════════ */
  const [channel, setChannel] = useState<'sms'>('sms');
  const [audience, setAudience] = useState('all');
  const [balanceRange, setBalanceRange] = useState('all');
  const [smsBody, setSmsBody] = useState('');
  const [smsSending, setSmsSending] = useState(false);
  const [smsHistory, setSmsHistory] = useState<SmsHistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [previewCount, setPreviewCount] = useState<number | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [confirmSms, setConfirmSms] = useState(false);

  const isUnicode = /[^\x00-\x7F]/.test(smsBody);
  const segments = smsBody ? Math.max(1, Math.ceil(smsBody.length / (isUnicode ? 70 : 160))) : 0;
  const recipients = previewCount ?? 0;
  const estCost = Math.round(recipients * segments * 0.35);

  const fetchPreviewCount = useCallback(async () => {
    try {
      setPreviewLoading(true);
      const payload: any = {};
      if (audience !== 'all') payload.role = audience;
      if (balanceRange !== 'all') {
        const [min, max] = balanceRange.split('-');
        if (min) payload.min_balance = Number(min);
        if (max) payload.max_balance = Number(max);
      }
      const res = await fetch(`${API_URL}/admin/bulk-sms/preview`, {
        method: 'POST', headers,
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = await res.json();
        setPreviewCount(data.count || 0);
      }
    } catch (e) { console.error('[sms/preview]', e); }
    finally { setPreviewLoading(false); }
  }, [token, audience, balanceRange]);

  const fetchSmsHistory = useCallback(async () => {
    try {
      setHistoryLoading(true);
      const res = await fetch(`${API_URL}/admin/bulk-sms/history`, {
        headers: { Authorization: `Bearer ${token}`, 'x-platform': 'web' },
      });
      if (res.ok) {
        const data = await res.json();
        setSmsHistory(data.history || []);
      }
    } catch (e) { console.error('[sms/history]', e); }
    finally { setHistoryLoading(false); }
  }, [token]);

  useEffect(() => {
    if (tab === 'notifications') {
      fetchPreviewCount();
      fetchSmsHistory();
    }
  }, [tab, fetchPreviewCount, fetchSmsHistory]);

  const sendBulkSms = async () => {
    if (!smsBody.trim()) { showAlert('Validation', 'Message cannot be empty'); setConfirmSms(false); return; }
    try {
      setSmsSending(true);
      const payload: any = { message: smsBody };
      if (audience !== 'all') payload.role = audience;
      if (balanceRange !== 'all') {
        const [min, max] = balanceRange.split('-');
        if (min) payload.min_balance = Number(min);
        if (max) payload.max_balance = Number(max);
      }
      const res = await fetch(`${API_URL}/admin/bulk-sms`, {
        method: 'POST', headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok) {
        showAlert('Success', `Queued ${data.queuedCount || 0} messages`);
        setSmsBody('');
        setConfirmSms(false);
        fetchSmsHistory();
      } else {
        showAlert('Error', data.error || 'Failed');
        setConfirmSms(false);
      }
    } catch { showAlert('Error', 'Network error'); setConfirmSms(false); }
    finally { setSmsSending(false); }
  };

  /* ── styles ────────────────────────────────────────── */
  const sLabel: any = { fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1.2, color: C.onSurfaceVariant, marginBottom: 6 };
  const sInput: any = { height: 36, borderWidth: 1, borderColor: C.border, borderRadius: 8, backgroundColor: C.surface, paddingHorizontal: 12, fontSize: 12, color: C.onSurface, ...(Platform.OS === 'web' ? { outlineStyle: 'none' } as any : {}) };

  /* ═══════════════════════════════════════════════════════════════ */
  return (
    <View style={{ flex: 1, backgroundColor: C.background }}>
      {/* ── Tab bar ── */}
      <View style={{ flexDirection: 'row', paddingHorizontal: isMobile ? 14 : 24, paddingTop: 16, gap: 8 }}>
        {(['promos', 'popups', 'notifications'] as Tab[]).map(t => (
          <TouchableOpacity
            key={t}
            onPress={() => setTab(t)}
            style={{
              paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, minHeight: 40, justifyContent: 'center',
              backgroundColor: tab === t ? C.primary : C.surfaceContainerLow,
            }}
          >
            <Text style={{ fontSize: 12, fontWeight: '700', color: tab === t ? '#fff' : C.onSurfaceVariant }}>
              {t === 'promos' ? 'Promo codes' : t === 'popups' ? 'Popup banners' : 'Notifications'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: isMobile ? 14 : 24, gap: 16 }} showsVerticalScrollIndicator={false}>
        {tab === 'promos' ? (
          /* ═══ PROMOTIONS TAB ═══ */
          <View style={isWide ? { flexDirection: 'row', gap: 16, alignItems: 'flex-start' } : { gap: 16 }}>
            {/* ── Left column: create promo ── */}
            <View style={isWide ? { width: 340, gap: 16 } : { gap: 16 }}>
              <AdminPanel title="Create promo code" kicker="Gift amount, usage cap, and expiry">
                <View style={{ gap: 12 }}>
                  <View>
                    <Text style={sLabel}>Code</Text>
                    <TextInput
                      value={code}
                      onChangeText={t => setCode(t.toUpperCase())}
                      placeholder="e.g. TIMKET200"
                      placeholderTextColor={C.onSurfaceVariant}
                      maxLength={16}
                      autoCapitalize="characters"
                      style={[sInput, { fontFamily: Platform.OS === 'web' ? 'monospace' : 'Courier' }]}
                    />
                  </View>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={sLabel}>Gift ETB</Text>
                      <TextInput
                        value={gift}
                        onChangeText={t => setGift(t.replace(/\D/g, ''))}
                        keyboardType="numeric"
                        style={[sInput, { fontFamily: Platform.OS === 'web' ? 'monospace' : 'Courier' }]}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={sLabel}>Usage cap</Text>
                      <TextInput
                        value={cap}
                        onChangeText={t => setCap(t.replace(/\D/g, ''))}
                        keyboardType="numeric"
                        style={[sInput, { fontFamily: Platform.OS === 'web' ? 'monospace' : 'Courier' }]}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={sLabel}>Days</Text>
                      <TextInput
                        value={days}
                        onChangeText={t => setDays(t.replace(/\D/g, ''))}
                        keyboardType="numeric"
                        style={[sInput, { fontFamily: Platform.OS === 'web' ? 'monospace' : 'Courier' }]}
                      />
                    </View>
                  </View>
                  {error && <Text style={{ fontSize: 11, fontWeight: '700', color: C.error }}>{error}</Text>}
                  <AdminButton tone="brand" icon="add-circle-outline" onPress={createPromo} disabled={!code || !isSuperAdmin}>
                    Create promo code
                  </AdminButton>
                </View>
              </AdminPanel>
            </View>

            {/* ── Right column: promo table ── */}
            <View style={{ flex: 1, minWidth: 0 }}>
              <AdminPanel
                title="Promo codes"
                kicker={`${live.length} live · ${fmtInt(totalClaims)} total claims`}
                noPadBody
                right={<AdminPill tone="brand">Growth</AdminPill>}
              >
                {loading ? (
                  <ActivityIndicator color={C.primary} style={{ marginVertical: 40 }} />
                ) : (
                  <>
                    <ScrollView horizontal showsHorizontalScrollIndicator={Platform.OS === 'web'}>
                      <View style={{ minWidth: 560, width: '100%' }}>
                        {/* Table header */}
                        <View style={{ flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 10, backgroundColor: C.surfaceContainerHighest, borderBottomWidth: 1, borderBottomColor: C.border }}>
                          {['Code', 'Gift', 'Claims', 'Expires', 'Status', ''].map((h, i) => (
                            <Text key={h || `col${i}`} style={{ flex: i === 0 ? 1.3 : 1, fontSize: 10, fontWeight: '700', color: C.onSurfaceVariant, textTransform: 'uppercase', letterSpacing: 1 }}>
                              {h}
                            </Text>
                          ))}
                        </View>
                        {/* Rows */}
                        {paged.map(p => {
                          const expired = p.expires_at ? new Date(p.expires_at).getTime() <= now : false;
                          const tone = expired ? 'muted' as const : p.is_active ? 'positive' as const : 'gold' as const;
                          const statusLabel = expired ? 'Expired' : p.is_active ? 'Active' : 'Paused';
                          return (
                            <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.border }}>
                              <Text style={{ flex: 1.3, fontSize: 12, fontWeight: '800', color: C.onSurface, fontFamily: Platform.OS === 'web' ? 'monospace' : 'Courier', paddingRight: 8 }} numberOfLines={1}>{p.code}</Text>
                              <Text style={{ flex: 1, fontSize: 12, fontWeight: '700', color: C.primary }}>{fmtETB(p.bonus_amount)}</Text>
                              <View style={{ flex: 1, paddingRight: 8 }}>
                                <Text style={{ fontSize: 11, color: C.onSurfaceVariant }}>{fmtInt(p.total_claims || 0)}</Text>
                                <View style={{ marginTop: 4, width: '100%', maxWidth: 80 }}>
                                  <AdminMeter value={cap ? ((p.total_claims || 0) / Number(cap)) * 100 : 0} tone="brand" />
                                </View>
                              </View>
                              <Text style={{ flex: 1, fontSize: 11, color: C.onSurfaceVariant }}>{p.expires_at ? fmtDay(p.expires_at) : 'Never'}</Text>
                              <View style={{ flex: 1 }}>
                                <AdminPill tone={tone}>{statusLabel}</AdminPill>
                              </View>
                              <View style={{ flex: 1, alignItems: 'flex-end' }}>
                                <AdminButton size="xs" tone="ghost" onPress={() => togglePromo(p)} disabled={expired}>
                                  {p.is_active ? 'Pause' : 'Activate'}
                                </AdminButton>
                              </View>
                            </View>
                          );
                        })}
                      </View>
                    </ScrollView>
                    {links.length === 0 && (
                      <Text style={{ textAlign: 'center', color: C.onSurfaceVariant, paddingVertical: 40, fontSize: 12 }}>
                        No promo codes yet. Create one to start a campaign.
                      </Text>
                    )}
                    {totalPages > 1 && (
                      <View style={{ paddingVertical: 12, paddingHorizontal: 16 }}>
                        <AdminPager page={page} pages={totalPages} count={links.length} size={PER_PAGE} label="promo codes" onPage={setPage} />
                      </View>
                    )}
                  </>
                )}
              </AdminPanel>
            </View>
          </View>
        ) : tab === 'popups' ? (
          /* ═══ POPUP BANNERS TAB ═══ */
          <View style={isWide ? { flexDirection: 'row', gap: 16, alignItems: 'flex-start' } : { gap: 16 }}>
            <View style={isWide ? { width: 360, gap: 16 } : { gap: 16 }}>
              <AdminPanel title="Publish promo popup" kicker="Shown on user home load with countdown timer">
                <View style={{ gap: 12 }}>
                  <View>
                    <Text style={sLabel}>Image URL or upload</Text>
                    <TextInput
                      value={popupImageUrl}
                      onChangeText={setPopupImageUrl}
                      placeholder="/uploads/... or https://..."
                      placeholderTextColor={C.onSurfaceVariant}
                      style={sInput}
                    />
                  </View>

                  {Platform.OS === 'web' && (
                    <View>
                      <label style={{
                        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                        gap: 8, padding: '9px 14px', borderRadius: 8, border: `1px solid ${C.border}`,
                        backgroundColor: C.surfaceContainerLow, color: C.onSurface, fontSize: 12,
                        fontWeight: 700, cursor: 'pointer',
                      }}>
                        <span>{popupUploading ? 'Uploading...' : 'Upload image file'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          style={{ display: 'none' }}
                          onChange={(e: any) => {
                            const f = e.target?.files?.[0];
                            if (f) handleUploadPopupImage(f);
                          }}
                        />
                      </label>
                    </View>
                  )}

                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={sLabel}>Timer (sec)</Text>
                      <TextInput
                        value={popupDuration}
                        onChangeText={t => setPopupDuration(t.replace(/\D/g, ''))}
                        keyboardType="numeric"
                        placeholder="10"
                        placeholderTextColor={C.onSurfaceVariant}
                        style={sInput}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={sLabel}>Expires (days)</Text>
                      <TextInput
                        value={popupDays}
                        onChangeText={t => setPopupDays(t.replace(/\D/g, ''))}
                        keyboardType="numeric"
                        placeholder="7"
                        placeholderTextColor={C.onSurfaceVariant}
                        style={sInput}
                      />
                    </View>
                  </View>

                  {popupErr && <Text style={{ fontSize: 11, fontWeight: '700', color: C.error }}>{popupErr}</Text>}

                  <AdminButton
                    tone="brand"
                    icon="rocket-outline"
                    onPress={createAndActivatePopup}
                    disabled={!isSuperAdmin || popupSaving || popupUploading}
                  >
                    {popupSaving ? 'Publishing...' : 'Publish & activate popup'}
                  </AdminButton>
                </View>
              </AdminPanel>
            </View>

            <View style={{ flex: 1, minWidth: 0, gap: 16 }}>
              <AdminPanel
                title="Promotions & per-promo reach"
                kicker="Multiple active popups queue automatically in sequence"
                noPadBody
              >
                {popupsLoading ? (
                  <ActivityIndicator color={C.primary} style={{ marginVertical: 40 }} />
                ) : popups.length === 0 ? (
                  <Text style={{ textAlign: 'center', color: C.onSurfaceVariant, paddingVertical: 40, fontSize: 12 }}>
                    No promo popups configured yet.
                  </Text>
                ) : (
                  popups.map((pp) => {
                    const imgSrc = pp.image_url?.startsWith('http') ? pp.image_url : `${API_URL}${pp.image_url}`;
                    const stateInfo = getPopupStateInfo(pp);
                    const reach = pp.analytics || {
                      views: 0,
                      uniqueUsers: 0,
                      totalAudience: 0,
                      reachPct: 0,
                      completed: 0,
                      dismissedEarly: 0,
                      completionRate: 0,
                      avgWatchSec: 0,
                      lastViewedAt: null,
                    };
                    return (
                      <View
                        key={pp.id}
                        style={{
                          flexDirection: 'column',
                          gap: 12,
                          paddingHorizontal: 16,
                          paddingVertical: 14,
                          borderBottomWidth: 1,
                          borderBottomColor: C.border,
                        }}
                      >
                        <View style={{ flexDirection: isMobile ? 'column' : 'row', alignItems: isMobile ? 'stretch' : 'center', gap: 12 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, minWidth: 0 }}>
                            <Image
                              source={{ uri: imgSrc }}
                              style={{ width: 56, height: 56, borderRadius: 10, backgroundColor: C.surfaceContainerLow }}
                              resizeMode="cover"
                            />
                            <View style={{ flex: 1, minWidth: 0 }}>
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                <AdminPill tone={stateInfo.tone}>{stateInfo.label}</AdminPill>
                                <Text style={{ fontSize: 11, fontWeight: '700', color: C.primary }}>
                                  {pp.display_duration || 10}s timer
                                </Text>
                                <Text style={{ fontSize: 11, color: stateInfo.label === 'Expired' ? C.error : C.onSurfaceVariant }}>
                                  {fmtTimeLeft(pp.expires_at)}
                                </Text>
                              </View>
                              <Text style={{ fontSize: 11.5, fontWeight: '600', color: C.onSurface, marginTop: 4 }} numberOfLines={1}>
                                {pp.image_url}
                              </Text>
                              <Text style={{ fontSize: 10.5, color: C.onSurfaceVariant, marginTop: 2 }}>
                                Created: {fmtDay(pp.created_at)} · Expires: {pp.expires_at ? fmtDay(pp.expires_at) : 'Never'}
                              </Text>
                            </View>
                          </View>

                          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
                            <AdminButton size="xs" tone="ghost" icon="analytics-outline" onPress={() => setReachPopup(pp)}>
                              Reach
                            </AdminButton>
                            <AdminButton size="xs" tone="ghost" icon="create-outline" onPress={() => openEditPopup(pp)}>
                              Edit
                            </AdminButton>
                            <AdminButton size="xs" tone="ghost" onPress={() => togglePopupActive(pp)}>
                              {pp.is_active ? 'Pause' : 'Activate'}
                            </AdminButton>
                            <TouchableOpacity
                              onPress={() => deletePopup(pp.id)}
                              accessibilityRole="button"
                              accessibilityLabel="Delete promo popup"
                              style={{ padding: 8 }}
                            >
                              <Ionicons name="trash-outline" size={16} color={C.error} />
                            </TouchableOpacity>
                          </View>
                        </View>

                        {/* Per-promotion reach breakdown row */}
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                          {[
                            { label: 'Total views', value: fmtInt(reach.views || 0) },
                            { label: 'Unique users', value: fmtInt(reach.uniqueUsers || 0) },
                            { label: 'Audience reach', value: `${reach.reachPct || 0}%` },
                            { label: 'Completion', value: `${reach.completionRate || 0}%` },
                            { label: 'Avg watch', value: `${reach.avgWatchSec || 0}s` },
                          ].map((metric) => (
                            <View
                              key={metric.label}
                              style={{
                                flex: 1,
                                minWidth: 92,
                                backgroundColor: C.surfaceContainerLow,
                                borderRadius: 10,
                                borderWidth: 1,
                                borderColor: C.border,
                                paddingHorizontal: 10,
                                paddingVertical: 8,
                              }}
                            >
                              <Text style={{ fontSize: 10, fontWeight: '700', color: C.onSurfaceVariant }}>
                                {metric.label}
                              </Text>
                              <Text style={{ fontSize: 14, fontWeight: '800', color: C.onSurface, marginTop: 2 }}>
                                {metric.value}
                              </Text>
                            </View>
                          ))}
                        </View>
                      </View>
                    );
                  })
                )}
              </AdminPanel>
            </View>
          </View>
        ) : (
          /* ═══ NOTIFICATIONS TAB ═══ */
          <View style={isWide ? { flexDirection: 'row', gap: 16, alignItems: 'flex-start' } : { gap: 16 }}>
            {/* ── Left: compose ── */}
            <View style={{ flex: 1, minWidth: 0 }}>
              <AdminPanel title="Compose message" kicker="Send bulk SMS to players via GeezSMS">
                <View style={{ gap: 16 }}>
                  {/* Audience */}
                  <View style={{ flexDirection: isMobile ? 'column' : 'row', gap: isMobile ? 12 : 8 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={sLabel}>Audience</Text>
                      {Platform.OS === 'web' ? (
                        <select
                          aria-label="Audience"
                          value={audience}
                          onChange={(e: any) => setAudience(e.target.value)}
                          style={{
                            width: '100%', height: 36, borderRadius: 8, border: `1px solid ${C.border}`,
                            backgroundColor: C.surface, paddingLeft: 12, fontSize: 12,
                            color: C.onSurface, outline: 'none', cursor: 'pointer',
                            colorScheme: isDark ? 'dark' : 'light',
                          } as any}
                        >
                          {AUDIENCES.map(a => <option key={a.key} value={a.key}>{a.label}</option>)}
                        </select>
                      ) : (
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                          {AUDIENCES.map(a => (
                            <TouchableOpacity
                              key={a.key}
                              onPress={() => setAudience(a.key)}
                              style={{
                                paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6,
                                borderWidth: 1,
                                borderColor: audience === a.key ? C.primary + '66' : C.border,
                                backgroundColor: audience === a.key ? C.primary + '18' : C.surface,
                              }}
                            >
                              <Text style={{ fontSize: 11, fontWeight: '600', color: audience === a.key ? C.primary : C.onSurfaceVariant }}>{a.label}</Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                      )}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={sLabel}>Balance filter</Text>
                      {Platform.OS === 'web' ? (
                        <select
                          aria-label="Balance filter"
                          value={balanceRange}
                          onChange={(e: any) => setBalanceRange(e.target.value)}
                          style={{
                            width: '100%', height: 36, borderRadius: 8, border: `1px solid ${C.border}`,
                            backgroundColor: C.surface, paddingLeft: 12, fontSize: 12,
                            color: C.onSurface, outline: 'none', cursor: 'pointer',
                            colorScheme: isDark ? 'dark' : 'light',
                          } as any}
                        >
                          {BALANCE_RANGES.map(b => <option key={b.key} value={b.key}>{b.label}</option>)}
                        </select>
                      ) : (
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                          {BALANCE_RANGES.map(b => (
                            <TouchableOpacity
                              key={b.key}
                              onPress={() => setBalanceRange(b.key)}
                              style={{
                                paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6,
                                borderWidth: 1,
                                borderColor: balanceRange === b.key ? C.primary + '66' : C.border,
                                backgroundColor: balanceRange === b.key ? C.primary + '18' : C.surface,
                              }}
                            >
                              <Text style={{ fontSize: 11, fontWeight: '600', color: balanceRange === b.key ? C.primary : C.onSurfaceVariant }}>{b.label}</Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                      )}
                    </View>
                  </View>

                  {/* Message body */}
                  <View>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                      <Text style={sLabel}>Message</Text>
                      <Text style={{ fontSize: 10, color: C.onSurfaceVariant }}>
                        {smsBody.length} chars · {segments} segment{segments !== 1 ? 's' : ''}{isUnicode ? ' (Amharic/Unicode)' : ''}
                      </Text>
                    </View>
                    <TextInput
                      value={smsBody}
                      onChangeText={setSmsBody}
                      placeholder="Write the message players will receive..."
                      placeholderTextColor={C.onSurfaceVariant}
                      multiline
                      numberOfLines={4}
                      style={[sInput, { height: 100, paddingVertical: 8, textAlignVertical: 'top' }]}
                    />
                  </View>

                  {/* KPI row */}
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    <View style={{ flex: 1, minWidth: 95, borderRadius: 12, backgroundColor: C.surfaceContainerLow, padding: 12 }}>
                      <Text style={{ fontSize: 10, color: C.onSurfaceVariant }}>Recipients</Text>
                      <Text style={{ fontSize: 15, fontWeight: '800', color: C.onSurface, marginTop: 4 }}>
                        {previewLoading ? '...' : fmtInt(recipients)}
                      </Text>
                    </View>
                    <View style={{ flex: 1, minWidth: 95, borderRadius: 12, backgroundColor: C.surfaceContainerLow, padding: 12 }}>
                      <Text style={{ fontSize: 10, color: C.onSurfaceVariant }}>SMS segments</Text>
                      <Text style={{ fontSize: 15, fontWeight: '800', color: C.onSurface, marginTop: 4 }}>
                        {fmtInt(recipients * segments)}
                      </Text>
                    </View>
                    <View style={{ flex: 1, minWidth: 95, borderRadius: 12, backgroundColor: C.surfaceContainerLow, padding: 12 }}>
                      <Text style={{ fontSize: 10, color: C.onSurfaceVariant }}>Est. SMS cost</Text>
                      <Text style={{ fontSize: 15, fontWeight: '800', color: C.primary, marginTop: 4 }}>
                        {fmtETB(estCost)}
                      </Text>
                    </View>
                  </View>

                  {/* Send */}
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                    <Text style={{ fontSize: 10, color: C.onSurfaceVariant, flex: 1, minWidth: 160 }}>
                      Banned accounts are excluded automatically. SMS at ETB 0.35/segment.
                    </Text>
                    <AdminButton tone="brand" icon="send-outline" onPress={() => setConfirmSms(true)} disabled={!isSuperAdmin || !smsBody}>
                      Send now
                    </AdminButton>
                  </View>
                </View>
              </AdminPanel>
            </View>

            {/* ── Right: preview + history ── */}
            <View style={isWide ? { width: 400, gap: 16 } : { gap: 16 }}>
              {/* Preview */}
              <AdminPanel title="Preview" kicker="How players see it">
                <View style={{
                  marginLeft: 'auto' as any,
                  maxWidth: '85%' as any,
                  backgroundColor: C.primary,
                  borderRadius: 16,
                  borderBottomRightRadius: 4,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                }}>
                  <Text style={{ fontSize: 11, lineHeight: 18, color: '#fff' }}>
                    {smsBody || 'SMS text appears here.'}
                  </Text>
                  <Text style={{ fontSize: 9, color: 'rgba(255,255,255,0.75)', textAlign: 'right', marginTop: 4 }}>
                    XOETHIOPIA
                  </Text>
                </View>
              </AdminPanel>

              {/* Sent history */}
              <AdminPanel title="Sent history" kicker={`${smsHistory.length} broadcasts`} noPadBody>
                {historyLoading ? (
                  <ActivityIndicator color={C.primary} style={{ marginVertical: 30 }} />
                ) : smsHistory.length === 0 ? (
                  <Text style={{ textAlign: 'center', color: C.onSurfaceVariant, paddingVertical: 30, fontSize: 12 }}>
                    No broadcasts sent yet.
                  </Text>
                ) : (
                  smsHistory.slice(0, 10).map(b => (
                    <View key={b.id} style={{ paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.border }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: C.onSurface, flex: 1 }} numberOfLines={1}>
                          {b.message?.slice(0, 40)}...
                        </Text>
                        <AdminPill tone={b.status === 'delivered' || b.status === 'completed' ? 'positive' : b.status === 'sending' ? 'gold' : 'muted'}>
                          {b.status || 'sent'}
                        </AdminPill>
                      </View>
                      <Text style={{ fontSize: 10, color: C.onSurfaceVariant, marginTop: 4 }} numberOfLines={2}>
                        {b.message}
                      </Text>
                      <View style={{ marginTop: 6 }}>
                        <AdminMeter value={b.target_count ? ((b.sent_count || 0) / b.target_count) * 100 : 100} tone="brand" />
                      </View>
                      <Text style={{ fontSize: 10, color: C.onSurfaceVariant, marginTop: 4 }}>
                        {fmtInt(b.sent_count || 0)}/{fmtInt(b.target_count || 0)} · {timeSince(b.created_at)}
                      </Text>
                    </View>
                  ))
                )}
              </AdminPanel>
            </View>
          </View>
        )}
        <View style={{ height: 40 }} />
      </ScrollView>

      {/* ── Per-Promotion Reach Analysis modal ── */}
      <Modal visible={Boolean(reachPopup)} transparent animationType="fade" onRequestClose={() => setReachPopup(null)}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.6)', padding: 20 }}>
          {reachPopup && (() => {
            const reach = reachPopup.analytics || {};
            const stateInfo = getPopupStateInfo(reachPopup);
            const imgSrc = reachPopup.image_url?.startsWith('http') ? reachPopup.image_url : `${API_URL}${reachPopup.image_url}`;
            const views = Number(reach.views || 0);
            const uniqueUsers = Number(reach.uniqueUsers || 0);
            const repeatViews = Math.max(0, views - uniqueUsers);
            return (
              <View style={{ width: 480, maxWidth: '100%' as any, borderRadius: 16, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, padding: 22, gap: 14 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ fontSize: 17, fontWeight: '800', color: C.onSurface }}>Promotion reach analysis</Text>
                  <TouchableOpacity onPress={() => setReachPopup(null)} style={{ padding: 6 }} accessibilityLabel="Close reach analysis">
                    <Ionicons name="close" size={18} color={C.onSurfaceVariant} />
                  </TouchableOpacity>
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 12, backgroundColor: C.surfaceContainerLow, borderWidth: 1, borderColor: C.border }}>
                  <Image source={{ uri: imgSrc }} style={{ width: 54, height: 54, borderRadius: 10 }} resizeMode="cover" />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <AdminPill tone={stateInfo.tone}>{stateInfo.label}</AdminPill>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: C.primary }}>{reachPopup.display_duration || 10}s timer</Text>
                    </View>
                    <Text style={{ fontSize: 11, color: C.onSurfaceVariant, marginTop: 4 }} numberOfLines={1}>
                      {reachPopup.image_url}
                    </Text>
                    <Text style={{ fontSize: 10.5, color: C.onSurfaceVariant, marginTop: 2 }}>
                      Last viewed: {reach.lastViewedAt ? timeSince(reach.lastViewedAt) : 'Not viewed yet'}
                    </Text>
                  </View>
                </View>

                <View style={{ gap: 6 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: C.onSurfaceVariant }}>Audience reach</Text>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: C.primary }}>
                      {fmtInt(uniqueUsers)} / {fmtInt(reach.totalAudience || 0)} players ({reach.reachPct || 0}%)
                    </Text>
                  </View>
                  <AdminMeter value={Number(reach.reachPct || 0)} tone="brand" />
                </View>

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                  {[
                    { label: 'Total impressions', val: fmtInt(views) },
                    { label: 'Unique users', val: fmtInt(uniqueUsers) },
                    { label: 'Repeat views', val: fmtInt(repeatViews) },
                    { label: 'Timer completed', val: fmtInt(reach.completed || 0) },
                    { label: 'Closed early', val: fmtInt(reach.dismissedEarly || 0) },
                    { label: 'Avg watch time', val: `${reach.avgWatchSec || 0}s / ${reachPopup.display_duration || 10}s` },
                  ].map((box) => (
                    <View key={box.label} style={{ width: '48%' as any, borderRadius: 10, backgroundColor: C.surfaceContainerLow, borderWidth: 1, borderColor: C.border, padding: 10 }}>
                      <Text style={{ fontSize: 10, fontWeight: '700', color: C.onSurfaceVariant }}>{box.label}</Text>
                      <Text style={{ fontSize: 15, fontWeight: '800', color: C.onSurface, marginTop: 3 }}>{box.val}</Text>
                    </View>
                  ))}
                </View>

                <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
                  <AdminButton tone="ghost" onPress={() => setReachPopup(null)}>Close</AdminButton>
                </View>
              </View>
            );
          })()}
        </View>
      </Modal>

      {/* ── Edit Promo Popup modal ── */}
      <Modal visible={Boolean(editingPopup)} transparent animationType="fade" onRequestClose={() => setEditingPopup(null)}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.6)', padding: 20 }}>
          <View style={{ width: 440, maxWidth: '100%' as any, borderRadius: 16, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, padding: 22, gap: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 17, fontWeight: '800', color: C.onSurface }}>Edit promo popup</Text>
              <TouchableOpacity onPress={() => setEditingPopup(null)} style={{ padding: 6 }} accessibilityLabel="Close edit dialog">
                <Ionicons name="close" size={18} color={C.onSurfaceVariant} />
              </TouchableOpacity>
            </View>

            <View>
              <Text style={sLabel}>Image URL</Text>
              <TextInput
                value={editImageUrl}
                onChangeText={setEditImageUrl}
                placeholder="/uploads/... or https://..."
                placeholderTextColor={C.onSurfaceVariant}
                style={sInput}
              />
            </View>

            {Platform.OS === 'web' && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <label style={{
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  gap: 8, padding: '8px 12px', borderRadius: 8, border: `1px solid ${C.border}`,
                  backgroundColor: C.surfaceContainerLow, color: C.onSurface, fontSize: 12,
                  fontWeight: 700, cursor: 'pointer',
                }}>
                  <span>{editUploading ? 'Uploading...' : 'Replace image'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={(e: any) => {
                      const f = e.target?.files?.[0];
                      if (f) handleUploadPopupImage(f, 'edit');
                    }}
                  />
                </label>
              </View>
            )}

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={sLabel}>Timer (3–60 sec)</Text>
                <TextInput
                  value={editDuration}
                  onChangeText={t => setEditDuration(t.replace(/\D/g, ''))}
                  keyboardType="numeric"
                  placeholder="10"
                  placeholderTextColor={C.onSurfaceVariant}
                  style={sInput}
                />
              </View>
              <View style={{ flex: 1.4 }}>
                <Text style={sLabel}>Expiry date (YYYY-MM-DD)</Text>
                <TextInput
                  value={editExpiryDate}
                  onChangeText={setEditExpiryDate}
                  placeholder="YYYY-MM-DD (blank = Never)"
                  placeholderTextColor={C.onSurfaceVariant}
                  style={sInput}
                />
              </View>
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {[
                { label: '+1 day', days: 1 },
                { label: '+7 days', days: 7 },
                { label: '+30 days', days: 30 },
              ].map((opt) => (
                <TouchableOpacity
                  key={opt.label}
                  onPress={() => setEditExpiryDate(new Date(Date.now() + opt.days * 86400000).toISOString().slice(0, 10))}
                  style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6, borderWidth: 1, borderColor: C.border, backgroundColor: C.surfaceContainerLow }}
                >
                  <Text style={{ fontSize: 11, fontWeight: '700', color: C.onSurface }}>{opt.label}</Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity
                onPress={() => setEditExpiryDate('')}
                style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6, borderWidth: 1, borderColor: C.border, backgroundColor: C.surfaceContainerLow }}
              >
                <Text style={{ fontSize: 11, fontWeight: '700', color: C.onSurfaceVariant }}>No expiry</Text>
              </TouchableOpacity>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 6 }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: C.onSurface }}>Status</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity
                  onPress={() => setEditIsActive(true)}
                  style={{
                    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8,
                    backgroundColor: editIsActive ? '#10B98122' : C.surfaceContainerLow,
                    borderWidth: 1, borderColor: editIsActive ? '#10B981' : C.border,
                  }}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '700', color: editIsActive ? '#10B981' : C.onSurfaceVariant }}>Live</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setEditIsActive(false)}
                  style={{
                    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8,
                    backgroundColor: !editIsActive ? '#EF444422' : C.surfaceContainerLow,
                    borderWidth: 1, borderColor: !editIsActive ? '#EF4444' : C.border,
                  }}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '700', color: !editIsActive ? '#EF4444' : C.onSurfaceVariant }}>Paused</Text>
                </TouchableOpacity>
              </View>
            </View>

            {editErr && <Text style={{ fontSize: 11, fontWeight: '700', color: C.error }}>{editErr}</Text>}

            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
              <AdminButton tone="ghost" onPress={() => setEditingPopup(null)}>Cancel</AdminButton>
              <AdminButton tone="brand" icon="checkmark-circle-outline" onPress={saveEditPopup} disabled={editSaving || editUploading}>
                {editSaving ? 'Saving...' : 'Save changes'}
              </AdminButton>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Confirm SMS modal ── */}
      <Modal visible={confirmSms} transparent animationType="fade" onRequestClose={() => setConfirmSms(false)}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.5)', padding: 20 }}>
          <View style={{ width: 400, maxWidth: '100%' as any, borderRadius: 16, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, padding: 24 }}>
            <Text style={{ fontSize: 17, fontWeight: '800', color: C.onSurface }}>Confirm bulk SMS</Text>
            <Text style={{ fontSize: 11, color: C.onSurfaceVariant, marginTop: 4 }}>
              {`Send ${fmtInt(recipients)} messages (${fmtInt(recipients * segments)} segments) for an estimated cost of ${fmtETB(estCost)}.`}
            </Text>
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 20 }}>
              <AdminButton tone="ghost" onPress={() => setConfirmSms(false)}>Cancel</AdminButton>
              <AdminButton tone="brand" icon="send-outline" onPress={sendBulkSms} disabled={smsSending}>
                {smsSending ? 'Sending...' : 'Confirm and send'}
              </AdminButton>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
