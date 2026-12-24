// app/(authed)/admin/controls.tsx — 4-Game Engine & Live Inspector
// XO Battles, 5-Player Spin, Real Spin Rail, and Rock Paper Scissors
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, ActivityIndicator,
  StyleSheet, Platform, useWindowDimensions, Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '../../../context/authContext';
import { API_URL } from '../../../config';
import { useAdminTheme } from '../../../constants/adminTheme';
import { useAdminNotifications } from '../../../context/AdminNotificationContext';
import {
  AdminPanel, AdminPill, AdminButton, AdminToggle, alpha,
} from '../../../components/admin/ui';
import Avatar from '../../../components/ui/Avatar';
import ActionConfirmModal from '../../../components/ActionConfirmModal';
import LiveGameInspectorModal, { type LiveMatchTarget } from '../../../components/admin/LiveGameInspectorModal';
import LiveMatchesTable from '../../../components/admin/LiveMatchesTable';
import SystemTopBanner, { type BannerVariant } from '../../../components/SystemTopBanner';
import { SETTING_KEYS } from '../../../constants/settingKeys';

const fmt = (n: number) => Number(n || 0).toLocaleString();
const fmtETB = (n: number) => `${fmt(n)} ETB`;

const STAKE_TIERS = [10, 25, 50, 100, 200, 500];

function SettingRow({ label, hint, checked, disabled, onChange }: {
  label: string; hint?: string; checked: boolean; disabled?: boolean; onChange: (on: boolean) => void;
}) {
  const { theme: C } = useAdminTheme();
  return (
    <View style={[st.settingRow, { borderBottomColor: C.border }]}>
      <View style={{ flex: 1, paddingRight: 8 }}>
        <Text style={{ fontSize: 12, fontWeight: '600', color: C.onSurface }}>{label}</Text>
        {hint && <Text style={{ fontSize: 11, color: C.onSurfaceVariant, marginTop: 2 }}>{hint}</Text>}
      </View>
      <AdminToggle checked={checked} disabled={disabled} onChange={onChange} label={label} />
    </View>
  );
}

