import React, { useEffect, useState, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, Switch, TouchableOpacity, TextInput, ActivityIndicator, Platform, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAdminTheme } from './_layout';
import { useAuth } from '../../../context/authContext';
import { useFeatures } from '../../../context/FeatureContext';
import { useToast } from '../../../context/ToastContext';
import { API_URL } from '../../../config';
import ActionConfirmModal from '../../../components/ActionConfirmModal';
import { SETTING_KEYS } from '../../../../shared/settingKeys';

interface FeatureRowProps {
  title: string;
  desc: string;
  featureKey: string;
  warning?: boolean;
  settings: Record<string, any>;
  isUpdating: boolean;
  requestToggle: (
    key: string,
    currentVal: any,
    title: string,
    message: string,
    icon: React.ComponentProps<typeof Ionicons>['name'],
    color: 'red' | 'yellow' | 'blue'
  ) => void;
  styles: any;
  theme: any;
  isDark: boolean;
}

function FeatureRow({ title, desc, featureKey, warning, settings, isUpdating, requestToggle, styles: st, theme: C, isDark }: FeatureRowProps) {
  const isActive = settings[featureKey] === true || settings[featureKey] === 'true';
  return (
    <View style={st.featureRow}>
      <View style={{ flex: 1, minWidth: 0, paddingRight: 16 }}>
        <Text style={st.featureTitle}>{title}</Text>
        <Text style={st.featureDesc}>{desc}</Text>
      </View>
      <Switch
        value={isActive}
        accessibilityLabel={title}
        onValueChange={() => requestToggle(
          featureKey,
          isActive,
          isActive ? `Disable ${title}?` : `Enable ${title}?`,
          `Are you sure you want to ${isActive ? 'disable' : 'enable'} this feature system-wide?`,
          warning ? 'warning' : 'settings',
          warning ? 'red' : 'blue'
        )}
        trackColor={{ false: isDark ? 'rgba(255,255,255,0.15)' : '#CBD5E1', true: warning ? C.error : C.primary }}
        thumbColor={isActive ? '#ffffff' : (isDark ? '#cbd5e1' : '#ffffff')}
        disabled={isUpdating}
      />
    </View>
  );
}

