import React from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAdminTheme } from '../../constants/adminTheme';
import Avatar from '../ui/Avatar';
import { AdminPill, alpha, darkenHex } from './ui';
import type { LiveMatchTarget } from './LiveGameInspectorModal';

interface LiveMatchesTableProps {
  matches: any[];
  onInspect: (target: LiveMatchTarget) => void;
  onCancel: (gameType: string, matchId: string) => void;
  cancelingMatchId?: string | null;
}

const fmtETB = (n: number | undefined | null) => `${Number(n || 0).toLocaleString()} ETB`;

export default function LiveMatchesTable({
  matches,
  onInspect,
  onCancel,
  cancelingMatchId,
}: LiveMatchesTableProps) {
  const { theme: C, isDark } = useAdminTheme();
  const cyanFg = isDark ? C.accentCyan : darkenHex(C.accentCyan, 0.42);
  const errFg = isDark ? C.error : darkenHex(C.error, 0.25);

  if (!matches || matches.length === 0) {
    return (
      <View style={[s.emptyWrap, { borderColor: C.border, backgroundColor: C.surfaceContainerLowest }]}>
        <Ionicons name="game-controller-outline" size={22} color={C.onSurfaceVariant} />
        <Text style={{ color: C.onSurfaceVariant, fontSize: 12, fontWeight: '600' }}>
          No live matches in progress right now.
        </Text>
      </View>
    );
  }

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ minWidth: '100%' }}>
      <View style={{ minWidth: 780, width: '100%', gap: 8 }}>
        {/* Column Header Strip */}
        <View style={[s.headRow, { borderColor: C.border, backgroundColor: C.surfaceContainerLow }]}>
          <Text style={[s.th, { flex: 0.9, color: C.onSurfaceVariant }]}>ROOM ID</Text>
          <Text style={[s.th, { flex: 1.2, color: C.onSurfaceVariant }]}>GAME & STAKE</Text>
          <Text style={[s.th, { flex: 1.8, color: C.onSurfaceVariant }]}>PLAYERS</Text>
          <Text style={[s.th, { flex: 1.35, color: C.onSurfaceVariant }]}>LIVE PROGRESS</Text>
          <Text style={[s.th, { flex: 1.1, color: C.onSurfaceVariant }]}>POT / MODE</Text>
          <Text style={[s.th, { flex: 1.0, color: C.onSurfaceVariant, textAlign: 'right' }]}>ACTIONS</Text>
        </View>

        {/* Rows matching structured table-card pattern */}
        {matches.map((g, idx) => {
          const roomId = String(g.matchId || g.id || idx);
          const gType = String(g.gameType || 'xo').toLowerCase();
          const isCanceling = cancelingMatchId === roomId;

          let typeLabel = 'XO BATTLE';
          let typeColor = C.accentCyan;
          if (gType === 'rps') {
            typeLabel = 'RPS DUEL';
            typeColor = '#F43F5E';
          } else if (gType === 'spin') {
            typeLabel = g.mode === '5_PLAYER' || g.maxPlayers === 5 ? '5P SPIN' : 'REAL SPIN';
            typeColor = C.accentGold;
          }

          // Progress calculation
          let progressLabel = 'Live';
          let progressPct = 45;
          if (gType === 'xo') {
            const moves = Number(g.movesCount || 0);
            progressPct = Math.max(12, Math.round((moves / 9) * 100));
            progressLabel = `Turn ${g.turn || 'X'} · ${moves}/9`;
          } else if (gType === 'rps') {
            const rd = Number(g.currentRound || 1);
            const best = Number(g.bestOf || 3);
            progressPct = Math.max(20, Math.round((rd / best) * 100));
            progressLabel = `R${rd}/${best} · ${g.scoreP1 || 0}-${g.scoreP2 || 0}`;
          } else if (gType === 'spin') {
            const cnt = Number(g.playersCount || g.players?.length || 0);
            const max = Number(g.maxPlayers || 5);
            progressPct = Math.max(18, Math.round((cnt / Math.max(1, max)) * 100));
            progressLabel = `${g.countdown || 0}s left · ${cnt} seated`;
          }

          const spinPlayers = Array.isArray(g.players) ? g.players : [];
          const playersTitle =
            gType === 'spin'
              ? `${spinPlayers.length || g.playersCount || 0} players seated`
              : `${g.player1Name || 'Player 1'} vs ${g.player2Name || 'Player 2'}`;

          const potVal = Number(g.pot || (g.betAmount ? g.betAmount * 2 : 0));

          return (
            <TouchableOpacity
              key={`${gType}_${roomId}`}
              activeOpacity={0.82}
              onPress={() => onInspect({ gameType: gType, matchId: roomId })}
              style={[
                s.rowCard,
                {
                  backgroundColor: C.surfaceContainerLowest,
                  borderColor: C.border,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Inspect live ${typeLabel} match ${roomId}`}
            >
              {/* Col 1: Room ID */}
              <View style={{ flex: 0.9, minWidth: 0 }}>
                <Text style={[s.roomIdText, { color: C.onSurface }]} numberOfLines={1}>
                  #{roomId.slice(0, 8).toUpperCase()}
                </Text>
                <Text style={{ color: C.onSurfaceVariant, fontSize: 10 }} numberOfLines={1}>
                  Click to watch
                </Text>
              </View>

              {/* Col 2: Game Type & Entry Stake */}
              <View style={{ flex: 1.2, minWidth: 0, gap: 3 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <View style={[s.typeBadge, { backgroundColor: alpha(typeColor, 0.14), borderColor: alpha(typeColor, 0.35) }]}>
                    <Text style={{ color: typeColor, fontSize: 10, fontWeight: '800' }}>{typeLabel}</Text>
                  </View>
                </View>
                <Text style={{ color: C.onSurface, fontSize: 11.5, fontWeight: '700' }}>
                  {fmtETB(g.betAmount || 0)} stake
                </Text>
              </View>

              {/* Col 3: Overlapping Avatars + Names */}
              <View style={{ flex: 1.8, flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 0 }}>
                <View style={s.avatarStack}>
                  {gType === 'spin' ? (
                    spinPlayers.slice(0, 3).map((p: any, pIdx: number) => (
                      <View key={pIdx} style={[s.stackedAvatar, pIdx > 0 && { marginLeft: -10, borderColor: C.surfaceContainerLowest }]}>
                        <Avatar uri={p.avatar} name={p.username || `P${pIdx + 1}`} size={26} />
                      </View>
                    ))
                  ) : (
                    <>
                      <View style={[s.stackedAvatar, { borderColor: C.surfaceContainerLowest }]}>
                        <Avatar uri={g.player1Avatar} name={g.player1Name || 'P1'} size={26} />
                      </View>
                      <View style={[s.stackedAvatar, { marginLeft: -10, borderColor: C.surfaceContainerLowest }]}>
                        <Avatar uri={g.player2Avatar} name={g.player2Name || 'P2'} size={26} />
                      </View>
                    </>
                  )}
                </View>
                <Text style={{ color: C.onSurface, fontSize: 12, fontWeight: '700', flex: 1 }} numberOfLines={1}>
                  {playersTitle}
                </Text>
              </View>

              {/* Col 4: Live Status Pill & Progress Bar */}
              <View style={{ flex: 1.35, gap: 5, minWidth: 0 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <AdminPill tone="positive" dot>
                    Live
                  </AdminPill>
                  <Text style={{ color: C.onSurfaceVariant, fontSize: 10.5, fontWeight: '700', flexShrink: 1 }} numberOfLines={1}>
                    {progressLabel}
                  </Text>
                </View>
                <View style={[s.progressTrack, { backgroundColor: C.border }]}>
                  <View style={[s.progressFill, { width: `${Math.min(100, progressPct)}%`, backgroundColor: typeColor }]} />
                </View>
              </View>

              {/* Col 5: Pot & State */}
              <View style={{ flex: 1.1, minWidth: 0 }}>
                <Text style={{ color: C.success, fontSize: 12, fontWeight: '800' }}>{fmtETB(potVal)}</Text>
                <Text style={{ color: C.onSurfaceVariant, fontSize: 10 }} numberOfLines={1}>
                  {String(g.phase || g.status || 'ongoing').toUpperCase()}
                </Text>
              </View>

              {/* Col 6: Actions */}
              <View style={{ flex: 1.0, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}>
                <TouchableOpacity
                  onPress={(e) => {
                    e?.stopPropagation?.();
                    onInspect({ gameType: gType, matchId: roomId });
                  }}
                  hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                  style={[s.actionBtn, { borderColor: alpha(cyanFg, 0.35), backgroundColor: alpha(C.accentCyan, isDark ? 0.1 : 0.14) }]}
                  accessibilityRole="button"
                  accessibilityLabel="View live match details"
                >
                  <Ionicons name="eye-outline" size={14} color={cyanFg} />
                  <Text style={{ color: cyanFg, fontSize: 10.5, fontWeight: '800' }}>Details</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={(e) => {
                    e?.stopPropagation?.();
                    onCancel(gType, roomId);
                  }}
                  disabled={isCanceling}
                  hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                  style={[s.actionBtn, { borderColor: alpha(errFg, 0.35), backgroundColor: alpha(C.error, isDark ? 0.12 : 0.14) }]}
                  accessibilityRole="button"
                  accessibilityLabel="Cancel and refund match"
                >
                  {isCanceling ? (
                    <ActivityIndicator size="small" color={errFg} />
                  ) : (
                    <Ionicons name="close-circle-outline" size={14} color={errFg} />
                  )}
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  emptyWrap: {
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 10,
  },
  th: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 10,
  },
  roomIdText: {
    fontSize: 12,
    fontWeight: '800',
  },
  typeBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stackedAvatar: {
    borderRadius: 999,
    borderWidth: 2,
    overflow: 'hidden',
  },
  progressTrack: {
    width: '100%',
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 7,
    borderWidth: 1,
  },
});
