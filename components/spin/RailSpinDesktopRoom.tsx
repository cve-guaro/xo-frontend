import React from "react";
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import SpinWheel, { getPlayerPalette } from "../game/SpinWheel";
import Avatar from "../ui/Avatar";

export interface RailSpinDesktopRoomProps {
  round: any;
  user: any;
  balance: number;
  screenW: number;
  screenState: string;
  isSpinning: boolean;
  winningSlice: number | null | undefined;
  pendingWinnerId: string | null | undefined;
  resultData: any;
  pendingResultDataRef: React.RefObject<any>;
  displayPlayers: any[];
  previewPlayers: any[];
  previewPot: number;
  spinDuration: number;
  onSpinComplete: () => void;
  speakingUserIds: string[];
  countdown: number;
  formatCountdown: (sec: number) => string;
  flashingUserIds: string[];
  reactions: any[];
  FloatingBetReactionBadge: React.ComponentType<{ reaction: any }>;
  onLeaveRoom: () => void;
  onOpenInviteModal: () => void;
  mutedPlayers: Set<string>;
  remoteMicMuted?: Record<string, boolean>;
  AnimatedUserMicButton?: React.ComponentType<any>;
  SpeakingWaveAnimation?: React.ComponentType<any>;
  onToggleMic: () => void;
  onToggleMutePlayer: (userId: string) => void;
  micMuted: boolean;
  masterSpeakerMuted: boolean;
  onToggleSpeaker: () => void;
  addAmount: number;
  setAddAmount: React.Dispatch<React.SetStateAction<number>>;
  betAmount: number;
  setBetAmount: React.Dispatch<React.SetStateAction<number>>;
  addLoading: boolean;
  joinLoading: boolean;
  onAddStake: (amount: number) => void;
  onJoinRoom: (mode: string, stake: number) => void;
  playCoinSound: () => void;
}

