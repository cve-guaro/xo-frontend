import { API_URL } from "../../../config";
import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { memo, useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
  Image,
  ScrollView,
  TextInput,
  Switch,
} from "react-native";
import { useAuth } from "../../../context/authContext";
import { useToast } from "../../../context/ToastContext";
import { WebPressable } from "../../../components/WebPressable";
import { WebDepositModal, WebWithdrawModal } from "../../../components/WebModals";
import DesktopHeader from "../../../components/game/DesktopHeader";
import DesktopSidebar from "../../../components/game/DesktopSidebar";
import DesktopPageShell from "../../../components/game/DesktopPageShell";
import ReferralModal from "../../../components/ReferralModal";
import ProfileEditModal from "../../../components/ProfileEditModal";
import FriendsSection from "../../../components/profile/FriendsSection";
import PwaInstallModal from "../../../components/game/PwaInstallModal";
import { useBackgroundMusic } from "../../../context/BackgroundMusicProvider";
import LogoutConfirmation from "../../../components/LogoutConfirmation";
import { SlidingNumber } from "../../../components/game/SlidingNumber";
import Avatar from "../../../components/ui/Avatar";
import NotificationsPopover from "../../../components/NotificationsPopover";
import { ProfileSkeleton, SkeletonBox, SkeletonRow } from "../../../components/SkeletonLoading";
import { haptics } from "../../../lib/haptcs";
import { playTickSound } from "../../../lib/pinTickAudio";
import { isAccountBanned } from "../../../components/BannedAccountBanner";

// Formats membership date (e.g. "July 2026")
function formatMemberSince(iso: string) {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  try {
    return d.toLocaleString(undefined, {
      month: "long",
      year: "numeric",
    });
  } catch {
    return "—";
  }
}