export default function Maintenance() {
  const { theme: C, isDark } = useAdminTheme();
  const s = useMemo(() => getStyles(C, isDark), [C, isDark]);
  const { width } = useWindowDimensions();
  const isMobile = width < 768;
  const router = useRouter();
  const { token, user, isSuperAdmin } = useAuth();
  const { refreshFeatures } = useFeatures();
  const toast = useToast();
  const webHeaders = useMemo(
    () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, 'x-platform': 'web' }),
    [token]
  );
  
  const [settings, setSettings] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  const [whitelistIdentifier, setWhitelistIdentifier] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [confirmModal, setConfirmModal] = useState<{
    visible: boolean;
    key: string;
    currentValue: any;
    title: string;
    message: string;
    iconName: React.ComponentProps<typeof Ionicons>['name'];
    confirmColor: 'red' | 'yellow' | 'blue';
  } | null>(null);

  const fetchSettings = async () => {
    try {
      const res = await fetch(`${API_URL}/admin/maintenance/settings`, {
        headers: { Authorization: `Bearer ${token}`, 'x-platform': 'web' }
      });
      if (!res.ok) throw new Error('Failed to load settings');
      const data = await res.json();
      setSettings(data || {});
    } catch (e) {
      toast.error('Error', 'Failed to fetch settings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) fetchSettings();
  }, [token]);

  const requestToggle = (key: string, currentValue: any, title: string, message: string, iconName: React.ComponentProps<typeof Ionicons>['name'], confirmColor: 'red' | 'yellow' | 'blue') => {
    setConfirmModal({
      visible: true,
      key,
      currentValue,
      title,
      message,
      iconName,
      confirmColor
    });
  };

  const confirmToggle = async () => {
    if (!confirmModal) return;
    const { key, currentValue } = confirmModal;
    setConfirmModal(null);
    
    try {
      setIsUpdating(true);
      const newValue = !(currentValue === true || currentValue === 'true');
      
      // Optimistic UI update
      setSettings(prev => ({ ...prev, [key]: newValue }));

      const res = await fetch(`${API_URL}/admin/maintenance/settings`, {
        method: 'POST',
        headers: webHeaders,
        body: JSON.stringify({ key, value: newValue })
      });

      if (!res.ok) throw new Error('Failed to update');
      toast.success('Updated', `Setting ${key} updated successfully.`);
      void refreshFeatures();
    } catch (e) {
      // Revert optimistic update
      setSettings(prev => ({ ...prev, [key]: currentValue }));
      toast.error('Error', 'Failed to update setting');
    } finally {
      setIsUpdating(false);
    }
  };

  const addWhitelist = async () => {
    if (!whitelistIdentifier.trim()) return;
    try {
      setIsUpdating(true);
      const res = await fetch(`${API_URL}/admin/maintenance/whitelist`, {
        method: 'POST',
        headers: webHeaders,
        body: JSON.stringify({ identifier: whitelistIdentifier.trim() })
      });
      
      if (res.ok) {
        toast.success('Added', `User added to whitelist`);
        setWhitelistIdentifier('');
        fetchSettings(); // Refresh whitelist
        void refreshFeatures();
      } else {
        toast.error('Error', 'Failed to add user');
      }
    } catch (e) {
      toast.error('Error', 'Network error');
    } finally {
      setIsUpdating(false);
    }
  };

  const removeWhitelist = async (identifier: string) => {
    try {
      setIsUpdating(true);
      const res = await fetch(`${API_URL}/admin/maintenance/whitelist/remove`, {
        method: 'POST',
        headers: webHeaders,
        body: JSON.stringify({ identifier })
      });
      
      if (res.ok) {
        toast.success('Removed', `User removed from whitelist`);
        fetchSettings();
        void refreshFeatures();
      } else {
        toast.error('Error', 'Failed to remove user');
      }
    } catch (e) {
      toast.error('Error', 'Network error');
    } finally {
      setIsUpdating(false);
    }
  };

  const isEmergencyLocked = settings['system_emergency_lockout'] === true || settings['system_emergency_lockout'] === 'true';
  const whitelist = Array.isArray(settings['lockdown_whitelist']) ? settings['lockdown_whitelist'] : [];

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={C.primary} />
      </View>
    );
  }

  return (
    <>
    <ScrollView style={s.container} contentContainerStyle={[s.content, { padding: isMobile ? 14 : 24 }]}>
      <View style={s.header}>
        <View>
          <Text style={[s.pageTitle, isMobile && { fontSize: 22 }]}>System Maintenance</Text>
          <Text style={s.pageSubtitle}>System operational toggles, maintenance mode, and emergency access</Text>
        </View>
      </View>

      {/* API & Mini-App Infrastructure Gateway Card */}
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => router.push('/admin/miniapps' as any)}
        style={[
          s.card,
          {
            overflow: 'hidden',
            borderColor: isDark ? 'rgba(124,58,237,0.4)' : C.outlineVariant,
            backgroundColor: isDark ? 'rgba(19, 24, 44, 0.85)' : C.surface,
          },
        ]}
      >
        <LinearGradient
          colors={isDark ? ['rgba(124,58,237,0.18)', 'rgba(34,211,238,0.08)'] : ['rgba(255,23,68,0.06)', 'rgba(124,58,237,0.04)']}
          style={{ ...StyleSheet.absoluteFillObject, borderRadius: 12 }}
        />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, flex: 1, minWidth: 0, paddingRight: 8 }}>
            <View style={[s.iconBg, { backgroundColor: isDark ? 'rgba(124,58,237,0.25)' : C.primaryContainer, width: 46, height: 46, borderRadius: 14, flexShrink: 0 }]}>
              <Ionicons name="apps" size={24} color={C.primary} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 2 }}>
                <Text style={[s.cardTitle, { marginBottom: 0 }]}>API & Mini-App Controller</Text>
                <View style={{ backgroundColor: isDark ? 'rgba(34,211,238,0.15)' : 'rgba(22,158,108,0.12)', borderColor: isDark ? 'rgba(34,211,238,0.3)' : 'rgba(22,158,108,0.3)', borderWidth: 1, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 }}>
                  <Text style={{ color: C.secondary, fontSize: 10, fontWeight: '800', letterSpacing: 0.5 }}>LOCKED GATE</Text>
                </View>
              </View>
              <Text style={[s.cardDesc, { marginBottom: 0 }]}>
                Manage registered developer mini-apps, API credentials, permission scopes, rate limits, and audit logs.
              </Text>
            </View>
          </View>
          <View style={{ backgroundColor: C.primary, width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Ionicons name="chevron-forward" size={20} color="#ffffff" />
          </View>
        </View>
      </TouchableOpacity>

      {/* Emergency Lockout Card */}
      <View style={[s.card, isEmergencyLocked && { borderColor: C.error, backgroundColor: isDark ? 'rgba(251,84,84,0.04)' : C.errorContainer }]}>
        <View style={s.lockdownHeader}>
          <View style={[s.lockdownTitleWrap, { flex: 1, minWidth: 0, paddingRight: 10 }]}>
            <View style={[s.iconBg, { backgroundColor: isEmergencyLocked ? 'rgba(251,84,84,0.15)' : C.surfaceContainerHighest, flexShrink: 0 }]}>
              <Ionicons name="warning" size={20} color={isEmergencyLocked ? C.error : C.primary} />
            </View>
            <Text style={[s.cardTitle, { marginBottom: 0, flexShrink: 1 }, isEmergencyLocked && { color: C.error }]}>Emergency Maintenance Lockout</Text>
          </View>
          <Switch
            value={isEmergencyLocked}
            accessibilityLabel="Emergency Maintenance Lockout"
            onValueChange={() => requestToggle(
              SETTING_KEYS.SYSTEM_EMERGENCY_LOCKOUT, 
              isEmergencyLocked,
              isEmergencyLocked ? 'Disable Lockdown?' : 'Enable Emergency Lockdown?',
              isEmergencyLocked 
                ? 'Are you sure you want to open the platform to normal users?' 
                : 'WARNING: This will block ALL users from the platform except those on the whitelist.',
              'warning',
              'red'
            )}
            trackColor={{ false: isDark ? 'rgba(255,255,255,0.15)' : '#CBD5E1', true: C.error }}
            thumbColor={isEmergencyLocked ? '#ffffff' : (isDark ? '#cbd5e1' : '#ffffff')}
            disabled={isUpdating}
          />
        </View>
        <Text style={s.cardDesc}>
          When active, all normal users will be completely blocked from accessing the platform and will see a maintenance screen. Whitelisted users can bypass this.
        </Text>

        {isEmergencyLocked && (
          <View style={s.whitelistContainer}>
            <Text style={s.sectionTitle}>Bypass Whitelist</Text>
            <View style={s.whitelistInputRow}>
              <TextInput
                style={s.input}
                placeholder="Enter phone number or username"
                placeholderTextColor={C.onSurfaceVariant}
                value={whitelistIdentifier}
                onChangeText={setWhitelistIdentifier}
              />
              <TouchableOpacity style={s.addBtn} onPress={addWhitelist} disabled={isUpdating}>
                <Text style={s.addBtnText}>Add</Text>
              </TouchableOpacity>
            </View>
            <View style={s.whitelistList}>
              {whitelist.map((item, idx) => (
                <View key={idx} style={s.whitelistChip}>
                  <Text style={s.whitelistText}>{item}</Text>
                  <TouchableOpacity
                    onPress={() => removeWhitelist(item)}
                    style={{ minWidth: 32, minHeight: 32, alignItems: 'center', justifyContent: 'center' }}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${item} from whitelist`}
                  >
                    <Ionicons name="close-circle" size={16} color={C.onSurfaceVariant} />
                  </TouchableOpacity>
                </View>
              ))}
              {whitelist.length === 0 && <Text style={{ color: C.onSurfaceVariant, fontSize: 12 }}>No whitelisted users.</Text>}
            </View>
          </View>
        )}
      </View>

      {/* Feature Toggles */}
      <View style={s.card}>
        <Text style={s.cardTitle}>Payment Features</Text>
        <Text style={s.cardDesc}>Enable or disable payment functionality system-wide.</Text>
        <FeatureRow title="Deposits" desc="Allow users to add funds to their wallet." featureKey={SETTING_KEYS.FEATURE_DEPOSITS} settings={settings} isUpdating={isUpdating} requestToggle={requestToggle} styles={s} theme={C} isDark={isDark} />
        <FeatureRow title="Withdrawals" desc="Allow users to withdraw their available balance." featureKey={SETTING_KEYS.FEATURE_WITHDRAWALS} settings={settings} isUpdating={isUpdating} requestToggle={requestToggle} styles={s} theme={C} isDark={isDark} />
      </View>

      <View style={s.card}>
        <Text style={s.cardTitle}>Gameplay Features</Text>
        <Text style={s.cardDesc}>Control access to different game modes.</Text>
        <FeatureRow title="Matchmaking" desc="Allow users to search for random opponents." featureKey={SETTING_KEYS.FEATURE_MATCHMAKING} settings={settings} isUpdating={isUpdating} requestToggle={requestToggle} styles={s} theme={C} isDark={isDark} />
        <FeatureRow title="Friend Matches" desc="Allow users to invite specific friends." featureKey={SETTING_KEYS.FEATURE_FRIEND_MATCH} settings={settings} isUpdating={isUpdating} requestToggle={requestToggle} styles={s} theme={C} isDark={isDark} />
      </View>

      <View style={s.card}>
        <Text style={s.cardTitle}>Social & Competition Features</Text>
        <Text style={s.cardDesc}>Manage leaderboards, rewards, and social elements.</Text>
        <FeatureRow title="Master Leaderboard Active" desc="Master switch. When OFF, leaderboard is disabled, UI shows maintenance state, and auto-payout cron is paused." featureKey={SETTING_KEYS.LEADERBOARD_ENABLED} warning={true} settings={settings} isUpdating={isUpdating} requestToggle={requestToggle} styles={s} theme={C} isDark={isDark} />
        <FeatureRow title="Leaderboard Feature" desc="Show the global leaderboard tab to users." featureKey={SETTING_KEYS.FEATURE_LEADERBOARD} settings={settings} isUpdating={isUpdating} requestToggle={requestToggle} styles={s} theme={C} isDark={isDark} />
      </View>

    </ScrollView>
      
      <ActionConfirmModal
        visible={confirmModal?.visible || false}
        title={confirmModal?.title || ''}
        message={confirmModal?.message || ''}
        iconName={confirmModal?.iconName || 'warning'}
        confirmColor={confirmModal?.confirmColor || 'blue'}
        confirmText="Confirm"
        onConfirm={confirmToggle}
        onCancel={() => setConfirmModal(null)}
      />
    </>
  );
}

const getStyles = (C: any, isDark: boolean) => {
  const bgSurface = isDark ? '#0c1424' : '#ffffff';
  const bgCard = isDark ? '#080e1b' : '#f8fafc';
  const borderColor = isDark ? 'rgba(255, 255, 255, 0.08)' : '#e2e8f0';
  const textPrimary = isDark ? '#ffffff' : '#0f172a';
  const textSecondary = isDark ? '#94a3b8' : '#64748b';

  return StyleSheet.create({
    container: { flex: 1 },
    content: { paddingBottom: 60, maxWidth: 800, marginHorizontal: Platform.OS === 'web' ? 'auto' : 0, width: '100%' },
    header: { marginBottom: 30 },
    pageTitle: { fontSize: 28, fontWeight: '900', color: textPrimary, marginBottom: 8 },
    pageSubtitle: { fontSize: 14, color: textSecondary },

    card: {
      backgroundColor: bgSurface,
      borderRadius: 12,
      padding: 24,
      marginBottom: 20,
      borderWidth: 1,
      borderColor,
    },
    cardTitle: { fontSize: 18, fontWeight: '700', color: textPrimary, marginBottom: 6, letterSpacing: 0.5 },
    cardDesc: { fontSize: 13, color: textSecondary, marginBottom: 20, lineHeight: 20 },

    iconBg: { width: 36, height: 36, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
    lockdownHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    lockdownTitleWrap: { flexDirection: 'row', alignItems: 'center', gap: 10 },

    featureRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 16,
      borderTopWidth: 1,
      borderTopColor: borderColor,
    },
    featureTitle: { fontSize: 15, fontWeight: '700', color: textPrimary, marginBottom: 4 },
    featureDesc: { fontSize: 12, color: textSecondary },

    whitelistContainer: { marginTop: 20, borderTopWidth: 1, borderTopColor: borderColor, paddingTop: 20 },
    sectionTitle: { fontSize: 14, fontWeight: '700', color: textPrimary, marginBottom: 12 },
    whitelistInputRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
    input: {
      flex: 1,
      backgroundColor: bgCard,
      borderWidth: 1,
      borderColor,
      borderRadius: 8,
      paddingHorizontal: 16,
      paddingVertical: 10,
      color: textPrimary,
      fontSize: 14,
    },
    addBtn: {
      backgroundColor: C.primary,
      borderRadius: 8,
      paddingHorizontal: 18,
      minHeight: 44,
      justifyContent: 'center',
      alignItems: 'center',
    },
    addBtnText: { color: '#ffffff', fontWeight: '700' },
    whitelistList: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    whitelistChip: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: isDark ? 'rgba(255,45,85,0.1)' : 'rgba(255,45,85,0.06)',
      borderWidth: 1,
      borderColor: 'rgba(255,45,85,0.25)',
      borderRadius: 6,
      paddingLeft: 12,
      paddingRight: 4,
      paddingVertical: 6,
      gap: 8,
    },
    whitelistText: { color: textPrimary, fontSize: 13, fontWeight: '600' },
  });
};