export const RailSpinDesktopRoom: React.FC<RailSpinDesktopRoomProps> = ({
  round,
  user,
  balance,
  screenW,
  screenState,
  isSpinning,
  winningSlice,
  pendingWinnerId,
  resultData,
  pendingResultDataRef,
  displayPlayers,
  previewPlayers,
  previewPot,
  spinDuration,
  onSpinComplete,
  speakingUserIds,
  countdown,
  formatCountdown,
  flashingUserIds,
  reactions,
  FloatingBetReactionBadge,
  onLeaveRoom,
  onOpenInviteModal,
  mutedPlayers,
  remoteMicMuted = {},
  AnimatedUserMicButton,
  SpeakingWaveAnimation,
  onToggleMic,
  onToggleMutePlayer,
  micMuted,
  masterSpeakerMuted,
  onToggleSpeaker,
  addAmount,
  setAddAmount,
  betAmount,
  setBetAmount,
  addLoading,
  joinLoading,
  onAddStake,
  onJoinRoom,
  playCoinSound,
}) => {
  const { height: screenH } = useWindowDimensions();
  const isCompactH = screenH < 820;
  const isNarrowDesktop = screenW < 1100;
  const maxWheelByH = Math.max(230, screenH - (isCompactH ? 310 : 350));
  const wheelSize = Math.round(
    Math.min(screenW * (isNarrowDesktop ? 0.30 : 0.33), maxWheelByH, 410)
  );

  const isSelfPlayer = (p: any) =>
    Boolean(p) &&
    (user?.id
      ? String(p.userId) === String(user.id)
      : Boolean(user?.username && p.username === user.username));

  const playersList = displayPlayers.length > 0 ? displayPlayers : previewPlayers;
  const myPlayer = playersList.find(isSelfPlayer);
  const myStake = myPlayer ? Number(myPlayer.stake || 0) : 0;
  const totalPotStake = playersList.reduce((s: number, p: any) => s + (Number(p.stake) || 0), 0);
  const myWinPercent = totalPotStake > 0 && myStake > 0 ? Math.round((myStake / totalPotStake) * 100) : 0;

  return (
    <View style={{ width: "100%", gap: isCompactH ? 10 : 14 }}>
      {/* Subheader Row */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: isCompactH ? 4 : 10 }}>
        {/* Left: Back button + Red aperture icon + Title + PUBLIC pill + Subtitle */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <TouchableOpacity
            onPress={onLeaveRoom}
            accessibilityRole="button"
            accessibilityLabel="Leave room"
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              backgroundColor: "rgba(15, 23, 42, 0.8)",
              borderWidth: 1,
              borderColor: "rgba(255, 255, 255, 0.12)",
              alignItems: "center",
              justifyContent: "center",
            }}
            activeOpacity={0.8}
          >
            <Ionicons name="arrow-back" size={20} color="#ffffff" />
          </TouchableOpacity>

          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              backgroundColor: "#ef4444",
              alignItems: "center",
              justifyContent: "center",
              shadowColor: "#ef4444",
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.5,
              shadowRadius: 8,
            }}
          >
            <Ionicons name="aperture" size={24} color="#ffffff" />
          </View>

          <View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text style={{ color: "#ffffff", fontSize: 20, fontWeight: "900", fontFamily: "Inter, sans-serif" }}>
                Real Spin
              </Text>
              <View
                style={{
                  backgroundColor: "rgba(16, 185, 129, 0.15)",
                  borderWidth: 1,
                  borderColor: "rgba(16, 185, 129, 0.4)",
                  paddingHorizontal: 8,
                  paddingVertical: 2.5,
                  borderRadius: 6,
                }}
              >
                <Text style={{ color: "#10b981", fontSize: 10, fontWeight: "900", letterSpacing: 0.6 }}>PUBLIC</Text>
              </View>
            </View>
            <Text style={{ color: "#64748b", fontSize: 11.5, fontWeight: "500", marginTop: 2 }}>
              Public room · Real ETB
            </Text>
          </View>
        </View>

        {/* Right: WALLET balance */}
        <View style={{ alignItems: "flex-end" }}>
          <Text style={{ color: "#64748b", fontSize: 9.5, fontWeight: "800", letterSpacing: 0.8, textTransform: "uppercase" }}>
            WALLET
          </Text>
          <Text style={{ color: "#ffffff", fontSize: 18, fontWeight: "900", fontFamily: "Space Grotesk, Inter, sans-serif", marginTop: 1 }}>
            {balance.toLocaleString()} ETB
          </Text>
        </View>
      </View>

      {/* Three Columns: Column 1 (Players & Winners), Column 2 (Pot & Wheel), Column 3 (Stake Controls) */}
      <View style={{ flexDirection: "row", gap: isNarrowDesktop ? 14 : (isCompactH ? 18 : 24), alignItems: "center", justifyContent: "center", width: "100%" }}>
        {/* COLUMN 1: PLAYERS & RECENT WINNERS (Left) */}
        <View style={{ flex: 1, minWidth: isNarrowDesktop ? 220 : 250, maxWidth: 330 }}>
          <View
            style={{
              backgroundColor: "#0c1021",
              borderRadius: 20,
              padding: isCompactH ? 14 : 18,
              borderWidth: 1,
              borderColor: "rgba(255, 255, 255, 0.08)",
            }}
          >
            <View>
              {/* Header Row: PLAYERS (count) + Invite */}
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: isCompactH ? 10 : 14 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Ionicons name="people-outline" size={17} color="#ef4444" />
                  <Text style={{ color: "#ffffff", fontSize: 13.5, fontWeight: "800", letterSpacing: 0.4 }}>
                    PLAYERS ({playersList.length})
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={onOpenInviteModal}
                  accessibilityRole="button"
                  accessibilityLabel="Invite friends"
                  hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 4,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: "rgba(239, 68, 68, 0.35)",
                    backgroundColor: "rgba(239, 68, 68, 0.12)",
                    minHeight: 36,
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                  }}
                  activeOpacity={0.8}
                >
                  <Ionicons name="person-add-outline" size={13} color="#f87171" />
                  <Text style={{ color: "#f87171", fontSize: 11, fontWeight: "700" }}>Invite</Text>
                </TouchableOpacity>
              </View>

              {/* Player Cards */}
              {playersList.length === 0 ? (
                <View style={{
                  paddingVertical: 36,
                  paddingHorizontal: 14,
                  borderRadius: 14,
                  backgroundColor: "rgba(255,255,255,0.02)",
                  borderWidth: 1,
                  borderColor: "rgba(255,255,255,0.06)",
                  alignItems: "center",
                  gap: 6,
                }}>
                  <Ionicons name="people-outline" size={24} color="#64748b" />
                  <Text style={{ color: "#94a3b8", fontSize: 13, fontWeight: "700" }}>No active players yet</Text>
                  <Text style={{ color: "#64748b", fontSize: 11.5, textAlign: "center" }}>
                    Place your stake on the right to enter this round
                  </Text>
                </View>
              ) : (
                <ScrollView
                  style={{ maxHeight: isCompactH ? 280 : 380 }}
                  showsVerticalScrollIndicator={true}
                  nestedScrollEnabled={true}
                  contentContainerStyle={{ gap: 8 }}
                >
                  {playersList.map((p, idx) => {
                    const isSelf = isSelfPlayer(p);
                    const isSelfMuted = isSelf ? micMuted : mutedPlayers.has(p.userId);
                    const isPlayerSpeaking = !isSelfMuted && speakingUserIds.includes(String(p.userId));
                    const pal = getPlayerPalette(p, idx, user?.id ? String(user.id) : undefined);
                    const avColor = { bg: pal.mid || pal.hex, border: pal.light || pal.accent };
                    const pWinChance =
                      totalPotStake > 0 && Number(p.stake || 0) > 0
                        ? Math.round((Number(p.stake || 0) / totalPotStake) * 100)
                        : 0;

                    return (
                      <View
                        key={p.userId || idx}
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          justifyContent: "space-between",
                          backgroundColor: isSelf ? "rgba(239, 68, 68, 0.08)" : "#12172b",
                          borderWidth: 1,
                          borderColor: isSelf ? "rgba(239, 68, 68, 0.35)" : "rgba(255, 255, 255, 0.06)",
                          borderRadius: 14,
                          paddingHorizontal: 11,
                          paddingVertical: 10,
                        }}
                      >
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1, minWidth: 0 }}>
                          <View style={{
                            borderRadius: 20,
                            borderWidth: 2,
                            borderColor: avColor.border,
                            padding: 1,
                          }}>
                            <Avatar
                              uri={p.avatar}
                              name={p.username}
                              size={36}
                              showOnlineDot={!p.isBot}
                            />
                          </View>
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <View style={{ flexDirection: "row", alignItems: "center", gap: 5, flexWrap: "wrap" }}>
                              <Text numberOfLines={1} style={{ color: "#ffffff", fontSize: 13.5, fontWeight: "800" }}>{p.username}</Text>
                              {isSelf && (
                                <Text style={{ color: "#f59e0b", fontSize: 11, fontWeight: "700" }}>(you)</Text>
                              )}
                              {isPlayerSpeaking && (
                                <View style={{ flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "rgba(34, 197, 94, 0.14)", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8 }}>
                                  {SpeakingWaveAnimation && <SpeakingWaveAnimation />}
                                  <Text style={{ color: "#22c55e", fontSize: 10, fontWeight: "800" }}>Talking</Text>
                                </View>
                              )}
                            </View>
                            <Text style={{ color: "#94a3b8", fontSize: 11.5, fontWeight: "700", marginTop: 1 }}>
                              {Number(p.stake || 0).toLocaleString()} ETB
                            </Text>
                          </View>
                        </View>

                        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                          <View style={{
                            paddingHorizontal: 8,
                            paddingVertical: 3,
                            borderRadius: 8,
                            backgroundColor: "rgba(255,255,255,0.06)",
                            borderWidth: 1,
                            borderColor: avColor.border + "55",
                          }}>
                            <Text style={{ color: "#ffffff", fontSize: 12, fontWeight: "800" }}>{pWinChance}%</Text>
                          </View>
                          {AnimatedUserMicButton ? (
                            <AnimatedUserMicButton
                              isSelf={isSelf}
                              isBot={Boolean(p.isBot)}
                              isMutedLocally={isSelfMuted}
                              isRemoteMuted={isSelf ? micMuted : Boolean(p.isBot) || remoteMicMuted[p.userId] === true}
                              isSpeaking={isPlayerSpeaking}
                              onPress={() => {
                                if (isSelf) onToggleMic();
                                else onToggleMutePlayer(p.userId);
                              }}
                            />
                          ) : (
                            <TouchableOpacity
                              onPress={() => {
                                if (isSelf) onToggleMic();
                                else onToggleMutePlayer(p.userId);
                              }}
                              accessibilityRole="button"
                              accessibilityLabel={isSelf ? (isSelfMuted ? "Unmute mic" : "Mute mic") : (isSelfMuted ? `Unmute ${p.username}` : `Mute ${p.username}`)}
                              style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
                              activeOpacity={0.7}
                            >
                              <Ionicons
                                name={isSelfMuted ? "mic-off-outline" : "mic-outline"}
                                size={16}
                                color={isSelfMuted ? "#ef4444" : "#22c55e"}
                              />
                            </TouchableOpacity>
                          )}
                        </View>
                      </View>
                    );
                  })}
                </ScrollView>
              )}
            </View>
          </View>
        </View>

        {/* COLUMN 2: CENTER WHEEL & CURRENT POT */}
        <View style={{ flex: 1.3, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: "#94a3b8", fontSize: 12, fontWeight: "600", marginBottom: 2 }}>
            {round?.roundId
              ? `Round #${round.roundId.slice(-4)} · ${round.status === "spinning" ? "Spinning" : round.status === "locked" ? "Locked" : "Bets open"}`
              : "Live room · Ready"}
          </Text>
          <Text style={{ color: "#64748b", fontSize: 10.5, fontWeight: "800", letterSpacing: 1.5, textTransform: "uppercase" }}>
            CURRENT POT
          </Text>
          <Text
            style={{
              color: "#ef4444",
              fontSize: isCompactH ? 32 : 38,
              fontWeight: "900",
              fontFamily: "Space Grotesk, Inter, sans-serif",
              marginVertical: 2,
            }}
          >
            {Number(previewPot || 0).toLocaleString()} ETB
          </Text>

          <View style={{ position: "relative", alignItems: "center", justifyContent: "center", marginTop: 4 }}>
            <SpinWheel
              size={wheelSize}
              players={playersList}
              isSpinning={Boolean(screenState === "spinning" || round?.status === "spinning" || isSpinning)}
              winningSlice={winningSlice}
              winnerId={pendingWinnerId || resultData?.winnerId}
              winnerName={resultData?.winnerName || pendingResultDataRef.current?.winnerName}
              prizeAmount={resultData?.prizeAmount || pendingResultDataRef.current?.prizeAmount || previewPot}
              spinDuration={spinDuration}
              onSpinComplete={onSpinComplete}
              status={screenState === "result" ? "resolved" : round ? round.status : "waiting"}
              mode="RAIL"
              speakingUserIds={speakingUserIds}
              countdown={countdown}
              countdownText={
                isSpinning || round?.status === "spinning"
                  ? "SPIN!"
                  : round?.status === "locked"
                  ? "00:00"
                  : countdown > 0
                  ? formatCountdown(countdown)
                  : playersList.length === 0
                  ? "WAITING"
                  : "00:00"
              }
              currentUserId={user?.id}
              flashingUserIds={flashingUserIds}
            />

            {/* Floating Bet Reaction Badges */}
            {reactions.map((r) => (
              <FloatingBetReactionBadge key={r.id} reaction={r} />
            ))}
          </View>
        </View>

        {/* COLUMN 3: STAKES & BET CONTROLS (Right - Expanded) */}
        <View style={{ flex: 1, minWidth: isNarrowDesktop ? 220 : 250, maxWidth: 320 }}>
          <View
            style={{
              backgroundColor: "rgba(10, 16, 36, 0.8)",
              borderRadius: 20,
              padding: isCompactH ? 14 : 18,
              borderWidth: 1.2,
              borderColor: "rgba(255, 255, 255, 0.08)",
            }}
          >
            <View>
              {/* Row with 2 Stat Cards: YOUR STAKE & WIN CHANCE */}
              <View style={{ flexDirection: "row", gap: 10, marginBottom: 14 }}>
                {/* YOUR STAKE Card */}
                <View
                  style={{
                    flex: 1,
                    backgroundColor: "rgba(15, 23, 42, 0.7)",
                    borderRadius: 14,
                    borderWidth: 1,
                    borderColor: "rgba(255, 255, 255, 0.08)",
                    padding: 14,
                  }}
                >
                  <Text style={{ color: "#64748b", fontSize: 10, fontWeight: "800", letterSpacing: 0.6, textTransform: "uppercase" }}>
                    YOUR STAKE
                  </Text>
                  <Text style={{ color: "#ef4444", fontSize: 24, fontWeight: "900", fontFamily: "Space Grotesk, Inter, sans-serif", marginTop: 4 }}>
                    {myStake} ETB
                  </Text>
                </View>

                {/* WIN CHANCE Card */}
                <View
                  style={{
                    flex: 1,
                    backgroundColor: "rgba(15, 23, 42, 0.7)",
                    borderRadius: 14,
                    borderWidth: 1,
                    borderColor: "rgba(255, 255, 255, 0.08)",
                    padding: 14,
                  }}
                >
                  <Text style={{ color: "#64748b", fontSize: 10, fontWeight: "800", letterSpacing: 0.6, textTransform: "uppercase" }}>
                    WIN CHANCE
                  </Text>
                  <Text style={{ color: "#ffffff", fontSize: 24, fontWeight: "900", fontFamily: "Space Grotesk, Inter, sans-serif", marginTop: 4 }}>
                    {myWinPercent}%
                  </Text>
                </View>
              </View>

              {/* Helper Text */}
              <Text style={{ color: "#64748b", fontSize: 12, fontWeight: "500", marginBottom: 14 }}>
                {myPlayer
                  ? "Your place is reserved. Bets are open."
                  : "Choose your stake below to join this round."}
              </Text>

              {/* Quick chips: +10, +50, +100, +500 */}
              <View style={{ flexDirection: "row", gap: 8, marginBottom: 14 }}>
                {[10, 50, 100, 500].map((val) => {
                  const isLocking = round && (round.status !== "waiting" || countdown <= 5);
                  const isSelected = (round ? addAmount : betAmount) === val;
                  return (
                    <TouchableOpacity
                      key={val}
                      disabled={Boolean(isLocking)}
                      accessibilityRole="button"
                      accessibilityLabel={`Set stake to ${val} ETB`}
                      onPress={() => {
                        playCoinSound();
                        if (round) setAddAmount(val);
                        else setBetAmount(val);
                      }}
                      style={{
                        flex: 1,
                        minHeight: 44,
                        paddingVertical: 10,
                        borderRadius: 10,
                        backgroundColor: "rgba(15, 23, 42, 0.7)",
                        borderWidth: 1,
                        borderColor: isSelected ? "#ef4444" : "rgba(255, 255, 255, 0.08)",
                        alignItems: "center",
                        justifyContent: "center",
                        opacity: isLocking ? 0.35 : 1,
                      }}
                    >
                      <Text style={{ color: isSelected ? "#ef4444" : "#94a3b8", fontSize: 13, fontWeight: "800" }}>
                        +{val}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Stepper row: [ - ] 50 ETB [ + ] */}
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  backgroundColor: "rgba(15, 23, 42, 0.7)",
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: "rgba(255, 255, 255, 0.08)",
                  height: 52,
                  paddingHorizontal: 4,
                  marginBottom: 16,
                }}
              >
                <TouchableOpacity
                  onPress={() => {
                    playCoinSound();
                    if (round) setAddAmount((prev) => Math.max(10, prev - 10));
                    else setBetAmount((prev) => Math.max(10, prev - 10));
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Decrease stake by 10 ETB"
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 10,
                    backgroundColor: "rgba(255, 255, 255, 0.06)",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Ionicons name="remove" size={18} color="#ffffff" />
                </TouchableOpacity>

                <View style={{ flex: 1, alignItems: "center" }}>
                  <Text style={{ color: "#ffffff", fontSize: 16, fontWeight: "900", fontFamily: "Space Grotesk, Inter, sans-serif" }}>
                    {round ? `${addAmount} ETB` : `${betAmount} ETB`}
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={() => {
                    playCoinSound();
                    if (round) setAddAmount((prev) => Math.min(10000, prev + 10));
                    else setBetAmount((prev) => Math.min(10000, prev + 10));
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Increase stake by 10 ETB"
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 10,
                    backgroundColor: "rgba(255, 255, 255, 0.06)",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Ionicons name="add" size={18} color="#ffffff" />
                </TouchableOpacity>
              </View>

              {/* Primary Button: ADD TO STAKE */}
              <TouchableOpacity
                disabled={Boolean(addLoading || joinLoading || (round && (round.status !== "waiting" || countdown <= 5)))}
                accessibilityRole="button"
                accessibilityLabel={round ? (round.status !== "waiting" || countdown <= 5 ? "Betting locked" : "Add to stake") : "Add to stake"}
                onPress={() => {
                  playCoinSound();
                  if (round) onAddStake(addAmount);
                  else onJoinRoom("RAIL", betAmount);
                }}
                style={{
                  backgroundColor: "#E11D48",
                  borderRadius: 14,
                  height: 50,
                  width: "100%",
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: Boolean(addLoading || joinLoading || (round && (round.status !== "waiting" || countdown <= 5)))
                    ? 0.6
                    : 1,
                }}
                activeOpacity={0.85}
              >
                {addLoading || joinLoading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={{ color: "#FFFFFF", fontSize: 14.5, fontWeight: "900", letterSpacing: 0.8 }}>
                    {round && myPlayer
                      ? (round.status !== "waiting" || countdown <= 5 ? "LOCKED" : "ADD TO STAKE")
                      : `JOIN · ${betAmount} ETB`}
                  </Text>
                )}
              </TouchableOpacity>
            </View>

            {/* Available balance subtext */}
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                marginTop: 14,
                paddingTop: 14,
                borderTopWidth: 1,
                borderTopColor: "rgba(255, 255, 255, 0.08)",
              }}
            >
              <Text style={{ color: "#64748b", fontSize: 12, fontWeight: "500" }}>Available</Text>
              <Text style={{ color: "#22c55e", fontSize: 14, fontWeight: "800" }}>{balance.toLocaleString()} ETB</Text>
            </View>
          </View>
        </View>
      </View>

      {/* BOTTOM BAR: Centered Voice & Leave */}
      <View style={{ alignItems: "center", marginTop: isCompactH ? 8 : 16, marginBottom: 4 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          {/* Button 1: Mic off / Mic on */}
          <TouchableOpacity
            onPress={onToggleMic}
            accessibilityRole="button"
            accessibilityLabel={micMuted ? "Unmute microphone" : "Mute microphone"}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              borderRadius: 22,
              minHeight: 44,
              paddingHorizontal: 16,
              paddingVertical: 9,
              backgroundColor: "rgba(15, 23, 42, 0.8)",
              borderWidth: 1,
              borderColor: "rgba(255, 255, 255, 0.12)",
            }}
            activeOpacity={0.8}
          >
            <Ionicons name={micMuted ? "mic-off-outline" : "mic-outline"} size={16} color={micMuted ? "#94a3b8" : "#22c55e"} />
            <Text style={{ color: micMuted ? "#94a3b8" : "#22c55e", fontSize: 12, fontWeight: "700" }}>
              {micMuted ? "Mic off" : "Mic on"}
            </Text>
          </TouchableOpacity>

          {/* Button 2: Sound on */}
          <TouchableOpacity
            onPress={onToggleSpeaker}
            accessibilityRole="button"
            accessibilityLabel={masterSpeakerMuted ? "Unmute room audio" : "Mute room audio"}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              borderRadius: 22,
              minHeight: 44,
              paddingHorizontal: 16,
              paddingVertical: 9,
              backgroundColor: "rgba(16, 185, 129, 0.1)",
              borderWidth: 1.5,
              borderColor: "#10b981",
            }}
            activeOpacity={0.8}
          >
            <Ionicons
              name={masterSpeakerMuted ? "volume-mute-outline" : "volume-high-outline"}
              size={16}
              color="#10b981"
            />
            <Text style={{ color: "#10b981", fontSize: 12, fontWeight: "800" }}>
              {masterSpeakerMuted ? "Sound off" : "Sound on"}
            </Text>
          </TouchableOpacity>

          {/* Button 3: Leave room */}
          <TouchableOpacity
            onPress={onLeaveRoom}
            accessibilityRole="button"
            accessibilityLabel="Leave room"
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              borderRadius: 22,
              minHeight: 44,
              paddingHorizontal: 16,
              paddingVertical: 9,
              backgroundColor: "rgba(15, 23, 42, 0.8)",
              borderWidth: 1,
              borderColor: "rgba(255, 255, 255, 0.12)",
            }}
            activeOpacity={0.8}
          >
            <Ionicons name="exit-outline" size={16} color="#94a3b8" />
            <Text style={{ color: "#94a3b8", fontSize: 12, fontWeight: "700" }}>Leave room</Text>
          </TouchableOpacity>
        </View>

        <Text style={{ color: "#64748b", fontSize: 11, fontWeight: "500", marginTop: 8 }}>Voice room</Text>
      </View>
    </View>
  );
};

export default RailSpinDesktopRoom;
