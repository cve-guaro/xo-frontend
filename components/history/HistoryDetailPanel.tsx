import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import SpinWheel from "../game/SpinWheel";
import Avatar from "../ui/Avatar";

export type Move = {
  index: number;
  symbol: "X" | "O";
};

export type HistoryGameItem = {
  id: string;
  created_at: string;
  finished_at: string | null;
  bet_amount: number;
  players: string[];
  moves: Move[];
  winner?: string;
  result?: "win" | "loss" | "abandoned";
  is_winner?: boolean;
  is_abandoned?: boolean;
  px_name?: string;
  po_name?: string;
  px_num?: string;
  po_num?: string;
  game_type?: string;
};

export interface HistoryDetailPanelProps {
  selectedRound: any;
  selectedGame: HistoryGameItem | null;
  selectedRps?: any | null;
  myId?: string | null;
  user: any;
  isEN?: boolean;
  onCloseSpin: () => void;
  onCloseGame: () => void;
  onCloseRps?: () => void;
  isSpinReplayPlaying: boolean;
  setIsSpinReplayPlaying: (val: boolean | ((prev: boolean) => boolean)) => void;
  currentMoveStep: number;
  setCurrentMoveStep: (val: number | ((prev: number) => number)) => void;
  isPlayingReplay: boolean;
  setIsPlayingReplay: (val: boolean | ((prev: boolean) => boolean)) => void;
}

