// components/game/FriendMatchModal.tsx — "Play with Friend" sheet matching XO RoomSheet design
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Platform,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/authContext';
import { API_URL } from '../../config';
import Avatar from '../ui/Avatar';
import { isAccountBanned } from '../BannedAccountBanner';

const XO_BET_OPTIONS = [10, 25, 50, 100, 250, 500];
const RPS_BET_OPTIONS = [10, 25, 50, 100];
const CAP_LIMIT = 25;

function isBetCapped(caps: any, amount: number): boolean {
  if (!caps) return false;
  if (amount === 10) return (caps.r1_10 || 0) >= CAP_LIMIT;
  if (amount === 25) return (caps.r1_25 || 0) >= CAP_LIMIT;
  if (amount === 50) return (caps.r1_50 || 0) >= CAP_LIMIT;
  if (amount === 99) return (caps.r1_99 || 0) >= CAP_LIMIT;
  return false;
}

interface FriendItem {
  id: string;
  username: string;
  displayName?: string;
  isOnline: boolean;
  isFriend: boolean;
  avatar?: string | null;
}

interface Props {
  visible: boolean;
  onClose: () => void;
  onSendInvite: (username: string, betAmount: number) => void;
  inviteResult: any;
  gameType?: 'xo' | 'rps';
}

