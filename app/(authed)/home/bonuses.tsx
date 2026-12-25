// app/(authed)/home/bonuses.tsx — Bonus Collector & Promo Rewards Page
import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  StyleSheet,
  Platform,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MaterialIcons, Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useAuth } from "../../../context/authContext";
import { useToast } from "../../../context/ToastContext";
import { API_URL } from "../../../config";
import { haptics } from "../../../lib/haptcs";
import { playTickSound, playNotificationChime } from "../../../lib/pinTickAudio";
import WelcomeBonusModal from "../../../components/WelcomeBonusModal";
import DesktopPageShell from "../../../components/game/DesktopPageShell";

export default function BonusCollectorPage() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = Platform.OS === "web" && width >= 900;
  const { user, token, language, switchLanguage, refreshProfile } = useAuth();
  const toast = useToast();
  const isEN = language !== "am";

  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [promoCode, setPromoCode] = useState("");
  const [redeeming, setRedeeming] = useState(false);
  const [welcomeModalVisible, setWelcomeModalVisible] = useState(false);
  const [localClaimed, setLocalClaimed] = useState(false);

  const bonusBalance = Math.floor(Number((user as any)?.bonus_balance ?? 0));
  const isWelcomeClaimed = Boolean(
    localClaimed ||
      ((user as any)?.claimed_giveaway_version && Number((user as any).claimed_giveaway_version) > 0) ||
      (user && !(user as any)?.new_user && bonusBalance === 0) ||
      (Platform.OS === "web" &&
        typeof window !== "undefined" &&
        window.sessionStorage?.getItem("xoet_bonus_claimed") === "true")
  );

  const fetchLogs = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const r = await fetch(`${API_URL}/user/bonus-logs`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await r.json();
      if (data?.ok && Array.isArray(data.logs)) {
        setLogs(data.logs);
      }
    } catch (e) {
      console.error("[bonuses] fetch logs error:", e);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const handleRedeemCode = async () => {
    const clean = promoCode.trim();
    if (!clean || !token || redeeming) return;
    haptics.tap();
    playTickSound();
    setRedeeming(true);
    try {
      const res = await fetch(`${API_URL}/user/promocodes/redeem`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ code: clean }),
      });
      const data = await res.json();
      if (res.ok && data?.ok) {
        haptics.success();
        playNotificationChime();
        toast.success(
          isEN ? "Bonus collected" : "ቦነስ ተሰብስቧል",
          isEN ? `Code ${clean} credited to your wallet.` : `${clean} ወደ ቦርሳዎ ገብቷል።`
        );
        setPromoCode("");
        fetchLogs();
        refreshProfile?.(true).catch(() => {});
      } else {
        toast.error(
          isEN ? "Could not collect code" : "ኮዱን መጠቀም አልተቻለም",
          data?.error || (isEN ? "Invalid or expired promo code." : "የተሳሳተ ወይም ጊዜው ያለፈበት ኮድ።")
        );
      }
    } catch {
      toast.error(isEN ? "Network error" : "የኔትወርክ ችግር", isEN ? "Try again shortly." : "እባክዎ እንደገና ይሞክሩ።");
    } finally {
      setRedeeming(false);
    }
  };

  const pageContent = (
    <View style={s.root}>
      <SafeAreaView style={{ flex: 1 }} edges={isDesktop ? [] : ["top", "left", "right"]}>
        {/* Header (shown on mobile; desktop uses DesktopPageShell top bar) */}
        {!isDesktop && (
          <View style={s.header}>
            <TouchableOpacity
              onPress={() => {
                haptics.tap();
                playTickSound();
                router.replace("/(authed)/home/gameplay" as any);
              }}
              style={s.backBtn}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={isEN ? "Back to home" : "ወደ መነሻ ተመለስ"}
            >
              <MaterialIcons name="arrow-back" size={20} color="#F1F5F9" />
            </TouchableOpacity>
            <Text style={s.headerTitle}>{isEN ? "Bonus Collector" : "የቦነስ መሰብሰቢያ"}</Text>
            <View style={{ width: 44 }} />
          </View>
        )}

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={s.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Bonus Balance Summary Card */}
          <View style={s.summaryCard}>
            <View style={s.summaryLeft}>
              <Text style={s.summaryEyebrow}>{isEN ? "BONUS WALLET" : "የቦነስ ሂሳብ"}</Text>
              <Text style={s.summaryAmount}>{bonusBalance.toLocaleString()} ETB</Text>
              <Text style={s.summaryHint}>
                {isEN
                  ? "Play matches with collected bonus rewards to win withdrawable ETB."
                  : "በቦነስ ሽልማቶች ተጫውተው የሚወጣ ገንዘብ ያሸንፉ።"}
              </Text>
            </View>
            <View style={s.summaryIconBox}>
              <MaterialIcons name="redeem" size={26} color="#F1F5F9" />
            </View>
          </View>

          {/* Welcome Bonus Collector Card */}
          <View style={s.sectionCard}>
            <View style={s.welcomeHeader}>
              <View style={s.welcomeIconWrap}>
                <Ionicons name="sparkles-outline" size={20} color="#F1F5F9" />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <Text style={s.cardTitle}>{isEN ? "Welcome Bonus" : "የእንኳን ደህና መጡ ቦነስ"}</Text>
                  {isWelcomeClaimed ? (
                    <View style={s.claimedBadge}>
                      <MaterialIcons name="check-circle" size={13} color="#10B981" />
                      <Text style={s.claimedBadgeText}>
                        {isEN ? "Already Claimed" : "አስቀድሞ ተወስዷል"}
                      </Text>
                    </View>
                  ) : (
                    <View style={s.readyBadge}>
                      <Text style={s.readyBadgeText}>{isEN ? "10 ETB Ready" : "10 ብር ዝግጁ"}</Text>
                    </View>
                  )}
                </View>
                <Text style={s.cardDesc}>
                  {isWelcomeClaimed
                    ? isEN
                      ? "Your 10 ETB starter giveaway has already been collected."
                      : "የ 10 ብር መጀመሪያ ስጦታዎ አስቀድሞ ወደ መለያዎ ገብቷል።"
                    : isEN
                    ? "Collect your 10 ETB starter gift balance to play your first match."
                    : "የመጀመሪያ ጨዋታዎን ለመጀመር 10 ብር ስጦታዎን ይውሰዱ።"}
                </Text>
              </View>
            </View>

            {!isWelcomeClaimed && (
              <TouchableOpacity
                onPress={() => {
                  haptics.impact();
                  playNotificationChime();
                  setWelcomeModalVisible(true);
                }}
                activeOpacity={0.86}
                style={s.primaryBtn}
              >
                <Text style={s.primaryBtnText}>
                  {isEN ? "Collect 10 ETB Welcome Bonus" : "10 ብር ቦነስ ሰብስብ"}
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Gift / Promo Code Collector */}
          <View style={s.sectionCard}>
            <Text style={s.cardTitle}>{isEN ? "Collect Promo Code" : "የስጦታ ኮድ ይቀበሉ"}</Text>
            <Text style={s.cardDesc}>
              {isEN
                ? "Enter an active gift or event code to collect bonus ETB."
                : "ቦነስ ለመሰብሰብ የማስተዋወቂያ ኮድዎን ከታች ያስገቡ።"}
            </Text>
            <View style={s.promoRow}>
              <TextInput
                value={promoCode}
                onChangeText={setPromoCode}
                placeholder={isEN ? "Enter code (e.g. TIMKET200)" : "ኮድ ያስገቡ"}
                placeholderTextColor="#64748B"
                autoCapitalize="characters"
                style={s.promoInput}
              />
              <TouchableOpacity
                onPress={handleRedeemCode}
                disabled={redeeming || !promoCode.trim()}
                activeOpacity={0.85}
                style={[s.collectBtn, (redeeming || !promoCode.trim()) && { opacity: 0.45 }]}
              >
                {redeeming ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={s.collectBtnText}>{isEN ? "Collect" : "ተቀበል"}</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* Bonus History */}
          <View style={s.sectionCard}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
              <Text style={s.cardTitle}>{isEN ? "Collected Rewards" : "የተሰበሰቡ ሽልማቶች"}</Text>
              <Text style={s.countHint}>{logs.length}</Text>
            </View>

            {loading ? (
              <ActivityIndicator color="#E11D48" style={{ marginVertical: 24 }} />
            ) : logs.length === 0 ? (
              <View style={s.emptyWrap}>
                <MaterialIcons name="inventory-2" size={28} color="#475569" />
                <Text style={s.emptyText}>
                  {isEN ? "No promo rewards collected yet." : "እስካሁን የተሰበሰበ ሽልማት የለም።"}
                </Text>
              </View>
            ) : (
              <View style={{ gap: 10 }}>
                {logs.map((log, i) => (
                  <View key={log.id || i} style={s.logRow}>
                    <View style={s.logIcon}>
                      <MaterialIcons name="redeem" size={16} color="#10B981" />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={s.logTitle} numberOfLines={1}>
                        {log.reason || log.type || (isEN ? "Bonus reward" : "ቦነስ ሽልማት")}
                      </Text>
                      <Text style={s.logDate}>
                        {log.created_at ? new Date(log.created_at).toLocaleDateString() : "--"}
                      </Text>
                    </View>
                    <Text style={s.logAmount}>+{Number(log.amount || 0).toLocaleString()} ETB</Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        </ScrollView>

        <WelcomeBonusModal
          visible={welcomeModalVisible}
          onClose={() => {
            setWelcomeModalVisible(false);
            setLocalClaimed(true);
            refreshProfile?.(true).catch(() => {});
          }}
        />
      </SafeAreaView>
    </View>
  );

  if (isDesktop) {
    return (
      <DesktopPageShell
        currentScreen="home"
        user={user}
        balance={Number(user?.available_balance || 0)}
        language={language}
        handleLanguageToggle={switchLanguage}
        refreshProfile={refreshProfile}
        router={router}
      >
        {pageContent}
      </DesktopPageShell>
    );
  }

  return pageContent;
}

const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#0A0D14",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: "#0A0D14",
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#161C28",
    borderWidth: 1,
    borderColor: "#232C3F",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    color: "#F1F5F9",
    fontSize: 17,
    fontWeight: "700",
  },
  scrollContent: {
    paddingHorizontal: 14,
    paddingTop: 6,
    paddingBottom: 110,
    gap: 14,
  },
  summaryCard: {
    backgroundColor: "#161C28",
    borderWidth: 1,
    borderColor: "#232C3F",
    borderRadius: 22,
    padding: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  summaryLeft: {
    flex: 1,
    minWidth: 0,
  },
  summaryEyebrow: {
    color: "#94A3B8",
    fontSize: 10.5,
    fontWeight: "700",
    letterSpacing: 0.9,
  },
  summaryAmount: {
    color: "#F1F5F9",
    fontSize: 26,
    fontWeight: "800",
    marginTop: 4,
    fontVariant: ["tabular-nums"],
  },
  summaryHint: {
    color: "#94A3B8",
    fontSize: 12,
    lineHeight: 17,
    marginTop: 6,
  },
  summaryIconBox: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: "#1E2636",
    borderWidth: 1,
    borderColor: "#2D384F",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  sectionCard: {
    backgroundColor: "#161C28",
    borderWidth: 1,
    borderColor: "#232C3F",
    borderRadius: 22,
    padding: 16,
    gap: 12,
  },
  welcomeHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  welcomeIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#1E2636",
    borderWidth: 1,
    borderColor: "#2D384F",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  cardTitle: {
    color: "#F1F5F9",
    fontSize: 15,
    fontWeight: "700",
  },
  cardDesc: {
    color: "#94A3B8",
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
  claimedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 9999,
    backgroundColor: "rgba(16, 185, 129, 0.16)",
  },
  claimedBadgeText: {
    color: "#10B981",
    fontSize: 10.5,
    fontWeight: "700",
  },
  readyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 9999,
    backgroundColor: "rgba(225, 29, 72, 0.18)",
  },
  readyBadgeText: {
    color: "#FDA4AF",
    fontSize: 10.5,
    fontWeight: "700",
  },
  primaryBtn: {
    minHeight: 46,
    borderRadius: 14,
    backgroundColor: "#00D2FF",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  primaryBtnText: {
    color: "#04131A",
    fontSize: 14,
    fontWeight: "800",
  },
  promoRow: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
  },
  promoInput: {
    flex: 1,
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: "#10141E",
    borderWidth: 1,
    borderColor: "#232C3F",
    paddingHorizontal: 14,
    color: "#F1F5F9",
    fontSize: 13,
    fontWeight: "700",
  },
  collectBtn: {
    minHeight: 46,
    paddingHorizontal: 18,
    borderRadius: 12,
    backgroundColor: "#00D2FF",
    alignItems: "center",
    justifyContent: "center",
  },
  collectBtnText: {
    color: "#04131A",
    fontSize: 13,
    fontWeight: "800",
  },
  countHint: {
    color: "#94A3B8",
    fontSize: 12,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  emptyWrap: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 20,
    gap: 8,
  },
  emptyText: {
    color: "#94A3B8",
    fontSize: 12,
  },
  logRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#10141E",
    borderWidth: 1,
    borderColor: "#202738",
    borderRadius: 14,
    padding: 12,
  },
  logIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "rgba(16, 185, 129, 0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  logTitle: {
    color: "#F1F5F9",
    fontSize: 13,
    fontWeight: "600",
  },
  logDate: {
    color: "#94A3B8",
    fontSize: 11,
    marginTop: 2,
  },
  logAmount: {
    color: "#10B981",
    fontSize: 13,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
});
