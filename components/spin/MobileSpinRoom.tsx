import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  Platform,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import SpinWheel, { getPlayerPalette } from "../game/SpinWheel";
import { useAuth } from "../../context/authContext";

export interface MobileSpinRoomProps {
  round: any;
  user: any;
  balance: number;
  mobileWheelSize: number;
  screenState: string;
  isSpinning: boolean;
  winningSlice: number | null;
  pendingWinnerId: string | null | undefined;
  resultData: any;
  pendingResultDataRef: React.MutableRefObject<any>;
  displayPlayers: any[];
  previewPlayers: any[];
  previewPot: number;
  spinDuration: number;
  onSpinComplete: () => void;
  speakingUserIds: any[];
  countdown: number;
  formatCountdown: (sec: number) => string;
  flashingUserIds: string[];
  reactions: any[];
  FloatingBetReactionBadge: React.ComponentType<any>;
  onLeaveRoom: () => void;
  onDeposit: () => void;
  onSwitchLanguage: () => void;
  micMuted: boolean;
  onToggleMic: () => void;
  is5Player: boolean;
  addAmount: number;
  setAddAmount: React.Dispatch<React.SetStateAction<number>>;
  betAmount: number;
  setBetAmount: React.Dispatch<React.SetStateAction<number>>;
  addLoading: boolean;
  joinLoading: boolean;
  onAddStake: (amount: number) => void;
  onJoinRoom: (mode: "5_PLAYER" | "RAIL", amount: number) => void;
  playCoinSound: () => void;
  onOpenMobilePlayersSheet: () => void;
}

