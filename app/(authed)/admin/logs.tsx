// app/(authed)/admin/logs.tsx — God Mode: Match Archive (Game Logs)
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Modal, ActivityIndicator, StyleSheet, Platform, useWindowDimensions, TextInput } from 'react-native';
import AnimatedList from '../../../components/AnimatedList';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../../context/authContext';
import { API_URL } from '../../../config';
import { useAdminTheme } from './_layout';

const glass: any = (extra?: object) => ({
  backgroundColor: 'rgba(11,11,30,0.6)',
  ...extra,
});

interface GameLog {
  id: string; room_id?: string;
  player_x_id?: string; player_o_id?: string;
  player_x_name?: string; player_o_name?: string;
  winner_id?: string; bet_amount?: number; status?: string;
  board?: string[]; moves?: any[];
  duration?: number; created_at?: string;
}

const initials2 = (n?: string) => (n || '??').slice(0, 2).toUpperCase();
const etb = (v?: number) => (v ?? 0).toFixed(2);
const timeSince = (iso?: string) => {
  if (!iso) return '—';
  const d = Date.now() - new Date(iso).getTime();
  if (d < 60000) return 'Just now';
  if (d < 3600000) return `${Math.floor(d / 60000)} mins ago`;
  if (d < 86400000) return `${Math.floor(d / 3600000)} hours ago`;
  return `${Math.floor(d / 86400000)} days ago`;
};

