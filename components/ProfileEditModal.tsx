import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";

import { API_URL } from "../config";
import { useAuth } from "../context/authContext";
import Avatar from "./ui/Avatar";
import AvatarCropModal from "./ui/AvatarCropModal";
import { useReducedMotion } from "../lib/motion/useReducedMotion";

const MAX_AVATAR_BYTES = 5 * 1024 * 1024; // 5 MB

export type ProfileEditModalProps = {
  visible: boolean;
  onClose: () => void;
  initialUsername?: string | null;
  initialDisplayName?: string | null;
  initialAvatar?: string | null;
  initialAge?: number | null; // kept optional for caller compatibility; no longer edited
  initialGender?: "male" | "female" | "other" | null;
  onSaved?: () => void;
  language?: string;
  isNewUser?: boolean;
};

export default function ProfileEditModal({
  visible,
  onClose,
  initialUsername = "",
  initialDisplayName = "",
  initialAvatar = null,
  initialGender = null,
  onSaved,
  language,
  isNewUser = false,
}: ProfileEditModalProps) {
  const isEN = language !== "am";
  const { token, refreshProfile } = useAuth();
  const router = useRouter();

  const [username, setUsername] = useState(initialUsername ?? "");
  const [displayName, setDisplayName] = useState(initialDisplayName ?? "");
  const [avatar, setAvatar] = useState<string | null>(initialAvatar ?? null);
  const [gender, setGender] = useState<"male" | "female" | null>(
    initialGender === "male" || initialGender === "female" ? initialGender : null
  );
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [removingAvatar, setRemovingAvatar] = useState(false);
  const [focusedField, setFocusedField] = useState<"username" | "display" | null>(null);
  const [banner, setBanner] = useState<{ type: "error" | "info"; text: string } | null>(null);

  // Crop & Zoom modal state
  const [cropVisible, setCropVisible] = useState(false);
  const [pendingCropSrc, setPendingCropSrc] = useState<string | null>(null);

  const uploadAvatarBlob = useCallback(
    async (blob: Blob | any) => {
      if (!token) return;
      setUploadingAvatar(true);
      setBanner(null);
      try {
        const formData = new FormData();
        formData.append("avatar", blob, "avatar.jpg");

        const res = await fetch(`${API_URL}/account/avatar`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.avatar) {
          throw new Error(data?.message || "Avatar upload failed");
        }

        setAvatar(data.avatar);
        setCropVisible(false);
        setPendingCropSrc(null);
        setBanner({
          type: "info",
          text: isEN ? "Profile photo updated." : "የመለያ ፎቶ ተቀይሯል።",
        });
        await refreshProfile(true);
      } catch (err: any) {
        setBanner({
          type: "error",
          text: err?.message || (isEN ? "Could not upload photo." : "ፎቶ መጫን አልተቻለም።"),
        });
      } finally {
        setUploadingAvatar(false);
      }
    },
    [token, isEN, refreshProfile]
  );

  const handleRemoveAvatar = useCallback(async () => {
    if (!token) return;
    try {
      setRemovingAvatar(true);
      const res = await fetch(`${API_URL}/account/avatar`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || "Failed to remove avatar");
      setAvatar(null);
      setBanner({
        type: "info",
        text: isEN ? "Profile photo removed." : "የመለያ ፎቶ ተሰርዟል።",
      });
      await refreshProfile(true);
    } catch (err: any) {
      setBanner({
        type: "error",
        text: err?.message || (isEN ? "Could not remove photo." : "ፎቶ መሰረዝ አልተቻለም።"),
      });
    } finally {
      setRemovingAvatar(false);
    }
  }, [token, isEN, refreshProfile]);

  const confirmRemoveAvatar = () => {
    if (Platform.OS === "web") {
      if (
        typeof window !== "undefined" &&
        window.confirm(
          isEN
            ? "Remove your profile photo?"
            : "እርግጠኛ ነዎት የመለያ ፎቶዎን መሰረዝ ይፈልጋሉ?"
        )
      ) {
        handleRemoveAvatar();
      }
    } else {
      Alert.alert(
        isEN ? "Remove photo" : "ፎቶ ሰርዝ",
        isEN
          ? "Remove your profile photo?"
          : "እርግጠኛ ነዎት የመለያ ፎቶዎን መሰረዝ ይፈልጋሉ?",
        [
          { text: isEN ? "Cancel" : "አይ", style: "cancel" },
          { text: isEN ? "Delete" : "ሰርዝ", style: "destructive", onPress: handleRemoveAvatar },
        ]
      );
    }
  };

  const handlePickAvatar = () => {
    if (uploadingAvatar || removingAvatar) return;
    if (Platform.OS === "web" && typeof document !== "undefined") {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = "image/jpeg,image/png,image/webp";
      input.onchange = (e: any) => {
        const file: File | undefined = e.target?.files?.[0];
        if (!file) return;
        if (file.type && !file.type.startsWith("image/")) {
          setBanner({
            type: "error",
            text: isEN ? "Please choose a JPG, PNG, or WebP image." : "እባክዎ JPG ወይም PNG ምስል ይምረጡ።",
          });
          return;
        }
        if (file.size > MAX_AVATAR_BYTES) {
          setBanner({
            type: "error",
            text: isEN ? "Image must be 5 MB or smaller." : "ምስሉ ከ 5 MB መብለጥ የለበትም።",
          });
          return;
        }
        const reader = new FileReader();
        reader.onload = (ev) => {
          const src = ev.target?.result as string;
          if (src) {
            setBanner(null);
            setPendingCropSrc(src);
            setCropVisible(true);
          }
        };
        reader.onerror = () => {
          setBanner({
            type: "error",
            text: isEN ? "Could not read image file." : "ምስሉን ማንበብ አልተቻለም።",
          });
        };
        reader.readAsDataURL(file);
      };
      input.click();
    }
  };

  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;
  const reduceMotion = useReducedMotion();

  const slide = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      if (reduceMotion) {
        slide.setValue(1);
        return;
      }
      slide.setValue(0);
      Animated.timing(slide, {
        toValue: 1,
        duration: 210,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== "web",
      }).start();
    } else {
      slide.setValue(0);
    }
  }, [visible, slide, reduceMotion]);

  const isForced = !initialUsername || !initialDisplayName || isNewUser;

  useEffect(() => {
    if (visible) {
      setUsername(initialUsername ?? "");
      setDisplayName(initialDisplayName ?? "");
      setAvatar(initialAvatar ?? null);
      setGender(
        initialGender === "male" || initialGender === "female" ? initialGender : null
      );
      setBanner(null);
      setCropVisible(false);
      setPendingCropSrc(null);
    }
  }, [visible, initialUsername, initialDisplayName, initialAvatar, initialGender]);

  const saveProfile = useCallback(async () => {
    if (!token) {
      setBanner({ type: "error", text: isEN ? "You must be logged in." : "መግባት አለብዎት።" });
      return;
    }
    const cleanUsername = username.trim().replace(/[^a-zA-Z0-9_]/g, "").slice(0, 20);
    if (!cleanUsername) {
      setBanner({ type: "info", text: isEN ? "Username cannot be empty." : "የተጠቃሚ ስም ባዶ መሆን አይችልም።" });
      return;
    }
    if (cleanUsername.length < 3) {
      setBanner({ type: "info", text: isEN ? "Username must be at least 3 characters." : "የተጠቃሚ ስም ቢያንስ 3 ፊደላት መሆን አለበት።" });
      return;
    }

    const cleanDisplayName = (displayName?.trim?.() ?? "").slice(0, 30);
    if (isForced && !cleanDisplayName) {
      setBanner({ type: "info", text: isEN ? "Display name is required." : "የሚታይ ስም ያስፈልጋል።" });
      return;
    }

    if (isForced && !gender) {
      setBanner({ type: "info", text: isEN ? "Please select Male or Female." : "እባክዎ ጾታዎን ይምረጡ።" });
      return;
    }

    try {
      setSaving(true);
      const bodyPayload: Record<string, any> = {
        username: cleanUsername,
        display_name: cleanDisplayName,
        avatar,
      };
      if (gender) bodyPayload.gender = gender;

      const res = await fetch(`${API_URL}/account/profile`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(bodyPayload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg =
          data?.details?.[0]?.message ||
          data?.message ||
          data?.error ||
          "Update failed";
        throw new Error(msg);
      }
      await refreshProfile(true);
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {}
      if (isForced) {
        router.replace("/(authed)/home/gameplay");
      }
      onSaved?.();
      onClose();
    } catch (e: any) {
      setBanner({ type: "error", text: e?.message || "Could not save profile." });
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      } catch {}
    } finally {
      setSaving(false);
    }
  }, [token, username, displayName, avatar, gender, isForced, isEN, refreshProfile, onSaved, onClose, router]);

  useEffect(() => {
    if (!visible || isForced || cropVisible || Platform.OS !== "web" || typeof window === "undefined") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [visible, isForced, cropVisible, onClose]);

  const translateY = slide.interpolate({
    inputRange: [0, 1],
    outputRange: [isDesktop ? 16 : 64, 0],
  });
  const opacity = slide.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });
  const scale = slide.interpolate({
    inputRange: [0, 1],
    outputRange: [isDesktop ? 0.96 : 1, 1],
  });

  return (
    <>
      <Modal
        visible={visible}
        animationType="none"
        transparent
        statusBarTranslucent
        onRequestClose={isForced ? () => {} : onClose}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={[styles.overlay, isDesktop && styles.overlayDesktop]}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            disabled={isForced}
            onPress={isForced ? undefined : onClose}
            accessibilityRole="button"
            accessibilityLabel={isEN ? "Close edit profile" : "ዝጋ"}
          >
            <Animated.View style={[styles.backdrop, { opacity }]} />
          </Pressable>

          <Animated.View
            style={[
              styles.sheet,
              isDesktop ? styles.sheetDesktop : styles.sheetMobile,
              { opacity, transform: [{ translateY }, { scale }] },
            ]}
          >
            <ScrollView
              style={styles.sheetScroll}
              contentContainerStyle={[
                styles.sheetContent,
                isDesktop && styles.sheetContentDesktop,
              ]}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {/* Drag Handle (Mobile Bottom Sheet only) */}
              {!isDesktop && <View style={styles.dragHandle} />}

              {/* Sheet Header */}
              <View style={styles.header}>
                <Text style={styles.title}>
                  {isForced
                    ? isEN
                      ? "Complete your profile"
                      : "መገለጫዎን ያጠናቅቁ"
                    : isEN
                    ? "Edit profile"
                    : "መገለጫ አስተካክል"}
                </Text>
                {!isForced && (
                  <TouchableOpacity
                    onPress={onClose}
                    style={styles.closeBtn}
                    activeOpacity={0.75}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel={isEN ? "Close edit profile" : "ዝጋ"}
                  >
                    <Ionicons name="close" size={18} color="#94A3B8" />
                  </TouchableOpacity>
                )}
              </View>

              {/* Status Banner */}
              {banner && (
                <View
                  style={[
                    styles.banner,
                    banner.type === "error" ? styles.bannerError : styles.bannerInfo,
                  ]}
                >
                  <Ionicons
                    name={banner.type === "error" ? "alert-circle" : "checkmark-circle"}
                    size={16}
                    color={banner.type === "error" ? "#FCA5A5" : "#38BDF8"}
                  />
                  <Text
                    style={[
                      styles.bannerText,
                      { color: banner.type === "error" ? "#FCA5A5" : "#E0F2FE" },
                    ]}
                  >
                    {banner.text}
                  </Text>
                  <TouchableOpacity onPress={() => setBanner(null)} hitSlop={8}>
                    <Ionicons name="close" size={14} color="#94A3B8" />
                  </TouchableOpacity>
                </View>
              )}

              {/* Profile Photo Card */}
              <View style={styles.photoCard}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={handlePickAvatar}
                  disabled={uploadingAvatar || removingAvatar}
                  accessibilityRole="button"
                  accessibilityLabel={isEN ? "Change profile photo" : "ፎቶ ቀይር"}
                  style={styles.avatarRing}
                >
                  <Avatar uri={avatar} name={displayName || username} size={60} />
                  {(uploadingAvatar || removingAvatar) && (
                    <View style={styles.avatarLoader}>
                      <ActivityIndicator size="small" color="#0EA5E9" />
                    </View>
                  )}
                </TouchableOpacity>

                <View style={styles.photoCardBody}>
                  <View style={{ gap: 2 }}>
                    <Text style={styles.photoTitle}>
                      {isEN ? "Profile photo" : "የመለያ ፎቶ"}
                    </Text>
                    <Text style={styles.photoHint}>
                      {isEN ? "JPG or PNG, max 5 MB" : "JPG ወይም PNG፣ ከ 5 MB በታች"}
                    </Text>
                  </View>

                  <View style={styles.photoActions}>
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={handlePickAvatar}
                      disabled={uploadingAvatar || removingAvatar}
                      style={styles.replaceBtn}
                      accessibilityRole="button"
                      accessibilityLabel={isEN ? "Replace photo" : "ፎቶ ቀይር"}
                    >
                      <Ionicons name="camera-outline" size={16} color="#38BDF8" />
                      <Text style={styles.replaceBtnText}>
                        {uploadingAvatar
                          ? isEN
                            ? "Uploading..."
                            : "እየተጫነ..."
                          : isEN
                          ? "Replace"
                          : "ቀይር"}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={confirmRemoveAvatar}
                      disabled={!avatar || uploadingAvatar || removingAvatar}
                      style={[styles.deleteBtn, !avatar && { opacity: 0.4 }]}
                      accessibilityRole="button"
                      accessibilityLabel={isEN ? "Delete photo" : "ፎቶ ሰርዝ"}
                    >
                      <Ionicons name="trash-outline" size={15} color="#94A3B8" />
                      <Text style={styles.deleteBtnText}>
                        {removingAvatar ? "..." : isEN ? "Delete" : "ሰርዝ"}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>

              {/* Form Fields */}
              <View style={styles.form}>
                <View style={styles.field}>
                  <Text style={styles.label}>{isEN ? "Username" : "የተጠቃሚ ስም"}</Text>
                  <View
                    style={[
                      styles.inputRow,
                      focusedField === "username" && styles.inputFocused,
                    ]}
                  >
                    <Text style={styles.atPrefix}>@</Text>
                    <TextInput
                      value={username}
                      onChangeText={(t) =>
                        setUsername(t.replace(/[^a-zA-Z0-9_]/g, "").slice(0, 20))
                      }
                      onFocus={() => setFocusedField("username")}
                      onBlur={() => setFocusedField(null)}
                      maxLength={20}
                      placeholder="username"
                      placeholderTextColor="#475569"
                      style={styles.inputRowField}
                      autoCapitalize="none"
                    />
                  </View>
                </View>

                <View style={styles.field}>
                  <Text style={styles.label}>{isEN ? "Display name" : "የሚታይ ስም"}</Text>
                  <TextInput
                    value={displayName}
                    onChangeText={(t) => setDisplayName(t.slice(0, 30))}
                    onFocus={() => setFocusedField("display")}
                    onBlur={() => setFocusedField(null)}
                    maxLength={30}
                    placeholder={isEN ? "Your display name" : "የሚታይ ስምዎ"}
                    placeholderTextColor="#475569"
                    style={[
                      styles.input,
                      focusedField === "display" && styles.inputFocused,
                    ]}
                  />
                </View>

                {/* Gender (Male / Female only) */}
                <View style={styles.field}>
                  <Text style={styles.label}>{isEN ? "Gender" : "ጾታ"}</Text>
                  <View style={styles.genderRow}>
                    <TouchableOpacity
                      onPress={() => setGender("male")}
                      activeOpacity={0.82}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: gender === "male" }}
                      style={[
                        styles.genderBtn,
                        gender === "male" && styles.genderMaleActive,
                      ]}
                    >
                      <Ionicons
                        name="male"
                        size={18}
                        color={gender === "male" ? "#38BDF8" : "#94A3B8"}
                      />
                      <Text
                        style={[
                          styles.genderText,
                          gender === "male" && { color: "#38BDF8" },
                        ]}
                      >
                        {isEN ? "Male" : "ወንድ"}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => setGender("female")}
                      activeOpacity={0.82}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: gender === "female" }}
                      style={[
                        styles.genderBtn,
                        gender === "female" && styles.genderFemaleActive,
                      ]}
                    >
                      <Ionicons
                        name="female"
                        size={18}
                        color={gender === "female" ? "#FDA4AF" : "#94A3B8"}
                      />
                      <Text
                        style={[
                          styles.genderText,
                          gender === "female" && { color: "#FDA4AF" },
                        ]}
                      >
                        {isEN ? "Female" : "ሴት"}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Footer Actions */}
                <View style={styles.footer}>
                  {!isForced && (
                    <TouchableOpacity
                      onPress={onClose}
                      style={styles.cancelBtn}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                      accessibilityLabel={isEN ? "Cancel" : "ሰርዝ"}
                    >
                      <Text style={styles.cancelText}>{isEN ? "Cancel" : "ሰርዝ"}</Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity
                    disabled={saving}
                    onPress={saveProfile}
                    style={[styles.saveBtn, saving && { opacity: 0.7 }]}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                    accessibilityLabel={isEN ? "Save changes" : "አስቀምጥ"}
                  >
                    {saving ? (
                      <ActivityIndicator size="small" color="#031926" />
                    ) : (
                      <>
                        <Ionicons name="checkmark" size={18} color="#031926" />
                        <Text style={styles.saveText}>
                          {isEN ? "Save changes" : "አስቀምጥ"}
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </ScrollView>
          </Animated.View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Crop & Zoom Editor before uploading avatar */}
      <AvatarCropModal
        visible={cropVisible}
        imageSrc={pendingCropSrc}
        language={language}
        uploading={uploadingAvatar}
        onCancel={() => {
          setCropVisible(false);
          setPendingCropSrc(null);
        }}
        onConfirm={uploadAvatarBlob}
      />
    </>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  overlayDesktop: {
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(11, 15, 23, 0.76)",
  },
  sheet: {
    width: "100%",
    maxHeight: "92%",
    backgroundColor: "#0F1520",
    borderColor: "#1E293B",
    borderWidth: 1,
    overflow: "hidden",
  },
  sheetMobile: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderBottomWidth: 0,
  },
  sheetDesktop: {
    maxWidth: 440,
    borderRadius: 20,
  },
  sheetScroll: {
    width: "100%",
  },
  sheetContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 24,
    gap: 16,
  },
  sheetContentDesktop: {
    paddingHorizontal: 22,
    paddingTop: 20,
    paddingBottom: 22,
  },
  dragHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(71, 85, 105, 0.55)",
    alignSelf: "center",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  title: {
    color: "#F1F5F9",
    fontSize: 22,
    fontWeight: "700",
    letterSpacing: -0.25,
    flexShrink: 1,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#1B2538",
    borderWidth: 1,
    borderColor: "#1E293B",
    alignItems: "center",
    justifyContent: "center",
  },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  bannerError: {
    backgroundColor: "#361218",
    borderColor: "rgba(248, 113, 113, 0.45)",
  },
  bannerInfo: {
    backgroundColor: "#0C2436",
    borderColor: "rgba(14, 165, 233, 0.4)",
  },
  bannerText: {
    fontSize: 12.5,
    fontWeight: "500",
    flex: 1,
  },
  photoCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 14,
    borderRadius: 16,
    backgroundColor: "#141C2B",
    borderWidth: 1,
    borderColor: "#1E293B",
  },
  avatarRing: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    borderColor: "rgba(14, 165, 233, 0.5)",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    position: "relative",
    flexShrink: 0,
  },
  avatarLoader: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(11, 15, 23, 0.65)",
    alignItems: "center",
    justifyContent: "center",
  },
  photoCardBody: {
    flex: 1,
    minWidth: 0,
    gap: 10,
  },
  photoTitle: {
    color: "#F1F5F9",
    fontSize: 15,
    fontWeight: "600",
  },
  photoHint: {
    color: "#94A3B8",
    fontSize: 12,
  },
  photoActions: {
    flexDirection: "row",
    gap: 8,
  },
  replaceBtn: {
    flex: 1,
    height: 36,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: "#0C2436",
    borderWidth: 1,
    borderColor: "rgba(14, 165, 233, 0.42)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  replaceBtnText: {
    color: "#38BDF8",
    fontSize: 12.5,
    fontWeight: "600",
  },
  deleteBtn: {
    flex: 1,
    height: 36,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: "#1B2538",
    borderWidth: 1,
    borderColor: "#1E293B",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  deleteBtnText: {
    color: "#94A3B8",
    fontSize: 12.5,
    fontWeight: "600",
  },
  form: {
    gap: 14,
  },
  field: {
    gap: 6,
  },
  label: {
    color: "#94A3B8",
    fontSize: 12,
    fontWeight: "500",
  },
  inputRow: {
    height: 48,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: "#0B0F17",
    borderWidth: 1,
    borderColor: "#1E293B",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  atPrefix: {
    color: "#94A3B8",
    fontSize: 14,
    fontWeight: "600",
  },
  inputRowField: {
    flex: 1,
    color: "#F1F5F9",
    fontSize: 14,
    fontWeight: "500",
    paddingVertical: 0,
    ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : {}),
  },
  input: {
    height: 48,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: "#0B0F17",
    borderWidth: 1,
    borderColor: "#1E293B",
    color: "#F1F5F9",
    fontSize: 14,
    fontWeight: "500",
    ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : {}),
  },
  inputFocused: {
    borderColor: "#0EA5E9",
  },
  genderRow: {
    flexDirection: "row",
    gap: 10,
  },
  genderBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#141C2B",
    borderWidth: 1,
    borderColor: "#1E293B",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  genderMaleActive: {
    backgroundColor: "#0C2436",
    borderColor: "#0EA5E9",
  },
  genderFemaleActive: {
    backgroundColor: "#33111C",
    borderColor: "#FB7185",
  },
  genderText: {
    color: "#94A3B8",
    fontSize: 13.5,
    fontWeight: "600",
  },
  footer: {
    flexDirection: "row",
    gap: 10,
    paddingTop: 8,
  },
  cancelBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    backgroundColor: "#1B2538",
    borderWidth: 1,
    borderColor: "#1E293B",
    alignItems: "center",
    justifyContent: "center",
  },
  cancelText: {
    color: "#F1F5F9",
    fontSize: 13.5,
    fontWeight: "600",
  },
  saveBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    backgroundColor: "#0EA5E9",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  saveText: {
    color: "#031926",
    fontSize: 13.5,
    fontWeight: "700",
  },
});