export const MobileSpinRoom: React.FC<MobileSpinRoomProps> = ({
  round,
  user,
  balance,
  mobileWheelSize,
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
  onDeposit,
  onSwitchLanguage,
  micMuted,
  onToggleMic,
  is5Player,
  addAmount,
  setAddAmount,
  betAmount,
  setBetAmount,
  addLoading,
  joinLoading,
  onAddStake,
  onJoinRoom,
  playCoinSound,
  onOpenMobilePlayersSheet,
}) => {
  const { language } = useAuth();
  const isAM = language === "am";
  const playersForWheel = displayPlayers.length > 0 ? displayPlayers : previewPlayers;
  const activePlayers = round?.players || previewPlayers;
  const myPlayer = activePlayers.find((p: any) =>
    Boolean(p) &&
    (user?.id ? String(p.userId) === String(user.id) : Boolean(user?.username && p.username === user.username))
  );
  const myStake = is5Player
    ? (myPlayer ? 100 : (round ? 0 : 100))
    : (myPlayer ? Number(myPlayer.stake || 0) : (round ? 0 : betAmount));
  const totalPotStake = activePlayers.reduce((s: number, p: any) => s + (Number(p.stake) || 0), 0);
  const myWinPercent = is5Player
    ? (activePlayers.length > 0 && myPlayer ? Math.round(100 / activePlayers.length) : 0)
    : (totalPotStake > 0 && myStake > 0 ? Math.round((myStake / totalPotStake) * 100) : 0);

  // Spin is always red across both Rail and 5-Player modes
  const accent = "#FF667D";
  const ctaBg = "#E11D48";
  const currentAmt = round ? addAmount : betAmount;
  const isLocking = Boolean(round && (round.status !== "waiting" || countdown <= 5));
  const stakeDisabled = Boolean(addLoading || joinLoading || isLocking);
  const avatarPlayers = playersForWheel.slice(0, 4);
  const extraPlayersCount = Math.max(0, playersForWheel.length - 4);
  const maxBalance = Math.max(10, Math.floor(balance));
  const maxStake = Math.min(10000, maxBalance);

  // Editable custom stake input synced cleanly with preset chips & +/- buttons
  const [draftStake, setDraftStake] = useState(String(currentAmt));
  const [isEditingStake, setIsEditingStake] = useState(false);

  useEffect(() => {
    if (!isEditingStake) {
      setDraftStake(String(currentAmt));
    }
  }, [currentAmt, isEditingStake]);

  const applyStakeValue = (nextVal: number) => {
    const clamped = Math.max(10, Math.min(maxStake, Math.floor(nextVal) || 10));
    if (round) setAddAmount(clamped);
    else setBetAmount(clamped);
    setDraftStake(String(clamped));
  };

  return (
    <ScrollView
      style={{
        flex: 1,
        backgroundColor: "#0A0D14",
        overflow: "hidden",
        ...(Platform.OS === "web" ? ({ height: "100dvh", maxHeight: "100dvh", overflowX: "hidden" } as any) : {}),
      }}
      contentContainerStyle={{
        flexGrow: 1,
        minHeight: "100%",
        ...(Platform.OS === "web" ? ({ minHeight: "100dvh" } as any) : {}),
        paddingHorizontal: 16,
        paddingTop: 12,
        paddingBottom: 14,
        justifyContent: "space-between",
        gap: 10,
        position: "relative",
        overflow: "hidden",
      }}
      showsVerticalScrollIndicator={false}
      bounces={false}
    >
      {/* Top Navigation Bar — Split Command (Back | Balance Pill + Mic) */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", width: "100%", gap: 8, zIndex: 10 }}>
        <TouchableOpacity
          onPress={onLeaveRoom}
          accessibilityRole="button"
          accessibilityLabel={isAM ? "ከክፍሉ ውጣ" : "Leave room"}
          style={{
            width: 40,
            height: 40,
            borderRadius: 14,
            backgroundColor: "#141B2D",
            borderWidth: 1,
            borderColor: "rgba(148, 163, 184, 0.16)",
            alignItems: "center",
            justifyContent: "center",
          }}
          activeOpacity={0.75}
        >
          <Ionicons name="chevron-back" size={20} color="#FFFFFF" />
        </TouchableOpacity>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <TouchableOpacity
            onPress={onDeposit}
            accessibilityRole="button"
            accessibilityLabel={isAM ? "ቀሪ ሂሳብ እና ተቀማጭ" : "Wallet balance and deposit"}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              backgroundColor: "#141B2D",
              borderRadius: 999,
              paddingHorizontal: 13,
              height: 40,
              borderWidth: 1,
              borderColor: "rgba(148, 163, 184, 0.16)",
            }}
            activeOpacity={0.75}
          >
            <Ionicons name="wallet-outline" size={17} color={accent} />
            <View style={{ alignItems: "flex-start" }}>
              <Text style={{ color: "#94A3B8", fontSize: 9, fontWeight: "700", letterSpacing: 0.6, textTransform: "uppercase", lineHeight: 10 }}>
                {isAM ? "ቀሪ ሂሳብ" : "BALANCE"}
              </Text>
              <Text style={{ color: "#FFFFFF", fontSize: 13, fontWeight: "800", fontVariant: ["tabular-nums"], lineHeight: 15 }} numberOfLines={1}>
                {balance.toLocaleString()} ETB
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={onToggleMic}
            accessibilityRole="button"
            accessibilityLabel={micMuted ? (isAM ? "ማይክ ክፈት" : "Unmute microphone") : (isAM ? "ማይክ ዝጋ" : "Mute microphone")}
            style={{
              width: 40,
              height: 40,
              borderRadius: 14,
              backgroundColor: "#141B2D",
              borderWidth: 1,
              borderColor: micMuted ? "rgba(255, 84, 73, 0.48)" : "rgba(16, 185, 129, 0.52)",
              alignItems: "center",
              justifyContent: "center",
            }}
            activeOpacity={0.75}
          >
            <Ionicons name={micMuted ? "mic-off" : "mic"} size={19} color={micMuted ? "#FF5449" : "#10B981"} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Top Center Current Pot Hero */}
      <View style={{ alignItems: "center", zIndex: 10 }}>
        <Text style={{ color: "#94A3B8", fontSize: 11, fontWeight: "700", letterSpacing: 1.0, textTransform: "uppercase" }}>
          {isAM ? "ጠቅላላ ገንዳ" : "CURRENT POT"}
        </Text>
        <Text style={{ fontSize: 32, fontWeight: "800", fontVariant: ["tabular-nums"], lineHeight: 36, marginTop: 2 }}>
          <Text style={{ color: "#FFFFFF" }}>{Number(previewPot || 0).toLocaleString()} </Text>
          <Text style={{ color: accent }}>ETB</Text>
        </Text>
      </View>

      {/* Oversized Centerpiece Wheel — Sunburst ALWAYS anchored dead-center behind the wheel and covers the entire page */}
      <View style={{ alignItems: "center", justifyContent: "center", paddingVertical: 2, minHeight: mobileWheelSize + 8, position: "relative", zIndex: 5 }}>
        {Platform.OS === "web" && (
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              width: 2400,
              height: 2400,
              backgroundImage:
                "radial-gradient(circle at 50% 50%, rgba(225, 29, 72, 0.26) 0%, rgba(225, 29, 72, 0.08) 16%, rgba(10, 13, 20, 0) 34%), repeating-conic-gradient(from 0deg at 50% 50%, rgba(255, 255, 255, 0.038) 0deg 9deg, transparent 9deg 18deg)",
            } as any}
          />
        )}
        <SpinWheel
          size={mobileWheelSize}
          players={playersForWheel}
          isSpinning={isSpinning}
          winningSlice={winningSlice}
          winnerId={pendingWinnerId || resultData?.winnerId}
          winnerName={resultData?.winnerName || pendingResultDataRef.current?.winnerName}
          prizeAmount={resultData?.prizeAmount || pendingResultDataRef.current?.prizeAmount || previewPot}
          spinDuration={spinDuration}
          onSpinComplete={onSpinComplete}
          status={screenState === "result" ? "resolved" : (round ? round.status : "waiting")}
          mode={is5Player ? "5_PLAYER" : "RAIL"}
          speakingUserIds={speakingUserIds}
          countdown={countdown}
          countdownText={
            isSpinning || round?.status === "spinning"
              ? "SPIN!"
              : round?.status === "locked"
              ? "00:00"
              : countdown > 0
              ? formatCountdown(countdown)
              : playersForWheel.length > 0
              ? "00:00"
              : "WAITING"
          }
          currentUserId={user?.id}
          flashingUserIds={flashingUserIds}
        />

        {/* Floating Bet Reaction Badges */}
        {reactions.map((r) => (
          <FloatingBetReactionBadge key={r.id} reaction={r} />
        ))}
      </View>

      {/* Bottom Stack: Live Players Bar + Sleek Split Command Dock */}
      <View style={{ width: "100%", gap: 10, zIndex: 10 }}>
        {/* Live Players Bar (Above Stake Dock) */}
        <TouchableOpacity
          onPress={onOpenMobilePlayersSheet}
          accessibilityRole="button"
          accessibilityLabel={isAM ? "ተጫዋቾችን እና ድምጽን ይመልከቱ" : "View players, mics and odds"}
          style={{
            width: "100%",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: 14,
            paddingVertical: 9,
            borderRadius: 16,
            backgroundColor: "#141B2D",
            borderWidth: 1,
            borderColor: "rgba(148, 163, 184, 0.16)",
          }}
          activeOpacity={0.8}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Ionicons name="people-outline" size={18} color={accent} />
            <Text style={{ color: "#FFFFFF", fontSize: 13.5, fontWeight: "700" }}>
              {is5Player
                ? (isAM ? `ተጫዋቾች (${playersForWheel.length}/5)` : `Players (${playersForWheel.length}/5)`)
                : (isAM ? `ተጫዋቾች (${playersForWheel.length})` : `Players (${playersForWheel.length})`)}
            </Text>
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              {avatarPlayers.length === 0 ? (
                <View
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: 13,
                    backgroundColor: "#101624",
                    borderWidth: 1.5,
                    borderColor: "rgba(148, 163, 184, 0.3)",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Ionicons name="person-outline" size={13} color="#64748B" />
                </View>
              ) : (
                avatarPlayers.map((p: any, idx: number) => {
                  const pal = getPlayerPalette(p, idx, user?.id);
                  return (
                    <View
                      key={String(p?.userId || p?.id || idx)}
                      style={{
                        width: 27,
                        height: 27,
                        borderRadius: 13.5,
                        backgroundColor: "#101624",
                        borderWidth: 2,
                        borderColor: pal.hex,
                        alignItems: "center",
                        justifyContent: "center",
                        marginLeft: idx === 0 ? 0 : -8,
                      }}
                    >
                      <Ionicons name="person" size={13} color={pal.hex} />
                    </View>
                  );
                })
              )}
              {extraPlayersCount > 0 && (
                <View
                  style={{
                    width: 27,
                    height: 27,
                    borderRadius: 13.5,
                    backgroundColor: "#1A2336",
                    borderWidth: 1.5,
                    borderColor: "rgba(148, 163, 184, 0.3)",
                    alignItems: "center",
                    justifyContent: "center",
                    marginLeft: -8,
                  }}
                >
                  <Text style={{ color: "#FFFFFF", fontSize: 10, fontWeight: "800" }}>+{extraPlayersCount}</Text>
                </View>
              )}
            </View>
            <Ionicons name="chevron-forward" size={17} color="#94A3B8" />
          </View>
        </TouchableOpacity>

        {/* Sleek Bottom Command Dock */}
        {is5Player ? (
          <View
            style={{
              backgroundColor: "#101624",
              borderRadius: 22,
              borderWidth: 1,
              borderColor: "rgba(148, 163, 184, 0.16)",
              padding: 14,
              gap: 11,
            }}
          >
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={{ color: "#FFFFFF", fontSize: 15, fontWeight: "700" }}>
                {isAM ? "የ5 ተጫዋቾች ክፍል" : "5-Player room"}
              </Text>
              <Text style={{ color: "#94A3B8", fontSize: 12, fontWeight: "600", fontVariant: ["tabular-nums"] }}>
                {isAM ? "ውርርድዎ: " : "Your stake: "}
                <Text style={{ color: "#FF667D", fontWeight: "800" }}>{myStake} ETB</Text>
              </Text>
            </View>

            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <View
                style={{
                  backgroundColor: "#0A0D14",
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: "rgba(148, 163, 184, 0.16)",
                  paddingHorizontal: 14,
                  height: 44,
                  justifyContent: "center",
                  alignItems: "center",
                }}
              >
                <Text style={{ color: "#FFFFFF", fontSize: 13.5, fontWeight: "800", fontVariant: ["tabular-nums"] }}>
                  100 ETB
                </Text>
              </View>

              <TouchableOpacity
                disabled={Boolean(myPlayer || joinLoading || isSpinning || (round && round.players.length >= 5))}
                onPress={() => onJoinRoom("5_PLAYER", 100)}
                accessibilityRole="button"
                accessibilityLabel={isAM ? "የ5 ተጫዋቾች ክፍል ይቀላቀሉ (100 ETB)" : "Join 5-player room for 100 ETB"}
                style={{
                  flex: 1,
                  backgroundColor: myPlayer ? "#141B2D" : ctaBg,
                  borderWidth: myPlayer ? 1 : 0,
                  borderColor: "rgba(16, 185, 129, 0.45)",
                  borderRadius: 999,
                  height: 44,
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: Boolean(joinLoading || isSpinning || (!myPlayer && round && round.players.length >= 5)) ? 0.6 : 1,
                }}
                activeOpacity={0.85}
              >
                {joinLoading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : myPlayer ? (
                  <Text style={{ color: "#10B981", fontSize: 13.5, fontWeight: "800" }}>
                    {isAM ? "ተቀላቅለዋል ✓" : "Joined ✓"}
                  </Text>
                ) : (
                  <Text style={{ color: "#FFFFFF", fontSize: 13.5, fontWeight: "800" }}>
                    {isAM ? "ክፍሉን ይቀላቀሉ · 100 ETB" : "Join room · 100 ETB"}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View
            style={{
              backgroundColor: "#101624",
              borderRadius: 22,
              borderWidth: 1,
              borderColor: "rgba(148, 163, 184, 0.16)",
              padding: 14,
              gap: 11,
            }}
          >
            {/* Header Row: Stake amount | Your stake: X ETB */}
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
              <Text style={{ color: "#FFFFFF", fontSize: 15, fontWeight: "700" }}>
                {isAM ? "የውርርድ መጠን" : "Stake amount"}
              </Text>
              <Text style={{ color: "#94A3B8", fontSize: 12, fontWeight: "600", fontVariant: ["tabular-nums"] }}>
                {isAM ? "ውርርድዎ: " : "Your stake: "}
                <Text style={{ color: accent, fontWeight: "800" }}>{myStake.toLocaleString()} ETB</Text>
              </Text>
            </View>

            {/* 4-Column Preset Chips */}
            <View style={{ flexDirection: "row", gap: 8 }}>
              {[10, 50, 100, 500].map((val) => {
                const isSelected = currentAmt === val;
                return (
                  <TouchableOpacity
                    key={val}
                    disabled={isLocking}
                    accessibilityRole="button"
                    accessibilityLabel={`Set ${val} ETB stake`}
                    onPress={() => {
                      playCoinSound();
                      if (round) setAddAmount(val);
                      else setBetAmount(val);
                    }}
                    style={{
                      flex: 1,
                      height: 36,
                      borderRadius: 11,
                      backgroundColor: isSelected ? ctaBg : "#141B2D",
                      borderWidth: 1,
                      borderColor: isSelected ? ctaBg : "rgba(148, 163, 184, 0.18)",
                      alignItems: "center",
                      justifyContent: "center",
                      opacity: isLocking ? 0.35 : 1,
                    }}
                    activeOpacity={0.75}
                  >
                    <Text style={{ color: "#FFFFFF", fontSize: 13, fontWeight: "700", fontVariant: ["tabular-nums"] }}>
                      +{val}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Side-by-Side Pill Stepper + Primary CTA */}
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  backgroundColor: "#0A0D14",
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: isEditingStake ? "#FF4D67" : "rgba(148, 163, 184, 0.16)",
                  padding: 4,
                  gap: 6,
                  flexShrink: 0,
                }}
              >
                <TouchableOpacity
                  disabled={isLocking}
                  onPress={() => {
                    playCoinSound();
                    applyStakeValue(currentAmt - 10);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={isAM ? "ውርርድ በ10 ቀንስ" : "Decrease stake"}
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 17,
                    backgroundColor: "#141B2D",
                    alignItems: "center",
                    justifyContent: "center",
                    opacity: isLocking ? 0.4 : 1,
                  }}
                  activeOpacity={0.75}
                >
                  <Ionicons name="remove" size={17} color="#FFFFFF" />
                </TouchableOpacity>

                <TextInput
                  value={isEditingStake ? draftStake : String(currentAmt)}
                  editable={!isLocking}
                  keyboardType="number-pad"
                  returnKeyType="done"
                  selectTextOnFocus
                  maxLength={5}
                  accessibilityLabel={isAM ? "የውርርድ መጠን ያስገቡ" : "Enter custom stake amount"}
                  onFocus={() => {
                    setIsEditingStake(true);
                    setDraftStake(String(currentAmt));
                  }}
                  onChangeText={(txt) => {
                    const digits = txt.replace(/[^0-9]/g, "");
                    setDraftStake(digits);
                    const parsed = parseInt(digits, 10);
                    if (!Number.isNaN(parsed) && parsed > 0) {
                      const clamped = Math.min(maxStake, parsed);
                      if (round) setAddAmount(clamped);
                      else setBetAmount(clamped);
                    }
                  }}
                  onBlur={() => {
                    setIsEditingStake(false);
                    const parsed = parseInt(draftStake, 10);
                    applyStakeValue(Number.isNaN(parsed) ? currentAmt : parsed);
                  }}
                  onSubmitEditing={() => {
                    setIsEditingStake(false);
                    const parsed = parseInt(draftStake, 10);
                    applyStakeValue(Number.isNaN(parsed) ? currentAmt : parsed);
                  }}
                  style={{
                    color: "#FFFFFF",
                    fontSize: 15,
                    fontWeight: "800",
                    fontVariant: ["tabular-nums"],
                    minWidth: 44,
                    width: Math.max(44, (isEditingStake ? draftStake.length : String(currentAmt).length) * 10 + 10),
                    maxWidth: 74,
                    height: 34,
                    textAlign: "center",
                    paddingHorizontal: 2,
                    paddingVertical: 0,
                    backgroundColor: "transparent",
                    ...(Platform.OS === "web" ? ({ outlineStyle: "none", cursor: isLocking ? "default" : "text" } as any) : {}),
                  }}
                />

                <TouchableOpacity
                  disabled={isLocking}
                  onPress={() => {
                    playCoinSound();
                    applyStakeValue(currentAmt + 10);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={isAM ? "ውርርድ በ10 ጨምር" : "Increase stake"}
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 17,
                    backgroundColor: "#141B2D",
                    alignItems: "center",
                    justifyContent: "center",
                    opacity: isLocking ? 0.4 : 1,
                  }}
                  activeOpacity={0.75}
                >
                  <Ionicons name="add" size={17} color="#FFFFFF" />
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                disabled={stakeDisabled}
                accessibilityRole="button"
                accessibilityLabel={isAM ? "ውርርድ ጨምር" : "Add stake"}
                onPress={() => {
                  playCoinSound();
                  if (round) onAddStake(addAmount);
                  else onJoinRoom("RAIL", betAmount);
                }}
                style={{
                  flex: 1,
                  backgroundColor: ctaBg,
                  borderRadius: 999,
                  height: 44,
                  alignItems: "center",
                  justifyContent: "center",
                  paddingHorizontal: 14,
                  opacity: stakeDisabled ? 0.55 : 1,
                }}
                activeOpacity={0.85}
              >
                {addLoading || joinLoading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text numberOfLines={1} style={{ color: "#FFFFFF", fontSize: 13.5, fontWeight: "800", fontVariant: ["tabular-nums"] }}>
                    {isLocking
                      ? (isAM ? "ተዘግቷል" : "Locked")
                      : (isAM ? `ጨምር +${currentAmt.toLocaleString()} ETB` : `Add +${currentAmt.toLocaleString()} ETB`)}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>
    </ScrollView>
  );
};