export default function AdminLogs() {
  const { theme: C, isDark } = useAdminTheme();
  const styles = useMemo(() => getStyles(C, isDark), [C, isDark]);
  const { width } = useWindowDimensions();
  const isMobile = width < 768;
  const { token, t, language } = useAuth();
  const isAM = language === 'am';
  const [logs, setLogs] = useState<GameLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<GameLog | null>(null);
  const [stats, setStats] = useState({ activeGames: 0, totalStake: 0, avgTime: 0 });
  
  // Filtering & Pagination State
  const [resultFilter, setResultFilter] = useState<'All'|'X'|'O'|'Draw'>('All');
  const [query, setQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [amountRange, setAmountRange] = useState<'all' | '0-100' | '100-10000' | '10000-100000'>('all');
  const [total, setTotal] = useState(0);
  const itemsPerPage = 25;

  useEffect(() => { setCurrentPage(1); }, [resultFilter, query, amountRange]);

  const filteredLogs = useMemo(() => {
    let list = logs.filter(g => {
      if (resultFilter === 'All') return true;
      if (resultFilter === 'Draw') return g.status === 'draw' || (g.winner_id == null && g.status !== 'pending' && g.status !== 'active');
      if (resultFilter === 'X') return g.winner_id === g.player_x_id && g.winner_id != null;
      if (resultFilter === 'O') return g.winner_id === g.player_o_id && g.winner_id != null;
      return true;
    });

    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter(g => {
        const matchId = g.id?.toLowerCase() || '';
        const px = g.player_x_name?.toLowerCase() || '';
        const po = g.player_o_name?.toLowerCase() || '';
        const stake = etb(g.bet_amount);
        const time = timeSince(g.created_at).toLowerCase();

        return (
          matchId.includes(q) || 
          px.includes(q) || 
          po.includes(q) ||
          stake.includes(q) ||
          time.includes(q)
        );
      });
    }
    return list;
  }, [logs, resultFilter, query]);

  const totalPages = Math.max(1, Math.ceil(total / itemsPerPage));
  const paginatedLogs = filteredLogs; // Apply client-side search to the fetched page data

  // Replay Engine State
  const [replayStep, setReplayStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const fetchLogs = useCallback(async () => {
    try {
      const offset = (currentPage - 1) * itemsPerPage;
      const [logsRes, statsRes] = await Promise.all([
        fetch(`${API_URL}/admin/game-logs?limit=${itemsPerPage}&offset=${offset}${amountRange !== 'all' ? `&amountRange=${amountRange}` : ''}`, { 
          headers: { Authorization: `Bearer ${token}`, 'x-platform': 'web' } 
        }),
        fetch(`${API_URL}/admin/stats`, { 
          headers: { Authorization: `Bearer ${token}`, 'x-platform': 'web' } 
        }),
      ]);
      if (logsRes.ok) {
        const d = await logsRes.json();
        const list = Array.isArray(d) ? d : (d.games ?? []);
        const normalized = list.map((g: any) => ({
          ...g,
          player_x_name: g.player_x_name ?? g.player_x_number ?? 'Player X',
          player_o_name: g.player_o_name ?? g.player_o_number ?? 'Player O',
        }));
        setLogs(normalized);
        setTotal(d.total ?? list.length);
      }
      if (statsRes.ok) {
        const s = await statsRes.json();
        setStats({
          activeGames: s.activeGames ?? 0,
          totalStake: s.pendingWithdrawalAmount ?? 0,
          avgTime: 142,
        });
      }
    } catch (e) { console.log('[admin/logs]', e); }
    finally { setLoading(false); }
  }, [token, currentPage, amountRange]);

  useEffect(() => { fetchLogs(); }, [fetchLogs, currentPage, amountRange]);

  useEffect(() => {
    let intId: any;
    const movesLen = selected?.moves?.length || 0;
    if (isPlaying && movesLen > 0) {
      if (replayStep >= movesLen) {
        setIsPlaying(false);
      } else {
        intId = setInterval(() => {
          const next = replayStep + 1;
          setReplayStep(next);
          if (next >= movesLen) {
            setIsPlaying(false);
          }
        }, 800);
      }
    }
    return () => clearInterval(intId);
  }, [isPlaying, replayStep, selected]);

  const handleCloseModal = () => {
    setSelected(null);
    setIsPlaying(false);
    setReplayStep(0);
  };

  const getWinner = (g: GameLog) => {
    if (!g.winner_id) return isAM ? 'አቻ' : 'DRAW';
    if (g.winner_id === g.player_x_id) return isAM ? 'X አሸነፈ' : 'X WON';
    return isAM ? 'O አሸነፈ' : 'O WON';
  };
  const getWinnerColor = (g: GameLog) => {
    if (!g.winner_id) return C.onSurfaceVariant;
    return g.winner_id === g.player_x_id ? C.secondary : (isDark ? '#ffabf3' : '#e11d48');
  };
  
  const getReplayBoard = (): string[] => {
    const board = Array(9).fill('');
    if (!selected) return board;
    const mvs = selected.moves || [];
    
    // Determine current round (0-indexed)
    const currentRound = Math.floor(Math.max(0, replayStep - 1) / 9);
    const startIdx = currentRound * 9;

    for (let i = startIdx; i < replayStep; i++) {
        if (mvs[i]) board[mvs[i].index] = mvs[i].symbol;
    }
    
    if (mvs.length === 0 && selected.board?.length) {
      return (selected.board as any).slice(0, 9);
    }
    return board;
  };

  const getResultPillStyle = (g: GameLog) => {
    if (!g.winner_id) {
      return {
        color: isDark ? '#94a3b8' : '#475569',
        backgroundColor: isDark ? 'rgba(100, 116, 139, 0.15)' : '#f1f5f9',
        borderColor: isDark ? 'rgba(100, 116, 139, 0.3)' : '#cbd5e1',
      };
    }
    if (g.winner_id === g.player_x_id) {
      return {
        color: isDark ? '#34d399' : '#059669',
        backgroundColor: isDark ? 'rgba(16, 185, 129, 0.15)' : '#ecfdf5',
        borderColor: isDark ? 'rgba(16, 185, 129, 0.3)' : '#a7f3d0',
      };
    }
    return {
      color: isDark ? '#fb7185' : '#e11d48',
      backgroundColor: isDark ? 'rgba(255, 45, 85, 0.15)' : '#fff1f2',
      borderColor: isDark ? 'rgba(255, 45, 85, 0.3)' : '#fecdd3',
    };
  };

  const textPrimary = isDark ? '#ffffff' : '#0f172a';
  const textSecondary = isDark ? '#94a3b8' : '#64748b';
  const filterLabelMap: Record<string, string> = isAM
    ? { All: 'ሁሉም', X: 'X', O: 'O', Draw: 'አቻ' }
    : { All: 'All', X: 'X', O: 'O', Draw: 'Draw' };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingTop: isMobile ? 16 : 24, paddingBottom: 40 }}
      >
        <View style={[styles.pageHeader, isMobile && { flexDirection: 'column', alignItems: 'flex-start', gap: 14, paddingHorizontal: 14 }]}>
          <View>
            <Text style={[styles.pageTitle, isMobile && { fontSize: 22 }]}>{isAM ? 'የXO ጨዋታ መዝገቦች' : 'XO Game Logs'}</Text>
            {!isMobile && <Text style={styles.pageSub}>{isAM ? 'የXO ጨዋታዎች ዝርዝር መዝገብ እና የእንቅስቃሴ ድግግሞሽ መመልከቻ።' : 'Detailed log and move replay viewer for XO game matches.'}</Text>}
          </View>
          <View style={[styles.headerBtns, isMobile && { width: '100%' as any, flexWrap: 'wrap', gap: 8 }]}>
            <TouchableOpacity 
              style={[styles.filterBtn, resultFilter !== 'All' && { backgroundColor: C.primary, borderColor: C.primary }]} 
              onPress={() => {
                const map: any = { 'All':'X', 'X':'O', 'O':'Draw', 'Draw':'All' };
                setResultFilter(map[resultFilter] || 'All');
              }}
              accessibilityRole="button"
              accessibilityLabel={`Filter result: ${resultFilter}`}
            >
              <Ionicons name="filter" size={16} color={resultFilter !== 'All' ? '#fff' : C.primary} />
              <Text style={[styles.filterTxt, resultFilter !== 'All' && { color: '#fff' }]}>{t('filter_label')}: {filterLabelMap[resultFilter] || resultFilter}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.exportBtn} onPress={() => {
              if (Platform.OS !== 'web' || !paginatedLogs.length) return;
              const header = 'Match ID,Player X,Player O,Stake (ETB),Result,Date\n';
              const rows = paginatedLogs.map((g: GameLog) => {
                const winner = !g.winner_id ? 'Draw' : g.winner_id === g.player_x_id ? 'X Won' : 'O Won';
                return `${g.id},${g.player_x_name},${g.player_o_name},${etb(g.bet_amount)},${winner},${g.created_at || ''}`;
              }).join('\n');
              const blob = new Blob([header + rows], { type: 'text/csv' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url; a.download = `xoet_game_logs_${new Date().toISOString().slice(0,10)}.csv`;
              a.click(); URL.revokeObjectURL(url);
            }}
              accessibilityRole="button"
              accessibilityLabel="Export CSV"
            >
              <Ionicons name="download-outline" size={16} color="#fff" />
              <Text style={styles.exportTxt}>{isAM ? 'CSV አውርድ' : 'Export CSV'}</Text>
            </TouchableOpacity>

            <View style={[styles.searchBox, { width: isMobile ? '100%': 160, height: 40, paddingVertical: 0 }]}>
               <Ionicons name="cash-outline" size={14} color={textSecondary} />
               {Platform.OS === 'web' ? (
                  <select
                    aria-label="Amount range filter"
                    value={amountRange}
                    onChange={(e: any) => setAmountRange(e.target.value as any)}
                    style={{ background: 'transparent', border: 'none', color: textPrimary, fontSize: 12, fontWeight: 700, outlineStyle: 'none', cursor: 'pointer' as any, flex: 1 } as any}
                  >
                    <option value="all" style={{ background: isDark ? '#0c1424' : '#ffffff', color: textPrimary }}>All Stakes</option>
                    <option value="0-100" style={{ background: isDark ? '#0c1424' : '#ffffff', color: textPrimary }}>0-100 ETB</option>
                    <option value="100-10000" style={{ background: isDark ? '#0c1424' : '#ffffff', color: textPrimary }}>100-10k ETB</option>
                    <option value="10000-100000" style={{ background: isDark ? '#0c1424' : '#ffffff', color: textPrimary }}>10k-100k ETB</option>
                  </select>
               ) : (
                  <TouchableOpacity style={{ flex: 1 }} onPress={() => {
                     const order = ['all', '0-100', '100-10000', '10000-100000'] as const;
                     setAmountRange(order[(order.indexOf(amountRange) + 1) % order.length]);
                  }}>
                     <Text style={{ color: textPrimary, fontSize: 11, fontWeight: '700' }}>{amountRange.toUpperCase()}</Text>
                  </TouchableOpacity>
               )}
            </View>
          </View>
        </View>

        <View style={[styles.statsRow, isMobile && { flexWrap: 'wrap', paddingHorizontal: 14, gap: 10 }]}>
          <View style={[styles.statCard, isMobile && { minWidth: '47%' as any }]}>
            <Text style={styles.statLabel} numberOfLines={1}>{t('active_matches')}</Text>
            <Text style={[styles.statVal, { color: C.secondary }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{stats.activeGames.toLocaleString()}</Text>
            <Text style={styles.statSub}>+12% from last hour</Text>
          </View>
          <View style={[styles.statCard, isMobile && { minWidth: '47%' as any }]}>
            <Text style={styles.statLabel} numberOfLines={1}>{t('total_stake_24h')}</Text>
            <Text style={[styles.statVal, { color: C.accentGold }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>ETB {Number((stats.totalStake || 0).toFixed(0)).toLocaleString()}</Text>
            <Text style={styles.statSub}>Global pool volume</Text>
          </View>
          <View style={[styles.statCard, isMobile && { minWidth: '47%' as any }]}>
            <Text style={styles.statLabel} numberOfLines={1}>{t('avg_game_time')}</Text>
            <Text style={[styles.statVal, { color: C.onSurface }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{stats.avgTime}s</Text>
            <Text style={styles.statSub}>Efficiency metrics</Text>
          </View>
          <View style={[styles.statCard, isMobile && { minWidth: '47%' as any }, { borderLeftWidth: 4, borderLeftColor: C.accentCyan }]}>
            <Text style={styles.statLabel} numberOfLines={1}>{t('system_health')}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 }}>
              <View style={[styles.healthDot, { backgroundColor: C.secondary }]} />
              <Text style={[styles.statVal, { fontSize: 18, color: C.secondary, marginTop: 0 }]}>{t('nominal')}</Text>
            </View>
          </View>
        </View>

        <View style={[styles.tableWrap, isMobile && { marginHorizontal: 14 }]}>
          <View style={[styles.tableTopBar, isMobile && { flexDirection: 'column', alignItems: 'flex-start', gap: 12, padding: 14 }]}>
            <View>
              <Text style={styles.tableTitle}>{t('match_history')}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
                <View style={[styles.liveIndicator]} />
                <Text style={styles.liveTxt}>{isAM ? 'የቀጥታ ዝመናዎች' : 'Real-time updates'}</Text>
              </View>
            </View>

            <View style={[styles.searchBox, isMobile && { width: '100%' as any }]}>
              <Ionicons name="search" size={16} color={textSecondary} />
              <TextInput 
                style={styles.searchInput} 
                placeholder={isAM ? 'ጨዋታ ፈልግ...' : 'Search match...'}
                placeholderTextColor={textSecondary} 
                value={query} 
                onChangeText={setQuery}
                {...(Platform.OS === 'web' ? { outlineStyle: 'none' } as any : {})}
              />
            </View>
          </View>

          {isMobile ? (
            <View style={{ padding: 12 }}>
              <AnimatedList
                items={loading ? [] : paginatedLogs}
                renderItem={(g: GameLog) => {
                  const winner = getWinner(g);
                  const winColor = getWinnerColor(g);
                  const xInit = initials2(g.player_x_name);
                  const oInit = initials2(g.player_o_name);
                  return (
                    <TouchableOpacity 
                      key={g.id} 
                      onPress={() => { setSelected(g); setReplayStep(g.moves?.length || 0); }}
                      style={{ backgroundColor: C.surface, padding: 14, borderRadius: 16, marginBottom: 10, borderWidth: 1, borderColor: C.outlineVariant, gap: 10 }}
                    >
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={[styles.matchId, { fontSize: 11 }]}>#{g.id.slice(0, 10).toUpperCase()}</Text>
                        <Text style={[styles.resultPill, { color: winColor, borderColor: winColor + '33', backgroundColor: winColor + '1a' }]}>{winner}</Text>
                      </View>

                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: isDark ? 'rgba(0,0,0,0.22)' : '#f1f5f9', padding: 10, borderRadius: 10, gap: 8 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
                          <View style={styles.avatarStack}>
                            <View style={[styles.stackAvatar, { backgroundColor: isDark ? 'rgba(6,182,212,0.15)' : '#ecfeff', borderColor: isDark ? 'rgba(6,182,212,0.3)' : '#a5f3fc', zIndex: 2 }]}><Text style={[styles.stackAvatarTxt, { color: isDark ? C.secondary : '#0284c7' }]}>{xInit}</Text></View>
                            <View style={[styles.stackAvatar, { backgroundColor: isDark ? 'rgba(255,45,85,0.15)' : '#fff1f2', borderColor: isDark ? 'rgba(255,45,85,0.3)' : '#fecdd3', marginLeft: -12, zIndex: 1 }]}><Text style={[styles.stackAvatarTxt, { color: C.primary }]}>{oInit}</Text></View>
                          </View>
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text style={styles.playerName} numberOfLines={1}>{g.player_x_name} (X)</Text>
                            <Text style={styles.playerName} numberOfLines={1}>{g.player_o_name} (O)</Text>
                          </View>
                        </View>
                        <View style={{ alignItems: 'flex-end', flexShrink: 0 }}>
                          <Text style={{ color: textSecondary, fontSize: 9, fontWeight: '800' }}>STAKE</Text>
                          <Text style={[styles.stakeVal, { fontSize: 14 }]}>ETB {etb(g.bet_amount)}</Text>
                        </View>
                      </View>

                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={styles.timeAgo}>{timeSince(g.created_at)}</Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          <Text style={{ color: C.primary, fontSize: 11, fontWeight: '700' }}>Replay Moves</Text>
                          <Ionicons name="eye" size={14} color={C.primary} />
                        </View>
                      </View>
                    </TouchableOpacity>
                  );
                }}
                showGradients={false}
                enableArrowNavigation={true}
              />

              {loading && <ActivityIndicator color={C.primary} style={{ marginVertical: 40 }} />}
              {!loading && paginatedLogs.length === 0 && <Text style={styles.emptyText}>{isAM ? 'ምንም መዝገብ አልተገኘም።' : 'No game logs found.'}</Text>}
            </View>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ minWidth: '100%' }}>
              <View style={{ minWidth: 800, width: '100%', flex: 1 }}>
                <View style={styles.colRow}>
                  <Text style={[styles.colHead, { flex: 1.4, minWidth: 110 }]}>{t('match_id')}</Text>
                  <Text style={[styles.colHead, { flex: 1.6, minWidth: 150 }]}>{t('participants')}</Text>
                  <Text style={[styles.colHead, { flex: 1, minWidth: 90 }]}>{t('stake_label')}</Text>
                  <Text style={[styles.colHead, { flex: 1, minWidth: 96 }]}>{t('result_label')}</Text>
                  <Text style={[styles.colHead, { flex: 1.1, minWidth: 100 }]}>{t('timestamp')}</Text>
                  <Text style={[styles.colHead, { flex: 0.9, minWidth: 90, textAlign: 'right' }]}>{t('action_label')}</Text>
                </View>

                <AnimatedList
                  items={loading ? [] : paginatedLogs}
                  renderItem={(g: GameLog) => {
                    const winner = getWinner(g);
                    const xInit = initials2(g.player_x_name);
                    const oInit = initials2(g.player_o_name);
                    return (
                      <View key={g.id} style={styles.tableRow}>
                        <Text style={[styles.matchId, { flex: 1.4, minWidth: 110 }]} numberOfLines={1}>#{g.id.slice(0, 10).toUpperCase()}</Text>
                        
                        <View style={{ flex: 1.6, minWidth: 150, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                          <View style={styles.avatarStack}>
                            <View style={[styles.stackAvatar, { backgroundColor: isDark ? 'rgba(6,182,212,0.15)' : '#ecfeff', borderColor: isDark ? 'rgba(6,182,212,0.3)' : '#a5f3fc', zIndex: 2 }]}><Text style={[styles.stackAvatarTxt, { color: C.accentCyan }]}>{xInit}</Text></View>
                            <View style={[styles.stackAvatar, { backgroundColor: isDark ? 'rgba(255,45,85,0.15)' : '#fff1f2', borderColor: isDark ? 'rgba(255,45,85,0.3)' : '#fecdd3', marginLeft: -10, zIndex: 1 }]}><Text style={[styles.stackAvatarTxt, { color: C.primary }]}>{oInit}</Text></View>
                          </View>
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text style={styles.playerName} numberOfLines={1}>{g.player_x_name}</Text>
                            <Text style={[styles.playerName, { color: styles.pageSub.color, fontSize: 12, marginTop: 1 }]} numberOfLines={1}>{g.player_o_name}</Text>
                          </View>
                        </View>

                        <Text style={[styles.stakeVal, { flex: 1, minWidth: 90 }]} numberOfLines={1}>ETB {etb(g.bet_amount)}</Text>
                        
                        <View style={{ flex: 1, minWidth: 96, alignItems: 'flex-start' }}>
                          <Text style={[styles.resultPill, getResultPillStyle(g)]} numberOfLines={1}>{winner}</Text>
                        </View>

                        <Text style={[styles.timeAgo, { flex: 1.1, minWidth: 100 }]} numberOfLines={1}>{timeSince(g.created_at)}</Text>

                        <View style={{ flex: 0.9, minWidth: 90, alignItems: 'flex-end' }}>
                          <TouchableOpacity 
                            style={styles.viewBtn}
                            onPress={() => { setSelected(g); setReplayStep(g.moves?.length || 0); }}
                          >
                            <Ionicons name="eye-outline" size={14} color={C.primary} />
                            <Text style={styles.viewBtnText}>Replay</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    );
                  }}
                  onItemSelect={(g: GameLog) => { setSelected(g); setReplayStep(g.moves?.length || 0); }}
                  showGradients={false}
                  enableArrowNavigation={true}
                />

                {loading && <ActivityIndicator color={C.primary} style={{ marginVertical: 40 }} />}
                {!loading && paginatedLogs.length === 0 && <Text style={styles.emptyText}>{isAM ? 'ምንም መዝገብ አልተገኘም።' : 'No game logs found.'}</Text>}
              </View>
            </ScrollView>
          )}

          {/* Pagination Controls */}
          <View style={[styles.pagination, { flexWrap: 'wrap', gap: 8 }]}>
            <Text style={styles.paginationText}>{isAM ? `በመታየት ላይ ${logs.length} ከ ${total}` : `Showing ${logs.length} of ${total} logs`}</Text>
            <View style={styles.pageNav}>
              <TouchableOpacity
                style={[styles.pageNavBtn, currentPage === 1 && { opacity: 0.4 }]}
                disabled={currentPage === 1}
                onPress={() => setCurrentPage(p => p - 1)}
                hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                accessibilityRole="button"
                accessibilityLabel="Previous page"
              >
                <Ionicons name="chevron-back" size={18} color={textPrimary} />
              </TouchableOpacity>
              <Text style={styles.pageIndicatorText}>{currentPage} / {totalPages}</Text>
              <TouchableOpacity
                style={[styles.pageNavBtn, currentPage === totalPages && { opacity: 0.4 }]}
                disabled={currentPage === totalPages}
                onPress={() => setCurrentPage(p => p + 1)}
                hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                accessibilityRole="button"
                accessibilityLabel="Next page"
              >
                <Ionicons name="chevron-forward" size={18} color={textPrimary} />
              </TouchableOpacity>
            </View>
          </View>
        </View>
        <View style={{ height: 60 }} />
      </ScrollView>

      {/* Match Visualizer Modal */}
      <Modal visible={!!selected} transparent animationType="fade" onRequestClose={handleCloseModal}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { backgroundColor: C.surface, maxHeight: '90%' }]}>
            <TouchableOpacity
              onPress={handleCloseModal}
              style={styles.closeBtn}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityLabel="Close replay modal"
            >
              <Ionicons name="close" size={18} color={textPrimary} />
            </TouchableOpacity>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.modalLeft, isMobile && { padding: 18 }]}>
              <View style={{ zIndex: 10, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={styles.modalVizTitle}>{isAM ? 'የጨዋታ ድግግሞሽ' : 'Replay Engine'}</Text>
                <Text style={styles.modalVizId}>ID: {selected?.id?.slice(0,14).toUpperCase()}</Text>
                
                <View style={styles.engineControls}>
                  <TouchableOpacity
                    style={styles.engineBtn}
                    onPress={() => { setIsPlaying(false); setReplayStep(Math.max(0, replayStep - 1)) }}
                    accessibilityRole="button"
                    accessibilityLabel="Previous move"
                  >
                    <Ionicons name="play-back" size={20} color={textPrimary} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.engineBtn, { backgroundColor: C.primary, borderColor: C.primary, width: 44, height: 44, borderRadius: 22 }]}
                    onPress={() => { if (replayStep >= (selected?.moves?.length || 0)) setReplayStep(0); setIsPlaying(!isPlaying); }}
                    accessibilityRole="button"
                    accessibilityLabel={isPlaying ? "Pause replay" : "Play replay"}
                  >
                    <Ionicons name={isPlaying ? "pause" : "play"} size={22} color="#fff" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.engineBtn}
                    onPress={() => { setIsPlaying(false); setReplayStep(Math.min((selected?.moves?.length || 0), replayStep + 1)) }}
                    accessibilityRole="button"
                    accessibilityLabel="Next move"
                  >
                    <Ionicons name="play-forward" size={20} color={textPrimary} />
                  </TouchableOpacity>
                </View>

                <View style={styles.board}>
                  {getReplayBoard().map((cell, i) => (
                    <View key={i} style={styles.boardCell}>
                      {cell ? <Text style={[styles.boardMark, { color: cell === 'O' ? C.secondary : C.primary }]}>{cell}</Text> : null}
                    </View>
                  ))}
                </View>

                <View style={[styles.modalStats, isMobile && { gap: 16, flexWrap: 'wrap' }]}>
                  <View style={{ alignItems: 'center' }}>
                    <Text style={styles.modalStatLabel}>{isAM ? 'ድግግሞሽ' : 'Playback'}</Text>
                    <Text style={styles.modalStatVal}>
                      {isAM ? 'ዙር' : 'Round'} {Math.floor(Math.max(0, replayStep - 1) / 9) + 1} : {(replayStep % 9) || (replayStep > 0 ? 9 : 0)}/9
                    </Text>
                  </View>
                  <View style={styles.modalDivider} />
                  <View style={{ alignItems: 'center' }}>
                    <Text style={styles.modalStatLabel}>{isAM ? 'እንቅስቃሴዎች' : 'Moves'}</Text>
                    <Text style={[styles.modalStatVal, { color: C.primary }]}>{replayStep} / {selected?.moves?.length || 0}</Text>
                  </View>
                  <View style={styles.modalDivider} />
                  <View style={{ alignItems: 'center' }}>
                    <Text style={styles.modalStatLabel}>{t('stake_label')}</Text>
                    <Text style={[styles.modalStatVal, { color: C.secondary }]}>ETB {etb(selected?.bet_amount)}</Text>
                  </View>
                </View>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const getStyles = (C: any, isDark: boolean) => {
  const bgSurface = isDark ? '#0c1424' : '#ffffff';
  const bgCard = isDark ? '#080e1b' : '#f8fafc';
  const borderColor = isDark ? 'rgba(255, 255, 255, 0.08)' : '#e2e8f0';
  const textPrimary = isDark ? '#ffffff' : '#0f172a';
  const textSecondary = isDark ? '#94a3b8' : '#64748b';

  return StyleSheet.create({
    pageHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 28, paddingHorizontal: 24 },
    pageTitle: { color: textPrimary, fontSize: 28, fontWeight: '800', letterSpacing: -0.5 },
    pageSub: { color: textSecondary, fontSize: 13, marginTop: 4, maxWidth: 400 },
    headerBtns: { flexDirection: 'row', gap: 12 },
    filterBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: bgCard, borderRadius: 8, borderWidth: 1, borderColor },
    filterTxt: { color: textSecondary, fontSize: 13, fontWeight: '700' },
    exportBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: '#FF2D55', borderRadius: 8 },
    exportTxt: { color: '#ffffff', fontSize: 13, fontWeight: '700' },
    statsRow: { flexDirection: 'row', gap: 16, marginBottom: 24, paddingHorizontal: 24 },
    statCard: { flex: 1, backgroundColor: bgSurface, borderWidth: 1, borderColor, borderRadius: 12, padding: 16 },
    statLabel: { color: textSecondary, fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1.2 },
    statVal: { color: textPrimary, fontSize: 22, fontWeight: '800', marginTop: 8 },
    statSub: { color: textSecondary, fontSize: 11, marginTop: 4 },
    healthDot: { width: 8, height: 8, borderRadius: 4 },
    tableWrap: { flex: 1, marginHorizontal: 24, backgroundColor: bgSurface, borderRadius: 12, borderWidth: 1, borderColor, overflow: 'hidden' },
    tableTopBar: { 
      flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 16, backgroundColor: bgSurface, borderBottomWidth: 1, borderBottomColor: borderColor
    },
    tableTitle: { color: textPrimary, fontSize: 18, fontWeight: '700', letterSpacing: -0.3 },
    liveIndicator: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#10b981' },
    liveTxt: { color: textSecondary, fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1 },
    searchBox: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: bgCard, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor, width: 240 },
    searchInput: { flex: 1, color: textPrimary, fontSize: 13, fontWeight: '600' },
    colRow: { 
      flexDirection: 'row', gap: 12, paddingHorizontal: 20, paddingVertical: 14, alignItems: 'center',
      backgroundColor: isDark ? 'rgba(24, 24, 27, 0.5)' : '#f1f5f9', borderBottomWidth: 1, borderBottomColor: borderColor
    },
    colHead: { color: textSecondary, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1 },
    tableRow: { flexDirection: 'row', gap: 12, alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14, backgroundColor: 'transparent', borderBottomWidth: 1, borderBottomColor: borderColor },
    matchId: { color: textPrimary, fontSize: 12, fontWeight: '700', fontFamily: Platform.OS === 'web' ? 'monospace' : undefined },
    playerName: { color: textPrimary, fontSize: 13, fontWeight: '700', letterSpacing: -0.2 },
    avatarStack: { flexDirection: 'row' },
    stackAvatar: { width: 34, height: 34, borderRadius: 8, borderWidth: 1, borderColor, backgroundColor: bgCard, alignItems: 'center', justifyContent: 'center' },
    stackAvatarTxt: { fontSize: 12, fontWeight: '700', color: textPrimary },
    stakeVal: { color: C.accentGold, fontSize: 13, fontWeight: '800' },
    resultPill: { alignSelf: 'flex-start', fontSize: 10, fontWeight: '700', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, borderWidth: 1, textAlign: 'center', textTransform: 'uppercase', letterSpacing: 0.5 },
    timeAgo: { color: textSecondary, fontSize: 11, fontWeight: '600' },
    viewBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: isDark ? 'rgba(255, 45, 85, 0.1)' : 'rgba(225, 29, 72, 0.08)', borderRadius: 8, borderWidth: 1, borderColor: isDark ? 'rgba(255, 45, 85, 0.25)' : 'rgba(225, 29, 72, 0.2)' },
    viewBtnText: { color: C.primary, fontSize: 12, fontWeight: '700' },
    emptyText: { color: textSecondary, textAlign: 'center', marginVertical: 40, fontSize: 13 },
    pagination: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14, marginTop: 0, borderTopWidth: 1, borderTopColor: borderColor, backgroundColor: bgSurface },
    paginationText: { color: textSecondary, fontSize: 12, fontWeight: '700' },
    pageNav: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    pageNavBtn: { width: 36, height: 36, borderRadius: 8, backgroundColor: bgCard, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor },
    pageIndicatorText: { color: textPrimary, fontSize: 13, fontWeight: '700' },
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', alignItems: 'center', justifyContent: 'center', padding: 16 },
    modalBox: { width: '100%', maxWidth: 600, borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor, backgroundColor: bgSurface },
    closeBtn: { position: 'absolute', top: 16, right: 16, zIndex: 50, width: 32, height: 32, borderRadius: 8, backgroundColor: bgCard, borderWidth: 1, borderColor, alignItems: 'center', justifyContent: 'center' },
    modalLeft: { padding: 32 },
    modalVizTitle: { color: textPrimary, fontSize: 22, fontWeight: '700', marginBottom: 4 },
    modalVizId: { color: textSecondary, fontSize: 11, marginBottom: 24, letterSpacing: 1.5 },
    engineControls: { flexDirection: 'row', alignItems: 'center', gap: 20, marginBottom: 24 },
    engineBtn: { width: 40, height: 40, borderRadius: 8, backgroundColor: bgCard, borderWidth: 1, borderColor, alignItems: 'center', justifyContent: 'center' },
    board: { flexDirection: 'row', flexWrap: 'wrap', width: 282, height: 282, backgroundColor: bgCard, padding: 10, borderRadius: 10, gap: 10, alignSelf: 'center', borderWidth: 1, borderColor },
    boardCell: { width: 80, height: 80, borderRadius: 8, backgroundColor: bgSurface, borderWidth: 1, borderColor, alignItems: 'center', justifyContent: 'center' },
    boardMark: { fontSize: 36, fontWeight: '700' },
    modalStats: { flexDirection: 'row', justifyContent: 'center', gap: 40, marginTop: 32 },
    modalStatLabel: { color: textSecondary, fontSize: 10, fontWeight: '700', textTransform: 'uppercase', marginBottom: 4 },
    modalStatVal: { color: textPrimary, fontSize: 16, fontWeight: '700' },
    modalDivider: { width: 1, height: 30, backgroundColor: borderColor },
  });
};
