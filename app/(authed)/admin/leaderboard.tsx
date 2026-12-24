// app/(authed)/admin/leaderboard.tsx — Weekly Leaderboard Admin
// Redesigned to match reference LeaderboardPanel layout.
// Uses real backend APIs for standings, snapshots, and giveaway.
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, TextInput,
  ActivityIndicator, StyleSheet, Platform, Modal, Image, useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuth } from '../../../context/authContext';
import { API_URL } from '../../../config';
import { useAdminTheme } from '../../../constants/adminTheme';
import {
  AdminPanel, AdminPill, AdminButton, AdminToggle, AdminPager,
} from '../../../components/admin/ui';
import { SlidingNumber } from '../../../components/game/SlidingNumber';
import Avatar from '../../../components/ui/Avatar';

/* ── helpers ─────────────────────────────────────────── */
const fmtInt = (n: number) => Number(n || 0).toLocaleString('en-US');
const fmtETB = (n: number) => `ETB ${fmtInt(n)}`;
const fmtDay = (iso: string) => {
  if (!iso) return '--';
  const d = new Date(iso);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

/* ── Countdown Hero Banner matching User Leaderboard Pill ────────── */
function LeaderboardHeroCountdown({
  to,
  weekStart,
  weekEnd,
  totalParticipants,
}: {
  to: number;
  weekStart: string;
  weekEnd: string;
  totalParticipants: number;
}) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const left = Math.max(0, to - now);
  const days = Math.floor(left / 86_400_000);
  const hours = Math.floor((left % 86_400_000) / 3_600_000);
  const mins = Math.floor((left % 3_600_000) / 60_000);
  const secs = Math.floor((left % 60_000) / 1000);

  return (
    <View style={heroSt.banner}>
      <Image
        source={require('../../../assets/promotions/promo-rewards-bg-v2.webp')}
        style={[StyleSheet.absoluteFillObject, { opacity: 0.22 }]}
        resizeMode="cover"
      />
      <LinearGradient
        colors={['rgba(13, 13, 18, 0.96)', 'rgba(13, 13, 18, 0.88)', 'rgba(245, 182, 66, 0.36)']}
        locations={[0, 0.58, 1]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFillObject}
      />

      <View style={heroSt.left}>
        <View style={heroSt.trophyStage}>
          <Ionicons name="trophy" size={18} color="#F5B642" />
        </View>
        <View style={{ flex: 1, minWidth: 180 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Text style={heroSt.title}>
              Weekly <Text style={{ color: '#F5B642' }}>champions</Text>
            </Text>
            <View style={heroSt.playersPill}>
              <Text style={heroSt.playersPillText}>{totalParticipants} {totalParticipants === 1 ? 'player' : 'players'}</Text>
            </View>
          </View>
          <Text style={heroSt.cycleText}>
            Cycle {fmtDay(weekStart)} - {fmtDay(weekEnd)} · snapshot taken at 23:59 EAT
          </Text>
        </View>
      </View>

      <View style={heroSt.timerPill}>
        <Text style={heroSt.timerDaysText}>
          {days} {days === 1 ? 'day' : 'days'}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <SlidingNumber value={String(hours).padStart(2, '0')} fontSize={16} color="#FFFFFF" fontWeight="800" />
          <Text style={heroSt.timerColon}>:</Text>
          <SlidingNumber value={String(mins).padStart(2, '0')} fontSize={16} color="#FFFFFF" fontWeight="800" />
          <Text style={heroSt.timerColon}>:</Text>
          <SlidingNumber value={String(secs).padStart(2, '0')} fontSize={16} color="#FFFFFF" fontWeight="800" />
        </View>
      </View>
    </View>
  );
}

const heroSt = StyleSheet.create({
  banner: {
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(245, 182, 66, 0.24)',
    paddingHorizontal: 18,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 14,
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#0e0e13',
  },
  left: {
    flex: 1,
    minWidth: 230,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  trophyStage: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(245, 182, 66, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(245, 182, 66, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  playersPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: 'rgba(245, 182, 66, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(245, 182, 66, 0.25)',
  },
  playersPillText: {
    color: '#FDE68A',
    fontSize: 11,
    fontWeight: '700',
  },
  cycleText: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 3,
  },
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(20, 18, 24, 0.88)',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(245, 182, 66, 0.28)',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  timerDaysText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  timerColon: {
    color: '#F5B642',
    fontSize: 16,
    fontWeight: '900',
    lineHeight: 20,
  },
});

/* ── types ───────────────────────────────────────────── */
type Standing = { id: string; username: string; number: string; wins: number; rank: number };
type Snapshot = {
  id: string; week_start: string; week_end: string;
  user_id: string; username: string; wins: number;
  rank: number; prize_amount: number; prize_status: string;
};

/* ── rank medal styling (matching User Leaderboard) ── */
const getMedalColors = (isDark: boolean) => [
  { bg: 'rgba(245, 182, 66, 0.16)', border: '#F5B642', fg: isDark ? '#F5B642' : '#B45309' },
  { bg: 'rgba(148, 163, 184, 0.16)', border: '#94A3B8', fg: isDark ? '#E2E8F0' : '#475569' },
  { bg: 'rgba(205, 127, 50, 0.16)', border: '#CD7F32', fg: isDark ? '#FDBA74' : '#9A3412' },
];

/* ════════════════════════════════════════════════════════════════════ */
export default function AdminLeaderboardPage() {
  const { width } = useWindowDimensions();
  const isMobile = width < 768;
  const isNarrowSplit = width < 1100;
  const { theme: C, isDark } = useAdminTheme();
  const medalColors = useMemo(() => getMedalColors(isDark), [isDark]);
  const { token, isSuperAdmin, showAlert } = useAuth();
  const headers = useMemo(
    () => ({ Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'x-platform': 'web' }),
    [token],
  );

  const [loading, setLoading] = useState(true);
  const [standings, setStandings] = useState<Standing[]>([]);
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [weekStart, setWeekStart] = useState('');
  const [weekEnd, setWeekEnd] = useState('');
  const [autoApprove, setAutoApprove] = useState(false);

  // Pagination
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const LIMIT = 15;
  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  // Confirm dialog
  const [confirm, setConfirm] = useState(false);

  /* ── fetch ─────────────────────────────────────────── */
  const fetchStandings = useCallback(async () => {
    if (!token) return;
    try {
      const offset = (page - 1) * LIMIT;
      const params = new URLSearchParams({ limit: String(LIMIT), offset: String(offset) });
      const res = await fetch(`${API_URL}/admin/leaderboard/current?${params}`, { headers });
      const data = await res.json();
      if (data.ok) {
        setStandings(data.standings || []);
        setTotal(data.total || 0);
        setWeekStart(data.weekStart || '');
        setWeekEnd(data.weekEnd || '');
      }
    } catch (e) { console.error('[leaderboard/standings]', e); }
  }, [token, page]);

  const fetchAll = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const offset = (page - 1) * LIMIT;
      const params = new URLSearchParams({ limit: String(LIMIT), offset: String(offset) });
      const [standingsRes, snapshotsRes, settingsRes] = await Promise.all([
        fetch(`${API_URL}/admin/leaderboard/current?${params}`, { headers }).then(r => r.json()),
        fetch(`${API_URL}/admin/leaderboard/snapshots`, { headers }).then(r => r.json()),
        fetch(`${API_URL}/admin/settings`, { headers }).then(r => r.json()),
      ]);
      if (standingsRes.ok) {
        setStandings(standingsRes.standings || []);
        setTotal(standingsRes.total || 0);
        setWeekStart(standingsRes.weekStart || '');
        setWeekEnd(standingsRes.weekEnd || '');
      }
      if (snapshotsRes.ok) setSnapshots(snapshotsRes.snapshots || []);
      if (settingsRes.ok) setAutoApprove(settingsRes.config?.leaderboard_auto_approve === true);
    } catch (e) { console.error('[leaderboard/fetchAll]', e); }
    finally { setLoading(false); }
  }, [token]);

  useEffect(() => { fetchAll(); }, [fetchAll]);
  useEffect(() => { fetchStandings(); }, [page]);

  const weekEndMs = weekEnd ? new Date(weekEnd).getTime() : 0;
  const leader = standings[0];
  const TIER_PRIZES = [500, 300, 200];
  const currentWeekKey = weekStart ? weekStart.slice(0, 10) : '';
  const currentWeekSnapshots = currentWeekKey
    ? snapshots.filter(s => String(s.week_start || '').slice(0, 10) === currentWeekKey)
    : [];
  const olderPendingSnapshots = snapshots.filter(
    s => s.prize_status === 'pending' && String(s.week_start || '').slice(0, 10) !== currentWeekKey
  );
  const olderPendingTotal = olderPendingSnapshots.reduce((s, r) => s + Number(r.prize_amount || 0), 0);

  const pendingSnapshots = currentWeekSnapshots.filter(s => s.prize_status === 'pending');
  const liveProjectedWinners = standings.slice(0, 3).map((row, idx) => ({
    id: `live-${row.id}`,
    rank: idx + 1,
    username: row.username,
    prize_amount: TIER_PRIZES[idx] || 0,
  }));
  const modalPayoutRows = pendingSnapshots.length > 0 ? pendingSnapshots : liveProjectedWinners;
  const pendingTotal = currentWeekSnapshots.length > 0
    ? pendingSnapshots.reduce((s, r) => s + Number(r.prize_amount || 0), 0)
    : liveProjectedWinners.reduce((s, r) => s + r.prize_amount, 0);
  const paidCount = currentWeekSnapshots.filter(s => s.prize_status === 'approved' || s.prize_status === 'paid').length;
  const cycleTotalCount = currentWeekSnapshots.length > 0 ? currentWeekSnapshots.length : liveProjectedWinners.length;

  // Last week winners (from snapshots)
  const lastWeekWinners = snapshots
    .filter(s => s.prize_status === 'approved' || s.prize_status === 'paid')
    .sort((a, b) => a.rank - b.rank)
    .slice(0, 5);

  const createSnapshot = async () => {
    try {
      const res = await fetch(`${API_URL}/admin/leaderboard/snapshot`, {
        method: 'POST', headers,
        body: JSON.stringify({ autoApprove }),
      });
      const data = await res.json();
      if (data.ok) {
        showAlert('Success', data.message || 'Snapshot created');
        setConfirm(false);
        fetchAll();
      } else {
        showAlert('Error', data.error || 'Failed');
      }
    } catch (e) {
      showAlert('Error', 'Network error');
    }
  };

  const updateSetting = async (key: string, value: boolean) => {
    try {
      const res = await fetch(`${API_URL}/admin/settings`, {
        method: 'PATCH', headers,
        body: JSON.stringify({ [key]: value }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.ok === false) {
        setAutoApprove(!value);
        showAlert('Error', data.error || 'Failed to update prize award mode');
      } else {
        showAlert('Saved', `Prize award mode switched to ${value ? 'Automatic' : 'Manual approval'}.`);
      }
    } catch {
      setAutoApprove(!value);
      showAlert('Error', 'Network error updating prize award mode');
    }
  };

  /* ═══════════════════════════════════════════════════════════════ */
  return (
    <View style={{ flex: 1, backgroundColor: C.background }}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: isMobile ? 14 : 24, gap: 16 }} showsVerticalScrollIndicator={false}>
        {loading ? (
          <ActivityIndicator color={C.primary} size="large" style={{ marginTop: 80 }} />
        ) : (
          <>
            {/* ── Hero Banner: matches User Leaderboard Golden Pill Countdown ── */}
            <LeaderboardHeroCountdown
              to={weekEndMs}
              weekStart={weekStart}
              weekEnd={weekEnd}
              totalParticipants={total}
            />

            {/* ── Top row: Cycle summary KPIs + Prize award mode ── */}
            <View style={!isMobile ? { flexDirection: 'row', gap: 16 } : { gap: 16 }}>
              {/* Cycle summary */}
              <View style={!isMobile ? { flex: 1.1 } : undefined}>
                <AdminPanel
                  title="Weekly payout overview"
                  kicker={`Cycle ${fmtDay(weekStart)} - ${fmtDay(weekEnd)}`}
                  right={<AdminPill tone="gold">Live cycle</AdminPill>}
                >
                  <View style={{ flexDirection: isMobile ? 'column' : 'row', gap: 10 }}>
                    <View style={{
                      flex: 1, borderRadius: 14, backgroundColor: C.surfaceContainerLow,
                      borderWidth: 1, borderColor: 'rgba(245, 182, 66, 0.35)', padding: 14,
                    }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Ionicons name="wallet-outline" size={14} color={isDark ? '#F5B642' : '#B45309'} />
                        <Text style={{ fontSize: 11, fontWeight: '700', color: C.onSurfaceVariant }}>Prize pool</Text>
                      </View>
                      <Text style={{ fontSize: 17, fontWeight: '800', color: isDark ? '#F5B642' : '#B45309', marginTop: 6 }}>
                        {fmtETB(pendingTotal)}
                      </Text>
                      {olderPendingSnapshots.length > 0 && (
                        <Text style={{ fontSize: 9.5, color: C.onSurfaceVariant, marginTop: 3 }}>
                          {olderPendingSnapshots.length} older unpaid ({fmtETB(olderPendingTotal)})
                        </Text>
                      )}
                    </View>
                    <View style={{
                      flex: 1, borderRadius: 14, backgroundColor: C.surfaceContainerLow,
                      borderWidth: 1, borderColor: C.border, padding: 14,
                    }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Ionicons name="ribbon-outline" size={14} color={isDark ? '#F5B642' : '#B45309'} />
                        <Text style={{ fontSize: 11, fontWeight: '700', color: C.onSurfaceVariant }}>Current leader</Text>
                      </View>
                      <Text style={{ fontSize: 15, fontWeight: '800', color: C.onSurface, marginTop: 6 }} numberOfLines={1}>
                        {leader?.username || '--'}
                      </Text>
                    </View>
                    <View style={{
                      flex: 1, borderRadius: 14, backgroundColor: C.surfaceContainerLow,
                      borderWidth: 1, borderColor: C.border, padding: 14,
                    }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Ionicons name="checkmark-done-outline" size={14} color={C.success} />
                        <Text style={{ fontSize: 11, fontWeight: '700', color: C.onSurfaceVariant }}>Paid</Text>
                      </View>
                      <Text style={{ fontSize: 17, fontWeight: '800', color: C.onSurface, marginTop: 6 }}>
                        {`${paidCount}/${cycleTotalCount}`}
                      </Text>
                      <Text style={{ fontSize: 9.5, color: C.onSurfaceVariant, marginTop: 3 }}>
                        {currentWeekSnapshots.length > 0 ? 'Current snapshot' : 'Live cycle'}
                      </Text>
                    </View>
                  </View>
                </AdminPanel>
              </View>

              {/* Prize award mode */}
              <View style={!isMobile ? { flex: 1 } : undefined}>
                <AdminPanel title="Prize award mode" kicker="How winners are paid when the countdown reaches zero">
                  <View style={{ flexDirection: isMobile ? 'column' : 'row', gap: 8 }}>
                    {(['auto', 'manual'] as const).map(m => {
                      const active = autoApprove === (m === 'auto');
                      return (
                        <TouchableOpacity
                          key={m}
                          onPress={() => {
                            const val = m === 'auto';
                            setAutoApprove(val);
                            updateSetting('leaderboard_auto_approve', val);
                          }}
                          style={{
                            flex: 1, borderRadius: 14, borderWidth: 1, padding: 14,
                            borderColor: active ? 'rgba(245, 182, 66, 0.55)' : C.border,
                            backgroundColor: active ? 'rgba(245, 182, 66, 0.10)' : C.surface,
                          }}
                        >
                          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                            <Text style={{ fontSize: 12, fontWeight: '800', color: active ? (isDark ? '#F5B642' : '#B45309') : C.onSurface }}>
                              {m === 'auto' ? 'Automatic' : 'Manual approval'}
                            </Text>
                            {active && <Ionicons name="checkmark-circle" size={15} color={isDark ? '#F5B642' : '#B45309'} />}
                          </View>
                          <Text style={{ fontSize: 10, color: C.onSurfaceVariant, marginTop: 4, lineHeight: 15 }}>
                            {m === 'auto'
                              ? 'Prizes credit to withdrawable wallets the moment the week closes.'
                              : 'Week closes, then an admin reviews and confirms each payout.'}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  <View style={{ marginTop: 14 }}>
                    <AdminButton
                      tone="brand"
                      icon="trophy-outline"
                      onPress={() => setConfirm(true)}
                      disabled={pendingTotal === 0}
                    >
                      {pendingTotal ? `Review and pay ${fmtETB(pendingTotal)}` : 'All prizes paid'}
                    </AdminButton>
                  </View>
                </AdminPanel>
              </View>
            </View>

            {/* ── Bottom row: standings table + last week ── */}
            <View style={!isNarrowSplit ? { flexDirection: 'row', gap: 16, alignItems: 'flex-start' } : { gap: 16 }}>
              {/* Live standings */}
              <View style={!isNarrowSplit ? { flex: 1, minWidth: 0 } : { width: '100%' }}>
                <AdminPanel
                  title="Live weekly standings"
                  kicker="Ranked by wins · prizes are credited to the withdrawable wallet"
                  noPadBody
                  right={<AdminPill tone="gold">Week live</AdminPill>}
                >
                  {isMobile ? (
                    <View style={{ paddingHorizontal: 14, paddingBottom: 12, gap: 8 }}>
                      {standings.map((row, idx) => {
                        const globalIdx = (page - 1) * LIMIT + idx;
                        const snap = currentWeekSnapshots.find(s => s.user_id === row.id);
                        const liveTierPrize = globalIdx < 3 ? TIER_PRIZES[globalIdx] : 0;
                        const displayPrize = snap ? Number(snap.prize_amount || 0) : liveTierPrize;
                        const status = snap?.prize_status || (liveTierPrize > 0 ? 'LIVE' : '—');
                        const medal = globalIdx < 3 ? medalColors[globalIdx] : null;
                        return (
                          <View
                            key={row.id}
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 10,
                              padding: 12,
                              borderRadius: 12,
                              borderWidth: 1,
                              borderColor: medal ? medal.border + '55' : C.border,
                              backgroundColor: C.surfaceContainerLow,
                            }}
                          >
                            <View style={{
                              width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
                              backgroundColor: medal ? medal.bg : C.surface,
                              borderWidth: 1, borderColor: medal ? medal.border : C.border,
                            }}>
                              {globalIdx === 0 ? (
                                <Ionicons name="trophy" size={13} color={medal!.fg} />
                              ) : (
                                <Text style={{ fontSize: 11, fontWeight: '800', color: medal ? medal.fg : C.onSurfaceVariant }}>
                                  {globalIdx + 1}
                                </Text>
                              )}
                            </View>
                            <Avatar name={row.username} size={28} />
                            <View style={{ flex: 1, minWidth: 0 }}>
                              <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: '800', color: C.onSurface }}>{row.username}</Text>
                              <Text style={{ fontSize: 11, color: C.onSurfaceVariant }}>{fmtInt(row.wins)} wins</Text>
                            </View>
                            <View style={{ alignItems: 'flex-end', gap: 3 }}>
                              <Text style={{ fontSize: 12, fontWeight: '800', color: displayPrize > 0 ? (isDark ? '#F5B642' : '#B45309') : C.onSurfaceVariant }}>
                                {displayPrize > 0 ? fmtETB(displayPrize) : '--'}
                              </Text>
                              <AdminPill tone={status.toLowerCase().includes('paid') || status.toLowerCase().includes('approved') ? 'positive' : 'gold'}>
                                {status.toUpperCase()}
                              </AdminPill>
                            </View>
                          </View>
                        );
                      })}
                      {standings.length === 0 && (
                        <Text style={{ textAlign: 'center', color: C.onSurfaceVariant, paddingVertical: 32, fontSize: 12 }}>
                          No standings available this week.
                        </Text>
                      )}
                    </View>
                  ) : (
                    <>
                      {/* Table header */}
                      <View style={{
                        flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 10,
                        backgroundColor: C.surfaceContainerHighest,
                        borderBottomWidth: 1, borderBottomColor: C.border,
                      }}>
                        {['Rank', 'Player', 'Total wins', 'Prize', 'Status'].map((h, i) => (
                          <Text
                            key={h}
                            style={{
                              flex: i === 1 ? 2 : 1,
                              fontSize: 10, fontWeight: '700', color: C.onSurfaceVariant,
                              textTransform: 'uppercase', letterSpacing: 1,
                              textAlign: i >= 2 ? 'right' : 'left',
                            }}
                          >
                            {h}
                          </Text>
                        ))}
                      </View>
                      {/* Rows */}
                      {standings.map((row, idx) => {
                        const globalIdx = (page - 1) * LIMIT + idx;
                        const snap = currentWeekSnapshots.find(s => s.user_id === row.id);
                        const liveTierPrize = globalIdx < 3 ? TIER_PRIZES[globalIdx] : 0;
                        const displayPrize = snap ? Number(snap.prize_amount || 0) : liveTierPrize;
                        const status = snap?.prize_status || (liveTierPrize > 0 ? 'LIVE' : '—');
                        const medal = globalIdx < 3 ? medalColors[globalIdx] : null;
                        return (
                          <View
                            key={row.id}
                            style={{
                              flexDirection: 'row', alignItems: 'center',
                              paddingHorizontal: 16, paddingVertical: 12,
                              borderBottomWidth: 1, borderBottomColor: C.border,
                              backgroundColor: globalIdx === 0 ? 'rgba(245, 182, 66, 0.04)' : 'transparent',
                            }}
                          >
                            <View style={{ flex: 1 }}>
                              <View style={{
                                width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center',
                                backgroundColor: medal ? medal.bg : C.surfaceContainerLow,
                                borderWidth: 1,
                                borderColor: medal ? medal.border : C.border,
                              }}>
                                {globalIdx === 0 ? (
                                  <Ionicons name="trophy" size={14} color={medal!.fg} />
                                ) : (
                                  <Text style={{
                                    fontSize: 11, fontWeight: '800',
                                    color: medal ? medal.fg : C.onSurfaceVariant,
                                    fontFamily: Platform.OS === 'web' ? 'monospace' : 'Courier',
                                  }}>
                                    {globalIdx + 1}
                                  </Text>
                                )}
                              </View>
                            </View>
                            <View style={{ flex: 2, flexDirection: 'row', alignItems: 'center', gap: 10, paddingRight: 8 }}>
                              <Avatar name={row.username} size={28} />
                              <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: '800', color: C.onSurface, flex: 1 }}>
                                {row.username}
                              </Text>
                            </View>
                            <Text style={{ flex: 1, fontSize: 12, fontWeight: '700', color: C.onSurface, textAlign: 'right' }}>
                              {fmtInt(row.wins)}
                            </Text>
                            <Text style={{ flex: 1, fontSize: 12, fontWeight: '800', color: displayPrize > 0 ? (isDark ? '#F5B642' : '#B45309') : C.onSurfaceVariant, textAlign: 'right' }}>
                              {displayPrize > 0 ? fmtETB(displayPrize) : '--'}
                            </Text>
                            <View style={{ flex: 1, alignItems: 'flex-end' }}>
                              <AdminPill tone={status.toLowerCase().includes('paid') || status.toLowerCase().includes('approved') ? 'positive' : 'gold'}>
                                {status.toUpperCase()}
                              </AdminPill>
                            </View>
                          </View>
                        );
                      })}
                      {standings.length === 0 && (
                        <Text style={{ textAlign: 'center', color: C.onSurfaceVariant, paddingVertical: 40, fontSize: 12 }}>
                          No standings available this week.
                        </Text>
                      )}
                    </>
                  )}
                  {totalPages > 1 && (
                    <View style={{ paddingVertical: 12, paddingHorizontal: 16 }}>
                      <AdminPager page={page} pages={totalPages} count={total} size={LIMIT} label="standings" onPage={setPage} />
                    </View>
                  )}
                </AdminPanel>
              </View>

              {/* Last week winners */}
              <View style={!isNarrowSplit ? { width: 360 } : { width: '100%' }}>
                <AdminPanel
                  title="Last week's winners"
                  kicker={lastWeekWinners.length > 0 ? `${fmtDay(lastWeekWinners[0]?.week_start || '')} - ${fmtDay(lastWeekWinners[0]?.week_end || '')}` : 'No past snapshot'}
                >
                  {lastWeekWinners.length === 0 ? (
                    <Text style={{ color: C.onSurfaceVariant, fontSize: 12, textAlign: 'center', paddingVertical: 20 }}>
                      No past winners yet.
                    </Text>
                  ) : (
                    <View style={{ gap: 8 }}>
                      {lastWeekWinners.map((row, i) => {
                        const medal = i < 3 ? medalColors[i] : null;
                        return (
                          <View
                            key={row.id || `${i}`}
                            style={{
                              flexDirection: 'row', alignItems: 'center', gap: 10,
                              borderRadius: 14, borderWidth: 1,
                              borderColor: medal ? medal.border + '55' : C.border,
                              backgroundColor: i === 0 ? 'rgba(245, 182, 66, 0.06)' : C.surfaceContainerLow,
                              padding: 12,
                            }}
                          >
                            <View style={{
                              width: 30, height: 30, borderRadius: 15,
                              alignItems: 'center', justifyContent: 'center',
                              backgroundColor: medal ? medal.bg : C.surfaceContainerLow,
                              borderWidth: 1, borderColor: medal ? medal.border : C.border,
                            }}>
                              {i === 0 ? (
                                <Ionicons name="trophy" size={14} color={medal!.fg} />
                              ) : (
                                <Text style={{
                                  fontSize: 11, fontWeight: '800',
                                  color: medal ? medal.fg : C.onSurfaceVariant,
                                  fontFamily: Platform.OS === 'web' ? 'monospace' : 'Courier',
                                }}>
                                  {i + 1}
                                </Text>
                              )}
                            </View>
                            <Avatar name={row.username} size={30} />
                            <View style={{ flex: 1 }}>
                              <Text numberOfLines={1} style={{ fontSize: 12.5, fontWeight: '800', color: C.onSurface }}>{row.username}</Text>
                              <Text style={{ fontSize: 10.5, color: C.onSurfaceVariant }}>{fmtInt(row.wins)} wins</Text>
                            </View>
                            <View style={{ alignItems: 'flex-end', gap: 3 }}>
                              <Text style={{ fontSize: 12, fontWeight: '800', color: isDark ? '#F5B642' : '#B45309' }}>{fmtETB(row.prize_amount)}</Text>
                              <AdminPill tone="positive">PAID</AdminPill>
                            </View>
                          </View>
                        );
                      })}
                      <Text style={{ fontSize: 10.5, color: C.onSurfaceVariant, marginTop: 4 }}>
                        {`Total paid ${fmtETB(lastWeekWinners.reduce((s, r) => s + Number(r.prize_amount || 0), 0))}`}
                      </Text>
                    </View>
                  )}
                </AdminPanel>
              </View>
            </View>
          </>
        )}
        <View style={{ height: 40 }} />
      </ScrollView>

      {/* ── Confirm payout modal ── */}
      <Modal visible={confirm} transparent animationType="fade" onRequestClose={() => setConfirm(false)}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.5)', padding: 20 }}>
          <View style={{ width: 460, maxWidth: '100%' as any, borderRadius: 16, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, padding: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ fontSize: 17, fontWeight: '800', color: C.onSurface }}>Confirm weekly prize payout</Text>
                <Text style={{ fontSize: 11, color: C.onSurfaceVariant, marginTop: 4 }}>
                  These amounts will be credited to each winner's withdrawable balance and written to the ledger.
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setConfirm(false)}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Close payout modal"
                style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}
              >
                <Ionicons name="close" size={20} color={C.onSurfaceVariant} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 260, marginTop: 16, borderWidth: 1, borderColor: C.border, borderRadius: 12 }}>
              {modalPayoutRows.map((r, i) => (
                <View key={r.id} style={{
                  flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
                  paddingHorizontal: 12, paddingVertical: 8,
                  borderBottomWidth: i < modalPayoutRows.length - 1 ? 1 : 0, borderBottomColor: C.border,
                }}>
                  <Text style={{ fontSize: 11, color: C.onSurfaceVariant }}>
                    <Text style={{ fontFamily: Platform.OS === 'web' ? 'monospace' : 'Courier', color: C.onSurfaceVariant }}>#{r.rank} </Text>
                    {r.username}
                  </Text>
                  <Text style={{ fontSize: 11, fontWeight: '800', color: C.primary }}>{fmtETB(r.prize_amount)}</Text>
                </View>
              ))}
            </ScrollView>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}>
              <Text style={{ fontSize: 12, color: C.onSurfaceVariant }}>Total</Text>
              <Text style={{ fontSize: 12, fontWeight: '800', color: C.onSurface }}>{fmtETB(pendingTotal)}</Text>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 20 }}>
              <AdminButton tone="ghost" onPress={() => setConfirm(false)}>Cancel</AdminButton>
              <AdminButton tone="brand" icon="trophy-outline" onPress={createSnapshot}>Confirm and pay</AdminButton>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
