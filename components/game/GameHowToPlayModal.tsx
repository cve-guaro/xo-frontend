import React from "react";
import { Modal, Platform, Pressable, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

export type GameGuideKey = "xo" | "rps" | "real_spin" | "five_spin";

type GuideContent = {
  titleEn: string;
  titleAm: string;
  accent: string;
  stepsEn: string[];
  stepsAm: string[];
  payoutEn: string;
  payoutAm: string;
};

const GUIDES: Record<GameGuideKey, GuideContent> = {
  xo: {
    titleEn: "How to play XO Battle",
    titleAm: "XO እንዴት እንደሚጫወቱ",
    accent: "#0EA5E9",
    stepsEn: [
      "Take turns placing X or O on the 3x3 board before your timer runs out.",
      "Line up 3 of your marks horizontally, vertically, or diagonally to win.",
      "If all 9 tiles fill with no winner, it is a draw and a new round starts.",
    ],
    stepsAm: [
      "ጊዜዎ ከማለቁ በፊት በ 3x3 ሰሌዳ ላይ X ወይም O ያስቀምጡ።",
      "3 ምልክቶችዎን በአግድም፣ በቁም ወይም በሰያፍ ካሰለፉ ያሸንፋሉ።",
      "አሸናፊ ሳይኖር 9ኑም ሳጥኖች ከተሞሉ አቻ ሆኖ አዲስ ዙር ይጀመራል።",
    ],
    payoutEn: "10 ETB tier: 20% fee (16 ETB prize). Other tiers: 10% fee.",
    payoutAm: "የ10 ETB መደብ፡ 20% ክፍያ (16 ETB ሽልማት)። ሌሎች መደቦች፡ 10% ክፍያ።",
  },
  rps: {
    titleEn: "How to play Rock Paper Scissors",
    titleAm: "ሮክ ፔፐር ሲዘርስ እንዴት እንደሚጫወቱ",
    accent: "#F59E0B",
    stepsEn: [
      "Pick Rock, Paper, or Scissors before the 10-second timer ends. Tap your chosen icon again to lock it in.",
      "Rock beats Scissors, Scissors beats Paper, Paper beats Rock. First to 2 round wins takes the match.",
      "If you do not choose in time, you lose that round automatically.",
    ],
    stepsAm: [
      "ከ10 ሰከንድ በፊት ድንጋይ፣ ወረቀት ወይም መቀስ ይምረጡ። ለማረጋገጥ ምልክቱን እንደገና ይንኩ።",
      "ድንጋይ መቀስን፣ መቀስ ወረቀትን፣ ወረቀት ድንጋይን ያሸንፋል። መጀመሪያ 2 ዙር ያሸነፈ ያሸንፋል።",
      "በሰዓቱ ካልመረጡ ያንን ዙር በራስ-ሰር ይሸነፋሉ።",
    ],
    payoutEn: "Best of 3. Winner takes 80% of the total pot (20% fee).",
    payoutAm: "ከ3 ዙር። አሸናፊው ከጠቅላላው 80% ይወስዳል (20% ክፍያ)።",
  },
  real_spin: {
    titleEn: "How to play Real Spin",
    titleAm: "ሪያል ስፒን እንዴት እንደሚጫወቱ",
    accent: "#E11D48",
    stepsEn: [
      "Join with 10 to 1,000 ETB. Larger stakes give you a bigger slice on the wheel.",
      "You can add more stake (up to 1,000 ETB total) before the final countdown.",
      "When the timer hits 0, the server picks the winning slice fairly and spins the wheel.",
    ],
    stepsAm: [
      "ከ10 እስከ 1,000 ETB ይግቡ። ከፍ ያለ መደብ በመንኮራኩሩ ላይ ሰፊ ቦታ ይሰጥዎታል።",
      "የመጨረሻው ቆጠራ ከመድረሱ በፊት እስከ 1,000 ETB ድረስ መጨመር ይችላሉ።",
      "ሰዓቱ 0 ሲሆን ሰርቨሩ አሸናፊውን ቦታ መርጦ መንኮራኩሩን ያሽከረክራል።",
    ],
    payoutEn: "Winner takes 80% of the total pot (20% fee). Max stake: 1,000 ETB.",
    payoutAm: "አሸናፊው ከጠቅላላው 80% ይወስዳል (20% ክፍያ)። ከፍተኛ መደብ፡ 1,000 ETB።",
  },
  five_spin: {
    titleEn: "How to play 5-Player Spin",
    titleAm: "የ5 ሰዎች ስፒን እንዴት እንደሚጫወቱ",
    accent: "#E11D48",
    stepsEn: [
      "5 players enter with the same stake (max 1,000 ETB per player).",
      "Everyone has an equal 1-in-5 chance to win the wheel.",
      "Once all 5 seats are filled, a short countdown locks the room and spins.",
    ],
    stepsAm: [
      "5 ተጫዋቾች በተመሳሳይ መደብ ይገባሉ (ከፍተኛው 1,000 ETB)።",
      "ሁሉም ተጫዋቾች እኩል የማሸነፍ እድል (1 ከ 5) አላቸው።",
      "5ቱም ቦታዎች ሲሞሉ ከአጭር ቆጠራ በኋላ መንኮራኩሩ ይሽከረከራል።",
    ],
    payoutEn: "Equal odds. Winner takes 80% of the pot (20% fee).",
    payoutAm: "እኩል እድል። አሸናፊው ከጠቅላላው 80% ይወስዳል (20% ክፍያ)።",
  },
};

export interface GameHowToPlayModalProps {
  visible: boolean;
  game: GameGuideKey;
  language?: string;
  onClose: () => void;
}

export default function GameHowToPlayModal({
  visible,
  game,
  language = "en",
  onClose,
}: GameHowToPlayModalProps) {
  const isAm = language === "am";
  const g = GUIDES[game];
  const steps = isAm ? g.stepsAm : g.stepsEn;

  if (!visible) return null;

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1, minWidth: 0 }}>
              <View style={[styles.iconBadge, { backgroundColor: `${g.accent}22`, borderColor: `${g.accent}55` }]}>
                <Ionicons name="help" size={16} color={g.accent} />
              </View>
              <Text style={styles.title} numberOfLines={2}>
                {isAm ? g.titleAm : g.titleEn}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={isAm ? "ዝጋ" : "Close guide"}
            >
              <Ionicons name="close" size={18} color="#94A3B8" />
            </TouchableOpacity>
          </View>

          <View style={styles.steps}>
            {steps.map((step, i) => (
              <View key={i} style={styles.stepRow}>
                <View style={[styles.stepNum, { backgroundColor: `${g.accent}22` }]}>
                  <Text style={[styles.stepNumText, { color: g.accent }]}>{i + 1}</Text>
                </View>
                <Text style={styles.stepText}>{step}</Text>
              </View>
            ))}
          </View>

          <View style={styles.payoutBox}>
            <Ionicons name="trophy-outline" size={15} color="#94A3B8" />
            <Text style={styles.payoutText}>{isAm ? g.payoutAm : g.payoutEn}</Text>
          </View>

          <TouchableOpacity
            onPress={onClose}
            activeOpacity={0.85}
            style={[styles.doneBtn, { backgroundColor: g.accent }]}
            accessibilityRole="button"
            accessibilityLabel={isAm ? "ገብቶኛል" : "Got it"}
          >
            <Text style={[styles.doneText, { color: game === "rps" ? "#1F1302" : "#FFFFFF" }]}>
              {isAm ? "ገብቶኛል" : "Got it"}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(11, 15, 23, 0.78)",
  },
  card: {
    width: "100%",
    maxWidth: 380,
    borderRadius: 20,
    backgroundColor: "#141C2B",
    borderWidth: 1,
    borderColor: "#1E293B",
    padding: 20,
    gap: 16,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  iconBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    color: "#F1F5F9",
    fontSize: 16,
    fontWeight: "700",
    flexShrink: 1,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#1B2538",
    alignItems: "center",
    justifyContent: "center",
  },
  steps: {
    gap: 12,
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  stepNum: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    marginTop: 1,
  },
  stepNumText: {
    fontSize: 12,
    fontWeight: "800",
  },
  stepText: {
    color: "#CBD5E1",
    fontSize: 13,
    lineHeight: 19,
    flex: 1,
  },
  payoutBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: "#0F1520",
    borderWidth: 1,
    borderColor: "#1E293B",
  },
  payoutText: {
    color: "#94A3B8",
    fontSize: 12,
    lineHeight: 17,
    flex: 1,
  },
  doneBtn: {
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : {}),
  },
  doneText: {
    fontSize: 14,
    fontWeight: "700",
  },
});