export default function ProfileScreen() {
  const router = useRouter();
  const toast = useToast();
  const { width } = useWindowDimensions();
  const isDesktop = Platform.OS === "web" && width >= 1024;
  const isTablet = Platform.OS === "web" && width >= 768 && width < 1024;
  const isLargeScreen = isDesktop || isTablet;

  const { user, token, language, refreshProfile, logout, switchLanguage, isSuperAdmin, fixUrl } = useAuth();
  const accountBanned = isAccountBanned(user);
  const { isPlaying, toggleMusic } = useBackgroundMusic();
  const [notificationsVisible, setNotificationsVisible] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const isEN = language === "en";

  // Sidebar navigation helpers
  const handleNavClick = (screen: string) => {
    if (screen === 'home') {
      router.push('/(authed)/home/gameplay');
    } else if (screen === 'history') {
      router.push('/(authed)/home/history');
    } else if (screen === 'leaderboard') {
      router.push('/(authed)/home/leaderboard');
    } else if (screen === 'profile') {
      router.push('/(authed)/home/account');
    } else if (screen === 'transactions') {
      router.push('/(authed)/home/transactions');
    } else if (screen === 'admin') {
      router.push('/admin');
    }
  };

  const handleLanguageToggle = useCallback(() => {
    switchLanguage?.();
  }, [switchLanguage]);

  // States
  const [referralCode, setReferralCode] = useState("");
  const [referralUrl, setReferralUrl] = useState("");
  const [notisMuted, setNotisMuted] = useState(false);
  const [prizesTotal, setPrizesTotal] = useState<number | null>(null);

  // Edit Profile Modal states
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editUsername, setEditUsername] = useState("");
  const [editDisplayName, setEditDisplayName] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  // Modals visibility
  const [depositVisible, setDepositVisible] = useState(false);
  const [withdrawVisible, setWithdrawVisible] = useState(false);
  const [pwaModalVisible, setPwaModalVisible] = useState(false);
  const [showReferralModal, setShowReferralModal] = useState(false);
  const [exitModalVisible, setExitModalVisible] = useState(false);

  const [referralEnabled, setReferralEnabled] = useState(true);

  // Auto-open Edit Profile Modal for new or incomplete users
  useEffect(() => {
    if (user) {
      const isMissing = !user.username || !user.display_name || user.new_user;
      if (isMissing) {
        setEditUsername(user.username || "");
        setEditDisplayName(user.display_name || user.username || "");
        setEditModalVisible(true);
      }
    }
  }, [user]);

  const handleAttemptCloseEditModal = () => {
    const isMissing = !user?.username || !user?.display_name || user?.new_user;
    if (isMissing) {
      toast.warning(
        isEN ? "Profile Required" : "መገለጫ መሙላት ግዴታ ነው",
        isEN ? "Please fill in your username, display name, age, and gender to complete your profile." : "እባክዎን የተጠቃሚ ስም፣ የሚታይ ስም፣ ዕድሜ እና ጾታ ይሙሉ"
      );
      return;
    }
    setEditModalVisible(false);
  };

  // Fetch Referral Code
  useEffect(() => {
    if (token) {
      fetch(`${API_URL}/user/referral-link`, {
        headers: { Authorization: `Bearer ${token}` }
      })
        .then(res => res.json())
        .then(d => {
          if (d.ok) {
            setReferralCode(d.referralCode);
            setReferralUrl(d.referralUrl);
            if (d.enabled !== undefined) setReferralEnabled(!!d.enabled);
          }
        })
        .catch(() => {});
    }
  }, [token]);

  // Fetch real prize winnings total (no fabricated data)
  useEffect(() => {
    if (!token) return;
    fetch(`${API_URL}/account/transactions`, {
      headers: { Authorization: `Bearer ${token}`, 'x-platform': 'web' }
    })
      .then(res => res.json())
      .then(d => {
        const total = d?.stats?.prizes?.total ?? d?.summary?.prizes?.total;
        if (typeof total === 'number') setPrizesTotal(total);
      })
      .catch(() => {});
  }, [token]);

  // Handle Edit Profile Save
  const handleSaveProfile = async () => {
    if (!token) return;
    const u = editUsername.trim();
    const d = editDisplayName.trim();

    if (!u || !d) {
      toast.warning(isEN ? "Inputs required" : "እባክዎ ሁሉንም ያስገቡ", isEN ? "Username and Display Name cannot be empty." : "የተጠቃሚ ስም እና የሚታይ ስም ባዶ መሆን አይችሉም።");
      return;
    }

    setSavingProfile(true);
    try {
      const res = await fetch(`${API_URL}/account/profile`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ username: u, display_name: d }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || "Failed to update profile");

      try {
        await refreshProfile(true);
      } catch (_) {}
      toast.success(isEN ? "Profile Saved" : "ተቀምጧል", isEN ? "Your profile has been updated successfully." : "መገለጫዎ በተሳካ ሁኔታ ተዘምኗል።");
      setEditModalVisible(false);
    } catch (e: any) {
      toast.error(isEN ? "Update Failed" : "ስህተት", e?.message || "Could not save profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  // Copy Referral URL
  const handleCopyReferral = () => {
    const url = referralUrl || `https://xoethiopia.com/?ref=${referralCode}`;
    if (Platform.OS === "web") {
      navigator.clipboard?.writeText(url).then(() => {
        toast.success(isEN ? "Link Copied" : "ሊንክ ተቀድቷል", isEN ? "Referral link copied to clipboard!" : "የማጋሪያ ሊንክ ወደ ቅንጥብ ሰሌዳ ተቀድቷል!");
      });
    }
  };

  const confirmExit = async () => {
    setExitModalVisible(false);
    try {
      await logout();
      router.push('/(auth)/login');
    } catch (error) {
      console.log("Logout error:", error);
    }
  };

  // Setup initial values for edit modal
  useEffect(() => {
    if (user) {
      setEditUsername(user.username || "");
      setEditDisplayName(user.display_name || "");
    }
  }, [user, editModalVisible]);

  // Mask Phone Number helper
  const maskedPhone = useMemo(() => {
    const num = user?.number || "";
    if (num.length < 7) return num;
    const start = num.slice(0, 5);
    const end = num.slice(-3);
    return `${start}****${end}`;
  }, [user]);

  const memberSince = useMemo(() => {
    return user?.created_at ? formatMemberSince(user.created_at) : "—";
  }, [user]);

  const stats = useMemo(() => {
    const wins = user?.total_wins || 0;
    const total = user?.total_games || 0;
    return {
      total,
      wins,
      winRate: total ? Math.round((wins / total) * 100) : 0,
      winnings: prizesTotal !== null ? `ETB ${prizesTotal.toLocaleString()}` : "—",
    };
  }, [user, prizesTotal]);

  if (isLargeScreen) {
    // ─── HIGH FIDELITY DESKTOP WIDESCREEN LAYOUT ───
    return (
      <View style={s.rootContainer}>
        {/* Dark background */}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: "#0A0D14" }]} />

        {/* Modals */}
        <WebDepositModal visible={depositVisible} onClose={() => setDepositVisible(false)} user={user} token={token || undefined} onSuccess={refreshProfile} language={language} />
        <WebWithdrawModal visible={withdrawVisible} onClose={() => setWithdrawVisible(false)} user={user} token={token || undefined} onSuccess={refreshProfile} language={language} />
        <ReferralModal visible={showReferralModal} onClose={() => setShowReferralModal(false)} token={token || null} isEN={isEN} toast={toast} />
        <PwaInstallModal visible={pwaModalVisible} onClose={() => setPwaModalVisible(false)} />
        <LogoutConfirmation visible={exitModalVisible} onCancel={() => setExitModalVisible(false)} onConfirm={confirmExit} />
        <NotificationsPopover visible={notificationsVisible} onClose={() => setNotificationsVisible(false)} onUnreadCountChange={setUnreadCount} />

        {/* Profile Edit & Avatar Upload Modal */}
        <ProfileEditModal
          visible={editModalVisible}
          onClose={handleAttemptCloseEditModal}
          initialUsername={user?.username}
          initialDisplayName={user?.display_name}
          initialAvatar={user?.avatar}
          initialAge={(user as any)?.age}
          initialGender={(user as any)?.gender}
          isNewUser={Boolean(!user?.username || !user?.display_name || user?.new_user)}
          language={language}
          onSaved={() => {
            refreshProfile?.(true);
            setEditModalVisible(false);
          }}
        />

        {/* ── UNIFIED DESKTOP SHELL ── */}
        <DesktopPageShell
          currentScreen="profile"
          user={user}
          balance={Number(user?.available_balance || 0)}
          language={language}
          handleLanguageToggle={handleLanguageToggle}
          setPwaModalVisible={setPwaModalVisible}
          setDepositVisible={setDepositVisible}
          setWithdrawVisible={setWithdrawVisible}
          refreshProfile={refreshProfile}
          unreadCount={unreadCount}
          setNotificationsVisible={setNotificationsVisible}
          router={router}
        >
          {/* ── CORE BODY CONTAINER ── */}
          <ScrollView style={s.mainScrollView} contentContainerStyle={s.scrollContent} showsVerticalScrollIndicator={false}>
            <View style={s.pageContentWrapper}>
              <View style={s.threeColumnRow}>
                {/* 1. CENTER COLUMN */}
                <View style={s.centerColumn}>
                {/* 1. Large Profile Header Card */}
                <View style={s.profileHeaderCard}>
                  <View style={s.profileCardInfoRow}>
                    {/* Big Avatar with Photo Change Action */}
                    <TouchableOpacity
                      activeOpacity={0.85}
                      disabled={accountBanned}
                      accessibilityState={{ disabled: accountBanned }}
                      onPress={() => {
                        if (accountBanned) return;
                        playTickSound();
                        haptics.tap();
                        setEditModalVisible(true);
                      }}
                      style={[s.profileBigAvatarShell, { position: "relative" }, accountBanned && { opacity: 0.45 }]}
                      accessibilityRole="button"
                      accessibilityLabel="Edit profile photo"
                    >
                      <Avatar
                        uri={user?.avatar}
                        name={(user as any)?.display_name || user?.username}
                        size={76}
                      />
                      {/* Camera badge overlay */}
                      <View style={s.cameraBadgeOverlay}>
                        <Ionicons name="camera" size={13} color="#ffffff" />
                      </View>
                    </TouchableOpacity>

                    {/* Meta details */}
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 1, minWidth: 0 }}>
                          <Text style={s.profileUsernameText} numberOfLines={1}>{user?.username || (user?.number ? `User ${user.number.slice(-4)}` : "Set Your Name")}</Text>
                          <TouchableOpacity
                            onPress={() => {
                              if (accountBanned) return;
                              playTickSound();
                              haptics.tap();
                              setEditModalVisible(true);
                            }}
                            disabled={accountBanned}
                            activeOpacity={0.75}
                            style={[s.editIconOnlyBtn, accountBanned && { opacity: 0.45 }]}
                            accessibilityRole="button"
                            accessibilityLabel={isEN ? "Edit profile" : "መገለጫ አስተካክል"}
                            accessibilityState={{ disabled: accountBanned }}
                          >
                            <Ionicons name="create-outline" size={18} color="#94A3B8" />
                          </TouchableOpacity>
                          {(user?.role === "admin" || user?.username === "guest_5" || isSuperAdmin) && (
                            <View style={s.adminRoleBadge}>
                              <Text style={s.adminRoleBadgeText}>ADMIN</Text>
                            </View>
                          )}
                        </View>

                        {/* Right-side Verification Pill matching img 4 */}
                        <View style={s.verifiedPillBadge}>
                          <Ionicons name="shield-checkmark-outline" size={13} color="#00DAF3" />
                          <Text style={s.verifiedPillBadgeText}>{isEN ? "Level 2 Verified" : "ደረጃ 2 የተረጋገጠ"}</Text>
                        </View>
                      </View>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 }}>
                        <Text style={s.profileMemberSinceText}>{isEN ? `Member since ${memberSince}` : `አባል ከ ${memberSince}`}</Text>
                      </View>
                    </View>
                  </View>
                </View>

                {/* 2. Stat Cards Grid (Financial Summary Only) */}
                <View style={s.statsGrid}>
                  <View style={s.statCard}>
                    <View style={s.statIconCircle}>
                      <Ionicons name="trophy-outline" size={18} color="#94A3B8" />
                    </View>
                    <View style={{ marginLeft: 12, flex: 1, minWidth: 0 }}>
                      <Text style={s.statCardLabel}>{isEN ? "Total winnings" : "ጠቅላላ ሽልማት"}</Text>
                      <Text style={[s.statCardVal, { color: "#F5B642" }]}>{stats.winnings}</Text>
                    </View>
                  </View>

                  <View style={s.statCard}>
                    <View style={s.statIconCircle}>
                      <Ionicons name="wallet-outline" size={18} color="#94A3B8" />
                    </View>
                    <View style={{ marginLeft: 12, flex: 1, minWidth: 0 }}>
                      <Text style={s.statCardLabel}>{isEN ? "Current balance" : "አሁን ያለ ቀሪ ሂሳብ"}</Text>
                      <Text style={[s.statCardVal, { color: "#F5B642" }]}>
                        {user?.available_balance ? Number(user.available_balance).toLocaleString() : "0"} ETB
                      </Text>
                    </View>
                  </View>
                </View>

                {/* 3. Account Details Card */}
                <View style={s.card}>
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
                    <Text style={s.cardHeaderTitle}>{isEN ? "Account details" : "የመለያ ዝርዝሮች"}</Text>
                    <View style={s.accountActivePill}>
                      <View style={s.accountActiveDot} />
                      <Text style={s.accountActiveText}>{accountBanned ? (isEN ? "Restricted" : "ተገድቧል") : (isEN ? "Account Active" : "መለያ ንቁ")}</Text>
                    </View>
                  </View>
                  
                  <View style={s.detailRowsGroup}>
                    {/* Masked Phone */}
                    <View style={s.accountDetailRow}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1, minWidth: 0 }}>
                        <Ionicons name="call-outline" size={16} color="#8b93a7" />
                        <Text style={s.accountDetailLabel}>{isEN ? "Phone number" : "ስልክ ቁጥር"}</Text>
                      </View>
                      <Text style={s.accountDetailVal}>{maskedPhone}</Text>
                    </View>

                    {/* Age & Gender */}
                    {(((user as any)?.age !== null && (user as any)?.age !== undefined) || (user as any)?.gender) && (
                      <View style={s.accountDetailRow}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1, minWidth: 0 }}>
                          <Ionicons name="person-outline" size={16} color="#8b93a7" />
                          <Text style={s.accountDetailLabel}>{isEN ? "Age & gender" : "ዕድሜ እና ጾታ"}</Text>
                        </View>
                        <Text style={s.accountDetailVal}>
                          {[
                            (user as any)?.age ? `${(user as any).age}` : null,
                            (user as any)?.gender
                              ? ((user as any).gender === "male"
                                ? (isEN ? "Male" : "ወንድ")
                                : (user as any).gender === "female"
                                  ? (isEN ? "Female" : "ሴት")
                                  : (isEN ? "Other" : "ሌላ"))
                              : null,
                          ]
                            .filter(Boolean)
                            .join(" / ")}
                        </Text>
                      </View>
                    )}

                    {/* Verification Status */}
                    <View style={s.accountDetailRow}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1, minWidth: 0 }}>
                        <Ionicons name="shield-checkmark-outline" size={16} color="#8b93a7" />
                        <Text style={s.accountDetailLabel}>{isEN ? "Verification status" : "የማረጋገጫ ሁኔታ"}</Text>
                      </View>
                      <Text style={[s.accountDetailVal, { color: "#00DAF3" }]}>{isEN ? "Verified (Level 2)" : "የተረጋገጠ (ደረጃ 2)"}</Text>
                    </View>

                    {/* Referral Code */}
                    {referralEnabled && (
                      <View style={s.accountDetailRow}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1, minWidth: 0 }}>
                          <Ionicons name="gift-outline" size={16} color="#8b93a7" />
                          <Text style={s.accountDetailLabel}>{isEN ? "Referral code" : "የማጋሪያ ኮድ"}</Text>
                        </View>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 0 }}>
                          <Text style={s.accountDetailVal}>{referralCode || "XO-ETH"}</Text>
                          <TouchableOpacity
                            onPress={handleCopyReferral}
                            style={s.copyCodeBtn}
                            activeOpacity={0.8}
                            hitSlop={6}
                            accessibilityRole="button"
                            accessibilityLabel={isEN ? "Copy referral code" : "የማጋሪያ ኮድ ቅዳ"}
                          >
                            <Ionicons name="copy-outline" size={13} color="#CBD5E1" />
                            <Text style={s.copyCodeBtnText}>{isEN ? "Copy" : "ቅዳ"}</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    )}
                  </View>
                </View>

                {/* 4. Settings List Card (Deduplicated — Preferences & Fairness Only) */}
                <View style={s.card}>
                  <Text style={s.cardHeaderTitle}>{isEN ? "Settings & preferences" : "ቅንጅቶች እና ምርጫዎች"}</Text>

                  <View style={{ marginTop: 6 }}>
                    {/* Row 0: Install XO App (PWA) */}
                    <TouchableOpacity
                      onPress={() => {
                        playTickSound();
                        haptics.tap();
                        setPwaModalVisible(true);
                      }}
                      style={s.settingsListRow}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                    >
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1, minWidth: 0, paddingRight: 8 }}>
                        <View style={s.settingsIconWrap}>
                          <Ionicons name="download-outline" size={17} color="#94A3B8" />
                        </View>
                        <Text style={s.settingsRowLabel}>{isEN ? "Install XO app (PWA)" : "የ XO መተግበሪያ ጫን"}</Text>
                      </View>
                      <Ionicons name="chevron-forward" size={16} color="#64748B" />
                    </TouchableOpacity>

                    {/* Row 1: Notification & Sound Preference */}
                    <View style={s.settingsListRow}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1, minWidth: 0, paddingRight: 8 }}>
                        <View style={s.settingsIconWrap}>
                          <Ionicons name="notifications-outline" size={17} color="#94A3B8" />
                        </View>
                        <Text style={s.settingsRowLabel}>{isEN ? "Mute sound & notifications" : "ድምጽ እና ማሳወቂያ ዝጋ"}</Text>
                      </View>
                      <Switch value={notisMuted} onValueChange={(val) => {
                        setNotisMuted(val);
                        toast.success(isEN ? "Preferences saved" : "ቅንጅቶች ተቀምጠዋል");
                      }} trackColor={{ false: "#1E293B", true: "#00DAF3" }} thumbColor="#ffffff" />
                    </View>

                    {/* Row 2: Provable Fairness & Rules */}
                    <TouchableOpacity
                      onPress={() => {
                        playTickSound();
                        haptics.tap();
                        toast.info(
                          isEN ? "Game rules & fairness" : "የጨዋታ ህጎች",
                          isEN ? "Tic-Tac-Toe, Spin & RPS outcomes are verified server-side." : "የጨዋታ ውጤቶች ፍትሃዊ እና በቴክኖሎጂ የተረጋገጡ ናቸው።"
                        );
                      }}
                      style={[
                        s.settingsListRow,
                        !(user?.role === "admin" || user?.username === "guest_5" || isSuperAdmin) && { borderBottomWidth: 0 },
                      ]}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                    >
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1, minWidth: 0, paddingRight: 8 }}>
                        <View style={s.settingsIconWrap}>
                          <Ionicons name="shield-checkmark-outline" size={17} color="#94A3B8" />
                        </View>
                        <Text style={s.settingsRowLabel}>{isEN ? "Game rules & fairness" : "የጨዋታ ህጎች እና ፍትሃዊነት"}</Text>
                      </View>
                      <Ionicons name="chevron-forward" size={16} color="#64748B" />
                    </TouchableOpacity>

                    {/* Row 3: Admin Control Panel (moved under settings list per img 4 request) */}
                    {(user?.role === "admin" || user?.username === "guest_5" || isSuperAdmin) && (
                      <TouchableOpacity
                        onPress={() => {
                          playTickSound();
                          haptics.impact();
                          router.push("/(authed)/admin");
                        }}
                        style={[s.settingsListRow, { borderBottomWidth: 0 }]}
                        activeOpacity={0.8}
                        accessibilityRole="button"
                        accessibilityLabel={isEN ? "Open admin control panel" : "የአስተዳዳሪ ገጽ ክፈት"}
                      >
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1, minWidth: 0, paddingRight: 8 }}>
                          <View style={[s.settingsIconWrap, { backgroundColor: "rgba(0, 218, 243, 0.12)", borderColor: "rgba(0, 218, 243, 0.28)" }]}>
                            <Ionicons name="shield-outline" size={17} color="#00DAF3" />
                          </View>
                          <Text style={[s.settingsRowLabel, { color: "#00DAF3" }]}>{isEN ? "Admin control panel" : "የአስተዳዳሪ ገጽ"}</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={16} color="#00DAF3" />
                      </TouchableOpacity>
                    )}
                  </View>
                </View>

                {/* 5. Restrained Sign Out Action */}
                <TouchableOpacity
                  onPress={() => setExitModalVisible(true)}
                  style={s.profileLogoutBtn}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel={isEN ? "Sign out of account" : "ውጣ"}
                >
                  <Ionicons name="log-out-outline" size={18} color="#F87171" style={{ marginRight: 8 }} />
                  <Text style={s.profileLogoutBtnText}>{isEN ? "Sign out of account" : "ከመለያ ውጣ"}</Text>
                </TouchableOpacity>
              </View>

              {/* 3. RIGHT SIDEBAR — Friends & Followers ABOVE Referral Rewards + Support */}
              <View style={[s.rightSidebar, isTablet && { width: "100%" }]}>
                <View style={{ marginBottom: 16 }}>
                  <FriendsSection token={token || null} isEN={isEN} disabled={accountBanned} />
                </View>

                {referralEnabled && (
                  <View style={[s.card, { marginBottom: 16 }]}>
                    <Text style={s.sectionTitleSmall}>{isEN ? "Referral rewards" : "የማጋሪያ ሽልማቶች"}</Text>
                    <Text style={s.supportCardDesc}>
                      {isEN
                        ? "Invite friends to XO Ethiopia and receive bonuses when they join and play."
                        : "ጓደኞችዎን ወደ XO Ethiopia ይጋብዙ፤ ሲቀላቀሉ እና ሲጫወቱ ጉርሻ ያግኙ።"}
                    </Text>
                    <TouchableOpacity onPress={() => setShowReferralModal(true)} style={s.primarySideBtn} activeOpacity={0.85} accessibilityRole="button">
                      <Ionicons name="gift-outline" size={15} color="#07070E" />
                      <Text style={s.primarySideBtnText}>{isEN ? "View referrals" : "ማጋሪያዎችን እይ"}</Text>
                    </TouchableOpacity>
                  </View>
                )}

                <View style={s.card}>
                  <Text style={s.sectionTitleSmall}>{isEN ? "Support & protection" : "ድጋፍ እና ጥበቃ"}</Text>
                  <Text style={s.supportCardDesc}>
                    {isEN
                      ? "Need verification help, deposit limits, or a short break? Contact our support team on Telegram."
                      : "የማረጋገጫ እርዳታ ወይም የድጋፍ አገልግሎት ይፈልጋሉ? የድጋፍ ቡድናችንን በቴሌግራም ያግኙ።"}
                  </Text>

                  <View style={{ gap: 10 }}>
                    <TouchableOpacity onPress={() => router.push('https://t.me/xoetsupport' as any)} style={s.outlineSideBtn} activeOpacity={0.85} accessibilityRole="button">
                      <Ionicons name="paper-plane-outline" size={15} color="#CBD5E1" />
                      <Text style={s.outlineSideBtnText}>{isEN ? "Contact support" : "ድጋፍ አግኝ"}</Text>
                    </TouchableOpacity>

                    <TouchableOpacity onPress={() => router.push('https://t.me/xoetsupport' as any)} style={s.outlineSideBtn} activeOpacity={0.85} accessibilityRole="button">
                      <Ionicons name="shield-outline" size={15} color="#CBD5E1" />
                      <Text style={s.outlineSideBtnText}>{isEN ? "Player protection" : "የተጫዋች ጥበቃ"}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            </View>
          </View>
          </ScrollView>
        </DesktopPageShell>
      </View>
    );
  }

  if (!user && !isLargeScreen) {
    return (
      <View style={{ flex: 1, backgroundColor: "#0A0D14" }}>
        <ProfileSkeleton />
      </View>
    );
  }

  // ─── MOBILE VIEW LAYOUT (XOET Brand Theme & Real Gaming Features) ───
  return (
    <View style={{ flex: 1, backgroundColor: "#0A0D14" }}>
      {/* Modals */}
      <WebDepositModal visible={depositVisible} onClose={() => setDepositVisible(false)} user={user} token={token || undefined} onSuccess={refreshProfile} language={language} />
      <WebWithdrawModal visible={withdrawVisible} onClose={() => setWithdrawVisible(false)} user={user} token={token || undefined} onSuccess={refreshProfile} language={language} />
      <ReferralModal visible={showReferralModal} onClose={() => setShowReferralModal(false)} token={token || null} isEN={isEN} toast={toast} />
      <PwaInstallModal visible={pwaModalVisible} onClose={() => setPwaModalVisible(false)} />
      <NotificationsPopover visible={notificationsVisible} onClose={() => setNotificationsVisible(false)} onUnreadCountChange={setUnreadCount} />

      {/* Top Header: Back Arrow + Centered "My Profile" + Language Pill */}
      <View style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 16,
        paddingTop: Platform.OS === "ios" ? 52 : 14,
        paddingBottom: 12,
        backgroundColor: "#0A0D14",
      }}>
        <TouchableOpacity
          onPress={() => {
            playTickSound();
            haptics.tap();
            router.back();
          }}
          hitSlop={4}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={isEN ? "Go back" : "ተመለስ"}
          style={{
            width: 40,
            height: 40,
            borderRadius: 12,
            backgroundColor: "#141926",
            borderWidth: 1,
            borderColor: "#202738",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <MaterialIcons name="arrow-back" size={19} color="#F8FAFC" />
        </TouchableOpacity>

        <Text style={{
          color: "#F8FAFC",
          fontSize: 18,
          fontWeight: "700",
          letterSpacing: -0.2,
          flexShrink: 1,
          marginHorizontal: 8,
        }} numberOfLines={1}>
          {isEN ? "My Profile" : "የእኔ መገለጫ"}
        </Text>

        <TouchableOpacity
          onPress={() => {
            playTickSound();
            haptics.tap();
            handleLanguageToggle();
          }}
          hitSlop={4}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel={isEN ? "Switch language" : "ቋንቋ ቀይር"}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 5,
            height: 40,
            paddingHorizontal: 12,
            borderRadius: 12,
            backgroundColor: "#141926",
            borderWidth: 1,
            borderColor: "#202738",
          }}
        >
          <Ionicons name="globe-outline" size={14} color="#00E5FF" />
          <Text style={{ color: "#F8FAFC", fontSize: 11.5, fontWeight: "700" }}>
            {language.toUpperCase()}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 120, gap: 16 }}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Profile User Card (Dark Gaming Surface) */}
        <View style={{
          backgroundColor: "#111625",
          borderRadius: 22,
          padding: 16,
          borderWidth: 1,
          borderColor: "rgba(255, 255, 255, 0.08)",
          shadowColor: "#000",
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.35,
          shadowRadius: 14,
          elevation: 6,
        }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 14, flex: 1, minWidth: 160 }}>
              {/* Circular Avatar with Camera overlay */}
              <TouchableOpacity
                activeOpacity={0.85}
                disabled={accountBanned}
                accessibilityState={{ disabled: accountBanned }}
                onPress={() => {
                  if (accountBanned) return;
                  playTickSound();
                  haptics.tap();
                  setEditModalVisible(true);
                }}
                style={{
                  padding: 2,
                  borderRadius: 999,
                  backgroundColor: "transparent",
                  borderWidth: 1.5,
                  borderColor: "rgba(255, 255, 255, 0.2)",
                  alignItems: "center",
                  justifyContent: "center",
                  position: "relative",
                  opacity: accountBanned ? 0.45 : 1,
                }}
                accessibilityRole="button"
                accessibilityLabel="Edit profile photo"
              >
                <Avatar
                  uri={(user as any)?.avatar}
                  name={(user as any)?.display_name || user?.username}
                  size={48}
                />
                <View style={{
                  position: "absolute",
                  bottom: -2,
                  right: -2,
                  width: 20,
                  height: 20,
                  borderRadius: 10,
                  backgroundColor: "#161b2e",
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: 1.5,
                  borderColor: "rgba(255, 255, 255, 0.3)",
                }}>
                  <Ionicons name="camera" size={10} color="#e5e3ff" />
                </View>
              </TouchableOpacity>

              {/* Name & Phone */}
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{
                  color: "#ffffff",
                  fontSize: 17,
                  fontWeight: "800",
                  fontFamily: "Inter, sans-serif",
                }} numberOfLines={1}>
                  {user?.display_name || user?.username || "Player"}
                </Text>
                <Text style={{
                  color: "#8b93a7",
                  fontSize: 12.5,
                  fontWeight: "600",
                  marginTop: 2,
                }}>
                  {maskedPhone || user?.number || "XOET Player"}
                </Text>
              </View>

              <TouchableOpacity
                disabled={accountBanned}
                accessibilityState={{ disabled: accountBanned }}
                onPress={() => {
                  if (accountBanned) return;
                  playTickSound();
                  haptics.tap();
                  setEditModalVisible(true);
                }}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel={isEN ? "Edit profile" : "መገለጫ አስተካክል"}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: accountBanned ? 0.45 : 1,
                }}
              >
                <Ionicons name="create-outline" size={18} color="#94a3b8" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Balance Row + Compact Icon Quick Actions (replaces duplicate list links) */}
          <View style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginTop: 14,
            paddingTop: 12,
            borderTopWidth: 1,
            borderTopColor: "rgba(255, 255, 255, 0.06)",
            gap: 8,
          }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1, minWidth: 0 }}>
              <Ionicons name="wallet-outline" size={15} color="#10b981" />
              <Text style={{ color: "#10b981", fontSize: 14, fontWeight: "800" }} numberOfLines={1}>
                {Number(user?.available_balance ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ETB
              </Text>
            </View>

            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 0 }}>
              <TouchableOpacity
                disabled={accountBanned}
                onPress={() => {
                  if (accountBanned) return;
                  playTickSound();
                  haptics.tap();
                  setDepositVisible(true);
                }}
                accessibilityRole="button"
                accessibilityLabel={isEN ? "Deposit funds" : "ገንዘብ አስገባ"}
                style={s.mobileQuickIconBtn}
              >
                <Ionicons name="add-circle-outline" size={19} color="#00daf3" />
              </TouchableOpacity>
              <TouchableOpacity
                disabled={accountBanned}
                onPress={() => {
                  if (accountBanned) return;
                  playTickSound();
                  haptics.tap();
                  setWithdrawVisible(true);
                }}
                accessibilityRole="button"
                accessibilityLabel={isEN ? "Withdraw earnings" : "ገንዘብ አውጣ"}
                style={s.mobileQuickIconBtn}
              >
                <Ionicons name="arrow-up-circle-outline" size={19} color="#94a3b8" />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  playTickSound();
                  haptics.tap();
                  setShowReferralModal(true);
                }}
                accessibilityRole="button"
                accessibilityLabel={isEN ? "Invite friends" : "ጓደኞችን ጋብዝ"}
                style={s.mobileQuickIconBtn}
              >
                <Ionicons name="gift-outline" size={18} color="#f5b642" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Admin Control Panel Access for Admin Accounts (e.g. Guest 5) */}
          {(user?.role === "admin" || user?.username === "guest_5" || isSuperAdmin) && (
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => {
                playTickSound();
                haptics.impact();
                router.push("/(authed)/admin");
              }}
              style={{
                marginTop: 14,
                backgroundColor: "rgba(168, 85, 247, 0.16)",
                borderWidth: 1.2,
                borderColor: "#a855f7",
                borderRadius: 14,
                paddingVertical: 10,
                paddingHorizontal: 14,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
              }}
            >
              <Ionicons name="shield-checkmark" size={16} color="#a855f7" />
              <Text style={{ color: "#ffffff", fontSize: 13, fontWeight: "700" }}>
                {isEN ? "Open admin center" : "የአስተዳዳሪ ማዕከል ክፈት"}
              </Text>
              <Ionicons name="arrow-forward" size={14} color="#a855f7" />
            </TouchableOpacity>
          )}
        </View>

        {/* Mobile Friends & Followers Sideways Strip */}
        <FriendsSection token={token || null} isEN={isEN} disabled={accountBanned} />

        {/* Preferences, App & Support (Deduplicated) */}
        <View>
          <Text style={{
            color: "#8b93a7",
            fontSize: 12,
            fontWeight: "700",
            marginBottom: 8,
            paddingHorizontal: 4,
          }}>
            {isEN ? "Preferences & support" : "ምርጫዎች እና ድጋፍ"}
          </Text>

          <View style={{
            backgroundColor: "#111625",
            borderRadius: 20,
            borderWidth: 1,
            borderColor: "rgba(255, 255, 255, 0.08)",
            overflow: "hidden",
          }}>
            {/* Sound & Music Toggle */}
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => {
                playTickSound();
                haptics.tap();
                toggleMusic();
              }}
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingVertical: 14,
                paddingHorizontal: 16,
                borderBottomWidth: 1,
                borderBottomColor: "rgba(255, 255, 255, 0.05)",
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 14, flex: 1, minWidth: 0, paddingRight: 10 }}>
                <View style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  backgroundColor: "rgba(148, 163, 184, 0.10)",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}>
                  <Ionicons name={isPlaying ? "volume-high-outline" : "volume-mute-outline"} size={19} color="#94a3b8" />
                </View>
                <Text style={{ color: "#ffffff", fontSize: 14.5, fontWeight: "700", flexShrink: 1 }}>
                  {isEN ? (isPlaying ? "Sound effects (Enabled)" : "Sound effects (Muted)") : (isPlaying ? "ድምጽ (በርቷል)" : "ድምጽ (ጠፍቷል)")}
                </Text>
              </View>
              <Text style={{ color: isPlaying ? "#00daf3" : "#64748b", fontSize: 13, fontWeight: "800", flexShrink: 0 }}>
                {isPlaying ? "ON" : "OFF"}
              </Text>
            </TouchableOpacity>

            {/* Install XO App (PWA) */}
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => {
                playTickSound();
                haptics.tap();
                setPwaModalVisible(true);
              }}
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingVertical: 14,
                paddingHorizontal: 16,
                borderBottomWidth: 1,
                borderBottomColor: "rgba(255, 255, 255, 0.05)",
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 14, flex: 1, minWidth: 0, paddingRight: 10 }}>
                <View style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  backgroundColor: "rgba(148, 163, 184, 0.10)",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}>
                  <Ionicons name="download-outline" size={19} color="#94a3b8" />
                </View>
                <Text style={{ color: "#ffffff", fontSize: 14.5, fontWeight: "700", flexShrink: 1 }}>
                  {isEN ? "Install XO app" : "የ XO መተግበሪያ ጫን"}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={17} color="#64748b" />
            </TouchableOpacity>

            {/* Telegram Support Channel */}
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => {
                playTickSound();
                router.push("https://t.me/xoetsupport" as any);
              }}
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingVertical: 14,
                paddingHorizontal: 16,
                borderBottomWidth: 1,
                borderBottomColor: "rgba(255, 255, 255, 0.05)",
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 14, flex: 1, minWidth: 0, paddingRight: 10 }}>
                <View style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  backgroundColor: "rgba(148, 163, 184, 0.10)",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}>
                  <Ionicons name="paper-plane-outline" size={18} color="#94a3b8" />
                </View>
                <Text style={{ color: "#ffffff", fontSize: 14.5, fontWeight: "700", flexShrink: 1 }}>
                  {isEN ? "Telegram support" : "የቴሌግራም ድጋፍ"}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={17} color="#64748b" />
            </TouchableOpacity>

            {/* Provable Fairness & Rules */}
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => {
                playTickSound();
                haptics.tap();
                toast.info(
                  isEN ? "Game rules & fairness" : "የጨዋታ ህጎች",
                  isEN ? "Tic-Tac-Toe, Spin & RPS outcomes are verified server-side." : "የጨዋታ ውጤቶች ፍትሃዊ እና በቴክኖሎጂ የተረጋገጡ ናቸው።"
                );
              }}
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingVertical: 14,
                paddingHorizontal: 16,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 14, flex: 1, minWidth: 0, paddingRight: 10 }}>
                <View style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  backgroundColor: "rgba(148, 163, 184, 0.10)",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}>
                  <Ionicons name="shield-checkmark-outline" size={19} color="#94a3b8" />
                </View>
                <Text style={{ color: "#ffffff", fontSize: 14.5, fontWeight: "700", flexShrink: 1 }}>
                  {isEN ? "Game rules & fairness" : "የጨዋታ ህጎች እና ፍትሃዊነት"}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={17} color="#64748b" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Bottom Log Out Button */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => {
            playTickSound();
            haptics.tap();
            setExitModalVisible(true);
          }}
          style={{
            height: 52,
            borderRadius: 26,
            backgroundColor: "#111625",
            borderWidth: 1.2,
            borderColor: "rgba(255, 42, 95, 0.35)",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            marginTop: 6,
          }}
        >
          <Ionicons name="log-out-outline" size={20} color="#ff2a5f" />
          <Text style={{
            color: "#ff2a5f",
            fontSize: 15,
            fontWeight: "800",
            fontFamily: "Inter, sans-serif",
            letterSpacing: 0.3,
          }}>
            {isEN ? "Log Out" : "ውጣ"}
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Profile Edit & Avatar Upload Modal */}
      <ProfileEditModal
        visible={editModalVisible}
        onClose={handleAttemptCloseEditModal}
        initialUsername={user?.username}
        initialDisplayName={user?.display_name}
        initialAvatar={user?.avatar}
        initialAge={(user as any)?.age}
        initialGender={(user as any)?.gender}
        isNewUser={Boolean(!user?.username || !user?.display_name || user?.new_user)}
        language={language}
        onSaved={() => {
          refreshProfile?.(true);
          setEditModalVisible(false);
        }}
      />

      {/* Logout Confirmation Modal */}
      <LogoutConfirmation visible={exitModalVisible} onCancel={() => setExitModalVisible(false)} onConfirm={confirmExit} />
    </View>
  );
}

