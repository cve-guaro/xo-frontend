import React from "react";
import { View, Text, TouchableOpacity, ActivityIndicator, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import SpinWheel, { getPlayerPalette } from "../game/SpinWheel";
import Avatar from "../ui/Avatar";

export interface FivePlayerDesktopRoomProps {
  round: any;
  user: any;
  screenW: number;
  screenState: string;
  isSpinning: boolean;
  winningSlice: number | null | undefined;
  pendingWinnerId: string | null | undefined;
  resultData: any;
  pendingResultDataRef: React.RefObject<any>;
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
  onJoinClick: () => void;
  joinLoading: boolean;
  onOpenInviteModal: () => void;
  allRemoteMuted: boolean;
  onToggleMuteAllRemote: () => void;
  mutedPlayers: Set<string>;
  remoteMicMuted: Record<string, boolean>;
  AnimatedUserMicButton: React.ComponentType<any>;
  SpeakingWaveAnimation?: React.ComponentType<any>;
  micMuted: boolean;
  masterSpeakerMuted: boolean;
  onToggleMic: () => void;
  onToggleSpeaker: () => void;
  onHostMuteUser: (userId: string, isMuted: boolean) => void;
  onToggleMutePlayer: (userId: string) => void;
  language: string;
  ds: any;
}

export const FivePlayerDesktopRoom: React.FC<FivePlayerDesktopRoomProps> = ({
  round,
  user,
  screenW,
  screenState,
  isSpinning,
  winningSlice,
  pendingWinnerId,
  resultData,
  pendingResultDataRef,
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
  onJoinClick,
  joinLoading,
  onOpenInviteModal,
  allRemoteMuted,
  onToggleMuteAllRemote,
  mutedPlayers,
  remoteMicMuted,
  AnimatedUserMicButton,
  SpeakingWaveAnimation,
  micMuted,
  masterSpeakerMuted,
  onToggleMic,
  onToggleSpeaker,
  onHostMuteUser,
  onToggleMutePlayer,
  language,
  ds,
}) => {
  const isJoined = Boolean(round && round.players && round.players.some((p: any) => String(p.userId) === String(user?.id)));
  const seatStake = Number(round?.betAmount || 100);
  const myPlayer = round?.players?.find((p: any) => String(p.userId) === String(user?.id));
  const myStake = myPlayer ? Number(myPlayer.stake || seatStake) : 0;
  const activePlayers = round?.players && Array.isArray(round.players) ? round.players : (previewPlayers || []);
  const filledPot = seatStake * 5;
  const currentPot = round && typeof round.pot === "number" ? round.pot : activePlayers.length * seatStake;
  const houseCutPct = Number(round?.houseCutPercent ?? 20);
  const estimatedPrize = round?.prizeAmount ? Number(round.prizeAmount) : Math.round(filledPot * (1 - houseCutPct / 100));
  const myWinChance = currentPot > 0 && myStake > 0
    ? Math.round((myStake / currentPot) * 100)
    : (activePlayers.length ? Math.round(100 / Math.max(1, activePlayers.length)) : 20);

  const { height: screenH } = useWindowDimensions();
  const isCompactH = screenH < 820;

  // Responsive desktop scale for spacious arena
  const isWide = screenW >= 1440;
  const roomMaxWidth = isWide ? 1060 : 880;
  const maxWheelByH = Math.max(240, screenH - (isCompactH ? 280 : 300));
  const wheelSize = Math.round(Math.min(isWide ? 420 : 390, maxWheelByH));
  const wheelBoxW = Math.max(320, wheelSize + 32);
  const rightBoxW = isWide ? 420 : 380;
  const roomGap = isWide ? 40 : 28;

  return (
    <View style={{ width: "100%", maxWidth: roomMaxWidth, alignSelf: "center", gap: isCompactH ? 12 : 18 }}>
      {/* Top Subheader Bar */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          <TouchableOpacity
            onPress={onLeaveRoom}
            accessibilityRole="button"
            accessibilityLabel={language === "am" ? "ከክፍሉ ውጣ" : "Leave room"}
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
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
          <View>
            <Text style={{ color: "#ffffff", fontSize: 22, fontWeight: "900", fontFamily: "Inter, sans-serif" }}>
              {language === "am" ? "የ5 ተጫዋቾች ስፒን" : "5-Player Spin"}
            </Text>
            <Text style={{ color: "#94a3b8", fontSize: 13, fontWeight: "500", marginTop: 2 }}>
              {round
                ? isSpinning || screenState === "spinning" || round.status === "spinning"
                  ? (language === "am" ? "መንኰራኵሩ እየተሽከረከረ ነው…" : "Spinning wheel • 5/5 players")
                  : round.status === "locked" || round.players.length >= 5
                  ? (language === "am" ? "ክፍሉ ሞልቷል (5/5) • እየተጀመረ ነው" : "Room full (5/5) • Starting spin")
                  : (language === "am" ? `ተጫዋቾችን በመጠበቅ ላይ… ${round.players.length}/5` : `Waiting for players… ${round.players.length}/5`)
                : (language === "am" ? "ለመጫወት ክፍሉን ይቀላቀሉ" : "Join the room to enter the game")}
            </Text>
          </View>
        </View>

        {/* Voice mic & speaker controls */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <TouchableOpacity
            onPress={onToggleMic}
            disabled={!round}
            accessibilityRole="button"
            accessibilityLabel={micMuted ? (language === "am" ? "ማይክ ክፈት" : "Unmute microphone") : (language === "am" ? "ማይክ ዝጋ" : "Mute microphone")}
            style={[
              ds.voiceControlBtn,
              { borderRadius: 22, minHeight: 44, paddingHorizontal: 14, paddingVertical: 8 },
              micMuted && { backgroundColor: "rgba(239, 68, 68, 0.15)", borderColor: "#ef4444" },
              !round && { opacity: 0.4 },
            ]}
          >
            <Ionicons name={micMuted ? "mic-off" : "mic"} size={16} color={micMuted ? "#ef4444" : "#FF1744"} />
            <Text style={[ds.voiceControlBtnText, { color: micMuted ? "#ef4444" : "#ffffff" }]}>
              {micMuted ? (language === "am" ? "ማይክ ዝግ" : "Mic Off") : (language === "am" ? "ማይክ ክፍት" : "Mic On")}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={onToggleSpeaker}
            disabled={!round}
            accessibilityRole="button"
            accessibilityLabel={masterSpeakerMuted ? (language === "am" ? "ድምጽ ክፈት" : "Unmute lobby audio") : (language === "am" ? "ድምጽ ዝጋ" : "Mute lobby audio")}
            style={[
              ds.voiceControlBtn,
              { borderRadius: 22, minHeight: 44, paddingHorizontal: 14, paddingVertical: 8 },
              masterSpeakerMuted && { backgroundColor: "rgba(239, 68, 68, 0.15)", borderColor: "#ef4444" },
              !round && { opacity: 0.4 },
            ]}
          >
            <Ionicons
              name={masterSpeakerMuted ? "volume-mute" : "volume-high"}
              size={16}
              color={masterSpeakerMuted ? "#ef4444" : "#ffffff"}
            />
            <Text style={[ds.voiceControlBtnText, { color: masterSpeakerMuted ? "#ef4444" : "#ffffff" }]}>
              {masterSpeakerMuted ? (language === "am" ? "ድምጽ ዝግ" : "Muted All") : (language === "am" ? "ድምጽ ክፍት" : "Hear Lobby")}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Main Area: Wheel on Left, Room Players + Bet Bar on Right (Unified Compact Arena) */}
      <View style={{ flexDirection: "row", gap: roomGap, alignItems: "center", justifyContent: "center" }}>
        {/* Left: Wheel + Action Buttons */}
        <View style={{ width: wheelBoxW, alignItems: "center", justifyContent: "center" }}>
          <View style={{ position: "relative", alignItems: "center", justifyContent: "center" }}>
            <SpinWheel
              size={wheelSize}
              players={round ? round.players : previewPlayers}
              isSpinning={Boolean(screenState === "spinning" || round?.status === "spinning" || isSpinning)}
              winningSlice={winningSlice}
              winnerId={pendingWinnerId || resultData?.winnerId}
              winnerName={resultData?.winnerName || pendingResultDataRef.current?.winnerName}
              prizeAmount={resultData?.prizeAmount || pendingResultDataRef.current?.prizeAmount || previewPot}
              spinDuration={spinDuration}
              onSpinComplete={onSpinComplete}
              status={screenState === "result" ? "resolved" : round ? round.status : "waiting"}
              mode="5_PLAYER"
              speakingUserIds={speakingUserIds}
              countdown={countdown}
              countdownText={
                isSpinning || round?.status === "spinning" ? "SPIN!" : (round?.status === "locked" ? "00:00" : (countdown > 0 ? formatCountdown(countdown) : "WAITING"))
              }
              currentUserId={user?.id}
              flashingUserIds={flashingUserIds}
            />

            {/* Floating Bet Reaction Badges (PC Desktop Support) */}
            {reactions.map((r) => (
              <FloatingBetReactionBadge key={r.id} reaction={r} />
            ))}
          </View>

          {/* Below Wheel Action Buttons (2 buttons before join, 1 button once joined per user spec) */}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginTop: 18 }}>
            {isJoined ? (
              /* Once Joined: EXACTLY ONE BUTTON */
              <TouchableOpacity
                onPress={onLeaveRoom}
                accessibilityRole="button"
                accessibilityLabel={language === "am" ? "ከክፍሉ ውጣ" : "Leave room"}
                style={[
                  ds.leaveBtn,
                  { borderRadius: 24, minHeight: 44, paddingHorizontal: 36, paddingVertical: 12, marginTop: 0 },
                ]}
                activeOpacity={0.85}
              >
                <Ionicons name="exit-outline" size={16} color="#ef4444" />
                <Text style={ds.leaveBtnText}>{language === "am" ? "ከክፍሉ ውጣ" : "Leave room"}</Text>
              </TouchableOpacity>
            ) : (
              /* Before Joining: EXACTLY TWO BUTTONS */
              <>
                <TouchableOpacity
                  disabled={Boolean(joinLoading || isSpinning || (round && round.players.length >= 5))}
                  onPress={onJoinClick}
                  accessibilityRole="button"
                  accessibilityLabel={language === "am" ? "ጨዋታውን ይቀላቀሉ (100 ETB)" : "Join game (100 ETB)"}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                    backgroundColor: "#f43f5e",
                    borderRadius: 24,
                    minHeight: 46,
                    paddingHorizontal: 28,
                    paddingVertical: 12,
                    opacity: Boolean(joinLoading || isSpinning || (round && round.players.length >= 5)) ? 0.6 : 1,
                  }}
                  activeOpacity={0.85}
                >
                  {joinLoading ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <>
                      <Ionicons name="people" size={18} color="#ffffff" />
                      <Text style={{ color: "#ffffff", fontSize: 14, fontWeight: "900", letterSpacing: 0.4 }}>
                        {round && round.players.length >= 5
                          ? (language === "am" ? "ክፍሉ ሞልቷል" : "Room full")
                          : (language === "am" ? "ጨዋታውን ይቀላቀሉ (100 ETB)" : "Join game (100 ETB)")}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={onLeaveRoom}
                  accessibilityRole="button"
                  accessibilityLabel={language === "am" ? "ተመለስ" : "Back"}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    backgroundColor: "rgba(15, 23, 42, 0.8)",
                    borderRadius: 24,
                    minHeight: 46,
                    paddingHorizontal: 20,
                    paddingVertical: 12,
                    borderWidth: 1,
                    borderColor: "rgba(255, 255, 255, 0.12)",
                  }}
                  activeOpacity={0.85}
                >
                  <Ionicons name="arrow-back" size={15} color="#94a3b8" />
                  <Text style={{ color: "#94a3b8", fontSize: 13, fontWeight: "800" }}>
                    {language === "am" ? "ተመለስ" : "Back"}
                  </Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>

        {/* Right: Bet Bar + Room Players List (Exact Width Match & Edge Alignment) */}
        <View style={{ width: rightBoxW, justifyContent: "center", gap: 12 }}>
          {/* Compact Bet Information Bar (Real Server Values) */}
          <View style={{
            flexDirection: "row",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
            backgroundColor: "#0c1021",
            borderRadius: 14,
            borderWidth: 1,
            borderColor: "rgba(255, 255, 255, 0.08)",
            paddingVertical: 12,
            paddingHorizontal: 16,
            width: "100%",
          }}>
            <Text style={{ color: "#94a3b8", fontSize: 12.5, fontWeight: "600" }}>
              {language === "am" ? "ውርርድ" : "Bet"} · <Text style={{ color: "#ffffff", fontWeight: "900" }}>{myStake > 0 ? myStake : seatStake} ETB</Text>
            </Text>
            <Text style={{ color: "#94a3b8", fontSize: 12.5, fontWeight: "600" }}>
              {language === "am" ? "ገንዳ" : "Pot"} · <Text style={{ color: "#facc15", fontWeight: "900" }}>{currentPot}/{filledPot} ETB</Text>
            </Text>
            <Text style={{ color: "#94a3b8", fontSize: 12.5, fontWeight: "600" }}>
              {language === "am" ? "ሽልማት" : "Prize"} · <Text style={{ color: "#22c55e", fontWeight: "900" }}>{estimatedPrize} ETB</Text>
            </Text>
          </View>

          {/* Room Players Panel */}
          <View
            style={{
              backgroundColor: "#0c1021",
              borderRadius: 20,
              padding: 18,
              borderWidth: 1,
              borderColor: "rgba(255, 255, 255, 0.08)",
              justifyContent: "flex-start",
              gap: 14,
              width: "100%",
            }}
          >
            <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Ionicons name="people" size={17} color="#ef4444" />
                <Text style={{ color: "#ffffff", fontSize: 13.5, fontWeight: "900", letterSpacing: 0.4 }}>
                  {language === "am" ? `ተጫዋቾች (${round?.players?.length || 0}/5)` : `ROOM PLAYERS (${round?.players?.length || 0}/5)`}
                </Text>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                {(!round || (round.status === "waiting" && round.players.length < 5)) && (
                  <TouchableOpacity
                    onPress={onOpenInviteModal}
                    accessibilityRole="button"
                    accessibilityLabel={language === "am" ? "ጓደኞችን ጋብዝ" : "Invite friends"}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 5,
                      backgroundColor: "rgba(239, 68, 68, 0.14)",
                      minHeight: 36,
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderRadius: 12,
                      borderWidth: 1,
                      borderColor: "rgba(239, 68, 68, 0.4)",
                    }}
                    hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                  >
                    <Ionicons name="person-add-outline" size={13} color="#f87171" />
                    <Text style={{ color: "#f87171", fontSize: 11.5, fontWeight: "800" }}>
                      {language === "am" ? "ጋብዝ" : "Invite"}
                    </Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  onPress={onToggleMuteAllRemote}
                  accessibilityRole="button"
                  accessibilityLabel={allRemoteMuted ? (language === "am" ? "ሁሉንም ድምጽ ክፈት" : "Unmute all players") : (language === "am" ? "ሁሉንም ድምጽ ዝጋ" : "Mute all players")}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    backgroundColor: "#12172b",
                    minHeight: 36,
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: "rgba(255, 255, 255, 0.08)",
                  }}
                  hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                >
                  <Ionicons name={allRemoteMuted ? "volume-mute" : "volume-high"} size={13} color="#94a3b8" />
                  <Text style={{ color: "#94a3b8", fontSize: 11.5, fontWeight: "700" }}>
                    {allRemoteMuted ? (language === "am" ? "ዝግ" : "Muted All") : (language === "am" ? "ሁሉን ዝጋ" : "Mute All")}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* 5 Player Slots (Top-Down) */}
            <View style={{ gap: 8, width: "100%" }}>
              {[0, 1, 2, 3, 4].map((slotIdx) => {
                const player = activePlayers[slotIdx];
                if (player) {
                  const isSelf = String(player?.userId) === String(user?.id);
                  const isSelfHost = String(activePlayers[0]?.userId) === String(user?.id);
                  const pal = getPlayerPalette(player, slotIdx, user?.id ? String(user.id) : undefined);

                  return (
                    <View
                      key={player?.userId || slotIdx}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        backgroundColor: isSelf ? "rgba(239, 68, 68, 0.08)" : "#12172b",
                        borderRadius: 14,
                        paddingVertical: 9,
                        paddingHorizontal: 12,
                        borderWidth: 1,
                        borderColor: isSelf
                          ? "rgba(239, 68, 68, 0.38)"
                          : "rgba(255, 255, 255, 0.07)",
                      }}
                    >
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1, minWidth: 0 }}>
                        <View
                          style={{
                            width: 24,
                            height: 24,
                            borderRadius: 12,
                            backgroundColor: pal.mid || "#475569",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <Text style={{ color: "#ffffff", fontSize: 11, fontWeight: "900" }}>{slotIdx + 1}</Text>
                        </View>
                        <View style={{ borderRadius: 18, borderWidth: 1.5, borderColor: pal.light }}>
                          <Avatar uri={player.avatar} name={player.username} size={32} showOnlineDot={!player.isBot} />
                        </View>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <View style={{ flexDirection: "row", alignItems: "center", gap: 5, flexWrap: "wrap" }}>
                            <Text numberOfLines={1} style={{ color: "#ffffff", fontSize: 13, fontWeight: "700", flexShrink: 1 }}>
                              {player.username || (isSelf ? (user?.username || "You") : `Player ${slotIdx + 1}`)}
                            </Text>
                            {isSelf && <Text style={{ color: "#f59e0b", fontSize: 11, fontWeight: "700" }}>(you)</Text>}
                            {!(isSelf ? micMuted : mutedPlayers.has(player.userId)) && speakingUserIds.includes(String(player.userId)) && (
                              <View style={{ flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "rgba(34, 197, 94, 0.14)", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8 }}>
                                {SpeakingWaveAnimation && <SpeakingWaveAnimation />}
                                <Text style={{ color: "#22c55e", fontSize: 10, fontWeight: "800" }}>Talking</Text>
                              </View>
                            )}
                          </View>
                          <Text style={{ color: "#94a3b8", fontSize: 11, fontWeight: "600", marginTop: 1 }}>
                            {Number(player.stake || seatStake).toLocaleString()} ETB
                          </Text>
                        </View>
                      </View>

                      <AnimatedUserMicButton
                        isSelf={isSelf}
                        isBot={Boolean(player.isBot)}
                        isMutedLocally={isSelf ? micMuted : mutedPlayers.has(player.userId)}
                        isRemoteMuted={
                          isSelf
                            ? micMuted
                            : Boolean(player.isBot) || remoteMicMuted[player.userId] === true
                        }
                        isSpeaking={!(isSelf ? micMuted : mutedPlayers.has(player.userId)) && speakingUserIds.includes(String(player.userId))}
                        onPress={() => {
                          if (isSelf) {
                            onToggleMic();
                          } else {
                            onToggleMutePlayer(player.userId);
                          }
                        }}
                      />
                    </View>
                  );
                }

                // Empty Waiting Slot (Slots 2-5)
                return (
                  <View
                    key={`empty_${slotIdx}`}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 10,
                      backgroundColor: "transparent",
                      borderRadius: 12,
                      paddingVertical: 9,
                      paddingHorizontal: 14,
                      borderWidth: 1,
                      borderStyle: "dashed",
                      borderColor: "rgba(255, 255, 255, 0.08)",
                    }}
                  >
                    <View
                      style={{
                        width: 26,
                        height: 26,
                        borderRadius: 13,
                        backgroundColor: "rgba(255, 255, 255, 0.04)",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Text style={{ color: "#64748b", fontSize: 11, fontWeight: "800" }}>{slotIdx + 1}</Text>
                    </View>
                    <Ionicons name="person-outline" size={14} color="#64748b" />
                    <Text style={{ color: "#64748b", fontSize: 12, fontWeight: "600" }}>
                      {language === "am" ? "ተጫዋች በመጠበቅ ላይ..." : "Waiting for player..."}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        </View>
      </View>
    </View>
  );
};

export default FivePlayerDesktopRoom;
