import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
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
import { Ionicons } from "@expo/vector-icons";
import { API_URL } from "../../config";
import { colors, radius, space } from "../../theme/tokens";
import { useToast } from "../../context/ToastContext";
import { haptics } from "../../lib/haptcs";
import { playTickSound } from "../../lib/pinTickAudio";
import { useReducedMotion } from "../../lib/motion/useReducedMotion";
import { SkeletonBox } from "../SkeletonLoading";
import Avatar from "../ui/Avatar";

export interface FriendRecord {
  id: string;
  username: string;
  display_name: string;
  avatar?: string | null;
  is_friend?: boolean;
  is_follower?: boolean;
  follows_back?: boolean;
  is_online?: boolean;
}

interface FriendsSectionProps {
  token: string | null;
  isEN: boolean;
  disabled?: boolean;
}

export default function FriendsSection({ token, isEN, disabled = false }: FriendsSectionProps) {
  const toast = useToast();
  const { width, height } = useWindowDimensions();
  const isDesktop = Platform.OS === "web" && width >= 768;
  const reducedMotion = useReducedMotion();

  const [friends, setFriends] = useState<FriendRecord[]>([]);
  const [followers, setFollowers] = useState<FriendRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [modalVisible, setModalVisible] = useState(false);
  const [activeTab, setActiveTab] = useState<"friends" | "followers">("friends");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<FriendRecord[]>([]);
  const [searching, setSearching] = useState(false);
  const [pendingRemove, setPendingRemove] = useState<FriendRecord | null>(null);

  const searchInputRef = useRef<TextInput>(null);
  const searchReqIdRef = useRef(0);
  const sheetAnim = useRef(new Animated.Value(0)).current;
  const confirmAnim = useRef(new Animated.Value(0)).current;
  const closingRef = useRef(false);

  const loadNetwork = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/friends/network`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.ok) {
        setFriends(Array.isArray(data.friends) ? data.friends : []);
        setFollowers(Array.isArray(data.followers) ? data.followers : []);
      }
    } catch {
      // keep existing state cleanly
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadNetwork();
  }, [loadNetwork]);

  // Animate bottom-sheet / popup modal in smoothly
  useEffect(() => {
    if (!modalVisible) return;
    closingRef.current = false;
    if (reducedMotion) {
      sheetAnim.setValue(1);
      return;
    }
    sheetAnim.setValue(0);
    Animated.timing(sheetAnim, {
      toValue: 1,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== "web",
    }).start();
  }, [modalVisible, reducedMotion, sheetAnim]);

  // Animate centered remove-friend confirmation smoothly
  useEffect(() => {
    if (!pendingRemove) {
      confirmAnim.setValue(0);
      return;
    }
    if (reducedMotion) {
      confirmAnim.setValue(1);
      return;
    }
    confirmAnim.setValue(0);
    Animated.timing(confirmAnim, {
      toValue: 1,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== "web",
    }).start();
  }, [pendingRemove, reducedMotion, confirmAnim]);

  const closeModal = useCallback(() => {
    if (closingRef.current) return;
    setPendingRemove(null);
    if (reducedMotion) {
      setModalVisible(false);
      return;
    }
    closingRef.current = true;
    Animated.timing(sheetAnim, {
      toValue: 0,
      duration: 190,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: Platform.OS !== "web",
    }).start(() => {
      closingRef.current = false;
      setModalVisible(false);
    });
  }, [reducedMotion, sheetAnim]);

  // 300ms debounced user search inside modal
  useEffect(() => {
    if (!modalVisible || !token) return;
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults([]);
      setSearching(false);
      return;
    }

    const reqId = ++searchReqIdRef.current;
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`${API_URL}/friends/search?q=${encodeURIComponent(q)}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json().catch(() => ({}));
        if (reqId !== searchReqIdRef.current) return;
        if (res.ok && data?.ok && Array.isArray(data.users)) {
          setSearchResults(data.users);
        } else {
          setSearchResults([]);
        }
      } catch {
        if (reqId === searchReqIdRef.current) setSearchResults([]);
      } finally {
        if (reqId === searchReqIdRef.current) setSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [modalVisible, searchQuery, token]);

  useEffect(() => {
    if ((!modalVisible && !pendingRemove) || Platform.OS !== "web" || typeof window === "undefined") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (pendingRemove) {
          setPendingRemove(null);
        } else if (modalVisible) {
          closeModal();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalVisible, pendingRemove, closeModal]);

  const openModal = useCallback(
    (tab: "friends" | "followers" = "friends", focusSearch = false) => {
      playTickSound();
      haptics.tap();
      setActiveTab(tab);
      setModalVisible(true);
      loadNetwork();
      if (focusSearch) {
        setTimeout(() => searchInputRef.current?.focus(), 200);
      }
    },
    [loadNetwork]
  );

  const handleAddFriend = useCallback(
    async (target: FriendRecord) => {
      if (!token || disabled || busyId) return;
      setBusyId(target.id);
      playTickSound();
      haptics.tap();
      try {
        const res = await fetch(`${API_URL}/friends/add`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ friendId: target.id }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || "Could not add friend");

        toast.success(
          isEN ? "Friend added" : "ጓደኛ ታክሏል",
          isEN
            ? `Added @${target.username || target.display_name}`
            : `@${target.username || target.display_name} ታክሏል`
        );
        await loadNetwork();
        setSearchResults((prev) =>
          prev.map((u) => (u.id === target.id ? { ...u, is_friend: true } : u))
        );
      } catch (err: any) {
        toast.error(isEN ? "Action failed" : "ስህተት", err?.message || "Try again");
      } finally {
        setBusyId(null);
      }
    },
    [token, disabled, busyId, toast, isEN, loadNetwork]
  );

  const requestRemoveFriend = useCallback(
    (target: FriendRecord) => {
      if (disabled || busyId) return;
      playTickSound();
      haptics.tap();
      setPendingRemove(target);
    },
    [disabled, busyId]
  );

  const confirmRemoveFriend = useCallback(async () => {
    const target = pendingRemove;
    if (!target || !token || disabled || busyId) return;
    setBusyId(target.id);
    playTickSound();
    haptics.tap();
    try {
      const res = await fetch(`${API_URL}/friends/${encodeURIComponent(target.id)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Could not remove friend");

      setPendingRemove(null);
      toast.info(
        isEN ? "Friend removed" : "ጓደኛ ተወግዷል",
        isEN
          ? `Removed @${target.username || target.display_name}`
          : `@${target.username || target.display_name} ተወግዷል`
      );
      await loadNetwork();
      setSearchResults((prev) =>
        prev.map((u) => (u.id === target.id ? { ...u, is_friend: false } : u))
      );
    } catch (err: any) {
      toast.error(isEN ? "Action failed" : "ስህተት", err?.message || "Try again");
    } finally {
      setBusyId(null);
    }
  }, [pendingRemove, token, disabled, busyId, toast, isEN, loadNetwork]);

  const horizontalItems = useMemo(() => {
    const fFollowers = followers.map((u) => ({ ...u, _kind: "follower" as const }));
    const fFriends = friends.map((u) => ({ ...u, _kind: "friend" as const }));
    return [...fFollowers, ...fFriends];
  }, [followers, friends]);

  const listToDisplay = useMemo(() => {
    if (searchQuery.trim()) return searchResults;
    return activeTab === "friends" ? friends : followers;
  }, [searchQuery, searchResults, activeTab, friends, followers]);

  const sheetAnimatedStyle = useMemo(() => {
    if (isDesktop) {
      return {
        opacity: sheetAnim,
        transform: [
          {
            translateY: sheetAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [24, 0],
            }),
          },
          {
            scale: sheetAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [0.97, 1],
            }),
          },
        ],
      };
    }
    return {
      opacity: sheetAnim.interpolate({
        inputRange: [0, 0.25, 1],
        outputRange: [0.4, 1, 1],
      }),
      transform: [
        {
          translateY: sheetAnim.interpolate({
            inputRange: [0, 1],
            outputRange: [260, 0],
          }),
        },
      ],
    };
  }, [isDesktop, sheetAnim]);

  const confirmAnimatedStyle = useMemo(
    () => ({
      opacity: confirmAnim,
      transform: [
        {
          scale: confirmAnim.interpolate({
            inputRange: [0, 1],
            outputRange: [0.94, 1],
          }),
        },
      ],
    }),
    [confirmAnim]
  );

  const renderConfirmDialog = () => {
    if (!pendingRemove) return null;
    const isBusy = busyId === pendingRemove.id;
    const targetName = pendingRemove.display_name || `@${pendingRemove.username}`;

    return (
      <View style={s.confirmCenterOverlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => {
            if (!isBusy) setPendingRemove(null);
          }}
          accessibilityRole="button"
          accessibilityLabel={isEN ? "Cancel remove friend" : "ሰርዝ"}
        />
        <Animated.View style={[s.confirmDialogCard, confirmAnimatedStyle]}>
          <Text style={s.confirmTitle}>{isEN ? "Remove friend" : "ጓደኛን አስወግድ"}</Text>
          <Text style={s.confirmMessage}>
            {isEN
              ? `Remove ${targetName} from your friends list?`
              : `${targetName} ከጓደኞች ዝርዝር ይወገድ?`}
          </Text>
          <View style={s.confirmActionsRow}>
            <TouchableOpacity
              onPress={() => setPendingRemove(null)}
              disabled={isBusy}
              activeOpacity={0.8}
              style={s.confirmCancelBtn}
              accessibilityRole="button"
              accessibilityLabel={isEN ? "Cancel" : "ሰርዝ"}
            >
              <Text style={s.confirmCancelText}>{isEN ? "Cancel" : "ሰርዝ"}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={confirmRemoveFriend}
              disabled={isBusy}
              activeOpacity={0.85}
              style={[s.confirmRemoveBtn, isBusy && { opacity: 0.7 }]}
              accessibilityRole="button"
              accessibilityLabel={isEN ? "Remove friend" : "አስወግድ"}
            >
              {isBusy ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text style={s.confirmRemoveText}>{isEN ? "Remove friend" : "አስወግድ"}</Text>
              )}
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    );
  };

  return (
    <View style={[s.sectionContainer, disabled && { opacity: 0.6 }]}>
      {/* Clickable Section Header + Minimalist Plus Icon */}
      <View style={s.headerRow}>
        <TouchableOpacity
          onPress={() => openModal(followers.length > 0 && friends.length === 0 ? "followers" : "friends", false)}
          style={s.headerOpenArea}
          activeOpacity={0.78}
          accessibilityRole="button"
          accessibilityLabel={isEN ? "Open friends and followers list" : "የጓደኞች እና የተከታዮች ዝርዝር ክፈት"}
        >
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Text style={s.headerTitle} numberOfLines={1}>
                {isEN ? "Friends & followers" : "ጓደኞች እና ተከታዮች"}
              </Text>
              <Ionicons name="chevron-forward" size={15} color={colors.textMuted} />
            </View>
            <Text style={s.headerMeta} numberOfLines={1}>
              {isEN
                ? `${friends.length} friends, ${followers.length} followers`
                : `${friends.length} ጓደኞች፣ ${followers.length} ተከታዮች`}
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => openModal("friends", true)}
          disabled={disabled}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel={isEN ? "Add friend" : "ጓደኛ ጨምር"}
          style={s.addPlusIconBtn}
        >
          <Ionicons name="add" size={22} color={colors.textSoft} />
        </TouchableOpacity>
      </View>

      {/* Sideways Horizontal Strip with Transparent User Tiles & Minimalist Actions */}
      {loading && horizontalItems.length === 0 ? (
        <View style={s.railSkeletonRow}>
          {[0, 1, 2, 3].map((idx) => (
            <View key={idx} style={s.railTile}>
              <SkeletonBox width={56} height={56} borderRadius={28} />
              <SkeletonBox width={64} height={11} borderRadius={5} />
              <SkeletonBox width={44} height={9} borderRadius={4} />
            </View>
          ))}
        </View>
      ) : horizontalItems.length === 0 ? (
        <TouchableOpacity
          onPress={() => openModal("friends", true)}
          disabled={disabled}
          activeOpacity={0.8}
          style={s.emptyRowBtn}
          accessibilityRole="button"
        >
          <Ionicons name="search-outline" size={17} color={colors.primary} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={s.emptyTitle}>{isEN ? "No friends or followers yet" : "እስካሁን ጓደኛ ወይም ተከታይ የለም"}</Text>
            <Text style={s.emptyText}>
              {isEN ? "Tap to search players and add friends" : "ተጫዋቾችን ለመፈለግ እና ለመጨመር ይንኩ"}
            </Text>
          </View>
        </TouchableOpacity>
      ) : (
        <ScrollView
          horizontal
          nestedScrollEnabled
          decelerationRate="fast"
          scrollEventThrottle={16}
          overScrollMode="never"
          showsHorizontalScrollIndicator={false}
          style={Platform.OS === "web" ? ({ scrollBehavior: "smooth", WebkitOverflowScrolling: "touch" } as any) : undefined}
          contentContainerStyle={s.railContent}
        >
          {horizontalItems.map((item) => {
            const isFriend = Boolean(item.is_friend);
            const isBusy = busyId === item.id;
            const displayLabel = item.display_name || item.username;
            return (
              <View key={`${item._kind}-${item.id}`} style={s.railTile}>
                <View style={s.avatarWrap}>
                  <TouchableOpacity
                    onPress={() => openModal(isFriend ? "friends" : "followers", false)}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityLabel={displayLabel}
                    style={s.avatarButton}
                  >
                    <Avatar
                      uri={item.avatar}
                      name={displayLabel}
                      size={56}
                      showOnlineDot={isFriend && Boolean(item.is_online)}
                    />
                  </TouchableOpacity>

                  {isFriend && (
                    <TouchableOpacity
                      disabled={disabled || isBusy}
                      onPress={() => requestRemoveFriend(item)}
                      activeOpacity={0.75}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      accessibilityRole="button"
                      accessibilityLabel={isEN ? `Remove ${displayLabel}` : `${displayLabel} አስወግድ`}
                      style={s.tileRemoveXBtn}
                    >
                      {isBusy ? (
                        <ActivityIndicator size={10} color={colors.textMuted} />
                      ) : (
                        <Ionicons name="close" size={12} color={colors.textSoft} />
                      )}
                    </TouchableOpacity>
                  )}
                </View>

                <TouchableOpacity
                  onPress={() => openModal(isFriend ? "friends" : "followers", false)}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel={displayLabel}
                  style={s.tileTextTouch}
                >
                  <Text style={s.tileName} numberOfLines={1}>
                    {displayLabel}
                  </Text>
                  <Text style={s.tileSub} numberOfLines={1}>
                    {isFriend
                      ? (isEN ? "Friend" : "ጓደኛ")
                      : (isEN ? "Follows you" : "ይከተልዎታል")}
                  </Text>
                </TouchableOpacity>

                {!isFriend && (
                  <TouchableOpacity
                    disabled={disabled || isBusy}
                    onPress={() => handleAddFriend(item)}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityLabel={isEN ? `Add ${displayLabel} back` : `${displayLabel} ጨምር`}
                    style={s.tileAddBackBtn}
                  >
                    {isBusy ? (
                      <ActivityIndicator size="small" color={colors.bgDeep} />
                    ) : (
                      <Text style={s.tileAddText}>{isEN ? "Follow back" : "መልሰህ ተከተል"}</Text>
                    )}
                  </TouchableOpacity>
                )}
              </View>
            );
          })}
        </ScrollView>
      )}

      {/* Smooth Animated Bottom Sheet / Desktop Modal: Friends, Followers ("Add back"), & User Search */}
      <Modal visible={modalVisible} transparent animationType="none" onRequestClose={closeModal}>
        <Animated.View style={[s.modalOverlay, isDesktop && s.modalOverlayDesktop, { opacity: sheetAnim }]}>
          <Pressable
            style={[StyleSheet.absoluteFill, { zIndex: 1 }]}
            onPress={closeModal}
            accessibilityRole="button"
            accessibilityLabel={isEN ? "Close friends list" : "ዝጋ"}
          />

          <Animated.View
            style={[
              s.modalCard,
              isDesktop
                ? [s.modalCardDesktop, { minHeight: Math.min(480, Math.round(height * 0.65)), maxHeight: Math.round(height * 0.84) }]
                : { minHeight: Math.max(360, Math.round(height * 0.54)), maxHeight: Math.round(height * 0.86) },
              sheetAnimatedStyle,
            ]}
          >
            {!isDesktop && <View style={s.bottomSheetHandle} />}

            {/* Modal Header */}
            <View style={s.modalHeader}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={s.modalTitle}>{isEN ? "Friends & followers" : "ጓደኞች እና ተከታዮች"}</Text>
                <Text style={s.modalSub}>
                  {isEN ? "Search users, manage friends, or add followers back" : "ተጫዋቾችን ይፈልጉ ወይም ተከታዮችን መልሰው ይጨምሩ"}
                </Text>
              </View>
              <TouchableOpacity
                onPress={closeModal}
                style={s.modalCloseBtn}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel={isEN ? "Close" : "ዝጋ"}
              >
                <Ionicons name="close" size={18} color={colors.text} />
              </TouchableOpacity>
            </View>

            {/* Search Bar */}
            <View style={s.searchBox}>
              <Ionicons name="search-outline" size={16} color={colors.textMuted} />
              <TextInput
                ref={searchInputRef}
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder={isEN ? "Search username..." : "በተጠቃሚ ስም ፈልግ..."}
                placeholderTextColor={colors.textFaint}
                autoCapitalize="none"
                style={s.searchInput}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity
                  onPress={() => setSearchQuery("")}
                  style={s.clearBtn}
                  accessibilityRole="button"
                  accessibilityLabel={isEN ? "Clear search" : "አጽዳ"}
                >
                  <Ionicons name="close-circle" size={16} color={colors.textMuted} />
                </TouchableOpacity>
              )}
            </View>

            {/* Friends / Followers Switcher when not searching */}
            {!searchQuery.trim() && (
              <View style={s.tabRow}>
                <TouchableOpacity
                  onPress={() => setActiveTab("friends")}
                  style={[s.tabBtn, activeTab === "friends" && s.tabBtnActive]}
                  activeOpacity={0.8}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: activeTab === "friends" }}
                >
                  <Text style={[s.tabText, activeTab === "friends" && s.tabTextActive]}>
                    {isEN ? `Friends (${friends.length})` : `ጓደኞች (${friends.length})`}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setActiveTab("followers")}
                  style={[s.tabBtn, activeTab === "followers" && s.tabBtnActive]}
                  activeOpacity={0.8}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: activeTab === "followers" }}
                >
                  <Text style={[s.tabText, activeTab === "followers" && s.tabTextActive]}>
                    {isEN ? `Followers (${followers.length})` : `ተከታዮች (${followers.length})`}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* User List */}
            <ScrollView
              style={s.modalList}
              contentContainerStyle={[
                { gap: space.sm, paddingBottom: space.md, flexGrow: 1 },
                listToDisplay.length === 0 && !searching && { justifyContent: "center" },
              ]}
            >
              {(searching || (loading && listToDisplay.length === 0)) ? (
                <View style={{ gap: space.sm, paddingTop: space.xs }}>
                  {[0, 1, 2].map((idx) => (
                    <View key={idx} style={s.userRow}>
                      <SkeletonBox width={42} height={42} borderRadius={21} />
                      <View style={{ flex: 1, gap: 6 }}>
                        <SkeletonBox width="52%" height={13} borderRadius={6} />
                        <SkeletonBox width="36%" height={10} borderRadius={5} />
                      </View>
                      <SkeletonBox width={36} height={36} borderRadius={18} />
                    </View>
                  ))}
                </View>
              ) : listToDisplay.length === 0 ? (
                <View style={s.modalEmpty}>
                  <View style={s.modalEmptyCircle}>
                    <Ionicons
                      name={searchQuery.trim() ? "search-outline" : activeTab === "friends" ? "people-outline" : "person-add-outline"}
                      size={24}
                      color="#64748b"
                    />
                  </View>
                  <Text style={s.emptyTitle}>
                    {searchQuery.trim()
                      ? (isEN ? "No matching users" : "ተዛማጅ ተጠቃሚ አልተገኘም")
                      : activeTab === "friends"
                        ? (isEN ? "No friends added yet" : "እስካሁን የተጨመረ ጓደኛ የለም")
                        : (isEN ? "No followers yet" : "እስካሁን ተከታይ የለም")}
                  </Text>
                  <Text style={s.emptySubtitle}>
                    {searchQuery.trim()
                      ? (isEN ? "Check spelling or try another username." : "ሌላ የተጠቃሚ ስም ይሞክሩ።")
                      : activeTab === "friends"
                        ? (isEN ? "Use the search bar above to find players and add them." : "ተጫዋቾችን ለመፈለግ ከላይ ያለውን መፈለጊያ ይጠቀሙ።")
                        : (isEN ? "When another player adds you, they appear here." : "ሌላ ተጫዋች ሲከተልዎት እዚህ ይታያል።")}
                  </Text>
                </View>
              ) : (
                listToDisplay.map((u) => {
                  const isFriend = Boolean(u.is_friend);
                  const isBusy = busyId === u.id;
                  const displayLabel = u.display_name || u.username;
                  const isMutual = isFriend && Boolean(u.is_follower || u.follows_back);
                  const subLabel = u.is_follower && !isFriend
                    ? (isEN ? "Added you as friend" : "ጓደኛ አድርጎዎታል")
                    : isMutual
                      ? (isEN ? "Mutual friend" : "የጋራ ጓደኛ")
                      : isFriend
                        ? (isEN ? "Following" : "ተከትለዋል")
                        : `@${u.username}`;

                  return (
                    <View key={u.id} style={s.userRow}>
                      <Avatar
                        uri={u.avatar}
                        name={displayLabel}
                        size={42}
                        showOnlineDot={isFriend && Boolean(u.is_online)}
                      />
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={s.rowName} numberOfLines={1}>
                          {displayLabel}
                        </Text>
                        <Text style={s.rowSub} numberOfLines={1}>
                          {`@${u.username}  ${subLabel !== `@${u.username}` ? `• ${subLabel}` : ""}`}
                        </Text>
                      </View>

                      {isFriend ? (
                        <TouchableOpacity
                          disabled={disabled || isBusy}
                          onPress={() => requestRemoveFriend(u)}
                          activeOpacity={0.75}
                          accessibilityRole="button"
                          accessibilityLabel={
                            isMutual
                              ? (isEN ? `Remove ${displayLabel}` : `${displayLabel} አስወግድ`)
                              : (isEN ? `Unfollow ${displayLabel}` : `${displayLabel} መከተል አቁም`)
                          }
                          style={s.rowRemoveIconBtn}
                        >
                          {isBusy ? (
                            <ActivityIndicator size="small" color={colors.textMuted} />
                          ) : (
                            <Ionicons name="close" size={18} color={colors.textMuted} />
                          )}
                        </TouchableOpacity>
                      ) : (
                        <TouchableOpacity
                          disabled={disabled || isBusy}
                          onPress={() => handleAddFriend(u)}
                          activeOpacity={0.85}
                          accessibilityRole="button"
                          style={[s.rowActionBtn, s.tileAddBtn]}
                        >
                          {isBusy ? (
                            <ActivityIndicator size="small" color={colors.bgDeep} />
                          ) : (
                            <Text style={[s.rowActionText, s.tileAddText]}>
                              {u.is_follower
                                ? (isEN ? "Follow back" : "መልሰህ ተከተል")
                                : (isEN ? "Follow" : "ተከተል")}
                            </Text>
                          )}
                        </TouchableOpacity>
                      )}
                    </View>
                  );
                })
              )}
            </ScrollView>
          </Animated.View>

          {/* Non-stacked centered confirmation overlay when inside modal */}
          {modalVisible && renderConfirmDialog()}
        </Animated.View>
      </Modal>

      {/* Standalone centered confirmation popup when triggered from horizontal strip */}
      <Modal
        visible={Boolean(pendingRemove && !modalVisible)}
        transparent
        animationType="none"
        onRequestClose={() => setPendingRemove(null)}
      >
        {renderConfirmDialog()}
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  sectionContainer: {
    backgroundColor: "#0F1623",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    padding: 18,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.md,
    marginBottom: space.md,
  },
  headerOpenArea: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  headerTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "700",
    flexShrink: 1,
  },
  headerMeta: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: "500",
    marginTop: 2,
  },
  addPlusIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : {}),
  },
  railContent: {
    gap: space.md,
    paddingVertical: space.xs,
    paddingRight: space.md,
  },
  railSkeletonRow: {
    flexDirection: "row",
    gap: space.md,
    paddingVertical: space.xs,
  },
  railTile: {
    width: 92,
    backgroundColor: "transparent",
    paddingVertical: space.xs,
    alignItems: "center",
    gap: space.xs,
  },
  avatarWrap: {
    position: "relative",
    width: 58,
    height: 58,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarButton: {
    alignItems: "center",
    justifyContent: "center",
  },
  tileRemoveXBtn: {
    position: "absolute",
    top: -4,
    right: -4,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#0D1320",
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 4,
    ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : {}),
  },
  tileTextTouch: {
    alignItems: "center",
    width: "100%",
    paddingTop: 2,
  },
  tileName: {
    color: colors.text,
    fontSize: 12.5,
    fontWeight: "700",
    textAlign: "center",
  },
  tileSub: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: "500",
    marginTop: 2,
    textAlign: "center",
  },
  tileAddBackBtn: {
    marginTop: 4,
    minHeight: 36,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  tileAddBtn: {
    backgroundColor: colors.primary,
  },
  tileAddText: {
    color: colors.bgDeep,
    fontSize: 11.5,
    fontWeight: "700",
  },
  emptyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingVertical: space.md,
  },
  emptyRowBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingVertical: space.md,
    minHeight: 52,
  },
  emptyTitle: {
    color: colors.text,
    fontSize: 13.5,
    fontWeight: "700",
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: "500",
    marginTop: 2,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(4, 6, 12, 0.82)",
    justifyContent: "flex-end",
  },
  modalOverlayDesktop: {
    justifyContent: "center",
    alignItems: "center",
    padding: space.lg,
  },
  modalCard: {
    backgroundColor: "#080F17",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1.5,
    borderColor: "#1E293B",
    borderBottomWidth: 0,
    padding: 18,
    width: "100%",
    zIndex: 2,
  },
  modalCardDesktop: {
    maxWidth: 500,
    borderRadius: 20,
    borderBottomWidth: 1.5,
  },
  bottomSheetHandle: {
    width: 38,
    height: 4.5,
    borderRadius: 2.5,
    backgroundColor: "rgba(255, 255, 255, 0.25)",
    alignSelf: "center",
    marginBottom: 14,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.md,
    marginBottom: space.md,
  },
  modalTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: "700",
  },
  modalSub: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: "500",
    marginTop: 2,
  },
  modalCloseBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#0F172A",
    borderWidth: 1,
    borderColor: "#1E293B",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    backgroundColor: "#0F172A",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#1E293B",
    paddingHorizontal: space.md,
    minHeight: 46,
    marginBottom: space.md,
  },
  searchInput: {
    flex: 1,
    color: colors.text,
    fontSize: 14,
    fontWeight: "500",
    paddingVertical: 8,
  },
  clearBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  tabRow: {
    flexDirection: "row",
    gap: space.sm,
    marginBottom: space.md,
  },
  tabBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.md,
    backgroundColor: "#0F172A",
    borderWidth: 1,
    borderColor: "#1E293B",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.md,
  },
  tabBtnActive: {
    backgroundColor: colors.tintPrimary,
    borderColor: colors.primary,
  },
  tabText: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: "700",
  },
  tabTextActive: {
    color: colors.primary,
  },
  modalList: {
    flex: 1,
  },
  modalEmpty: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 32,
    paddingHorizontal: 20,
    gap: 6,
  },
  modalEmptyCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "#0F172A",
    borderWidth: 1,
    borderColor: "#1E293B",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  emptySubtitle: {
    color: "#94a3b8",
    fontSize: 12,
    textAlign: "center",
    lineHeight: 18,
    maxWidth: 280,
  },
  userRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    backgroundColor: "#0F172A",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#1E293B",
    padding: space.md,
  },
  rowName: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "700",
  },
  rowSub: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: "500",
    marginTop: 2,
  },
  rowActionBtn: {
    minHeight: 44,
    paddingHorizontal: space.md,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  rowActionText: {
    fontSize: 12.5,
    fontWeight: "700",
  },
  rowRemoveIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : {}),
  },

  confirmCenterOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(4, 6, 12, 0.84)",
    alignItems: "center",
    justifyContent: "center",
    padding: space.lg,
    zIndex: 50,
  },
  confirmDialogCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: "#080F17",
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: "#1E293B",
    padding: space.xl,
  },
  confirmTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: "700",
  },
  confirmMessage: {
    color: colors.textMuted,
    fontSize: 13.5,
    fontWeight: "500",
    lineHeight: 20,
    marginTop: space.sm,
    marginBottom: space.xl,
  },
  confirmActionsRow: {
    flexDirection: "row",
    gap: space.md,
  },
  confirmCancelBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.md,
    backgroundColor: "#0F172A",
    borderWidth: 1,
    borderColor: "#1E293B",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.md,
  },
  confirmCancelText: {
    color: colors.textSoft,
    fontSize: 13.5,
    fontWeight: "700",
  },
  confirmRemoveBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.md,
    backgroundColor: colors.danger,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.md,
  },
  confirmRemoveText: {
    color: "#ffffff",
    fontSize: 13.5,
    fontWeight: "700",
  },
});