const s = StyleSheet.create({
  rootContainer: { flex: 1, backgroundColor: "#0A0D14" },

  // Header Style (Same as gameplay & history headers)
  header: {
    height: 88,
    backgroundColor: "transparent",
    justifyContent: "center",
    paddingHorizontal: 40,
  },
  headerContentWrapper: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  logoContainer: { flexDirection: "row", alignItems: "center", gap: 12 },
  logoImage: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: "#00BFFF",
  },
  logoText: { color: "#fff", fontSize: 18, fontWeight: "900", letterSpacing: 0.5, fontFamily: "Inter, sans-serif" },

  // Center toggle tabs
  toggleContainer: {
    flexDirection: "row",
    backgroundColor: "#12172a",
    borderRadius: 24,
    padding: 4,
    borderWidth: 1,
    borderColor: "#1f2540",
  },
  toggleBtn: {
    paddingHorizontal: 22,
    paddingVertical: 9,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
  },
  toggleBtnActive: {
    backgroundColor: "#00BFFF",
    ...(Platform.OS === 'web' ? { 
      backgroundImage: "linear-gradient(135deg, #FF1744 0%, #00BFFF 100%)",
      boxShadow: "0 4px 12px rgba(124, 58, 237, 0.4)"
    } as any : {}),
  },
  toggleBtnText: { color: "#8b93a7", fontSize: 12, fontWeight: "800", letterSpacing: 0.5, fontFamily: "Inter, sans-serif" },
  toggleBtnTextActive: { color: "#ffffff" },

  // Right Cluster
  utilityCluster: { flexDirection: "row", alignItems: "center", gap: 14 },
  balancePill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#12172a",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#1f2540",
    paddingLeft: 18,
    paddingRight: 10,
    paddingVertical: 8,
  },
  balanceLabel: { color: "#8b93a7", fontSize: 10, fontWeight: "700", letterSpacing: 0.5, marginRight: 10, fontFamily: "Inter, sans-serif" },
  balanceVal: { color: "#22d3ee", fontSize: 15, fontWeight: "800", fontFamily: "Inter, sans-serif" },
  refreshBtn: { marginLeft: 10, padding: 4 },
  
  utilityBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#12172a",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#1f2540",
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  utilityBtnText: { color: "#8b93a7", fontSize: 11, fontWeight: "700", fontFamily: "Inter, sans-serif" },
  
  bellBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#12172a",
    borderWidth: 1,
    borderColor: "#1f2540",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  bellBadge: {
    position: "absolute",
    top: -2,
    right: -2,
    backgroundColor: "#ef4444",
    width: 14,
    height: 14,
    borderRadius: 7,
    alignItems: "center",
    justifyContent: "center",
  },
  bellBadgeText: { color: "#fff", fontSize: 8, fontWeight: "900", fontFamily: "Inter, sans-serif" },

  profileChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#12172a",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#1f2540",
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  profileChipAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#00BFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  profileChipAvatarText: { color: "#fff", fontSize: 10, fontWeight: "900", fontFamily: "Inter, sans-serif" },
  profileChipName: { color: "#fff", fontSize: 12, fontWeight: "700", fontFamily: "Inter, sans-serif" },
  profileChipVip: { color: "#f5b642", fontSize: 9, fontWeight: "700", fontFamily: "Inter, sans-serif" },

  // Scroll View & Layout blueprints
  mainScrollView: { flex: 1 },
  scrollContent: { paddingHorizontal: 20, paddingVertical: 16, gap: 20 },
  pageContentWrapper: {
    width: "100%",
    maxWidth: 1720,
    alignSelf: "center",
    gap: 20,
    // zoom removed for proper responsive layout
  },
  threeColumnRow: { flexDirection: "row", flexWrap: "wrap", gap: 16, alignItems: "flex-start", width: "100%" },

  // Sidebar Layout (Same as gameplay & history left sidebars)
  leftSidebar: { width: 280, gap: 20 },
  card: {
    backgroundColor: "#0F1623",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    padding: 20,
  },
  userCardHeader: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 14 },
  userCardAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#00BFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  userCardAvatarText: { color: "#fff", fontSize: 16, fontWeight: "900", fontFamily: "Inter, sans-serif" },
  userCardName: { color: "#fff", fontSize: 15, fontWeight: "700", fontFamily: "Inter, sans-serif" },
  onlineRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 },
  onlineDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#22c55e" },
  onlineText: { color: "#8b93a7", fontSize: 11, fontWeight: "500", fontFamily: "Inter, sans-serif" },
  
  tokensRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#0d1220",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: "#1f2540",
  },
  tokenLabel: { color: "#8b93a7", fontSize: 10, fontWeight: "700", letterSpacing: 0.5, fontFamily: "Inter, sans-serif" },
  tokenVal: { color: "#f5b642", fontSize: 15, fontWeight: "800", marginTop: 2, fontFamily: "Inter, sans-serif" },
  tokenPlusBtn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#f97316",
    alignItems: "center",
    justifyContent: "center",
  },

  // Vertical navigation
  navItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginBottom: 6,
    position: "relative",
  },
  navItemActive: { backgroundColor: "rgba(0, 191, 255, 0.08)" },
  navItemActiveBar: {
    position: "absolute",
    left: 0,
    top: 12,
    bottom: 12,
    width: 3.5,
    backgroundColor: "#00BFFF",
    borderRadius: 2,
  },
  navText: { color: "#8b93a7", fontSize: 14, fontWeight: "700", fontFamily: "Inter, sans-serif" },
  navTextActive: { color: "#e5e3ff" },

  // Wallet
  sectionTitleSmall: { color: "#8b93a7", fontSize: 10, fontWeight: "800", letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 14, fontFamily: "Inter, sans-serif" },
  walletRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  walletLabel: { color: "#8b93a7", fontSize: 12, fontWeight: "500", fontFamily: "Inter, sans-serif" },
  walletValSmall: { fontSize: 12, fontWeight: "700", fontFamily: "Inter, sans-serif" },
  walletValSecond: { color: "#fff", fontSize: 12, fontWeight: "700", fontFamily: "Inter, sans-serif" },
  walletButtons: { flexDirection: "row", gap: 10, marginTop: 16 },
  walletBtnSmall: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  walletBtnTextSmall: { fontSize: 10, fontWeight: "800", letterSpacing: 0.5, fontFamily: "Inter, sans-serif" },

  // Sidebar bottom profile card styles
  verifiedIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(0, 218, 243, 0.1)",
    alignItems: "center",
    justifyContent: "center",
  },
  rechargeBtn: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 6,
  },
  rechargeBtnText: { color: "#0a0e1a", fontSize: 11, fontWeight: "900", letterSpacing: 0.8, fontFamily: "Inter, sans-serif" },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 18,
    paddingVertical: 4,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.03)",
  },
  logoutBtnText: { color: "rgba(255,255,255,0.4)", fontSize: 12, fontWeight: "800", letterSpacing: 0.8, fontFamily: "Inter, sans-serif" },

  // Center column
  centerColumn: { flex: 1.2, minWidth: 280, gap: 16 },

  // ── Profile Header Card (matches img 4 rounded card) ──
  profileHeaderCard: {
    backgroundColor: "#0F1623",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    padding: 22,
  },
  profileCardInfoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 22,
  },
  profileBigAvatarShell: {
    padding: 3,
    borderRadius: 999,
    backgroundColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#00DAF3",
  } as any,
  adminRoleBadge: {
    backgroundColor: "rgba(239, 68, 68, 0.16)",
    borderWidth: 1,
    borderColor: "rgba(239, 68, 68, 0.40)",
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  adminRoleBadgeText: {
    color: "#F87171",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  verifiedPillBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(0, 218, 243, 0.10)",
    borderWidth: 1,
    borderColor: "rgba(0, 218, 243, 0.30)",
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  verifiedPillBadgeText: {
    color: "#00DAF3",
    fontSize: 11.5,
    fontWeight: "700",
  },
  accountActivePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(16, 185, 129, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.28)",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  accountActiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#10B981",
  },
  accountActiveText: {
    color: "#34D399",
    fontSize: 10.5,
    fontWeight: "700",
  },
  cameraBadgeOverlay: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#161b2e",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.3)",
  },
  editIconOnlyBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : {}),
  },
  mobileQuickIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#16162A",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  editProfileChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: "#16162A",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.14)",
    ...(Platform.OS === "web" ? { cursor: "pointer" } as any : {}),
  },
  editProfileChipText: {
    color: "#E2E8F0",
    fontSize: 12,
    fontWeight: "700",
  },
  adminControlPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 40,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: "#16162A",
    borderWidth: 1,
    borderColor: "rgba(0, 218, 243, 0.35)",
  },
  adminControlPillText: {
    color: "#00DAF3",
    fontSize: 12,
    fontWeight: "700",
  },
  profileBigAvatarText: {
    color: "#00BFFF",
    fontSize: 26,
    fontWeight: "900",
    fontFamily: "Space Grotesk, sans-serif",
  },
  profileUsernameText: {
    color: "#FFFFFF",
    fontSize: 26,
    fontWeight: "900",
    fontFamily: "Space Grotesk, sans-serif",
    flexShrink: 1,
  },
  vipLevelBadge: {
    backgroundColor: "rgba(245, 182, 66, 0.15)",
    borderWidth: 1.2,
    borderColor: "rgba(245, 182, 66, 0.4)",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  vipLevelBadgeText: {
    color: "#F5B642",
    fontSize: 11,
    fontWeight: "900",
    fontFamily: "Space Grotesk, sans-serif",
  },
  profileVerifiedText: {
    color: "#00BFFF",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.5,
    fontFamily: "Space Grotesk, sans-serif",
  },
  profileDotDivider: {
    color: "rgba(255, 255, 255, 0.3)",
    fontSize: 14,
  },
  profileMemberSinceText: {
    color: "#8893A7",
    fontSize: 12,
    fontWeight: "600",
  },

  // ── Stat Row (2 separate rounded cards matching img 4) ──
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 14 },
  statCard: {
    flex: 1,
    minWidth: 160,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#0F1623",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  statIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#16162A",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  statCardLabel: { color: "#8B8FA8", fontSize: 11, fontWeight: "700" },
  statCardVal: { color: "#EDEEF4", fontSize: 20, fontWeight: "800", marginTop: 2 },

  // Mid-Level Highlight Cards
  cardHeaderTitleSmall: {
    color: "#FFFFFF",
    fontSize: 11.5,
    fontWeight: "900",
    letterSpacing: 1,
    fontFamily: "Space Grotesk, sans-serif",
  },
  highlightLabel: {
    color: "#8893A7",
    fontSize: 12.5,
    fontWeight: "600",
  },
  highlightVal: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
    fontFamily: "Space Grotesk, sans-serif",
  },

  // Account details card
  cardHeaderTitle: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "900",
    fontFamily: "Space Grotesk, sans-serif",
    borderBottomWidth: 1.5,
    borderBottomColor: "#1E293B",
    paddingBottom: 12,
    marginBottom: 14,
  },
  detailRowsGroup: { gap: 14 },
  accountDetailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    paddingVertical: 4,
  },
  accountDetailLabel: {
    color: "#8893A7",
    fontSize: 13.5,
    fontWeight: "600",
    flexShrink: 1,
  },
  accountDetailVal: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
    fontFamily: "Space Grotesk, sans-serif",
    flexShrink: 1,
    textAlign: "right",
  },
  copyCodeBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#16162A",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.14)",
    borderRadius: 8,
    minHeight: 36,
    paddingHorizontal: 10,
    paddingVertical: 5,
    gap: 5,
  },
  copyCodeBtnText: {
    color: "#E2E8F0",
    fontSize: 11,
    fontWeight: "700",
  },

  // ── Settings list rows ──
  settingsListRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.06)",
  },
  settingsIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#16162A",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  settingsRowLabel: {
    color: "#EDEEF4",
    fontSize: 14,
    fontWeight: "600",
    flexShrink: 1,
  },

  // Logout Button (Restrained Outline Semantic Red)
  profileLogoutBtn: {
    backgroundColor: "rgba(239, 68, 68, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(239, 68, 68, 0.3)",
    borderRadius: 14,
    height: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  profileLogoutBtnText: {
    color: "#F87171",
    fontSize: 13.5,
    fontWeight: "700",
  },

  // Security Bottom Banner
  securityBottomBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    backgroundColor: "#111827",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#233041",
    paddingVertical: 16,
    paddingHorizontal: 20,
    marginTop: 8,
  },
  securityBannerItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  securityBannerText: {
    color: "#8893A7",
    fontSize: 11.5,
    fontWeight: "800",
    fontFamily: "Space Grotesk, sans-serif",
  },
  securityBannerDivider: {
    width: 1,
    height: 18,
    backgroundColor: "#233041",
  },

  // ── Dialog Overlay Styles ──
  dialogOverlay: {
    position: "absolute",
    left: 0,
    top: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.8)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1000,
  },
  dialogCard: {
    width: 360,
    backgroundColor: "#0d1220",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#1f2540",
    padding: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
  },
  dialogHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  dialogTitle: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "900",
    fontFamily: "Inter, sans-serif",
  },
  dialogBody: {
    marginBottom: 24,
  },
  inputLabel: {
    color: "#8b93a7",
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.5,
    marginBottom: 8,
    fontFamily: "Inter, sans-serif",
  },
  dialogInput: {
    backgroundColor: "#12172a",
    borderWidth: 1,
    borderColor: "#1f2540",
    borderRadius: 14,
    color: "#fff",
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 13,
    fontFamily: "Inter, sans-serif",
  },
  dialogFooter: {
    flexDirection: "row",
    gap: 12,
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: "#12172a",
    borderWidth: 1,
    borderColor: "#1f2540",
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: "center",
  },
  cancelBtnText: {
    color: "#8b93a7",
    fontSize: 12,
    fontWeight: "800",
    fontFamily: "Inter, sans-serif",
  },
  saveBtn: {
    flex: 1,
    backgroundColor: "#22d3ee",
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: "center",
  },
  saveBtnText: {
    color: "#0a0e1a",
    fontSize: 12,
    fontWeight: "900",
    fontFamily: "Inter, sans-serif",
  },

  // ── RIGHT SIDEBAR ──
  rightSidebar: { width: 340 },
  supportCardDesc: {
    color: "#8B8FA8",
    fontSize: 12.5,
    lineHeight: 19,
    marginBottom: 16,
  },
  primarySideBtn: {
    backgroundColor: "#00DAF3",
    borderRadius: 12,
    height: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primarySideBtnText: {
    color: "#07070E",
    fontSize: 13,
    fontWeight: "800",
  },
  outlineSideBtn: {
    backgroundColor: "#16162A",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.12)",
    borderRadius: 12,
    height: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  outlineSideBtnText: {
    color: "#E2E8F0",
    fontSize: 13,
    fontWeight: "700",
  },
  supportChannelBtn: {
    backgroundColor: "#16162A",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.12)",
    borderRadius: 12,
    height: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  supportChannelBtnText: {
    color: "#E2E8F0",
    fontSize: 13,
    fontWeight: "700",
  },

  // Mobile layout helpers
  mobileHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    height: 60,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.05)",
    paddingHorizontal: 16,
  },
  mobileBackBtn: { padding: 8 },
  mobileTitleText: { color: "#fff", fontSize: 18, fontWeight: "900", fontFamily: "Inter, sans-serif" },
  mobileStatCard: {
    backgroundColor: "#12172a",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#1f2540",
    padding: 12,
  },
  mobileStatLabel: { color: "#8b93a7", fontSize: 8, fontWeight: "800", letterSpacing: 0.5, fontFamily: "Inter, sans-serif" },
  mobileStatVal: { color: "#fff", fontSize: 16, fontWeight: "900", marginTop: 4, fontFamily: "Inter, sans-serif" },
});