function formatWhen(iso: string) {
  const d = new Date(iso);
  try {
    return d.toLocaleString(undefined, {
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return d.toLocaleString();
  }
}

function getDuration(start: string, end: string | null) {
  if (!end) return "00:30";
  const diffMs = new Date(end).getTime() - new Date(start).getTime();
  const diffSec = Math.max(0, Math.floor(diffMs / 1000));
  const min = String(Math.floor(diffSec / 60)).padStart(2, "0");
  const sec = String(diffSec % 60).padStart(2, "0");
  return `${min}:${sec}`;
}

function getBoardForStep(moves: Move[], step: number) {
  const board = Array(9).fill(null);
  if (!moves || !Array.isArray(moves)) return board;
  const clampedStep = Math.min(step, moves.length);
  for (let i = 0; i < clampedStep; i++) {
    const move = moves[i];
    if (move && typeof move.index === "number" && move.index >= 0 && move.index < 9) {
      board[move.index] = move.symbol;
    }
  }
  return board;
}

function OutcomeBadge({ isWin, isSpin = false, isEN = true }: { isWin: boolean; isSpin?: boolean; isEN?: boolean }) {
  const color = isWin ? "#34D399" : isSpin ? "#94A3B8" : "#F87171";
  const bg = isWin ? "rgba(52, 211, 153, 0.14)" : isSpin ? "rgba(148, 163, 184, 0.12)" : "rgba(248, 113, 113, 0.12)";
  const border = isWin ? "rgba(52, 211, 153, 0.35)" : isSpin ? "rgba(148, 163, 184, 0.25)" : "rgba(248, 113, 113, 0.30)";
  const icon = isWin ? "trophy" : isSpin ? "disc-outline" : "close-circle-outline";
  const label = isWin ? (isEN ? "Winner" : "አሸናፊ") : isSpin ? (isEN ? "Played" : "ተጫውቷል") : (isEN ? "Defeat" : "ሽንፈት");

  return (
    <View style={[s.outcomeBadge, { backgroundColor: bg, borderColor: border }]}>
      <Ionicons name={icon as any} size={15} color={color} />
      <Text style={[s.outcomeText, { color }]}>{label}</Text>
    </View>
  );
}

export function HistoryDetailPanel({
  selectedRound,
  selectedGame,
  selectedRps,
  myId,
  user,
  isEN = true,
  onCloseSpin,
  onCloseGame,
  onCloseRps,
  isSpinReplayPlaying,
  setIsSpinReplayPlaying,
  currentMoveStep,
  setCurrentMoveStep,
  isPlayingReplay,
  setIsPlayingReplay,
}: HistoryDetailPanelProps) {
  if (selectedRound) {
    const isWin =
      selectedRound.winner_id === myId ||
      selectedRound.winner_name === user?.username ||
      (selectedRound.is_winner !== undefined && selectedRound.is_winner);
    const modeLabel =
      selectedRound.mode_label || (selectedRound.config_id === 2 ? "Rail Spin" : "5-Player Spin");
    const pot = Number(selectedRound.pot_amount || 0);
    const prize = Number(selectedRound.prize_amount || 0);
    const entryFee = Number(selectedRound.bet_amount || 100);
    const roundPlayers = Array.isArray(selectedRound.players) ? selectedRound.players : [];

    const mappedPlayers = roundPlayers.map((p: any, idx: number) => ({
      userId: p.userId || p.id || String(idx),
      username: p.username || `Player ${idx + 1}`,
      seatIndex: p.seatIndex ?? idx,
      avatar: p.avatar,
    }));

    const winningSlice = mappedPlayers.findIndex(
      (p: any) => p.username === selectedRound.winner_name
    );

    return (
      <View style={s.card}>
        <View style={s.panelHeader}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={s.panelTitle} numberOfLines={1}>{modeLabel}</Text>
            <Text style={s.panelSubtitle}>{formatWhen(selectedRound.created_at)}</Text>
          </View>
          <TouchableOpacity
            onPress={onCloseSpin}
            style={s.closeIconBtn}
            accessibilityRole="button"
            accessibilityLabel={isEN ? "Close round details" : "ዝጋ"}
          >
            <Ionicons name="close" size={18} color="#CBD5E1" />
          </TouchableOpacity>
        </View>

        <View style={s.badgeRow}>
          <OutcomeBadge isWin={Boolean(isWin)} isSpin={!isWin} isEN={isEN} />
          <View style={s.modeBadge}>
            <Text style={s.modeBadgeText}>{isEN ? "Spin & Win" : "ስፒን"}</Text>
          </View>
        </View>

        <View style={s.prizeShowcase}>
          <Text style={s.showcaseLabel}>{isEN ? "Total prize" : "ጠቅላላ ሽልማት"}</Text>
          <Text style={s.showcaseAmount}>{prize.toLocaleString()} ETB</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 }}>
            <Ionicons name="trophy" size={13} color="#F5B642" />
            <Text style={s.showcaseWinner}>
              @{selectedRound.winner_name || "—"}
            </Text>
          </View>
        </View>

        <View style={s.statLinesGroup}>
          <View style={s.statLineRow}>
            <Text style={s.statLineLabel}>{isEN ? "Pot amount" : "ጠቅላላ ገንዘብ"}</Text>
            <Text style={s.statLineVal}>{pot.toLocaleString()} ETB</Text>
          </View>
          <View style={s.statLineRow}>
            <Text style={s.statLineLabel}>{isEN ? "Entry stake" : "መግቢያ"}</Text>
            <Text style={s.statLineVal}>{entryFee.toLocaleString()} ETB</Text>
          </View>
          <View style={s.statLineRow}>
            <Text style={s.statLineLabel}>{isEN ? "Round ID" : "መለያ"}</Text>
            <Text style={s.statLineVal}>
              #SPIN-{String(selectedRound.round_id || selectedRound.id || "").slice(-6).toUpperCase()}
            </Text>
          </View>
        </View>

        <Text style={s.sectionHeader}>
          {isEN ? `Participants (${mappedPlayers.length})` : `ተሳታፊዎች (${mappedPlayers.length})`}
        </Text>
        <View style={s.playersWrap}>
          {mappedPlayers.map((p: any, idx: number) => {
            const isWinner = p.username === selectedRound.winner_name;
            return (
              <View
                key={p.userId || idx}
                style={[
                  s.playerChip,
                  isWinner && {
                    backgroundColor: "rgba(52, 211, 153, 0.12)",
                    borderColor: "rgba(52, 211, 153, 0.35)",
                  },
                ]}
              >
                <Ionicons
                  name={isWinner ? "trophy" : "person-outline"}
                  size={12}
                  color={isWinner ? "#34D399" : "#94A3B8"}
                />
                <Text style={[s.playerChipText, isWinner && { color: "#34D399" }]}>
                  {p.username}
                </Text>
              </View>
            );
          })}
        </View>

        <Text style={[s.sectionHeader, { marginBottom: 6 }]}>{isEN ? "Wheel replay" : "ድጋሚ እይታ"}</Text>
        <View style={{ alignItems: "center", justifyContent: "center", marginVertical: 8 }}>
          <SpinWheel
            size={180}
            players={mappedPlayers}
            isSpinning={isSpinReplayPlaying}
            winningSlice={winningSlice >= 0 ? winningSlice : 0}
            status={isSpinReplayPlaying ? "spinning" : "resolved"}
            mode={selectedRound.config_id === 2 ? "RAIL" : "5_PLAYER"}
            onSpinComplete={() => setIsSpinReplayPlaying(false)}
          />
        </View>

        <View style={s.replayControlsRow}>
          <TouchableOpacity
            onPress={() => setIsSpinReplayPlaying(false)}
            style={s.replayControlBtn}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={isEN ? "Reset spin replay" : "እንደገና አስጀምር"}
          >
            <Ionicons name="refresh" size={16} color="#FFFFFF" />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setIsSpinReplayPlaying((prev) => !prev)}
            style={[s.replayControlBtn, s.replayPlayBtn]}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={isSpinReplayPlaying ? "Pause spin replay" : "Play spin replay"}
          >
            <Ionicons name={isSpinReplayPlaying ? "pause" : "play"} size={18} color="#060613" />
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (selectedGame) {
    const isWin =
      selectedGame.is_winner === true ||
      (selectedGame.is_winner === undefined &&
        selectedGame.winner != null &&
        String(selectedGame.winner).toLowerCase() === String(myId || "").toLowerCase());
    const isPlayerX = selectedGame.players && selectedGame.players[0] === myId;
    const myMark = isPlayerX ? "X" : "O";
    const oppMark = myMark === "X" ? "O" : "X";
    const opponentName = isPlayerX
      ? selectedGame.po_name || "Opponent"
      : selectedGame.px_name || "Opponent";
    const duration = getDuration(selectedGame.created_at, selectedGame.finished_at);
    const roomId = `XO-${selectedGame.id.slice(-4).toUpperCase()}`;
    const boardState = getBoardForStep(selectedGame.moves, currentMoveStep);
    const stake = Number(selectedGame.bet_amount || 0);
    const prize = isWin ? Math.round(stake * 1.6) : 0;

    return (
      <View style={s.card}>
        <View style={s.panelHeader}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={s.panelTitle}>{isEN ? "XO Battle 1v1" : "XO 1v1"}</Text>
            <Text style={s.panelSubtitle}>{formatWhen(selectedGame.created_at)}</Text>
          </View>
          <TouchableOpacity
            onPress={onCloseGame}
            style={s.closeIconBtn}
            accessibilityRole="button"
            accessibilityLabel={isEN ? "Close match details" : "ዝጋ"}
          >
            <Ionicons name="close" size={18} color="#CBD5E1" />
          </TouchableOpacity>
        </View>

        <View style={s.badgeRow}>
          <OutcomeBadge isWin={Boolean(isWin)} isEN={isEN} />
          <View style={s.modeBadge}>
            <Text style={s.modeBadgeText}>{roomId}</Text>
          </View>
        </View>

        {/* Opponent VS card */}
        <View style={s.sideVsContainer}>
          <View style={s.vsPlayerCol}>
            <Avatar uri={user?.avatar} name={user?.username || "You"} size={38} />
            <Text style={s.sidePlayerName} numberOfLines={1}>
              @{user?.username || "You"}
            </Text>
            <Text style={[s.sideMarkIndicator, { color: "#00DAF3" }]}>{myMark}</Text>
          </View>

          <View style={s.vsCenterBadge}>
            <Text style={s.sideVsText}>VS</Text>
          </View>

          <View style={s.vsPlayerCol}>
            <Avatar name={opponentName} size={38} />
            <Text style={s.sidePlayerName} numberOfLines={1}>
              @{opponentName}
            </Text>
            <Text style={[s.sideMarkIndicator, { color: "#F5B642" }]}>{oppMark}</Text>
          </View>
        </View>

        <View style={s.statLinesGroup}>
          <View style={s.statLineRow}>
            <Text style={s.statLineLabel}>{isEN ? "Stake" : "ውርርድ"}</Text>
            <Text style={s.statLineVal}>{stake.toLocaleString()} ETB</Text>
          </View>
          <View style={s.statLineRow}>
            <Text style={s.statLineLabel}>{isEN ? "Result" : "ውጤት"}</Text>
            <Text style={[s.statLineVal, { color: isWin ? "#34D399" : "#94A3B8" }]}>
              {isWin ? `+${prize.toLocaleString()} ETB` : `-${stake.toLocaleString()} ETB`}
            </Text>
          </View>
          <View style={s.statLineRow}>
            <Text style={s.statLineLabel}>{isEN ? "Duration" : "ቆይታ"}</Text>
            <Text style={s.statLineVal}>{duration}</Text>
          </View>
          <View style={s.statLineRow}>
            <Text style={s.statLineLabel}>{isEN ? "Match ID" : "መለያ"}</Text>
            <Text style={s.statLineVal}>#XO-{selectedGame.id.slice(-6).toUpperCase()}</Text>
          </View>
        </View>

        <Text style={s.sectionHeader}>{isEN ? "Board replay" : "የቦርድ ድጋሚ እይታ"}</Text>
        <View style={s.boardContainerCenter}>
          <View style={s.boardGrid}>
            {boardState.map((cell, idx) => {
              const isCellX = cell === "X";
              const isCellO = cell === "O";
              return (
                <View
                  key={idx}
                  style={[
                    s.boardCell,
                    isCellX && s.boardCellX,
                    isCellO && s.boardCellO,
                  ]}
                >
                  <Text
                    style={[
                      s.boardCellText,
                      isCellX && s.boardCellTextX,
                      isCellO && s.boardCellTextO,
                    ]}
                  >
                    {cell || ""}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>

        <Text style={s.replayStepText}>
          {isEN
            ? `Move ${currentMoveStep} of ${selectedGame.moves ? selectedGame.moves.length : 0}`
            : `እንቅስቃሴ ${currentMoveStep} ከ ${selectedGame.moves ? selectedGame.moves.length : 0}`}
        </Text>

        <View style={s.replayControlsRow}>
          <TouchableOpacity
            onPress={() => {
              setIsPlayingReplay(false);
              setCurrentMoveStep((prev) => Math.max(0, prev - 1));
            }}
            style={s.replayControlBtn}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={isEN ? "Previous move" : "ቀዳሚ"}
          >
            <Ionicons name="play-back" size={16} color="#FFFFFF" />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              const total = selectedGame.moves?.length || 0;
              if (currentMoveStep >= total) {
                setCurrentMoveStep(0);
                setIsPlayingReplay(true);
              } else {
                setIsPlayingReplay((prev) => !prev);
              }
            }}
            style={[s.replayControlBtn, s.replayPlayBtn]}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={isPlayingReplay ? "Pause replay" : "Play replay"}
          >
            <Ionicons name={isPlayingReplay ? "pause" : "play"} size={18} color="#060613" />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              setIsPlayingReplay(false);
              setCurrentMoveStep((prev) => Math.min(selectedGame.moves?.length || 0, prev + 1));
            }}
            style={s.replayControlBtn}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={isEN ? "Next move" : "ቀጣይ"}
          >
            <Ionicons name="play-forward" size={16} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (selectedRps) {
    const isWin = String(selectedRps.winner_id || "").toLowerCase() === String(myId || "").toLowerCase();
    const isP1 = String(selectedRps.player_1 || "").toLowerCase() === String(myId || "").toLowerCase();
    const myName = isP1
      ? selectedRps.p1_username || user?.username || "You"
      : selectedRps.p2_username || user?.username || "You";
    const oppName = isP1
      ? selectedRps.p2_username || "Opponent"
      : selectedRps.p1_username || "Opponent";
    const myScore = isP1 ? Number(selectedRps.score_p1 || 0) : Number(selectedRps.score_p2 || 0);
    const oppScore = isP1 ? Number(selectedRps.score_p2 || 0) : Number(selectedRps.score_p1 || 0);
    const stake = Number(selectedRps.stake_amount || 0);
    const prize = Number(selectedRps.prize_amount || 0);
    const pot = Number(selectedRps.pot_amount || stake * 2);
    const matchId = `#RPS-${String(selectedRps.id || "").slice(-4).toUpperCase()}`;

    return (
      <View style={s.card}>
        <View style={s.panelHeader}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={s.panelTitle}>{isEN ? "Rock Paper Scissors" : "RPS ጨዋታ"}</Text>
            <Text style={s.panelSubtitle}>{formatWhen(selectedRps.created_at)}</Text>
          </View>
          <TouchableOpacity
            onPress={onCloseRps || onCloseGame}
            style={s.closeIconBtn}
            accessibilityRole="button"
            accessibilityLabel={isEN ? "Close RPS match details" : "ዝጋ"}
          >
            <Ionicons name="close" size={18} color="#CBD5E1" />
          </TouchableOpacity>
        </View>

        <View style={s.badgeRow}>
          <OutcomeBadge isWin={Boolean(isWin)} isEN={isEN} />
          <View style={s.modeBadge}>
            <Text style={s.modeBadgeText}>{isEN ? "Best of 3" : "ከ 3 ምርጥ"}</Text>
          </View>
        </View>

        <View style={s.sideVsContainer}>
          <View style={s.vsPlayerCol}>
            <Avatar uri={user?.avatar} name={myName} size={38} />
            <Text style={s.sidePlayerName} numberOfLines={1}>
              @{myName}
            </Text>
            <Text style={[s.sideMarkIndicator, { color: "#00DAF3" }]}>{myScore}</Text>
          </View>

          <View style={s.vsCenterBadge}>
            <Text style={s.sideVsText}>{myScore} - {oppScore}</Text>
          </View>

          <View style={s.vsPlayerCol}>
            <Avatar name={oppName} size={38} />
            <Text style={s.sidePlayerName} numberOfLines={1}>
              @{oppName}
            </Text>
            <Text style={[s.sideMarkIndicator, { color: "#F87171" }]}>{oppScore}</Text>
          </View>
        </View>

        <View style={s.statLinesGroup}>
          <View style={s.statLineRow}>
            <Text style={s.statLineLabel}>{isEN ? "Stake" : "ውርርድ"}</Text>
            <Text style={s.statLineVal}>{stake.toLocaleString()} ETB</Text>
          </View>
          <View style={s.statLineRow}>
            <Text style={s.statLineLabel}>{isEN ? "Total pot" : "ጠቅላላ ገንዘብ"}</Text>
            <Text style={[s.statLineVal, { color: "#F5B642" }]}>{pot.toLocaleString()} ETB</Text>
          </View>
          <View style={s.statLineRow}>
            <Text style={s.statLineLabel}>{isEN ? "Prize" : "ሽልማት"}</Text>
            <Text style={[s.statLineVal, { color: isWin ? "#34D399" : "#94A3B8" }]}>
              {isWin ? `+${prize.toLocaleString()} ETB` : "0 ETB"}
            </Text>
          </View>
          <View style={s.statLineRow}>
            <Text style={s.statLineLabel}>{isEN ? "Match ID" : "መለያ"}</Text>
            <Text style={s.statLineVal}>{matchId}</Text>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={[s.card, { alignItems: "center", justifyContent: "center", minHeight: 360 }]}>
      <Ionicons name="information-circle-outline" size={32} color="rgba(255,255,255,0.22)" />
      <Text style={{ color: "#64748B", marginTop: 10, fontSize: 13, fontWeight: "600" }}>
        {isEN ? "Select a match to view details" : "ዝርዝሩን ለማየት ጨዋታ ይምረጡ"}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: "#0D1320",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    padding: 18,
  },
  panelHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },
  panelTitle: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "800",
  },
  panelSubtitle: {
    color: "#8B8FA8",
    fontSize: 12,
    fontWeight: "500",
    marginTop: 2,
  },
  closeIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#16162A",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  badgeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 14,
    marginBottom: 16,
  },
  outcomeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  outcomeText: {
    fontSize: 12,
    fontWeight: "700",
  },
  modeBadge: {
    backgroundColor: "#16162A",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  modeBadgeText: {
    color: "#94A3B8",
    fontSize: 11,
    fontWeight: "700",
  },
  prizeShowcase: {
    backgroundColor: "rgba(0, 218, 243, 0.07)",
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(0, 218, 243, 0.22)",
    marginBottom: 16,
    alignItems: "center",
  },
  showcaseLabel: {
    color: "#8B8FA8",
    fontSize: 11,
    fontWeight: "600",
  },
  showcaseAmount: {
    color: "#00DAF3",
    fontSize: 26,
    fontWeight: "800",
    marginTop: 2,
  },
  showcaseWinner: {
    color: "#F5B642",
    fontSize: 12.5,
    fontWeight: "700",
  },
  statLinesGroup: {
    gap: 10,
    marginBottom: 18,
    backgroundColor: "#10141E",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#202738",
    padding: 14,
  },
  statLineRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  statLineLabel: {
    color: "#8B8FA8",
    fontSize: 12,
    fontWeight: "600",
  },
  statLineVal: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
    flexShrink: 1,
    textAlign: "right",
  },
  sectionHeader: {
    color: "#8B8FA8",
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 10,
  },
  playersWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 16,
  },
  playerChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#10141E",
    borderWidth: 1,
    borderColor: "#202738",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  playerChipText: {
    color: "#E2E8F0",
    fontSize: 11.5,
    fontWeight: "600",
  },
  sideVsContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    backgroundColor: "#10141E",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#202738",
    paddingVertical: 14,
    paddingHorizontal: 12,
    marginBottom: 16,
  },
  vsPlayerCol: {
    flex: 1,
    alignItems: "center",
    minWidth: 0,
    gap: 4,
  },
  vsCenterBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  sidePlayerName: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
  },
  sideMarkIndicator: {
    fontSize: 12,
    fontWeight: "800",
  },
  sideVsText: {
    color: "#94A3B8",
    fontSize: 11,
    fontWeight: "800",
  },
  boardContainerCenter: {
    alignItems: "center",
    marginBottom: 16,
  },
  boardGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    width: 216,
    height: 216,
    gap: 6,
  },
  boardCell: {
    width: 68,
    height: 68,
    backgroundColor: "#0F172A",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#1E293B",
  },
  boardCellX: {
    backgroundColor: "rgba(248, 113, 113, 0.14)",
    borderColor: "rgba(248, 113, 113, 0.30)",
  },
  boardCellO: {
    backgroundColor: "rgba(52, 211, 153, 0.14)",
    borderColor: "rgba(52, 211, 153, 0.30)",
  },
  boardCellText: {
    fontSize: 24,
    fontWeight: "800",
  },
  boardCellTextX: {
    color: "#F87171",
  },
  boardCellTextO: {
    color: "#34D399",
  },
  replayStepText: {
    color: "#8B8FA8",
    fontSize: 12,
    fontWeight: "600",
    textAlign: "center",
    marginBottom: 12,
  },
  replayControlsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
    marginBottom: 8,
  },
  replayControlBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#0F172A",
    borderWidth: 1,
    borderColor: "#1E293B",
    alignItems: "center",
    justifyContent: "center",
  },
  replayPlayBtn: {
    backgroundColor: "#00DAF3",
    borderColor: "#00DAF3",
  },
});