export default function FriendMatchModal({
  visible,
  onClose,
  onSendInvite,
  inviteResult,
  gameType = 'xo',
}: Props) {
  const { user, token, language } = useAuth();
  const isEN = language === 'en';
  const isRps = gameType === 'rps';
  const activeBets = isRps ? RPS_BET_OPTIONS : XO_BET_OPTIONS;
  const accentColor = isRps ? '#f59e0b' : '#00BFFF';
  const accentSoftBg = isRps ? 'rgba(245, 158, 11, 0.16)' : 'rgba(0, 191, 255, 0.16)';

  const balance = Number(
    inviteResult?.senderBalance !== undefined
      ? inviteResult.senderBalance
      : (user?.available_balance || 0)
  );
  const senderCaps = inviteResult?.senderCaps || {
    r1_10: (user as any)?.r1_10_wins,
    r1_25: (user as any)?.r1_25_wins,
    r1_50: (user as any)?.r1_50_wins,
    r1_99: (user as any)?.r1_99_wins,
  };

  const [selectedBet, setSelectedBet] = useState<number | null>(25);
  const [searchQuery, setSearchQuery] = useState('');
  const [friendsList, setFriendsList] = useState<FriendItem[]>([]);
  const [suggestionsList, setSuggestionsList] = useState<FriendItem[]>([]);
  const [loadingFriends, setLoadingFriends] = useState(false);
  const [searching, setSearching] = useState(false);
  const [invitedUsers, setInvitedUsers] = useState<Record<string, boolean>>({});
  const [addingFriendId, setAddingFriendId] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const maxAffordableStake = useMemo(() => {
    const affordable = activeBets.filter((amt) => balance >= amt && (isRps || !isBetCapped(senderCaps, amt)));
    return affordable.length > 0 ? Math.max(...affordable) : 0;
  }, [activeBets, balance, isRps, senderCaps]);

  // Reset state on modal open and load friends + initial suggestions
  useEffect(() => {
    if (!visible) return;
    setSearchQuery('');
    setInvitedUsers({});
    setLocalError(null);
    const preferred = activeBets.find((amt) => amt === 25 && balance >= amt)
      || activeBets.find((amt) => balance >= amt)
      || null;
    setSelectedBet(preferred);
  }, [visible, activeBets, balance]);

  // Clear sent state if an error or decline arrives
  useEffect(() => {
    if (!inviteResult) return;
    if (inviteResult.error) {
      setLocalError(String(inviteResult.error));
      if (inviteResult.target?.username) {
        setInvitedUsers((prev) => ({ ...prev, [inviteResult.target.username]: false }));
      }
    } else if (inviteResult.declined) {
      const byName = inviteResult.declinedByUsername;
      if (byName) {
        setInvitedUsers((prev) => ({ ...prev, [byName]: false }));
      }
    } else if (inviteResult.sent && inviteResult.target?.username) {
      setLocalError(null);
      setInvitedUsers((prev) => ({ ...prev, [inviteResult.target.username]: true }));
    }
  }, [inviteResult]);

  // Load saved friends list
  const fetchFriends = useCallback(async () => {
    if (!token) return;
    setLoadingFriends(true);
    try {
      const res = await fetch(`${API_URL}/friends`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => null);
      if (data?.ok && Array.isArray(data.friends)) {
        setFriendsList(
          data.friends.map((f: any) => ({
            id: String(f.id),
            username: String(f.username || ''),
            displayName: f.display_name || f.username,
            isOnline: Boolean(f.is_online),
            isFriend: true,
            avatar: f.avatar || null,
          }))
        );
      }
    } catch {}
    finally {
      setLoadingFriends(false);
    }
  }, [token]);

  useEffect(() => {
    if (visible && token) {
      fetchFriends();
    }
  }, [visible, token, fetchFriends]);

  // Debounced player search / suggestions
  useEffect(() => {
    if (!visible || !token) return;
    let active = true;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `${API_URL}/friends/search?q=${encodeURIComponent(searchQuery.trim())}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        const data = await res.json().catch(() => null);
        if (active && data?.ok && Array.isArray(data.users)) {
          const filteredSuggestions: FriendItem[] = data.users
            .filter((u: any) => !u.is_friend)
            .map((u: any) => ({
              id: String(u.id),
              username: String(u.username || ''),
              displayName: u.display_name || u.username,
              isOnline: Boolean(u.is_online),
              isFriend: false,
              avatar: u.avatar || null,
            }));
          setSuggestionsList(filteredSuggestions);
        }
      } catch {}
      finally {
        if (active) setSearching(false);
      }
    }, 260);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [visible, token, searchQuery]);

  const filteredFriends = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return friendsList;
    return friendsList.filter(
      (f) =>
        f.username.toLowerCase().includes(q) ||
        (f.displayName && f.displayName.toLowerCase().includes(q))
    );
  }, [friendsList, searchQuery]);

  const handleInvitePlayer = (username: string) => {
    if (isAccountBanned(user)) return;
    if (!selectedBet || balance < selectedBet) return;
    setLocalError(null);
    setInvitedUsers((prev) => ({ ...prev, [username]: true }));
    onSendInvite(username, selectedBet);
  };

  const handleAddFriend = async (item: FriendItem) => {
    if (!token || addingFriendId) return;
    setAddingFriendId(item.id);
    try {
      const res = await fetch(`${API_URL}/friends/add`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ friendId: item.id, username: item.username }),
      });
      const data = await res.json().catch(() => null);
      if (data?.ok) {
        const added: FriendItem = { ...item, isFriend: true };
        setFriendsList((prev) => (prev.some((f) => f.id === added.id) ? prev : [added, ...prev]));
        setSuggestionsList((prev) => prev.filter((s) => s.id !== item.id));
      }
    } catch {}
    finally {
      setAddingFriendId(null);
    }
  };

  const isDesktopWeb = Platform.OS === 'web';
  const wasDeclined = Boolean(inviteResult?.declined);

  const renderPlayerRow = (item: FriendItem, showAddPlus: boolean) => {
    const accountBanned = isAccountBanned(user);
    const isOffline = !item.isOnline;
    const isInsufficient = selectedBet === null || balance < selectedBet;
    const isSent = Boolean(invitedUsers[item.username]);
    const canInvite = !accountBanned && item.isOnline && !isInsufficient && !isSent;

    return (
      <View key={item.id} style={s.playerRow}>
        <Avatar
          uri={item.avatar}
          name={item.username}
          size="md"
          showOnlineDot={item.isOnline}
          style={{ marginRight: 12 }}
        />
        <View style={s.playerInfo}>
          <Text numberOfLines={1} style={s.rowUsername}>{item.username}</Text>
          <Text style={[s.rowStatusText, item.isOnline && { color: '#22c55e' }]}>
            {isOffline ? (isEN ? 'Offline' : 'ከመስመር ውጭ') : (isEN ? 'Online' : 'መስመር ላይ')}
          </Text>
        </View>

        <View style={s.actionRowRight}>
          <TouchableOpacity
            disabled={!canInvite}
            onPress={() => handleInvitePlayer(item.username)}
            style={[
              s.inviteActionBtn,
              canInvite
                ? { backgroundColor: accentColor }
                : s.inviteActionBtnDisabled,
            ]}
            activeOpacity={0.8}
          >
            <Text
              style={[
                s.inviteActionText,
                canInvite ? { color: '#041218' } : s.inviteActionTextDisabled,
              ]}
            >
              {isSent
                ? (isEN ? 'Sent' : 'ተልኳል')
                : isOffline
                ? (isEN ? 'Offline' : 'ከመስመር ውጭ')
                : isInsufficient
                ? (isEN ? 'Low Balance' : 'አነስተኛ ሂሳብ')
                : (isEN ? `Invite (${selectedBet} ETB)` : `ጋብዝ (${selectedBet} ብር)`)}
            </Text>
          </TouchableOpacity>

          {showAddPlus && (
            <TouchableOpacity
              onPress={() => handleAddFriend(item)}
              disabled={addingFriendId === item.id}
              style={[s.addPlusBtn, { borderColor: accentColor + '55', backgroundColor: accentSoftBg }]}
              activeOpacity={0.8}
              accessibilityLabel={`Add ${item.username} as friend`}
            >
              {addingFriendId === item.id ? (
                <ActivityIndicator size="small" color={accentColor} />
              ) : (
                <Ionicons name="add" size={17} color={accentColor} />
              )}
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={s.overlay} onPress={onClose}>
        <View
          style={[s.sheetCard, isDesktopWeb && s.sheetCardDesktop]}
          onStartShouldSetResponder={() => true}
        >
          {/* Top Handle */}
          <View style={s.handleBar} />

          {/* Header */}
          <View style={s.header}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={s.title}>
                {isEN
                  ? (isRps ? 'Play with Friend' : 'Play with Friend')
                  : 'ከጓደኛ ጋር ይጫወቱ'}
              </Text>
              <Text style={s.subtitle}>
                {isEN
                  ? (isRps ? 'Pick RPS stake & challenge a friend' : 'Pick stake & challenge a friend')
                  : 'የውርርድ መጠን ይምረጡ እና ጓደኛዎን ይጋብዙ'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={s.closeBtn}
              accessibilityLabel={isEN ? 'Close' : 'ዝጋ'}
              activeOpacity={0.75}
            >
              <Ionicons name="close" size={18} color="#94a3b8" />
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            style={{ maxHeight: 540 }}
            contentContainerStyle={{ paddingBottom: 12 }}
            keyboardShouldPersistTaps="handled"
          >
            {/* Wallet Balance & Max Stake Banner */}
            <View style={s.balanceBanner}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="wallet-outline" size={16} color={accentColor} />
                <Text style={s.balanceLabel}>
                  {isEN ? 'Balance:' : 'ቀሪ ሂሳብ:'}{' '}
                  <Text style={s.balanceValue}>{balance.toLocaleString()} ETB</Text>
                </Text>
              </View>
              <View
                style={[
                  s.maxPill,
                  {
                    backgroundColor: maxAffordableStake > 0 ? 'rgba(34, 197, 94, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                    borderColor: maxAffordableStake > 0 ? 'rgba(34, 197, 94, 0.35)' : 'rgba(239, 68, 68, 0.35)',
                  },
                ]}
              >
                <Text style={[s.maxPillText, { color: maxAffordableStake > 0 ? '#22c55e' : '#ef4444' }]}>
                  {isEN ? `Max: ${maxAffordableStake} ETB` : `ከፍተኛ: ${maxAffordableStake} ብር`}
                </Text>
              </View>
            </View>

            {/* Select Entry Stake Chips */}
            <View style={{ marginBottom: 14 }}>
              <Text style={s.sectionHeading}>
                {isEN ? 'Select Entry Stake' : 'የውርርድ መጠን ይምረጡ'}
              </Text>
              <View style={s.stakeRow}>
                {activeBets.map((amt) => {
                  const isSelected = selectedBet === amt;
                  const capped = !isRps && isBetCapped(senderCaps, amt);
                  const insufficient = balance < amt || capped;
                  return (
                    <TouchableOpacity
                      key={amt}
                      disabled={insufficient}
                      onPress={() => setSelectedBet(amt)}
                      activeOpacity={0.8}
                      style={[
                        s.stakeChip,
                        isSelected && { backgroundColor: accentSoftBg, borderColor: accentColor },
                        insufficient && s.stakeChipDisabled,
                      ]}
                    >
                      <Text
                        style={[
                          s.stakeAmtText,
                          isSelected && { color: accentColor },
                          insufficient && { color: 'rgba(255,255,255,0.3)' },
                        ]}
                      >
                        {amt}
                      </Text>
                      <Text style={[s.stakeUnitText, isSelected && { color: accentColor }]}>
                        {isEN ? 'Birr' : 'ብር'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Search Bar */}
            <View style={s.searchBarWrapper}>
              <Ionicons name="search-outline" size={17} color="#8893a7" style={{ marginRight: 8 }} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder={isEN ? 'Search username...' : 'የተጠቃሚ ስም ይፈልጉ...'}
                placeholderTextColor="rgba(255,255,255,0.28)"
                style={s.searchInput}
                autoCapitalize="none"
                autoCorrect={false}
              />
              {searching && <ActivityIndicator size="small" color={accentColor} style={{ marginRight: 6 }} />}
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')} activeOpacity={0.7}>
                  <Ionicons name="close-circle" size={17} color="#8893a7" />
                </TouchableOpacity>
              )}
            </View>

            {/* Error or Declined Banner */}
            {(localError || wasDeclined) && (
              <View style={s.errorBanner}>
                <Ionicons name="alert-circle" size={18} color="#f87171" />
                <Text style={s.errorBannerText}>
                  {localError ||
                    `${inviteResult?.declinedByUsername || (isEN ? 'Opponent' : 'ተጋባዡ')} ${
                      isEN ? 'declined your challenge' : 'ግብዣዎን አልተቀበለም'
                    }`}
                </Text>
              </View>
            )}

            {/* Section 1: Friend List */}
            <View style={{ marginBottom: 14 }}>
              <Text style={s.sectionHeading}>{isEN ? 'Friend' : 'ጓደኞች'}</Text>
              {loadingFriends ? (
                <View style={s.loadingBox}>
                  <ActivityIndicator size="small" color={accentColor} />
                  <Text style={s.loadingText}>{isEN ? 'Loading friends...' : 'ጓደኞች በመጫን ላይ...'}</Text>
                </View>
              ) : filteredFriends.length === 0 ? (
                <View style={s.emptyBox}>
                  <Ionicons name="people-outline" size={22} color="rgba(255,255,255,0.24)" />
                  <Text style={s.emptyText}>
                    {isEN
                      ? 'No friends added yet. Search players below to invite!'
                      : 'ምንም ጓደኛ የለም። ተጫዋቾችን ለመጋበዝ ከታች ይፈልጉ!'}
                  </Text>
                </View>
              ) : (
                filteredFriends.map((f) => renderPlayerRow(f, false))
              )}
            </View>

            {/* Section 2: Suggestion List */}
            <View>
              <Text style={s.sectionHeading}>{isEN ? 'Suggestion' : 'የሚመከሩ ተጫዋቾች'}</Text>
              {suggestionsList.length === 0 ? (
                <Text style={s.emptyText}>
                  {isEN ? 'No other players found.' : 'ምንም ተጨማሪ ተጫዋች አልተገኘም'}
                </Text>
              ) : (
                suggestionsList.map((u) => renderPlayerRow(u, true))
              )}
            </View>
          </ScrollView>
        </View>
      </Pressable>
    </Modal>
  );
}

const s = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(4, 6, 16, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  sheetCard: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: '#0b0e1f',
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 18,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  sheetCardDesktop: {
    maxWidth: 500,
  },
  handleBar: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignSelf: 'center',
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  title: {
    color: '#ffffff',
    fontSize: 19,
    fontWeight: '900',
  },
  subtitle: {
    color: '#8893a7',
    fontSize: 12.5,
    fontWeight: '600',
    marginTop: 2,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  balanceBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    marginBottom: 14,
  },
  balanceLabel: {
    color: '#8893a7',
    fontSize: 12.5,
    fontWeight: '700',
  },
  balanceValue: {
    color: '#ffffff',
    fontWeight: '900',
  },
  maxPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  maxPillText: {
    fontSize: 11,
    fontWeight: '800',
  },
  sectionHeading: {
    color: '#8893a7',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  stakeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  stakeChip: {
    flex: 1,
    minWidth: 68,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stakeChipDisabled: {
    opacity: 0.35,
  },
  stakeAmtText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '900',
  },
  stakeUnitText: {
    color: '#8893a7',
    fontSize: 10,
    fontWeight: '700',
    marginTop: 1,
  },
  searchBarWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginBottom: 14,
  },
  searchInput: {
    flex: 1,
    color: '#ffffff',
    fontSize: 13.5,
    fontWeight: '600',
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : {}),
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    marginBottom: 12,
  },
  errorBannerText: {
    color: '#fca5a5',
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  loadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  loadingText: {
    color: '#8893a7',
    fontSize: 12,
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 6,
  },
  emptyText: {
    color: 'rgba(255, 255, 255, 0.42)',
    fontSize: 12,
    fontStyle: 'italic',
    textAlign: 'center',
  },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    marginBottom: 8,
  },
  playerInfo: {
    flex: 1,
    minWidth: 0,
    marginRight: 10,
  },
  rowUsername: {
    color: '#ffffff',
    fontSize: 13.5,
    fontWeight: '800',
  },
  rowStatusText: {
    color: '#64748b',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 1,
  },
  actionRowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  inviteActionBtn: {
    minHeight: 34,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inviteActionBtnDisabled: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  inviteActionText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  inviteActionTextDisabled: {
    color: '#64748b',
  },
  addPlusBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