export default function GameEngineControls() {
  const { theme: C, isDark } = useAdminTheme();
  const router = useRouter();
  const { token, isSuperAdmin, showAlert } = useAuth();
  const { width } = useWindowDimensions();
  const { notify } = useAdminNotifications();
  const isMobile = width < 768;

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toastBanner, setToastBanner] = useState<{
    variant: BannerVariant;
    title: string;
    subtitle: string;
    iconName?: React.ComponentProps<typeof Ionicons>['name'];
  } | null>(null);
  const [data, setData] = useState<any>(null);
  const [activeSection, setActiveSection] = useState<'live' | 'xo' | 'spin5p' | 'spinRail' | 'rps' | 'rooms'>('live');

  // 1. XO control states
  const [xoLockAll, setXoLockAll] = useState(false);
  const [xoLockRooms, setXoLockRooms] = useState(false);
  const [xoLockFriends, setXoLockFriends] = useState(false);
  const [botFallback, setBotFallback] = useState(false);
  const [fillSeconds, setFillSeconds] = useState(15);

  // 2. 5-Player Spin control states
  const [spin5pPaused, setSpin5pPaused] = useState(false);
  const [spin5pBots, setSpin5pBots] = useState(false);
  const [spin5pEntry, setSpin5pEntry] = useState(100);

  // 3. Real Spin (Rail) control states
  const [spinRailPaused, setSpinRailPaused] = useState(false);
  const [spinRailBots, setSpinRailBots] = useState(false);
  const [spinRailTimer, setSpinRailTimer] = useState(120);

  // 4. Rock Paper Scissors (RPS) control states
  const [rpsPaused, setRpsPaused] = useState(false);
  const [rpsBots, setRpsBots] = useState(false);

  // Stake room states for XO
  const [roomStates, setRoomStates] = useState<Record<number, { enabled: boolean; turnSeconds: number }>>({});

  // Live stats & inspector
  const [liveStats, setLiveStats] = useState<any>({ roomStats: {}, activeGamesCount: 0, liveGames: [], searchingPlayers: [] });
  const [selectedLiveGame, setSelectedLiveGame] = useState<LiveMatchTarget | null>(null);
  const [cancelingMatchId, setCancelingMatchId] = useState<string | null>(null);

  const fetchData = useCallback(async (isUserRefresh = false) => {
    if (isUserRefresh) setRefreshing(true);
    try {
      const h = { Authorization: `Bearer ${token}`, 'x-platform': 'web' };
      const [settRes, statsRes] = await Promise.all([
        fetch(`${API_URL}/admin/settings`, { headers: h }),
        fetch(`${API_URL}/admin/live-queue-stats`, { headers: h }).catch(() => null),
      ]);
      if (settRes.ok) {
        const d = await settRes.json();
        setData(d);
        if (d.config) {
          setXoLockAll(d.config[SETTING_KEYS.XO_LOCK_ALL] === true);
          setXoLockRooms(d.config[SETTING_KEYS.XO_LOCK_ROOMS] === true);
          setXoLockFriends(d.config[SETTING_KEYS.XO_LOCK_FRIENDS] === true);
          setBotFallback(d.config[SETTING_KEYS.XO_BOT_FALLBACK] === true);
          setFillSeconds(d.config[SETTING_KEYS.XO_FILL_SECONDS] || 15);

          setSpin5pPaused(d.config[SETTING_KEYS.SPIN_LOCK_5P] === true || d.config[SETTING_KEYS.SPIN_LOCK_ALL] === true || d.config.spin_paused === true);
          setSpin5pBots(d.config[SETTING_KEYS.SPIN_5P_BOTS_ENABLED] === true);
          setSpin5pEntry(d.config[SETTING_KEYS.SPIN_5P_ENTRY_AMOUNT] || 100);

          setSpinRailPaused(d.config[SETTING_KEYS.SPIN_LOCK_RAIL] === true || d.config[SETTING_KEYS.SPIN_LOCK_ALL] === true || d.config.spin_paused === true);
          setSpinRailBots(d.config[SETTING_KEYS.SPIN_RAIL_BOTS_ENABLED] === true);
          setSpinRailTimer(d.config[SETTING_KEYS.SPIN_RAIL_TIMER] || 120);

          setRpsPaused(d.config[SETTING_KEYS.RPS_PAUSED] === true);
          setRpsBots(d.config[SETTING_KEYS.RPS_BOTS_ENABLED] !== false);
        }
        // Build room states
        const rooms: Record<number, { enabled: boolean; turnSeconds: number }> = {};
        STAKE_TIERS.forEach((stake, i) => {
          rooms[i] = {
            enabled: d.config?.[`room_${i}_enabled`] !== false,
            turnSeconds: d.config?.[`room_${i}_timer`] || (i < 3 ? 20 : 30),
          };
        });
        setRoomStates(rooms);
      }
      let parsedLiveCount = 0;
      let parsedQueueCount = 0;
      if (statsRes?.ok) {
        const sd = await statsRes.json();
        setLiveStats(sd);
        parsedLiveCount = Array.isArray(sd?.liveGames || sd?.liveGamesList) ? (sd.liveGames || sd.liveGamesList).length : 0;
        parsedQueueCount = Array.isArray(sd?.searchingPlayers || sd?.searchers) ? (sd.searchingPlayers || sd.searchers).length : 0;
      }
      if (isUserRefresh) {
        setToastBanner({
          variant: 'dark',
          title: 'Live Engine Queues Synced',
          subtitle: `${parsedLiveCount} live matches running • ${parsedQueueCount} players waiting in queue.`,
          iconName: 'pulse-outline',
        });
        setTimeout(() => setToastBanner(null), 4000);
      }
    } catch (e) { console.error('[ENGINE] fetch error', e); }
    finally { setLoading(false); setRefreshing(false); }
  }, [token]);

  useEffect(() => { fetchData(); }, [fetchData]);
  useEffect(() => {
    const timer = setInterval(() => fetchData(false), 8000);
    return () => clearInterval(timer);
  }, [fetchData]);

  const updateSetting = useCallback(async (key: string, value: any) => {
    try {
      await fetch(`${API_URL}/admin/settings`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'x-platform': 'web' },
        body: JSON.stringify({ [key]: value }),
      });
      setToastBanner({
        variant: 'softIndigo',
        title: 'Engine Setting Saved',
        subtitle: `Updated "${key.replace(/_/g, ' ')}" to ${String(value).toUpperCase()}.`,
        iconName: 'options-outline',
      });
      setTimeout(() => setToastBanner(null), 3000);
    } catch (e) { showAlert('Error', 'Failed to update setting'); }
  }, [token, showAlert]);

  const [cancelTarget, setCancelTarget] = useState<{ game: any; gType: string; mId: string } | null>(null);

  const handleForceCancel = (game: any) => {
    if (!game) return;
    const gType = game.gameType || (game.playersCount ? 'spin' : 'xo');
    const mId = game.matchId || game.id || game.room;
    setCancelTarget({ game, gType, mId });
  };

  const confirmForceCancel = async () => {
    if (!cancelTarget) return;
    const { gType, mId } = cancelTarget;
    setCancelingMatchId(mId);
    try {
      const res = await fetch(`${API_URL}/admin/game/force-cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, 'x-platform': 'web' },
        body: JSON.stringify({ gameType: gType, roomId: mId, reason: 'Admin controls force-cancel' }),
      });
      const resJson = await res.json().catch(() => ({}));
      setCancelTarget(null);
      if (res.ok && (resJson.ok || resJson.success)) {
        setSelectedLiveGame(null);
        fetchData(false);
        setToastBanner({
          variant: 'softIndigo',
          title: 'Live Match Canceled & Refunded',
          subtitle: resJson.message || `Match ${String(mId).slice(0, 8)} canceled & stakes refunded.`,
          iconName: 'checkmark-circle-outline',
        });
        setTimeout(() => setToastBanner(null), 4000);
      } else {
        showAlert('Cancel Failed', resJson.error || 'Could not cancel game');
      }
    } catch (err: any) {
      setCancelTarget(null);
      showAlert('Error', err?.message || 'Network error');
    } finally {
      setCancelingMatchId(null);
    }
  };

  if (loading) return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator size="large" color={C.primary} />
      <Text style={{ color: C.onSurfaceVariant, marginTop: 12, fontSize: 12 }}>Loading 4-game engine controls...</Text>
    </View>
  );

  const liveGames: any[] = liveStats.liveGames || liveStats.liveGamesList || [];
  const searchingPlayers: any[] = liveStats.searchingPlayers || liveStats.searchers || [];

  return (
    <View style={{ flex: 1, flexDirection: 'row' }}>
      <ScrollView
        style={{ flex: 1, backgroundColor: 'transparent' }}
        contentContainerStyle={{ padding: isMobile ? 12 : 20, paddingBottom: 100, gap: 16 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Urgent / Status Top Notification Banner */}
        {toastBanner && (
          <SystemTopBanner
            variant={toastBanner.variant}
            title={toastBanner.title}
            subtitle={toastBanner.subtitle}
            dismissible={true}
            onDismiss={() => setToastBanner(null)}
            iconName={toastBanner.iconName}
            style={{ marginHorizontal: 0, marginTop: 0 }}
          />
        )}

        {/* Header */}
        <View style={st.header}>
          <View style={{ flex: 1, minWidth: 200 }}>
            <Text style={[st.title, { color: C.onSurface }]}>Game engine & live console</Text>
            <Text style={[st.subtitle, { color: C.onSurfaceVariant }]}>
              Control 4 distinct games: XO Battles, 5P Spin, Real Spin Rail, and RPS.
            </Text>
          </View>
          <AdminButton
            icon="refresh"
            tone="brand"
            loading={refreshing}
            onPress={() => fetchData(true)}
          >
            {refreshing ? 'Updating...' : 'Refresh'}
          </AdminButton>
        </View>

        {/* ═══ Section Tabs (show one control area at a time) ═══ */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
          {([
            { key: 'live', label: `Live & Queue (${liveGames.length})`, icon: 'pulse-outline' as const },
            { key: 'xo', label: 'XO Battles', icon: 'game-controller-outline' as const },
            { key: 'spin5p', label: '5P Spin', icon: 'disc-outline' as const },
            { key: 'spinRail', label: 'Real Spin', icon: 'aperture-outline' as const },
            { key: 'rps', label: 'RPS Duels', icon: 'hand-left-outline' as const },
            { key: 'rooms', label: 'XO Rooms & Timers', icon: 'options-outline' as const },
          ] as const).map((sec) => {
            const active = activeSection === sec.key;
            return (
              <TouchableOpacity
                key={sec.key}
                onPress={() => setActiveSection(sec.key)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingHorizontal: 14,
                  paddingVertical: 9,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: active ? C.primary : C.border,
                  backgroundColor: active ? alpha(C.primary, 0.14) : C.surface,
                }}
              >
                <Ionicons name={sec.icon} size={14} color={active ? C.primary : C.onSurfaceVariant} />
                <Text style={{ fontSize: 12, fontWeight: active ? '800' : '600', color: active ? C.primary : C.onSurface }}>
                  {sec.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* ═══ LIVE GAMES MONITORING TABLE ═══ */}
        {activeSection === 'live' && (
        <>
        <AdminPanel
          title="Active live matches"
          kicker="Click any live match row to inspect full player details and the actual live game state."
          right={
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={[st.livePillDot, { backgroundColor: C.success }]} />
              <Text style={{ fontSize: 11, fontWeight: '700', color: C.success }}>
                {liveGames.length} In Progress
              </Text>
            </View>
          }
        >
          <LiveMatchesTable
            matches={liveGames}
            onInspect={(target) => setSelectedLiveGame(target)}
            onCancel={(gType, mId) => setCancelTarget({ game: { gameType: gType, matchId: mId }, gType, mId })}
            cancelingMatchId={cancelingMatchId}
          />
        </AdminPanel>

        {/* ═══ LIVE SEARCHING USERS STRIP & QUEUE ANALYSIS ═══ */}
        <AdminPanel
          title="Searching players in matchmaking"
          kicker="Real-time breakdown of users waiting in XO and RPS lobbies with tier & player details."
          right={
            <AdminPill tone={searchingPlayers.length > 0 ? "gold" : "neutral"} dot={searchingPlayers.length > 0}>
              {`${searchingPlayers.length} Searching`}
            </AdminPill>
          }
        >
          {searchingPlayers.length === 0 ? (
            <View style={{ paddingVertical: 12, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ fontSize: 12, color: C.onSurfaceVariant, fontWeight: "600" }}>
                No players currently searching in matchmaking queue.
              </Text>
            </View>
          ) : (
            <View style={{ gap: 10 }}>
              {/* Stake tier counter summary row */}
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {[10, 25, 50, 100, 250].map((tierAmt) => {
                  const countForTier = searchingPlayers.filter((p: any) => Number(p.betAmount || p.tier) === tierAmt).length;
                  if (countForTier === 0) return null;
                  return (
                    <View
                      key={`tier-count-${tierAmt}`}
                      style={{
                        backgroundColor: alpha(C.primary, 0.12),
                        borderWidth: 1,
                        borderColor: alpha(C.primary, 0.3),
                        borderRadius: 8,
                        paddingHorizontal: 8,
                        paddingVertical: 3,
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 5,
                      }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: "800", color: C.primary }}>
                        {tierAmt} ETB:
                      </Text>
                      <Text style={{ fontSize: 11, fontWeight: "900", color: C.onSurface }}>
                        {countForTier} waiting
                      </Text>
                    </View>
                  );
                })}
              </View>

              {/* Detailed searcher cards scroll */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {searchingPlayers.map((p: any, idx: number) => {
                  const waitSec = Math.max(1, Math.round((Date.now() - (p.joinedAt || Date.now())) / 1000));
                  return (
                    <View
                      key={p.userId || p.socketId || idx}
                      style={[
                        st.searchUserChip,
                        {
                          backgroundColor: C.surfaceContainerLow,
                          borderColor: C.border,
                          paddingHorizontal: 12,
                          paddingVertical: 8,
                          gap: 10,
                        },
                      ]}
                    >
                      <Avatar uri={p.avatar} name={p.username} size={30} />
                      <View style={{ gap: 2 }}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                          <Text style={{ fontSize: 12, fontWeight: "700", color: C.onSurface }}>
                            {p.username || "Player"}
                          </Text>
                          <Text style={{ fontSize: 10, color: C.onSurfaceVariant }}>
                            {waitSec}s ago
                          </Text>
                        </View>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                          <Text style={{ fontSize: 10.5, color: isDark ? C.accentGold : '#B45309', fontWeight: "800" }}>
                            {p.gameType?.toUpperCase() || "XO"} · {p.betAmount || p.tier || 10} ETB
                          </Text>
                          {p.balance !== undefined && (
                            <Text style={{ fontSize: 10, color: C.onSurfaceVariant }}>
                              Bal: {p.balance} ETB
                            </Text>
                          )}
                        </View>
                      </View>
                    </View>
                  );
                })}
              </ScrollView>
            </View>
          )}
        </AdminPanel>
        </>
        )}

        {/* ═══ 4 SEPARATE GAME ENGINE PANELS (Filtered by activeSection) ═══ */}
        <View style={[{ gap: 16 }]}>
          {/* 1. Tic-Tac-Toe (XO) Battles */}
          {activeSection === 'xo' && (
          <AdminPanel
            title="1. XO Battles (Tic-Tac-Toe)"
            kicker="Grid PvP arena controls and bot fills"
            style={isMobile ? undefined : { flex: 1, minWidth: 320 }}
            right={<Ionicons name="game-controller-outline" size={17} color={C.primary} />}
          >
            <SettingRow
              label="Lock all XO battles"
              hint="Pause both public rooms and friend matchmaking."
              checked={xoLockAll}
              disabled={!isSuperAdmin}
              onChange={v => { setXoLockAll(v); updateSetting(SETTING_KEYS.XO_LOCK_ALL, v); }}
            />
            <SettingRow
              label="Lock public rooms"
              checked={xoLockRooms}
              disabled={!isSuperAdmin || xoLockAll}
              onChange={v => { setXoLockRooms(v); updateSetting(SETTING_KEYS.XO_LOCK_ROOMS, v); }}
            />
            <SettingRow
              label="Lock friend duels"
              checked={xoLockFriends}
              disabled={!isSuperAdmin || xoLockAll}
              onChange={v => { setXoLockFriends(v); updateSetting(SETTING_KEYS.XO_LOCK_FRIENDS, v); }}
            />
            <SettingRow
              label="XO bot fallback"
              hint="Fill public queue with AI when player wait exceeds limit."
              checked={botFallback}
              disabled={xoLockAll}
              onChange={v => { setBotFallback(v); updateSetting(SETTING_KEYS.XO_BOT_FALLBACK, v); }}
            />
            <View style={[st.settingRow, { borderBottomWidth: 0 }]}>
              <Text style={{ fontSize: 12, fontWeight: '500', color: C.onSurfaceVariant }}>Wait before AI fill</Text>
              {Platform.OS === 'web' ? (
                <select
                  aria-label="Wait before AI fill"
                  value={fillSeconds}
                  disabled={!botFallback || xoLockAll}
                  onChange={(e: any) => { const v = Number(e.target.value); setFillSeconds(v); updateSetting(SETTING_KEYS.XO_FILL_SECONDS, v); }}
                  style={{
                    height: 34, borderRadius: 8, border: `1px solid ${C.border}`,
                    backgroundColor: C.surface, paddingLeft: 10, paddingRight: 10,
                    fontSize: 12, color: C.onSurface, outline: 'none', cursor: 'pointer',
                    colorScheme: isDark ? 'dark' : 'light',
                    opacity: (!botFallback || xoLockAll) ? 0.4 : 1,
                  } as any}
                >
                  {[5, 10, 15, 20, 30, 45].map(s => <option key={s} value={s}>{s} seconds</option>)}
                </select>
              ) : (
                <Text style={{ fontSize: 12, fontWeight: '700', color: C.onSurface }}>{fillSeconds}s</Text>
              )}
            </View>
          </AdminPanel>
          )}

          {/* 2. 5-Player Spin Wheel */}
          {activeSection === 'spin5p' && (
          <AdminPanel
            title="2. 5-Player Spin Wheel"
            kicker="Multiplayer wheel with automatic bot fill"
            style={isMobile ? undefined : { flex: 1, minWidth: 320 }}
            right={<Ionicons name="disc-outline" size={17} color={C.accentGold} />}
          >
            <SettingRow
              label="Pause 5-player spin"
              hint="Halt new 5-player spin round creations."
              checked={spin5pPaused}
              disabled={!isSuperAdmin}
              onChange={v => { setSpin5pPaused(v); updateSetting(SETTING_KEYS.SPIN_LOCK_5P, v); }}
            />
            <SettingRow
              label="Auto-fill with bots"
              hint="Fill open seats with simulated players after 12s."
              checked={spin5pBots}
              disabled={spin5pPaused}
              onChange={v => { setSpin5pBots(v); updateSetting(SETTING_KEYS.SPIN_5P_BOTS_ENABLED, v); }}
            />
            <View style={[st.settingRow, { borderBottomColor: C.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12, fontWeight: '600', color: C.onSurface }}>Entry stake amount</Text>
                <Text style={{ fontSize: 11, color: C.onSurfaceVariant }}>Per seat entry requirement</Text>
              </View>
              <Text style={{ fontSize: 13, fontWeight: '800', color: isDark ? C.accentGold : '#B45309' }}>{spin5pEntry} ETB</Text>
            </View>
            <View style={[st.settingRow, { borderBottomWidth: 0 }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12, fontWeight: '600', color: C.onSurface }}>Platform rake / cut</Text>
                <Text style={{ fontSize: 11, color: C.onSurfaceVariant }}>Retained from total pot</Text>
              </View>
              <Text style={{ fontSize: 12, fontWeight: '800', color: C.success }}>20%</Text>
            </View>
          </AdminPanel>
          )}

          {/* 3. Real Spin (Rail) */}
          {activeSection === 'spinRail' && (
          <AdminPanel
            title="3. Real Spin (Rail)"
            kicker="Continuous rolling wheel with liquidity bots"
            style={isMobile ? undefined : { flex: 1, minWidth: 320 }}
            right={<Ionicons name="aperture-outline" size={17} color={C.success} />}
          >
            <SettingRow
              label="Pause real spin rail"
              hint="Temporarily disable rail round wagers."
              checked={spinRailPaused}
              disabled={!isSuperAdmin}
              onChange={v => { setSpinRailPaused(v); updateSetting(SETTING_KEYS.SPIN_LOCK_RAIL, v); }}
            />
            <SettingRow
              label="Rail liquidity bots"
              hint="Provide simulated volume and scheduled bets."
              checked={spinRailBots}
              disabled={spinRailPaused}
              onChange={v => { setSpinRailBots(v); updateSetting(SETTING_KEYS.SPIN_RAIL_BOTS_ENABLED, v); }}
            />
            <View style={[st.settingRow, { borderBottomColor: C.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12, fontWeight: '600', color: C.onSurface }}>Round window timer</Text>
                <Text style={{ fontSize: 11, color: C.onSurfaceVariant }}>Duration before lock & spin</Text>
              </View>
              <Text style={{ fontSize: 12, fontWeight: '800', color: C.onSurface }}>{spinRailTimer}s</Text>
            </View>
            <View style={[st.settingRow, { borderBottomWidth: 0 }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12, fontWeight: '600', color: C.onSurface }}>House commission</Text>
                <Text style={{ fontSize: 11, color: C.onSurfaceVariant }}>Platform cut on winning payouts</Text>
              </View>
              <Text style={{ fontSize: 12, fontWeight: '800', color: C.success }}>20%</Text>
            </View>
          </AdminPanel>
          )}

          {/* 4. Rock Paper Scissors (RPS) */}
          {activeSection === 'rps' && (
          <AdminPanel
            title="4. Rock Paper Scissors (RPS)"
            kicker="Best-of-3 animated gesture duels"
            style={isMobile ? undefined : { flex: 1, minWidth: 320 }}
            right={<Ionicons name="cut-outline" size={17} color="#F43F5E" />}
          >
            <SettingRow
              label="Pause RPS duels"
              hint="Disable RPS matchmaking and friend duels."
              checked={rpsPaused}
              disabled={!isSuperAdmin}
              onChange={v => { setRpsPaused(v); updateSetting(SETTING_KEYS.RPS_PAUSED, v); }}
            />
            <SettingRow
              label="RPS AI fallback"
              hint="Match waiting players with AI bot after 15s."
              checked={rpsBots}
              disabled={rpsPaused}
              onChange={v => { setRpsBots(v); updateSetting(SETTING_KEYS.RPS_BOTS_ENABLED, v); }}
            />
            <View style={[st.settingRow, { borderBottomColor: C.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12, fontWeight: '600', color: C.onSurface }}>Available stake tiers</Text>
                <Text style={{ fontSize: 11, color: C.onSurfaceVariant }}>10, 25, 50, 100 ETB</Text>
              </View>
              <Text style={{ fontSize: 12, fontWeight: '800', color: '#F43F5E' }}>4 Tiers</Text>
            </View>
            <View style={[st.settingRow, { borderBottomWidth: 0 }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12, fontWeight: '600', color: C.onSurface }}>House fee</Text>
                <Text style={{ fontSize: 11, color: C.onSurfaceVariant }}>Retained from duel prize pot</Text>
              </View>
              <Text style={{ fontSize: 12, fontWeight: '800', color: C.success }}>10%</Text>
            </View>
          </AdminPanel>
          )}
        </View>

        {/* ═══ XO Stake Tiers & Timers Table ═══ */}
        {activeSection === 'rooms' && (
        <AdminPanel
          title="XO stake rooms & turn limits"
          kicker="Per-room turn timers and public entry toggles"
          noPadBody
        >
          <ScrollView horizontal showsHorizontalScrollIndicator={Platform.OS === 'web'}>
            <View style={{ minWidth: 700 }}>
              <View style={[st.tableRow, { backgroundColor: C.surfaceContainerHighest }]}>
                <Text style={[st.th, { flex: 1.2 }]}>Room Stake</Text>
                <Text style={[st.th, { flex: 1 }]}>Availability</Text>
                <Text style={[st.th, { flex: 1 }]}>Turn Timer</Text>
                <Text style={[st.th, { flex: 0.8, textAlign: 'right' }]}>Live Queue</Text>
                <Text style={[st.th, { flex: 0.8, textAlign: 'right' }]}>Live Matches</Text>
              </View>

              {STAKE_TIERS.map((stake, tier) => {
                const room = roomStates[tier] || { enabled: true, turnSeconds: 20 };
                const blocked = xoLockAll || xoLockRooms;
                const stats = liveStats.xo?.tiers?.[stake] || liveStats.xoTierStats?.[stake] || {};
                return (
                  <View key={`xo-${tier}`} style={[st.tableRow, { borderTopWidth: 1, borderTopColor: C.border }]}>
                    <View style={{ flex: 1.2, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10 }}>
                      <Ionicons name="game-controller-outline" size={14} color={C.primary} />
                      <Text style={{ fontWeight: '700', color: C.onSurface, fontSize: 12 }}>
                        {stake} ETB
                      </Text>
                    </View>
                    <View style={{ flex: 1, paddingHorizontal: 12, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <AdminToggle
                        checked={room.enabled}
                        disabled={blocked}
                        onChange={on => {
                          setRoomStates(p => ({ ...p, [tier]: { ...p[tier], enabled: on } }));
                          updateSetting(`room_${tier}_enabled`, on);
                        }}
                        label={`XO ${stake} ETB rooms`}
                      />
                      <Text style={{ fontSize: 10, color: C.onSurfaceVariant }}>{blocked ? 'Locked' : room.enabled ? 'Open' : 'Closed'}</Text>
                    </View>
                    <View style={{ flex: 1, paddingHorizontal: 12, paddingVertical: 10 }}>
                      {Platform.OS === 'web' ? (
                        <select
                          aria-label={`${tier} ETB room turn timer`}
                          value={room.turnSeconds}
                          disabled={blocked || !room.enabled}
                          onChange={(e: any) => {
                            const v = Number(e.target.value);
                            setRoomStates(p => ({ ...p, [tier]: { ...p[tier], turnSeconds: v } }));
                            updateSetting(`room_${tier}_timer`, v);
                          }}
                          style={{
                            height: 32, borderRadius: 8, border: `1px solid ${C.border}`,
                            backgroundColor: C.surface, paddingLeft: 8, paddingRight: 8,
                            fontSize: 11, color: C.onSurface, outline: 'none', cursor: 'pointer',
                            colorScheme: isDark ? 'dark' : 'light',
                            opacity: (blocked || !room.enabled) ? 0.4 : 1,
                          } as any}
                        >
                          {[15, 20, 25, 30, 45].map(s => <option key={s} value={s}>{s}s per move</option>)}
                        </select>
                      ) : (
                        <Text style={{ fontSize: 12, color: C.onSurface }}>{room.turnSeconds}s</Text>
                      )}
                    </View>
                    <Text style={{ flex: 0.8, paddingHorizontal: 12, paddingVertical: 10, textAlign: 'right', color: isDark ? C.accentGold : '#B45309', fontSize: 12, fontWeight: '700' }}>
                      {stats.searching || 0}
                    </Text>
                    <Text style={{ flex: 0.8, paddingHorizontal: 12, paddingVertical: 10, textAlign: 'right', fontWeight: '700', color: C.success, fontSize: 12 }}>
                      {stats.liveMatches || 0}
                    </Text>
                  </View>
                );
              })}
            </View>
          </ScrollView>
        </AdminPanel>
        )}
      </ScrollView>

      {/* ═══ FULL LIVE GAME & PLAYER INSPECTOR MODAL ═══ */}
      <LiveGameInspectorModal
        target={selectedLiveGame}
        onClose={() => setSelectedLiveGame(null)}
        onOpenUserDetail={(uid) => router.push(`/admin/user-detail?id=${uid}` as any)}
        onRequestCancel={(gType, mId) => {
          setSelectedLiveGame(null);
          setCancelTarget({ game: { gameType: gType, matchId: mId }, gType, mId });
        }}
        cancelingMatchId={cancelingMatchId}
      />

      <ActionConfirmModal
        visible={!!cancelTarget}
        title="Cancel & Refund Match"
        message={
          cancelTarget
            ? `Force-cancel ${cancelTarget.gType.toUpperCase()} match (${String(cancelTarget.mId).slice(0, 12)}...) and refund player stakes?`
            : ''
        }
        confirmText="Cancel & Refund"
        confirmColor="red"
        iconName="close-circle-outline"
        isLoading={!!cancelTarget && cancelingMatchId === cancelTarget.mId}
        onCancel={() => setCancelTarget(null)}
        onConfirm={confirmForceCancel}
      />
    </View>
  );
}

const st = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 4 },
  title: { fontSize: 20, fontWeight: '800' },
  subtitle: { fontSize: 11, fontWeight: '500', marginTop: 2 },
  settingRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    gap: 12, minHeight: 48, borderBottomWidth: 1, paddingVertical: 8,
  },
  tableRow: { flexDirection: 'row', alignItems: 'center' },
  th: { paddingHorizontal: 12, paddingVertical: 10, fontSize: 11, fontWeight: '700' },
  emptyLiveCard: {
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  livePillDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  liveGameCard: {
    width: 220,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 4,
  },
  gameBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  liveDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  gameBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  searchUserChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  sideInspector: {
    width: 320,
    borderLeftWidth: 1,
    padding: 16,
    zIndex: 100,
  },
  inspectorPlayerBox: {
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
});
