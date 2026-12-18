import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { API_URL } from '../../config';
import { useAuth } from '../../context/authContext';
import { useAdminTheme } from '../../constants/adminTheme';
import Avatar from '../ui/Avatar';
import { AdminButton, AdminPill, alpha, darkenHex } from './ui';

export interface LiveMatchTarget {
  matchId: string;
  gameType: 'xo' | 'rps' | 'spin' | string;
}

interface LiveGameInspectorModalProps {
  target: LiveMatchTarget | null;
  onClose: () => void;
  onOpenUserDetail: (userId: string) => void;
  onRequestCancel: (gameType: string, matchId: string) => void;
  cancelingMatchId?: string | null;
}

const fmtETB = (n: number | undefined | null) => `${Number(n || 0).toLocaleString()} ETB`;

export default function LiveGameInspectorModal({
  target,
  onClose,
  onOpenUserDetail,
  onRequestCancel,
  cancelingMatchId,
}: LiveGameInspectorModalProps) {
  const { token } = useAuth();
  const { theme: C, isDark } = useAdminTheme();
  const { width } = useWindowDimensions();
  const isMobile = width < 768;
  const cyanFg = isDark ? C.accentCyan : darkenHex(C.accentCyan, 0.42);
  const goldFg = isDark ? C.accentGold : darkenHex(C.accentGold, 0.38);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [liveGame, setLiveGame] = useState<any>(null);

  const fetchLiveDetails = useCallback(
    async (silent = false) => {
      if (!target?.matchId || !token) return;
      if (!silent) setLoading(true);
      setErrorMsg(null);
      try {
        const gType = String(target.gameType || 'xo').toLowerCase();
        const res = await fetch(`${API_URL}/admin/live-game/${encodeURIComponent(gType)}/${encodeURIComponent(target.matchId)}`, {
          headers: { Authorization: `Bearer ${token}`, 'x-platform': 'web' },
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (!silent) setErrorMsg(data?.error || 'Live match has ended or could not be loaded.');
        } else if (data?.game) {
          setLiveGame(data.game);
        }
      } catch (e: any) {
        if (!silent) setErrorMsg(e?.message || 'Network error while fetching live game.');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [target?.matchId, target?.gameType, token]
  );

  useEffect(() => {
    if (!target?.matchId) {
      setLiveGame(null);
      setErrorMsg(null);
      return;
    }
    fetchLiveDetails(false);
    const iv = setInterval(() => fetchLiveDetails(true), 2000);
    return () => clearInterval(iv);
  }, [target?.matchId, target?.gameType, fetchLiveDetails]);

  if (!target) return null;

  const gType = String(liveGame?.gameType || target.gameType || 'xo').toLowerCase();
  const gameTitle =
    gType === 'rps'
      ? 'Rock Paper Scissors Duel'
      : gType === 'spin'
      ? liveGame?.mode === '5_PLAYER'
        ? '5-Player Spin Room'
        : 'Endless Spin Room'
      : 'XO Battle Match';

  const players: any[] = Array.isArray(liveGame?.players) ? liveGame.players : [];
  const board: string[] = Array.isArray(liveGame?.board) ? liveGame.board : Array(9).fill('_');
  const xoMoves: any[] = Array.isArray(liveGame?.moves) ? liveGame.moves : [];
  const rpsRounds: any[] = Array.isArray(liveGame?.rounds) ? liveGame.rounds : [];

  return (
    <Modal visible={!!target} transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.backdrop}>
        <View style={[s.card, { backgroundColor: C.surface, borderColor: C.border }]}>
          {/* Header */}
          <View style={[s.header, { borderBottomColor: C.border }]}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <Text style={[s.title, { color: C.onSurface }]}>{gameTitle}</Text>
                <AdminPill tone="positive" dot>
                  {String(liveGame?.status || 'LIVE').toUpperCase()}
                </AdminPill>
                {liveGame?.phase && (
                  <AdminPill tone="brand">{String(liveGame.phase).toUpperCase()}</AdminPill>
                )}
              </View>
              <Text style={{ color: C.onSurfaceVariant, fontSize: 11, marginTop: 3 }}>
                Room ID: #{String(target.matchId)} · Auto-refreshing every 2s
              </Text>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <TouchableOpacity
                onPress={() => fetchLiveDetails(false)}
                hitSlop={{ top: 5, bottom: 5, left: 5, right: 5 }}
                style={[s.iconBtn, { backgroundColor: C.surfaceContainerLow, borderColor: C.border }]}
                accessibilityRole="button"
                accessibilityLabel="Refresh live match"
              >
                <Ionicons name="refresh" size={16} color={C.onSurface} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={onClose}
                hitSlop={{ top: 5, bottom: 5, left: 5, right: 5 }}
                style={[s.iconBtn, { backgroundColor: C.surfaceContainerLow, borderColor: C.border }]}
                accessibilityRole="button"
                accessibilityLabel="Close live match inspector"
              >
                <Ionicons name="close" size={18} color={C.onSurfaceVariant} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Body */}
          {loading && !liveGame ? (
            <View style={s.centerState}>
              <ActivityIndicator size="large" color={C.primary} />
              <Text style={{ color: C.onSurfaceVariant, fontSize: 12, marginTop: 10 }}>
                Loading live room state and player profiles...
              </Text>
            </View>
          ) : errorMsg && !liveGame ? (
            <View style={s.centerState}>
              <Ionicons name="alert-circle-outline" size={32} color={C.accentGold} />
              <Text style={{ color: C.onSurface, fontSize: 14, fontWeight: '700', marginTop: 8 }}>
                {errorMsg}
              </Text>
            </View>
          ) : (
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 18, gap: 16 }} showsVerticalScrollIndicator={false}>
              {/* Financial Summary Bar */}
              <View style={s.metricsRow}>
                <View style={[s.metricBox, { backgroundColor: C.surfaceContainerLow, borderColor: C.border }]}>
                  <Text style={[s.metricLabel, { color: C.onSurfaceVariant }]}>ENTRY STAKE</Text>
                  <Text style={[s.metricVal, { color: C.onSurface }]}>{fmtETB(liveGame?.betAmount)}</Text>
                </View>
                <View style={[s.metricBox, { backgroundColor: C.surfaceContainerLow, borderColor: C.border }]}>
                  <Text style={[s.metricLabel, { color: C.onSurfaceVariant }]}>TOTAL POT</Text>
                  <Text style={[s.metricVal, { color: cyanFg }]}>
                    {fmtETB(liveGame?.pot)}
                  </Text>
                </View>
                <View style={[s.metricBox, { backgroundColor: C.surfaceContainerLow, borderColor: C.border }]}>
                  <Text style={[s.metricLabel, { color: C.onSurfaceVariant }]}>WINNER PAYOUT</Text>
                  <Text style={[s.metricVal, { color: C.success }]}>{fmtETB(liveGame?.prizeAmount)}</Text>
                </View>
                <View style={[s.metricBox, { backgroundColor: C.surfaceContainerLow, borderColor: C.border }]}>
                  <Text style={[s.metricLabel, { color: C.onSurfaceVariant }]}>PLATFORM FEE</Text>
                  <Text style={[s.metricVal, { color: goldFg }]}>{fmtETB(liveGame?.feeAmount)}</Text>
                </View>
              </View>

              {/* Actual Live Game View + Player Roster side-by-side on wide screens */}
              <View style={[s.mainGrid, isMobile && { flexDirection: 'column' }]}>
                {/* Left: Actual Live Game Visualizer */}
                <View style={[s.panelBox, { backgroundColor: C.surfaceContainerLow, borderColor: C.border, flex: isMobile ? undefined : 1.15 }, isMobile && { minWidth: 0 }]}>
                  <View style={s.panelHeader}>
                    <Text style={[s.panelTitle, { color: C.onSurface }]}>Actual Live Game</Text>
                    {gType === 'xo' && liveGame?.turn && (
                      <AdminPill tone="brand">Turn: {liveGame.turn}</AdminPill>
                    )}
                    {gType === 'rps' && (
                      <AdminPill tone="brand">
                        Round {liveGame?.currentRound || 1} / {liveGame?.bestOf || 3}
                      </AdminPill>
                    )}
                    {gType === 'spin' && (
                      <AdminPill tone="gold">{liveGame?.countdown || 0}s left</AdminPill>
                    )}
                  </View>

                  {gType === 'xo' && (
                    <View style={{ alignItems: 'center', gap: 14 }}>
                      <View style={[s.xoBoard, { borderColor: C.outlineVariant, backgroundColor: C.surfaceContainerLowest }]}>
                        {board.slice(0, 9).map((cell, idx) => {
                          const hasMark = cell === 'X' || cell === 'O';
                          return (
                            <View key={idx} style={[s.xoCell, { borderColor: C.border }]}>
                              {hasMark ? (
                                <Text style={[s.xoMark, { color: cell === 'X' ? C.accentCyan : '#FF3B57' }]}>
                                  {cell}
                                </Text>
                              ) : (
                                <Text style={{ color: C.outlineVariant, fontSize: 10 }}>{idx + 1}</Text>
                              )}
                            </View>
                          );
                        })}
                      </View>

                      <View style={{ flexDirection: 'row', gap: 10, width: '100%' }}>
                        <View style={[s.timerPill, { borderColor: liveGame?.turn === 'X' ? cyanFg : C.border, backgroundColor: C.surfaceContainerLowest, minWidth: 0 }]}>
                          <Text style={{ color: cyanFg, fontSize: 11, fontWeight: '800', flexShrink: 1 }} numberOfLines={1}>Player X</Text>
                          <Text style={{ color: C.onSurface, fontSize: 14, fontWeight: '900' }}>{liveGame?.timers?.X ?? 0}s</Text>
                        </View>
                        <View style={[s.timerPill, { borderColor: liveGame?.turn === 'O' ? '#FF3B57' : C.border, backgroundColor: C.surfaceContainerLowest, minWidth: 0 }]}>
                          <Text style={{ color: '#FF3B57', fontSize: 11, fontWeight: '800', flexShrink: 1 }} numberOfLines={1}>Player O</Text>
                          <Text style={{ color: C.onSurface, fontSize: 14, fontWeight: '900' }}>{liveGame?.timers?.O ?? 0}s</Text>
                        </View>
                      </View>

                      {xoMoves.length > 0 && (
                        <View style={{ width: '100%', gap: 4 }}>
                          <Text style={[s.subLabel, { color: C.onSurfaceVariant }]}>MOVE LOG ({xoMoves.length})</Text>
                          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                            {xoMoves.map((m, i) => (
                              <View key={i} style={[s.moveChip, { backgroundColor: C.surfaceContainerLowest, borderColor: C.border }]}>
                                <Text style={{ color: m.player === 'X' ? C.accentCyan : '#FF3B57', fontWeight: '800', fontSize: 11 }}>
                                  #{i + 1} {m.player} → C{Number(m.cell) + 1}
                                </Text>
                              </View>
                            ))}
                          </View>
                        </View>
                      )}
                    </View>
                  )}

                  {gType === 'rps' && (
                    <View style={{ gap: 12 }}>
                      <View style={[s.scoreBoard, { backgroundColor: C.surfaceContainerLowest, borderColor: C.border }]}>
                        <View style={{ alignItems: 'center', flex: 1 }}>
                          <Text style={{ color: C.onSurfaceVariant, fontSize: 10, fontWeight: '700' }}>
                            {players[0]?.display_name || 'P1'}
                          </Text>
                          <Text style={{ color: C.accentCyan, fontSize: 28, fontWeight: '900' }}>
                            {liveGame?.scoreP1 ?? 0}
                          </Text>
                          <Text style={{ color: liveGame?.p1Locked ? C.success : C.accentGold, fontSize: 10, fontWeight: '800' }}>
                            {liveGame?.p1Locked ? `LOCKED (${liveGame?.choiceP1 || 'hidden'})` : 'Choosing...'}
                          </Text>
                        </View>
                        <Text style={{ color: C.onSurfaceVariant, fontSize: 16, fontWeight: '900' }}>VS</Text>
                        <View style={{ alignItems: 'center', flex: 1 }}>
                          <Text style={{ color: C.onSurfaceVariant, fontSize: 10, fontWeight: '700' }}>
                            {players[1]?.display_name || 'P2'}
                          </Text>
                          <Text style={{ color: '#FF3B57', fontSize: 28, fontWeight: '900' }}>
                            {liveGame?.scoreP2 ?? 0}
                          </Text>
                          <Text style={{ color: liveGame?.p2Locked ? C.success : C.accentGold, fontSize: 10, fontWeight: '800' }}>
                            {liveGame?.p2Locked ? `LOCKED (${liveGame?.choiceP2 || 'hidden'})` : 'Choosing...'}
                          </Text>
                        </View>
                      </View>

                      <View style={{ gap: 6 }}>
                        <Text style={[s.subLabel, { color: C.onSurfaceVariant }]}>
                          ROUND HISTORY ({rpsRounds.length})
                        </Text>
                        {rpsRounds.length === 0 ? (
                          <Text style={{ color: C.onSurfaceVariant, fontSize: 11 }}>Round 1 still in progress.</Text>
                        ) : (
                          rpsRounds.map((rd, idx) => (
                            <View key={idx} style={[s.roundRow, { borderColor: C.border, backgroundColor: C.surfaceContainerLowest }]}>
                              <Text style={{ color: C.onSurface, fontSize: 11, fontWeight: '800' }}>R{rd.round || idx + 1}</Text>
                              <Text style={{ color: C.onSurfaceVariant, fontSize: 11 }}>
                                {rd.choiceP1 || '—'} vs {rd.choiceP2 || '—'}
                              </Text>
                              <AdminPill tone={rd.result === 'draw' ? 'gold' : 'positive'}>
                                {String(rd.result || 'done').toUpperCase()}
                              </AdminPill>
                            </View>
                          ))
                        )}
                      </View>
                    </View>
                  )}

                  {gType === 'spin' && (
                    <View style={{ gap: 10 }}>
                      <Text style={{ color: C.onSurfaceVariant, fontSize: 11 }}>
                        Seats filled: {liveGame?.playersCount || players.length} / {liveGame?.maxPlayers || 5} · Countdown: {liveGame?.countdown || 0}s
                      </Text>
                      {players.map((p, idx) => (
                        <View key={p.userId || idx} style={[s.spinSliceRow, { borderColor: C.border, backgroundColor: C.surfaceContainerLowest }]}>
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                              <Text style={{ color: C.onSurface, fontSize: 12, fontWeight: '700', flexShrink: 1 }} numberOfLines={1}>
                                {p.display_name || p.username}
                              </Text>
                              {p.isBot && <AdminPill tone="gold">BOT</AdminPill>}
                            </View>
                            <Text style={{ color: C.onSurfaceVariant, fontSize: 10.5, marginTop: 2 }} numberOfLines={1}>
                              Stake: {fmtETB(p.stake)} · Win chance: {p.sharePercent || 0}%
                            </Text>
                          </View>
                          <View style={{ width: 72, height: 6, borderRadius: 3, backgroundColor: C.border, overflow: 'hidden', flexShrink: 0 }}>
                            <View style={{ width: `${Math.min(100, p.sharePercent || 0)}%`, height: '100%', backgroundColor: cyanFg }} />
                          </View>
                        </View>
                      ))}
                    </View>
                  )}
                </View>

                {/* Right: Full Player Details */}
                <View style={[s.panelBox, { backgroundColor: C.surfaceContainerLow, borderColor: C.border, flex: isMobile ? undefined : 1 }, isMobile && { minWidth: 0 }]}>
                  <View style={s.panelHeader}>
                    <Text style={[s.panelTitle, { color: C.onSurface }]}>Players in Match ({players.length})</Text>
                  </View>
                  <View style={{ gap: 10 }}>
                    {players.map((p, idx) => {
                      const canOpenProfile = !p.isBot && /^[0-9a-f-]{36}$/i.test(String(p.id || p.userId || ''));
                      const profileId = String(p.id || p.userId || '');
                      return (
                        <View key={profileId || idx} style={[s.playerCard, { backgroundColor: C.surfaceContainerLowest, borderColor: C.border }]}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                            <Avatar uri={p.avatar} name={p.display_name || p.username} size={40} showOnlineDot={!p.banned} />
                            <View style={{ flex: 1, minWidth: 0 }}>
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                <Text style={{ color: C.onSurface, fontSize: 13, fontWeight: '800', flexShrink: 1 }} numberOfLines={1}>
                                  {p.display_name || p.username || `Player ${idx + 1}`}
                                </Text>
                                {p.slot && <AdminPill tone="brand">{p.slot}</AdminPill>}
                                {p.isBot && <AdminPill tone="gold">BOT</AdminPill>}
                              </View>
                              <Text style={{ color: C.onSurfaceVariant, fontSize: 11 }} numberOfLines={1}>
                                @{p.username || 'player'} {p.number ? `· ${p.number}` : ''}
                              </Text>
                            </View>
                          </View>

                          {!p.isBot && (
                            <View style={s.playerStatsGrid}>
                              <View style={[s.playerStatItem, { minWidth: 0 }]}>
                                <Text style={[s.subLabel, { color: C.onSurfaceVariant }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>AVAILABLE</Text>
                                <Text style={{ color: C.success, fontSize: 12, fontWeight: '800' }} numberOfLines={1}>{fmtETB(p.available_balance)}</Text>
                              </View>
                              <View style={[s.playerStatItem, { minWidth: 0 }]}>
                                <Text style={[s.subLabel, { color: C.onSurfaceVariant }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>WITHDRAWABLE</Text>
                                <Text style={{ color: C.onSurface, fontSize: 12, fontWeight: '800' }} numberOfLines={1}>{fmtETB(p.withdrawable_balance)}</Text>
                              </View>
                              <View style={[s.playerStatItem, { minWidth: 0 }]}>
                                <Text style={[s.subLabel, { color: C.onSurfaceVariant }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>RECORD</Text>
                                <Text style={{ color: goldFg, fontSize: 12, fontWeight: '800' }} numberOfLines={1}>
                                  {p.total_wins ?? 0}W / {p.total_games ?? 0}G
                                </Text>
                              </View>
                            </View>
                          )}

                          {canOpenProfile && (
                            <TouchableOpacity
                              onPress={() => {
                                onClose();
                                onOpenUserDetail(profileId);
                              }}
                              style={[s.user360Btn, { borderColor: alpha(C.primary, 0.35), backgroundColor: alpha(C.primary, 0.08) }]}
                            >
                              <Text style={{ color: C.primary, fontSize: 11.5, fontWeight: '800' }}>Open Full User 360</Text>
                              <Ionicons name="arrow-forward" size={13} color={C.primary} />
                            </TouchableOpacity>
                          )}
                        </View>
                      );
                    })}
                  </View>
                </View>
              </View>
            </ScrollView>
          )}

          {/* Footer Actions */}
          <View style={[s.footer, { borderTopColor: C.border }]}>
            <AdminButton tone="ghost" onPress={onClose}>
              Close
            </AdminButton>
            <AdminButton
              tone="danger"
              icon="close-circle-outline"
              loading={cancelingMatchId === target.matchId}
              onPress={() => onRequestCancel(target.gameType || 'xo', target.matchId)}
            >
              Cancel & Refund Match
            </AdminButton>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 16, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  card: {
    width: '100%',
    maxWidth: 960,
    maxHeight: '90%',
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerState: {
    paddingVertical: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  metricBox: {
    flex: 1,
    minWidth: 125,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
  },
  metricLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  metricVal: {
    fontSize: 15,
    fontWeight: '800',
    marginTop: 2,
  },
  mainGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  panelBox: {
    minWidth: 280,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  panelTitle: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  xoBoard: {
    width: 198,
    height: 198,
    borderRadius: 12,
    borderWidth: 1.5,
    flexDirection: 'row',
    flexWrap: 'wrap',
    overflow: 'hidden',
  },
  xoCell: {
    width: '33.333%',
    height: '33.333%',
    borderWidth: 0.75,
    alignItems: 'center',
    justifyContent: 'center',
  },
  xoMark: {
    fontSize: 28,
    fontWeight: '900',
  },
  timerPill: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  subLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  moveChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  scoreBoard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
  },
  roundRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  spinSliceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
  },
  playerCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  playerStatsGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  playerStatItem: {
    flex: 1,
  },
  user360Btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
  },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
});
