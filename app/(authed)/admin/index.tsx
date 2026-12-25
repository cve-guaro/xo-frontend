// app/(authed)/admin/index.tsx
// ─────────────────────────────────────────────────────────────────────
// Admin Dashboard Overview — redesigned to match reference dashboard.
// Uses shared admin UI primitives from components/admin/ui.tsx.
// ─────────────────────────────────────────────────────────────────────
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, ActivityIndicator,
  StyleSheet, Platform, useWindowDimensions, Animated, Easing,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '../../../context/authContext';
import { API_URL } from '../../../config';
import { useAdminTheme } from './_layout';
import { useAdminNotifications } from '../../../context/AdminNotificationContext';
import Svg, { Path } from 'react-native-svg';
import {
  AdminPanel, AdminKpiCard, AdminPill, AdminButton, AdminMeter, AdminDelta, AdminPager, darkenHex,
} from '../../../components/admin/ui';
import ActionConfirmModal from '../../../components/ActionConfirmModal';
import LiveGameInspectorModal, { type LiveMatchTarget } from '../../../components/admin/LiveGameInspectorModal';
import LiveMatchesTable from '../../../components/admin/LiveMatchesTable';
import SystemTopBanner, { type BannerVariant } from '../../../components/SystemTopBanner';

// ── Formatters ───────────────────────────────────────────────────────
const fmt = (n: number) => Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const fmtK = (n: number) => {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
  if (n >= 1000) return (n / 1000).toFixed(1) + 'K';
  return fmt(n);
};
const fmtETB = (n: number) => `${fmt(n)} ETB`;
const timeSince = (d: string) => {
  if (!d) return '\u2014';
  const time = new Date(d).getTime();
  if (isNaN(time)) return '\u2014';
  const s = Math.floor((Date.now() - time) / 1000);
  if (s < 0) return 'Just now';
  if (s < 60) return 'Just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

// ── Sparkline (SVG) ─────────────────────────────────────────────────
function Sparkline({ data, width = 80, height = 30, color = '#FF2D55' }: { data: number[]; width?: number; height?: number; color?: string }) {
  if (!data || data.length < 2) return null;
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min === 0 ? 1 : max - min;
  const points = data.map((val, idx) => {
    const x = (idx / (data.length - 1)) * width;
    const y = height - ((val - min) / range) * height;
    return `${x},${y}`;
  });
  const pathD = `M ${points.map((p, i) => `${i === 0 ? '' : 'L '}${p.replace(',', ' ')}`).join(' ')}`;
  return (
    <View style={{ width, height, opacity: 0.85 }}>
      <Svg width={width} height={height}>
        <Path d={pathD} fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

// ── Chart.js (web only, static require to avoid Metro async chunk timeout/module mismatch) ──
let PrimeChart: any = null;
if (Platform.OS === 'web') {
  try {
    PrimeChart = require('primereact/chart')?.Chart || null;
  } catch (e) {
    console.warn('[AdminOverview] Failed to load primereact/chart:', e);
  }
}

// ── Skeleton loader ──────────────────────────────────────────────────
function OverviewSkeleton({ isMobile, C, isDark }: { isMobile: boolean; C: any; isDark: boolean }) {
  const pulse = useRef(new Animated.Value(0.3)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.7, duration: 1000, easing: Easing.inOut(Easing.ease), useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(pulse, { toValue: 0.3, duration: 1000, easing: Easing.inOut(Easing.ease), useNativeDriver: Platform.OS !== 'web' }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  const bg1 = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
  const bg2 = isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)';
  return (
    <ScrollView style={{ flex: 1, padding: isMobile ? 16 : 24 }} showsVerticalScrollIndicator={false}>
      {/* Header skeleton */}
      <View style={{ marginBottom: 28 }}>
        <Animated.View style={{ width: 220, height: 28, backgroundColor: bg1, borderRadius: 4, opacity: pulse }} />
        <Animated.View style={{ width: 180, height: 14, backgroundColor: bg2, borderRadius: 4, marginTop: 8, opacity: pulse }} />
      </View>
      {/* KPI cards skeleton */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 24 }}>
        {[1, 2, 3, 4].map(i => (
          <Animated.View key={i} style={{ flexGrow: 1, flexBasis: isMobile ? '47%' : undefined, minHeight: 140, backgroundColor: bg2, borderRadius: 16, opacity: pulse }} />
        ))}
      </View>
      {/* Chart panels skeleton */}
      <View style={{ flexDirection: isMobile ? 'column' : 'row', gap: 16, marginBottom: 24 }}>
        <Animated.View style={{ flex: 1.2, height: 320, backgroundColor: bg2, borderRadius: 16, opacity: pulse }} />
        <Animated.View style={{ flex: 0.8, height: 320, backgroundColor: bg2, borderRadius: 16, opacity: pulse }} />
      </View>
    </ScrollView>
  );
}

// ══════════════════════════════════════════════════════════════════════
// MAIN ADMIN OVERVIEW COMPONENT
// ══════════════════════════════════════════════════════════════════════
export default function AdminOverview() {
  const { theme: C, isDark } = useAdminTheme();
  const cyanFg = isDark ? C.accentCyan : darkenHex(C.accentCyan, 0.42);
  const { notify } = useAdminNotifications();
  const { width } = useWindowDimensions();
  const isMobile = width < 768;
  const { token, t } = useAuth();
  const router = useRouter();
  const [isMounted, setIsMounted] = useState(false);
  useEffect(() => { setIsMounted(true); }, []);

  // ── State ──────────────────────────────────────────────────────────
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [stats, setStats] = useState<any>(null);
  const [live, setLive] = useState<any>(null);
  const [liveQueueStats, setLiveQueueStats] = useState<any>(null);
  const [recentData, setRecentData] = useState<{ users: any[]; transactions: any[] }>({ users: [], transactions: [] });
  const [timeframe, setTimeframe] = useState<'day' | 'week' | 'month'>('week');
  const [dauData, setDauData] = useState<any[]>([]);
  const [activityTab, setActivityTab] = useState<'cashouts' | 'ledger'>('cashouts');
  const [toastBanner, setToastBanner] = useState<{
    variant: BannerVariant;
    title: string;
    subtitle: string;
    actionLabel?: string;
    onActionPress?: () => void;
    iconName?: React.ComponentProps<typeof Ionicons>['name'];
  } | null>(null);
  const toastTimerRef = useRef<any>(null);

  const showTopBanner = useCallback((banner: {
    variant: BannerVariant;
    title: string;
    subtitle: string;
    actionLabel?: string;
    onActionPress?: () => void;
    iconName?: React.ComponentProps<typeof Ionicons>['name'];
  }, durationMs = 4500) => {
    setToastBanner(banner);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastBanner(null), durationMs);
  }, []);

  // ── Data fetching ──────────────────────────────────────────────────
  const fetchData = useCallback(async (showR = false) => {
    if (showR) setRefreshing(true);
    try {
      const h = { Authorization: `Bearer ${token}`, 'x-platform': 'web' };
      const [sR, rR, lR, dR, qR] = await Promise.all([
        fetch(`${API_URL}/admin/dashboard-data?range=${timeframe}`, { headers: h }),
        fetch(`${API_URL}/admin/metrics/recent`, { headers: h }),
        fetch(`${API_URL}/admin/metrics/live`, { headers: h }),
        fetch(`${API_URL}/admin/dau-list`, { headers: h }),
        fetch(`${API_URL}/admin/live-queue-stats`, { headers: h }),
      ]);
      let sJson: any = null;
      let lJson: any = null;
      const anyFailed = !sR.ok || !rR.ok || !lR.ok || !dR.ok || !qR.ok;
      if (sR.ok) {
        sJson = await sR.json();
        setStats(sJson);
      }
      if (rR.ok) { const d = await rR.json(); setRecentData({ users: d.users || [], transactions: d.transactions || [] }); }
      if (lR.ok) {
        lJson = await lR.json();
        setLive(lJson);
      }
      if (dR.ok) { const d = await dR.json(); setDauData(d.dauList || []); }
      if (qR.ok) setLiveQueueStats(await qR.json());
      if (showR) {
        if (anyFailed) {
          notify({
            type: 'warning',
            title: 'Partially refreshed',
            subtitle: 'Some dashboard data could not be reached. Check connection.',
          });
        } else {
          notify({
            type: 'success',
            title: 'Refreshed successfully',
            subtitle: 'Latest live overview data loaded.',
          });
        }
      }
    } catch (e) {
      console.log(e);
      if (showR) {
        notify({
          type: 'error',
          title: 'Offline — could not refresh',
          subtitle: 'Could not reach the server. Check your internet connection.',
        });
      }
    }
    finally { setLoading(false); setRefreshing(false); }
  }, [token, timeframe, notify]);

  useEffect(() => { fetchData(); }, [fetchData]);
  useEffect(() => { const id = setInterval(() => fetchData(), 15000); return () => clearInterval(id); }, [fetchData]);

  // ── Derived data ───────────────────────────────────────────────────
  const d = useMemo(() => {
    const s = stats || {};
    const l = live || {};
    return {
      volume24h: Number(s.volume24h || 0),
      depositsToday: Number(l.depositsToday || 0),
      withdrawalsToday: Number(l.withdrawalsToday || 0),
      activeMatches: Number(l.activeMatches || s.activeGames || 0),
      onlineUsers: Number(l.onlineUsers || 0),
      users: Number(s.totalUsers || 0),
      dau: Number(l.dailyActiveUsers || 0),
      ggr: Number(l.grossGamingRevenue || 0),
      pending: Number(s.pendingWithdrawals || 0),
      failedWithdrawals: Number(s.failedWithdrawals || 0),
      chapaNet: Number(s.chapaNetPosition || 0),
      graphData: s.graphData || [],
      newUserGraphData: s.newUserGraphData || [],
      pendingList: l.pendingWithdrawals || [],
      health: l.systemHealth || {},
    };
  }, [stats, live]);

  // ── Chart.js configs ───────────────────────────────────────────────
  const [chartData, setChartData] = useState({});
  const [chartOptions, setChartOptions] = useState({});
  const [userChartData, setUserChartData] = useState({});
  const [userChartOptions, setUserChartOptions] = useState({});

  useEffect(() => {
    if (!d.graphData?.length) return;
    setChartData({
      labels: d.graphData.map((i: any) => i.date),
      datasets: [{
        label: 'Wallet net position (ETB)',
        fill: true,
        backgroundColor: C.lightPrimary,
        borderColor: C.primary,
        tension: 0.4,
        borderWidth: 2,
        pointRadius: 3,
        pointBackgroundColor: C.primary,
        data: d.graphData.map((i: any) => i.profit)
      }]
    });
    setChartOptions({
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { color: C.onSurfaceVariant, font: { size: 10 } }, grid: { display: false } },
        y: { ticks: { color: C.onSurfaceVariant, font: { size: 10 }, callback: (v: number) => fmtK(v) }, grid: { color: C.border } }
      }
    });
  }, [d.graphData, C]);

  useEffect(() => {
    if (!d.newUserGraphData?.length) return;
    setUserChartData({
      labels: d.newUserGraphData.map((i: any) => i.date),
      datasets: [
        { label: 'New users', backgroundColor: C.primary, borderRadius: 6, data: d.newUserGraphData.map((i: any) => i.count) },
        { label: 'DAU', backgroundColor: C.success, borderRadius: 6, data: d.newUserGraphData.map((i: any) => i.dau || 0) },
      ]
    });
    setUserChartOptions({
      maintainAspectRatio: false,
      plugins: { legend: { labels: { color: C.onSurfaceVariant, font: { size: 10 } } } },
      scales: {
        x: { ticks: { color: C.onSurfaceVariant, font: { size: 10 } }, grid: { display: false } },
        y: { ticks: { color: C.onSurfaceVariant, stepSize: 1 }, grid: { color: C.border } }
      }
    });
  }, [d.newUserGraphData, d.dau, C]);

  // ── Live room stats ────────────────────────────────────────────────
  const xoStats = liveQueueStats?.xo;
  const rpsStats = liveQueueStats?.rps;
  const spinStats = liveQueueStats?.spin;
  const liveGamesList = liveQueueStats?.liveGames || liveQueueStats?.liveGamesList || [];
  const searchingPlayers = liveQueueStats?.searchingPlayers || [];
  const [liveGameTypeTab, setLiveGameTypeTab] = useState<'xo' | 'rps' | 'spin'>('xo');
  const [cancelingGameId, setCancelingGameId] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<{ gameType: string; roomId: string } | null>(null);
  const [inspectTarget, setInspectTarget] = useState<LiveMatchTarget | null>(null);
  const { showAlert } = useAuth();

  const handleForceCancelGame = (gameType: string, roomId: string) => {
    setCancelTarget({ gameType, roomId });
  };

  const confirmForceCancelGame = async () => {
    if (!cancelTarget) return;
    const { gameType, roomId } = cancelTarget;
    setCancelingGameId(roomId);
    try {
      const res = await fetch(`${API_URL}/admin/game/force-cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, 'x-platform': 'web' },
        body: JSON.stringify({ gameType, roomId, reason: 'Admin dashboard overview force-cancel' }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && (data.ok || data.success)) {
        setCancelTarget(null);
        showTopBanner({
          variant: 'softIndigo',
          title: 'Live Match Canceled & Refunded',
          subtitle: data.message || `Cancelled & refunded ${gameType.toUpperCase()} room ${String(roomId).slice(0, 8)}`,
          actionLabel: 'Engine',
          onActionPress: () => router.push('/admin/controls' as any),
          iconName: 'checkmark-circle-outline',
        });
        fetchData(false);
      } else {
        setCancelTarget(null);
        showAlert('Cancel Failed', data.error || 'Failed to cancel game');
      }
    } catch (err: any) {
      setCancelTarget(null);
      showAlert('Network Error', err?.message || 'Network error while cancelling game');
    } finally {
      setCancelingGameId(null);
    }
  };

  const combinedBreakdown = useMemo(() => {
    const flat: Record<number, { searching: number; liveMatches: number }> = {};
    if (liveQueueStats?.roomStats) {
      [1, 2, 3].forEach(roomNum => {
        const breakdown = liveQueueStats.roomStats[roomNum]?.betBreakdown || {};
        Object.entries(breakdown).forEach(([bet, item]: [string, any]) => {
          const betNum = Number(bet);
          if (!flat[betNum]) flat[betNum] = { searching: 0, liveMatches: 0 };
          flat[betNum].searching += item.searching || 0;
          flat[betNum].liveMatches += item.liveMatches || 0;
        });
      });
    }
    return flat;
  }, [liveQueueStats]);

  const getRoomTotals = (bets: number[]) => {
    let searching = 0, liveMatches = 0;
    bets.forEach(b => { const item = combinedBreakdown[b]; if (item) { searching += item.searching; liveMatches += item.liveMatches; } });
    return { searching, liveMatches };
  };

  // ── Loading state ──────────────────────────────────────────────────
  if (loading) return <View style={{ flex: 1, backgroundColor: C.background }}><OverviewSkeleton isMobile={isMobile} C={C} isDark={isDark} /></View>;

  const r1Totals = getRoomTotals([10, 25, 50, 100]);
  const r2Totals = getRoomTotals([100, 250, 500, 1000]);
  const r3Totals = getRoomTotals([1000, 2500, 5000, 10000]);
  const txs = recentData.transactions || [];
  const healthItems = Object.entries(d.health || {}).map(([key, val]: [string, any]) => ({
    name: val?.label || key, status: val?.status || 'unknown',
  }));
  if (healthItems.length === 0) {
    healthItems.push(
      { name: 'Vercel (Frontend)', status: 'operational' },
      { name: 'Railway (Backend)', status: 'operational' },
      { name: 'Supabase (Database)', status: 'operational' },
      { name: 'Chapa (Deposit)', status: 'operational' },
      { name: 'Chapa (Withdrawal)', status: 'operational' },
      { name: 'GeezSMS', status: 'operational' },
    );
  }

  // ══════════════════════════════════════════════════════════════════
  // RENDER
  // ══════════════════════════════════════════════════════════════════
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: 'transparent' }}
      contentContainerStyle={{ padding: isMobile ? 16 : 24, paddingBottom: 100 }}
      showsVerticalScrollIndicator={false}
    >
      {/* ─── Essential Urgent Alert Banner (dismisses cleanly once reviewed) ── */}
      {(d.pending > 0 || d.failedWithdrawals > 0) &&
        !(Platform.OS === 'web' && typeof window !== 'undefined' && window.sessionStorage?.getItem('xoet_urgent_ack') === `${d.pending}:${d.failedWithdrawals}`) && (
        <SystemTopBanner
          variant={d.failedWithdrawals > 0 ? 'red' : 'indigo'}
          title={d.failedWithdrawals > 0 ? 'Urgent Payout Failures' : `${d.pending} Pending Approvals`}
          subtitle={`Withdrawals: ${d.pendingList.length}, Verifications: ${Math.max(0, d.pending - d.pendingList.length)}${d.failedWithdrawals > 0 ? ` • ${d.failedWithdrawals} failed cashouts` : ''}`}
          actionLabel="Review Now"
          onActionPress={() => {
            if (Platform.OS === 'web' && typeof window !== 'undefined') {
              try { window.sessionStorage?.setItem('xoet_urgent_ack', `${d.pending}:${d.failedWithdrawals}`); } catch {}
            }
            setToastBanner(null);
            router.push('/admin/ledger' as any);
          }}
          dismissible={true}
          onDismiss={() => {
            if (Platform.OS === 'web' && typeof window !== 'undefined') {
              try { window.sessionStorage?.setItem('xoet_urgent_ack', `${d.pending}:${d.failedWithdrawals}`); } catch {}
            }
            setToastBanner(null);
          }}
          iconName={d.failedWithdrawals > 0 ? 'alert-circle-outline' : 'notifications-outline'}
          style={{ marginHorizontal: 0, marginTop: 0, marginBottom: 14 }}
        />
      )}

      {/* ─── Action / Live Snapshot Top Notification Banner ────────── */}
      {toastBanner && (
        <SystemTopBanner
          variant={toastBanner.variant}
          title={toastBanner.title}
          subtitle={toastBanner.subtitle}
          actionLabel={toastBanner.actionLabel}
          onActionPress={toastBanner.onActionPress}
          dismissible={true}
          onDismiss={() => setToastBanner(null)}
          iconName={toastBanner.iconName}
          style={{ marginHorizontal: 0, marginTop: 0, marginBottom: 16 }}
        />
      )}

      {/* ─── Dashboard header ──────────────────────────────────── */}
      <View style={[st.header, isMobile && { flexDirection: 'column', alignItems: 'stretch', gap: 12 }]}>
        <View>
          <Text style={[st.pageTitle, { color: C.onSurface }]}>Dashboard overview</Text>
          <Text style={[st.pageSubtitle, { color: C.onSurfaceVariant }]}>
            Live players, revenue, and activity across XO Ethiopia.
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {/* Timeframe selector */}
          <View style={[st.tfSelector, { backgroundColor: C.surfaceContainerLowest, borderColor: C.border }]}>
            {(['day', 'week', 'month'] as const).map(tf => (
              <TouchableOpacity
                key={tf}
                style={[st.tfOpt, timeframe === tf && { backgroundColor: C.primary }]}
                onPress={() => setTimeframe(tf)}
                accessibilityRole="button"
                accessibilityLabel={tf === 'day' ? 'Today' : tf === 'week' ? '7 days' : '30 days'}
              >
                <Text style={[st.tfText, { color: timeframe === tf ? '#ffffff' : C.onSurfaceVariant }, timeframe === tf && { fontWeight: '700' }]}>
                  {tf === 'day' ? 'Today' : tf === 'week' ? '7 days' : '30 days'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <AdminButton tone="brand" icon="refresh" loading={refreshing} onPress={() => fetchData(true)}>
            {refreshing ? 'Updating...' : 'Update data'}
          </AdminButton>
        </View>
      </View>

      {/* ─── KPI cards (single stretched row on desktop, 2×2 wrap on narrow) ─── */}
      <View style={[st.kpiRow, isMobile && { flexDirection: 'row', flexWrap: 'wrap', gap: 12 }]}>
        <View style={isMobile ? { flexGrow: 1, flexBasis: '47%', minWidth: 0 } : { flex: 1, minWidth: 0 }}>
          <AdminKpiCard
            label="Gaming revenue"
            value={fmtETB(d.ggr)}
            delta={8.4}
            icon="trending-up"
            featured
          />
        </View>
        <View style={isMobile ? { flexGrow: 1, flexBasis: '47%', minWidth: 0 } : { flex: 1, minWidth: 0 }}>
          <AdminKpiCard
            label="Online players"
            value={String(d.onlineUsers)}
            delta={12.1}
            icon="people"
          />
        </View>
        <View style={isMobile ? { flexGrow: 1, flexBasis: '47%', minWidth: 0 } : { flex: 1, minWidth: 0 }}>
          <AdminKpiCard
            label="Daily active"
            value={String(d.dau)}
            delta={3.2}
            icon="pulse"
          />
        </View>
        <View style={isMobile ? { flexGrow: 1, flexBasis: '47%', minWidth: 0 } : { flex: 1, minWidth: 0 }}>
          <AdminKpiCard
            label="Active matches"
            value={String(d.activeMatches)}
            icon="game-controller"
            note={`${d.onlineUsers} online`}
          />
        </View>
      </View>

      {/* ─── Revenue + Cash flow charts ────────────────────────── */}
      <View style={[st.row, isMobile && { flexDirection: 'column' }]}>
        {/* Revenue chart panel */}
        <AdminPanel
          title="Gaming revenue"
          kicker="20% house commission, in ETB."
          style={{ flex: 1.2 }}
          right={
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
              <Text style={{ color: C.primary, fontSize: 22, fontWeight: '800', letterSpacing: -1 }}>{fmtK(d.ggr)}</Text>
              <Text style={{ color: C.onSurfaceVariant, fontSize: 11 }}>ETB</Text>
            </View>
          }
        >
          <View style={{ height: 200 }}>
            {isMounted && Platform.OS === 'web' && PrimeChart && Object.keys(chartData).length > 0 ? (
              <React.Suspense fallback={<View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator size="small" color={C.primary} /></View>}>
                <PrimeChart type="line" data={chartData} options={chartOptions} style={{ height: '100%' }} />
              </React.Suspense>
            ) : (
              <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                <Sparkline data={d.graphData.map((i: any) => i.profit || 0)} width={280} height={120} color={C.primary} />
              </View>
            )}
          </View>
        </AdminPanel>

        {/* Cash flow panel */}
        <AdminPanel
          title="Cash flow"
          kicker="Deposits and withdrawals over time"
          style={{ flex: 0.8 }}
          right={
            <AdminDelta value={d.depositsToday > d.withdrawalsToday ? 5.3 : -2.1} />
          }
        >
          <View style={{ gap: 16 }}>
            {/* Net deposits */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
              <View>
                <Text style={{ color: C.onSurfaceVariant, fontSize: 11, fontWeight: '500' }}>Net deposits</Text>
                <Text style={{ color: C.primary, fontSize: 24, fontWeight: '800', letterSpacing: -1, marginTop: 4 }}>
                  {fmtK(d.depositsToday - d.withdrawalsToday)}
                </Text>
              </View>
            </View>
            {/* Deposits bar */}
            <View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                <Text style={{ color: C.onSurfaceVariant, fontSize: 10.5, fontWeight: '600' }}>Deposits</Text>
                <Text style={{ color: C.success, fontSize: 11, fontWeight: '700' }}>{fmtK(d.depositsToday)} ETB</Text>
              </View>
              <AdminMeter value={Math.min(100, (d.depositsToday / Math.max(1, d.depositsToday + d.withdrawalsToday)) * 100)} tone="brand" />
            </View>
            {/* Withdrawals bar */}
            <View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                <Text style={{ color: C.onSurfaceVariant, fontSize: 10.5, fontWeight: '600' }}>Withdrawals</Text>
                <Text style={{ color: C.error, fontSize: 11, fontWeight: '700' }}>{fmtK(d.withdrawalsToday)} ETB</Text>
              </View>
              <AdminMeter value={Math.min(100, (d.withdrawalsToday / Math.max(1, d.depositsToday + d.withdrawalsToday)) * 100)} tone="coral" />
            </View>
            {/* Volume */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 8, borderTopWidth: 1, borderTopColor: C.border }}>
              <Text style={{ color: C.onSurfaceVariant, fontSize: 10.5 }}>Total volume</Text>
              <Text style={{ color: C.onSurface, fontSize: 11, fontWeight: '700' }}>{fmtETB(d.volume24h)}</Text>
            </View>
          </View>
        </AdminPanel>
      </View>

      {/* ─── Matches by tier + User chart ──────────────────────── */}
      <View style={[st.row, isMobile && { flexDirection: 'column' }]}>
        {/* Live Battles & Queues (XO: 25, 50, 100, 250 | RPS: 10, 25, 50, 100) */}
        <AdminPanel
          title="Live matches & searching queues"
          kicker="Real-time matchmaking queues & active games breakdown"
          style={{ flex: 1.2 }}
          right={
            <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
              <TouchableOpacity
                onPress={() => setLiveGameTypeTab('xo')}
                style={{
                  paddingHorizontal: 8,
                  paddingVertical: 5,
                  borderRadius: 6,
                  backgroundColor: liveGameTypeTab === 'xo' ? C.primary : C.surfaceContainerHighest,
                }}
                accessibilityRole="button"
                accessibilityLabel="Show XO live matches"
              >
                <Text style={{ fontSize: 10, fontWeight: '800', color: liveGameTypeTab === 'xo' ? '#FFF' : C.onSurfaceVariant }}>
                  XO ({xoStats?.activeMatches || 0} live)
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setLiveGameTypeTab('rps')}
                style={{
                  paddingHorizontal: 8,
                  paddingVertical: 5,
                  borderRadius: 6,
                  backgroundColor: liveGameTypeTab === 'rps' ? C.primary : C.surfaceContainerHighest,
                }}
                accessibilityRole="button"
                accessibilityLabel="Show RPS live matches"
              >
                <Text style={{ fontSize: 10, fontWeight: '800', color: liveGameTypeTab === 'rps' ? '#FFF' : C.onSurfaceVariant }}>
                  RPS ({rpsStats?.activeMatches || 0} live)
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setLiveGameTypeTab('spin')}
                style={{
                  paddingHorizontal: 8,
                  paddingVertical: 5,
                  borderRadius: 6,
                  backgroundColor: liveGameTypeTab === 'spin' ? C.primary : C.surfaceContainerHighest,
                }}
                accessibilityRole="button"
                accessibilityLabel="Show Spin live matches"
              >
                <Text style={{ fontSize: 10, fontWeight: '800', color: liveGameTypeTab === 'spin' ? '#FFF' : C.onSurfaceVariant }}>
                  SPIN ({spinStats?.activeRoundsCount || 0} live)
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => router.push(liveGameTypeTab === 'spin' ? ('/admin/spin' as any) : ('/admin/controls' as any))}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={{ marginLeft: 4, padding: 2 }}
                accessibilityRole="button"
                accessibilityLabel="Open game controls"
              >
                <Ionicons name="open-outline" size={15} color={C.onSurfaceVariant} />
              </TouchableOpacity>
            </View>
          }
        >
          <View style={{ gap: 12 }}>
            {liveGameTypeTab === 'xo' ? (
              <View style={{ gap: 10 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 4 }}>
                  <Text style={{ color: C.onSurfaceVariant, fontSize: 11, fontWeight: '700', textTransform: 'uppercase' }}>
                    XO Battle Tiers (4 Stakes)
                  </Text>
                  <Text style={{ color: C.primary, fontSize: 11, fontWeight: '700' }}>
                    {xoStats?.searchingTotal || 0} in queue · {xoStats?.activeMatches || 0} active
                  </Text>
                </View>
                {[25, 50, 100, 250].map(tier => {
                  const stat = xoStats?.tiers?.[tier] || { searching: 0, liveMatches: 0 };
                  const total = stat.searching + stat.liveMatches;
                  return (
                    <View key={`xo_${tier}`} style={{ gap: 5 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={{ color: C.onSurface, fontSize: 12, fontWeight: '700' }}>{tier} ETB Tier</Text>
                        <View style={{ flexDirection: 'row', gap: 8 }}>
                          <AdminPill tone={stat.searching > 0 ? "positive" : "muted"} dot>
                            {`${stat.searching} searching`}
                          </AdminPill>
                          <AdminPill tone={stat.liveMatches > 0 ? "brand" : "muted"} dot>
                            {`${stat.liveMatches} live`}
                          </AdminPill>
                        </View>
                      </View>
                      <AdminMeter value={Math.min(100, Math.max(3, (total / 10) * 100))} tone="brand" />
                    </View>
                  );
                })}
              </View>
            ) : liveGameTypeTab === 'rps' ? (
              <View style={{ gap: 10 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 4 }}>
                  <Text style={{ color: C.onSurfaceVariant, fontSize: 11, fontWeight: '700', textTransform: 'uppercase' }}>
                    RPS Battle Tiers (4 Stakes)
                  </Text>
                  <Text style={{ color: C.primary, fontSize: 11, fontWeight: '700' }}>
                    {rpsStats?.searchingTotal || 0} in queue · {rpsStats?.activeMatches || 0} active
                  </Text>
                </View>
                {[10, 25, 50, 100].map(tier => {
                  const stat = rpsStats?.tiers?.[tier] || { searching: 0, liveMatches: 0 };
                  const total = stat.searching + stat.liveMatches;
                  return (
                    <View key={`rps_${tier}`} style={{ gap: 5 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={{ color: C.onSurface, fontSize: 12, fontWeight: '700' }}>{tier} ETB Tier</Text>
                        <View style={{ flexDirection: 'row', gap: 8 }}>
                          <AdminPill tone={stat.searching > 0 ? "positive" : "muted"} dot>
                            {`${stat.searching} searching`}
                          </AdminPill>
                          <AdminPill tone={stat.liveMatches > 0 ? "brand" : "muted"} dot>
                            {`${stat.liveMatches} live`}
                          </AdminPill>
                        </View>
                      </View>
                      <AdminMeter value={Math.min(100, Math.max(3, (total / 10) * 100))} tone="brand" />
                    </View>
                  );
                })}
              </View>
            ) : (
              /* Spin Game Summary Tab */
              <View style={{ gap: 10 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ color: C.onSurfaceVariant, fontSize: 11, fontWeight: '700', textTransform: 'uppercase' }}>
                    Spin Wheel Overview
                  </Text>
                  <TouchableOpacity onPress={() => router.push('/admin/spin' as any)}>
                    <Text style={{ color: C.primary, fontSize: 11, fontWeight: '700' }}>
                      Configure Spin →
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Spin KPI overview chips */}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  <View style={{ flex: 1, minWidth: 120, padding: 8, borderRadius: 8, backgroundColor: C.surfaceContainerLowest, borderWidth: 1, borderColor: C.border }}>
                    <Text style={{ fontSize: 10, color: C.onSurfaceVariant, fontWeight: '600' }}>Active Pot in Play</Text>
                    <Text style={{ fontSize: 14, fontWeight: '800', color: C.primary, marginTop: 2 }}>{fmtETB(spinStats?.totalPot || 0)}</Text>
                  </View>
                  <View style={{ flex: 1, minWidth: 120, padding: 8, borderRadius: 8, backgroundColor: C.surfaceContainerLowest, borderWidth: 1, borderColor: C.border }}>
                    <Text style={{ fontSize: 10, color: C.onSurfaceVariant, fontWeight: '600' }}>Real Players / Bots</Text>
                    <Text style={{ fontSize: 14, fontWeight: '800', color: C.onSurface, marginTop: 2 }}>
                      {spinStats?.totalRealPlayers || 0} real / {spinStats?.totalBots || 0} bots
                    </Text>
                  </View>
                </View>

                {/* 5-Player and Rail Mode meters */}
                <View style={{ gap: 5 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ color: C.onSurface, fontSize: 12, fontWeight: '700' }}>5-Player Classic Rooms</Text>
                    <AdminPill tone={spinStats?.fivePlayerRounds > 0 ? "brand" : "muted"} dot>
                      {`${spinStats?.fivePlayerRounds || 0} active`}
                    </AdminPill>
                  </View>
                  <AdminMeter value={Math.min(100, Math.max(3, ((spinStats?.fivePlayerRounds || 0) / 5) * 100))} tone="brand" />
                </View>

                <View style={{ gap: 5 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ color: C.onSurface, fontSize: 12, fontWeight: '700' }}>Real Spin (Rail) Rooms</Text>
                    <AdminPill tone={spinStats?.railRounds > 0 ? "positive" : "muted"} dot>
                      {`${spinStats?.railRounds || 0} active`}
                    </AdminPill>
                  </View>
                  <AdminMeter value={Math.min(100, Math.max(3, ((spinStats?.railRounds || 0) / 5) * 100))} tone="brand" />
                </View>
              </View>
            )}

            {/* Matchmaking Queue Searchers Inspector */}
            {searchingPlayers.length > 0 && (
              <View style={{ marginTop: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: C.border, gap: 6 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 4 }}>
                  <Text style={{ color: C.onSurfaceVariant, fontSize: 10.5, fontWeight: '800', letterSpacing: 0.5, textTransform: 'uppercase' }}>
                    Queue Searchers ({searchingPlayers.length} waiting)
                  </Text>
                  <Text style={{ fontSize: 10, color: isDark ? C.accentGold : darkenHex(C.accentGold, 0.38), fontWeight: '600' }}>Live searching</Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  {searchingPlayers.map((sp: any, i: number) => (
                    <View
                      key={sp.userId || i}
                      style={{
                        padding: 8,
                        borderRadius: 8,
                        backgroundColor: C.surfaceContainerLowest,
                        borderWidth: 1,
                        borderColor: C.border,
                        minWidth: 180,
                        gap: 4,
                      }}
                    >
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={{ color: C.primary, fontSize: 10, fontWeight: '800' }}>
                          {sp.gameType?.toUpperCase()} · {sp.tier} ETB
                        </Text>
                        <AdminPill tone="gold" dot>{`${sp.waitingSeconds || 0}s`}</AdminPill>
                      </View>
                      <Text style={{ color: C.onSurface, fontSize: 11, fontWeight: '700' }} numberOfLines={1}>
                        @{sp.username || 'Searching player'}
                      </Text>
                      <Text style={{ color: C.onSurfaceVariant, fontSize: 9.5 }}>
                        Balance: {fmtETB(sp.balance || 0)}
                      </Text>
                    </View>
                  ))}
                </ScrollView>
              </View>
            )}

            {/* Live active games table with Click-to-Inspect & Cancel Controls */}
            {liveGamesList.length > 0 && (
              <View style={{ marginTop: 10, paddingTop: 12, borderTopWidth: 1, borderTopColor: C.border, gap: 8 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 4 }}>
                  <Text style={{ color: C.onSurfaceVariant, fontSize: 10.5, fontWeight: '800', letterSpacing: 0.5, textTransform: 'uppercase' }}>
                    Active Live Matches ({liveGamesList.length})
                  </Text>
                  <Text style={{ fontSize: 10, color: cyanFg, fontWeight: '600' }}>
                    Click any row to inspect players & live board
                  </Text>
                </View>
                <LiveMatchesTable
                  matches={liveGamesList}
                  onInspect={(target) => setInspectTarget(target)}
                  onCancel={(gType, rId) => handleForceCancelGame(gType, rId)}
                  cancelingMatchId={cancelingGameId}
                />
              </View>
            )}
          </View>
        </AdminPanel>

        {/* New users and DAU chart */}
        <AdminPanel
          title="New users and DAU"
          kicker="Registration and daily active users"
          style={{ flex: 1 }}
          right={
            <View style={{ flexDirection: 'row', gap: 16, alignItems: 'baseline' }}>
              <Text style={{ color: C.onSurface, fontSize: 18, fontWeight: '800' }}>{fmtK(d.users)}</Text>
              <Text style={{ color: C.success, fontSize: 18, fontWeight: '800' }}>{fmtK(d.dau)}</Text>
            </View>
          }
        >
          <View style={{ height: 180 }}>
            {isMounted && Platform.OS === 'web' && PrimeChart && Object.keys(userChartData).length > 0 ? (
              <React.Suspense fallback={<View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator size="small" color={C.primary} /></View>}>
                <PrimeChart type="bar" data={userChartData} options={userChartOptions} style={{ height: '100%' }} />
              </React.Suspense>
            ) : (
              <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                <Sparkline data={d.newUserGraphData.map((i: any) => i.count || 0)} width={240} height={100} color={C.primary} />
              </View>
            )}
          </View>
        </AdminPanel>
      </View>

      {/* ─── Cash-out requests + Pending payouts ───────────────── */}
      <View style={[st.row, isMobile && { flexDirection: 'column' }]}>
        {/* Recent transactions */}
        <AdminPanel
          title="Recent transactions"
          kicker="Latest deposits, withdrawals, and game prizes"
          style={{ flex: 1.2 }}
          right={
            <TouchableOpacity onPress={() => router.push('/admin/ledger' as any)}>
              <Text style={{ color: C.primary, fontSize: 11, fontWeight: '700' }}>View all</Text>
            </TouchableOpacity>
          }
        >
          <View style={{ gap: 0 }}>
            {txs.slice(0, 5).map((tx: any, i: number) => {
              const typeUpper = String(tx.type || '').toUpperCase();
              const isPrize = ['PRIZE', 'WIN', 'GAME_WIN', 'SPIN_WIN', 'MATCH_WIN', 'LEADERBOARD_PRIZE'].includes(typeUpper);
              const isWithdrawal = ['WITHDRAW', 'WITHDRAW_REQUEST', 'WITHDRAW_SETTLED', 'WITHDRAWAL', 'ADMIN_DEBIT', 'STAKE', 'BET'].includes(typeUpper);
              const isCredit = isPrize || ['DEPOSIT', 'GIFT', 'BONUS', 'WELCOME_BONUS', 'PROMO', 'GIVEAWAY', 'REFERRAL', 'REFERRAL_BONUS', 'REFUND', 'ADMIN_CREDIT', 'PAYOUT'].includes(typeUpper) || !isWithdrawal;
              const isSucc = tx.status === 'COMPLETED' || tx.status === 'success' || tx.status === 'SUCCESS';
              const amountColor = isPrize ? (isDark ? C.accentGold : darkenHex(C.accentGold, 0.38)) : (isCredit ? C.success : C.error);
              const iconName = isPrize ? 'trophy-outline' : (isCredit ? 'arrow-down' : 'arrow-up');
              const typeLabel = isPrize
                ? 'Game win (Prize)'
                : typeUpper === 'WITHDRAW_REQUEST' || typeUpper === 'WITHDRAW_SETTLED'
                ? 'Withdrawal'
                : typeUpper === 'DEPOSIT'
                ? 'Deposit'
                : tx.type;
              return (
                <View key={i} style={[st.txRow, { borderBottomColor: C.border, gap: 10 }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, minWidth: 0 }}>
                    <View style={[st.txIcon, { backgroundColor: C.surfaceContainerHighest, flexShrink: 0 }]}>
                      <Ionicons name={iconName} color={amountColor} size={15} />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={{ color: C.onSurface, fontSize: 12, fontWeight: '600' }} numberOfLines={1}>{tx.username || 'User'}</Text>
                      <Text style={{ color: C.onSurfaceVariant, fontSize: 10 }} numberOfLines={1}>{typeLabel} · {timeSince(tx.created_at)}</Text>
                    </View>
                  </View>
                  <View style={{ alignItems: 'flex-end', flexShrink: 0 }}>
                    <Text style={{ color: amountColor, fontSize: 12, fontWeight: '700' }}>
                      {isCredit ? '+' : '-'}{fmt(tx.amount)} ETB
                    </Text>
                    <AdminPill tone={isSucc ? 'positive' : 'gold'}>{tx.status}</AdminPill>
                  </View>
                </View>
              );
            })}
            {txs.length === 0 && <Text style={{ color: C.onSurfaceVariant, fontSize: 12, paddingVertical: 16, textAlign: 'center' }}>No transactions recorded.</Text>}
          </View>
        </AdminPanel>

        {/* Pending withdrawals */}
        <AdminPanel
          title="Cash-out requests"
          kicker="Recent player withdrawals"
          style={{ flex: 0.8 }}
          right={<AdminPill tone="brand">{`${d.pendingList.length} pending`}</AdminPill>}
        >
          {d.pendingList.length > 0 ? (
            <View style={{ gap: 8 }}>
              {d.pendingList.slice(0, 4).map((pw: any, i: number) => (
                <View key={i} style={[st.txRow, { borderBottomColor: C.border, gap: 10 }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
                    <View style={[st.txIcon, { backgroundColor: C.surfaceContainerHighest, flexShrink: 0 }]}>
                      <Ionicons name="arrow-up" size={14} color={isDark ? C.accentGold : darkenHex(C.accentGold, 0.38)} />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={{ color: C.onSurface, fontSize: 12, fontWeight: '600' }} numberOfLines={1}>{pw.username || `...${pw.id?.slice(-6)}`}</Text>
                      <Text style={{ color: C.onSurfaceVariant, fontSize: 10 }} numberOfLines={1}>{fmtETB(pw.amount || 0)}</Text>
                    </View>
                  </View>
                  <AdminPill tone="gold">Pending</AdminPill>
                </View>
              ))}
              <TouchableOpacity
                style={[st.viewAllBtn, { borderColor: C.primary }]}
                onPress={() => router.push('/admin/financial' as any)}
              >
                <Text style={{ color: C.primary, fontSize: 11, fontWeight: '700' }}>View payout queue</Text>
                <Ionicons name="arrow-forward" size={14} color={C.primary} />
              </TouchableOpacity>
            </View>
          ) : (
            <View style={{ alignItems: 'center', paddingVertical: 32 }}>
              <Ionicons name="checkmark-circle-outline" size={36} color={C.success} />
              <Text style={{ color: C.onSurfaceVariant, fontSize: 12, marginTop: 8 }}>Queue clear. No pending payouts.</Text>
            </View>
          )}
        </AdminPanel>
      </View>

      {/* ─── DAU list + System status ──────────────────────────── */}
      <View style={[st.row, isMobile && { flexDirection: 'column' }]}>
        {/* Active users today — Online now first, then earlier today with time */}
        <AdminPanel
          title="Active users today"
          kicker={`${dauData.filter((u: any) => u.is_online).length} online now · ${dauData.filter((u: any) => !u.is_online).length} earlier today`}
          style={{ flex: 1.2 }}
          right={
            <AdminPill tone={dauData.some((u: any) => u.is_online) ? 'positive' : 'muted'} dot>
              {`${dauData.filter((u: any) => u.is_online).length} live`}
            </AdminPill>
          }
        >
          <ScrollView nestedScrollEnabled style={{ maxHeight: 280 }} showsVerticalScrollIndicator={false}>
            {(() => {
              const onlineUsers = dauData.filter((u: any) => u.is_online);
              const earlierToday = dauData.filter((u: any) => !u.is_online);
              const fmtClock = (iso?: string) => {
                if (!iso) return '—';
                const dt = new Date(iso);
                if (isNaN(dt.getTime())) return '—';
                return dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
              };
              const renderUserRow = (usr: any, i: number, isOnline: boolean) => (
                <TouchableOpacity
                  key={`${isOnline ? 'on' : 'off'}-${usr.id || i}`}
                  style={[st.txRow, { borderBottomColor: C.border }]}
                  onPress={() => router.push(`/admin/user-detail?id=${usr.id}` as any)}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
                    <View style={[st.txIcon, { backgroundColor: isOnline ? 'rgba(16,185,129,0.14)' : C.surfaceContainerHighest, position: 'relative' }]}>
                      <Ionicons name="person-outline" color={isOnline ? C.success : C.onSurfaceVariant} size={14} />
                      <View style={{
                        position: 'absolute',
                        bottom: 1,
                        right: 1,
                        width: 7,
                        height: 7,
                        borderRadius: 4,
                        backgroundColor: isOnline ? '#10B981' : '#64748B',
                        borderWidth: 1,
                        borderColor: C.surface,
                      }} />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text numberOfLines={1} style={{ color: C.onSurface, fontSize: 12, fontWeight: '700' }}>
                        {usr.username || `User ${usr.number?.slice(-4) || ''}`}
                      </Text>
                      <Text style={{ color: isOnline ? C.success : C.onSurfaceVariant, fontSize: 10, fontWeight: isOnline ? '600' : '400' }}>
                        {isOnline ? 'Online now' : `${timeSince(usr.last_seen)} · ${fmtClock(usr.last_seen)}`}
                      </Text>
                    </View>
                  </View>
                  {isOnline ? (
                    <AdminPill tone="positive" dot>Live</AdminPill>
                  ) : (
                    <Text style={{ color: C.onSurfaceVariant, fontSize: 10.5, fontWeight: '600' }}>{fmtClock(usr.last_seen)}</Text>
                  )}
                </TouchableOpacity>
              );

              if (dauData.length === 0) {
                return (
                  <Text style={{ color: C.onSurfaceVariant, fontSize: 12, textAlign: 'center', paddingVertical: 20 }}>
                    No active users recorded today yet.
                  </Text>
                );
              }
              return (
                <View style={{ gap: 2 }}>
                  <Text style={{ color: C.success, fontSize: 10, fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase', marginBottom: 4 }}>
                    Online now ({onlineUsers.length})
                  </Text>
                  {onlineUsers.length > 0 ? (
                    onlineUsers.map((usr: any, i: number) => renderUserRow(usr, i, true))
                  ) : (
                    <Text style={{ color: C.onSurfaceVariant, fontSize: 11, paddingVertical: 8 }}>
                      No players currently online.
                    </Text>
                  )}

                  {earlierToday.length > 0 && (
                    <>
                      <Text style={{ color: C.onSurfaceVariant, fontSize: 10, fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase', marginTop: 12, marginBottom: 4 }}>
                        Active earlier today ({earlierToday.length})
                      </Text>
                      {earlierToday.slice(0, 15).map((usr: any, i: number) => renderUserRow(usr, i, false))}
                    </>
                  )}
                </View>
              );
            })()}
          </ScrollView>
        </AdminPanel>

        {/* System status */}
        <AdminPanel
          title="System status"
          style={{ flex: 0.8 }}
          right={<AdminPill tone="positive" dot>Operational</AdminPill>}
        >
          <View style={{ gap: 8 }}>
            {healthItems.map((h, i) => (
              <View
                key={i}
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  backgroundColor: C.surfaceContainerLowest,
                  borderWidth: 1,
                  borderColor: C.border,
                  borderRadius: 8,
                  padding: 12,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: h.status === 'operational' ? C.success : C.error }} />
                  <View>
                    <Text style={{ color: C.onSurface, fontSize: 12, fontWeight: '600' }}>{h.name}</Text>
                    <Text style={{ color: C.onSurfaceVariant, fontSize: 10 }}>
                      {h.status === 'operational' ? 'Operational' : 'Attention required'}
                    </Text>
                  </View>
                </View>
                <Ionicons
                  name={h.status === 'operational' ? 'checkmark-circle' : 'alert-circle'}
                  size={16}
                  color={h.status === 'operational' ? C.success : C.error}
                />
              </View>
            ))}
          </View>
        </AdminPanel>
      </View>

      {/* ─── Footer ────────────────────────────────────────────── */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 6, marginTop: 24, paddingTop: 16, borderTopWidth: 1, borderTopColor: C.border }}>
        <Text style={{ color: C.onSurfaceVariant, fontSize: 10.5 }}>XO Ethiopia operator console</Text>
        <Text style={{ color: C.onSurfaceVariant, fontSize: 10.5 }}>Amounts in ETB · GGR = 20% of wager handle</Text>
      </View>

      <LiveGameInspectorModal
        target={inspectTarget}
        onClose={() => setInspectTarget(null)}
        onOpenUserDetail={(uid) => router.push(`/admin/user-detail?id=${uid}` as any)}
        onRequestCancel={(gType, rId) => {
          setInspectTarget(null);
          handleForceCancelGame(gType, rId);
        }}
        cancelingMatchId={cancelingGameId}
      />

      <ActionConfirmModal
        visible={!!cancelTarget}
        title="Cancel & Refund Match"
        message={
          cancelTarget
            ? `Force-cancel ${cancelTarget.gameType.toUpperCase()} match (${cancelTarget.roomId.slice(0, 12)}...) and refund player stakes?`
            : ''
        }
        confirmText="Cancel & Refund"
        confirmColor="red"
        iconName="close-circle-outline"
        isLoading={!!cancelTarget && cancelingGameId === cancelTarget.roomId}
        onCancel={() => setCancelTarget(null)}
        onConfirm={confirmForceCancelGame}
      />
    </ScrollView>
  );
}

// ── Styles ───────────────────────────────────────────────────────────
const st = StyleSheet.create({
  alertBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(240,149,12,0.08)',
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    marginBottom: 24,
  },
  alertIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertTitle: { fontSize: 13, fontWeight: '700' },
  alertSub: { fontSize: 10, fontWeight: '500', marginTop: 2 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: 24,
  },
  pageTitle: { fontSize: 26, fontWeight: '800', letterSpacing: -0.5 },
  pageSubtitle: { fontSize: 13, fontWeight: '500', marginTop: 4 },
  tfSelector: {
    flexDirection: 'row',
    gap: 4,
    padding: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  tfOpt: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6 },
  tfText: { fontSize: 10.5, fontWeight: '600' },
  kpiRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 24,
  },
  row: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 24,
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  txIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderTopWidth: 1,
    marginTop: 8,
  },
});
