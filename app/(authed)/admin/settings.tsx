import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { View, Text, Switch, TouchableOpacity, ScrollView, StyleSheet, Platform, Alert, TextInput, ActivityIndicator, Image, useWindowDimensions, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../../context/authContext';
import { API_URL } from '../../../config';
import { useAdminTheme } from './_layout';
import ReferralDetailsModal from '../../../components/ReferralDetailsModal';
import { SETTING_KEYS } from '../../../../shared/settingKeys';

import { LinearGradient } from 'expo-linear-gradient';

const timeSince = (iso?: string) => {
  if (!iso) return '—';
  const d = Date.now() - new Date(iso).getTime();
  if (d < 60000) return 'Just now';
  if (d < 3600000) return `${Math.floor(d / 60000)}m ago`;
  if (d < 86400000) return `${Math.floor(d / 3600000)}h ago`;
  return `${Math.floor(d / 86400000)}d ago`;
};

export default function AdminSettings() {
  const { theme: C, isDark } = useAdminTheme();
  const glass = useMemo(() => ({ backgroundColor: C.surface, borderColor: C.border }), [C]);
  const { width } = useWindowDimensions();
  const isMobile = width < 768;
  const styles = useMemo(() => getStyles(C, isDark, isMobile), [C, isDark, isMobile]);
  const { t, token, user, language, switchLanguage, isSuperAdmin, showAlert } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState('Security Protocols');

  // Profile edit state
  const [editingProfile, setEditingProfile] = useState(false);
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);

  const [maintenance, setMaintenance] = useState(false);
  const [bonusActive, setBonusActive] = useState(false); // ← FIXED: was missing, causing crash
  const [bonusAmount, setBonusAmount] = useState('10'); // displayed in ETB (DB stores cents)
  const [emergencyLock, setEmergencyLock] = useState(false);
  const [mobileAppLock, setMobileAppLock] = useState(false);
  const [roomsLocked, setRoomsLocked] = useState(false);
  const [showOnlineCount, setShowOnlineCount] = useState(true);
  
  const [minWithdrawal, setMinWithdrawal] = useState('50');
  const [minDeposit, setMinDeposit] = useState('50');

  // Master Security Switch AML config
  const [manualApproval, setManualApproval] = useState(false);
  const [autoPayoutThreshold, setAutoPayoutThreshold] = useState('2000');
  const [maxWithdrawAmount, setMaxWithdrawAmount] = useState('25000');
  const [maxWithdrawCount, setMaxWithdrawCount] = useState('3');

  // Referral system config
  const [referralEnabled, setReferralEnabled] = useState(true);
  const [referralBonusAmount, setReferralBonusAmount] = useState('2');

  const [bonusLogs, setBonusLogs] = useState<any[]>([]);
  const [giveaways, setGiveaways] = useState<any[]>([]);
  const [showCreateGiveaway, setShowCreateGiveaway] = useState(false);
  const [newGiveaway, setNewGiveaway] = useState({
    title: '',
    description: '',
    amount: '10',
    type: 'NEW_USER',
    promo_code: '',
    starts_at: new Date().toISOString().split('T')[0],
    ends_at: ''
  });

  const [confirmModal, setConfirmModal] = useState<{ visible: boolean; action: boolean }>({ visible: false, action: false });
  const [showSecurityInfo, setShowSecurityInfo] = useState(false);
  const [referralModalVisible, setReferralModalVisible] = useState(false);
  const [showGiveawayClaims, setShowGiveawayClaims] = useState<string | null>(null);
  const [giveawayMeta, setGiveawayMeta] = useState<any>(null);
  const [claimsList, setClaimsList] = useState<any[]>([]);
  const [claimsSearch, setClaimsSearch] = useState('');
  const [loadingClaims, setLoadingClaims] = useState(false);
  const [claimsPage, setClaimsPage] = useState(0);
  const [claimsTotal, setClaimsTotal] = useState(0);
  const claimsLimit = 100;

  const fetchConfig = useCallback(async () => {
    try {
      setLoading(true);
      const [res, logRes, giveRes] = await Promise.all([
        fetch(`${API_URL}/admin/settings`, { headers: { Authorization: `Bearer ${token}`, 'x-platform': 'web' } }),
        fetch(`${API_URL}/admin/bonus-logs`, { headers: { Authorization: `Bearer ${token}`, 'x-platform': 'web' } }),
        fetch(`${API_URL}/admin/giveaways`, { headers: { Authorization: `Bearer ${token}`, 'x-platform': 'web' } })
      ]);
      if (res.ok) {
        const data = await res.json();
        const config = data.config || data;
        if (config[SETTING_KEYS.WELCOME_BONUS_AMOUNT]) setBonusAmount(String(config[SETTING_KEYS.WELCOME_BONUS_AMOUNT]));
        if (config[SETTING_KEYS.MIN_WITHDRAW_AMOUNT]) setMinWithdrawal(String(config[SETTING_KEYS.MIN_WITHDRAW_AMOUNT]));
        if (config[SETTING_KEYS.MIN_DEPOSIT_AMOUNT]) setMinDeposit(String(config[SETTING_KEYS.MIN_DEPOSIT_AMOUNT]));
        
        if (config[SETTING_KEYS.WELCOME_BONUS_ACTIVE] !== undefined) {
          setBonusActive(config[SETTING_KEYS.WELCOME_BONUS_ACTIVE] === true || config[SETTING_KEYS.WELCOME_BONUS_ACTIVE] === 'true');
        }
        setEmergencyLock(config[SETTING_KEYS.SYSTEM_EMERGENCY_LOCKOUT] === true || config[SETTING_KEYS.SYSTEM_EMERGENCY_LOCKOUT] === 'true');
        setMobileAppLock(config[SETTING_KEYS.MOBILE_APP_LOCKOUT] === true || config[SETTING_KEYS.MOBILE_APP_LOCKOUT] === 'true');
        setRoomsLocked(config[SETTING_KEYS.ROOMS_LOCKED] === true || config[SETTING_KEYS.ROOMS_LOCKED] === 'true');
        setShowOnlineCount(config[SETTING_KEYS.SHOW_ONLINE_COUNT] !== false && config[SETTING_KEYS.SHOW_ONLINE_COUNT] !== 'false');
        setManualApproval(config[SETTING_KEYS.IS_MANUAL_APPROVAL_ENABLED] === true || config[SETTING_KEYS.IS_MANUAL_APPROVAL_ENABLED] === 'true');
        if (config[SETTING_KEYS.MAX_DAILY_WITHDRAW_AMOUNT]) setMaxWithdrawAmount(String(config[SETTING_KEYS.MAX_DAILY_WITHDRAW_AMOUNT]));
        if (config[SETTING_KEYS.MAX_DAILY_WITHDRAW_COUNT]) setMaxWithdrawCount(String(config[SETTING_KEYS.MAX_DAILY_WITHDRAW_COUNT]));
        if (config[SETTING_KEYS.AUTO_PAYOUT_THRESHOLD]) setAutoPayoutThreshold(String(config[SETTING_KEYS.AUTO_PAYOUT_THRESHOLD]));
        // Referral settings
        if (config[SETTING_KEYS.REFERRAL_ENABLED] !== undefined) {
          setReferralEnabled(config[SETTING_KEYS.REFERRAL_ENABLED] === true || config[SETTING_KEYS.REFERRAL_ENABLED] === 'true');
        }
        if (config[SETTING_KEYS.REFERRAL_BONUS_AMOUNT]) setReferralBonusAmount(String(config[SETTING_KEYS.REFERRAL_BONUS_AMOUNT]));
      }
      if (logRes.ok) {
        const d = await logRes.json();
        setBonusLogs(d.logs || []);
      }
      if (giveRes.ok) {
        const d = await giveRes.json();
        setGiveaways(d.giveaways || []);
      }
    } catch (e) { console.error('[admin/settings]', e); }
    finally { setLoading(false); }
  }, [token]);

  const handleCreateGiveaway = async () => {
    try {
      setSaving(true);
      const res = await fetch(`${API_URL}/admin/giveaways`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json', 
          Authorization: `Bearer ${token}`,
          'x-platform': 'web'
        },
        body: JSON.stringify({
          ...newGiveaway,
          amount: Number(newGiveaway.amount)
        })
      });
      if (res.ok) {
        setShowCreateGiveaway(false);
        fetchConfig();
        showAlert('Success', 'Giveaway campaign created successfully.');
      }
    } catch (e) { showAlert('Error', 'Failed to create giveaway.'); }
    finally { setSaving(false); }
  };

  const handleDeleteGiveaway = async (id: number) => {
    try {
      setSaving(true);
      const res = await fetch(`${API_URL}/admin/giveaways/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}`, 'x-platform': 'web' }
      });
      if (res.ok) fetchConfig();
    } catch (e) {}
    finally { setSaving(false); }
  };

  const fetchClaims = useCallback(async (id: string, page: number) => {
    setLoadingClaims(true);
    try {
      const offset = page * claimsLimit;
      const res = await fetch(`${API_URL}/admin/giveaways/${id}/claims?limit=${claimsLimit}&offset=${offset}`, { headers: { Authorization: `Bearer ${token}`, 'x-platform': 'web' } });
      if (res.ok) {
        const d = await res.json();
        setClaimsList(d.claims || []);
        setGiveawayMeta(d.giveaway);
        setClaimsTotal(d.total || 0);
      }
    } catch { }
    finally { setLoadingClaims(false); }
  }, [token]);

  const openClaims = (g: any) => {
    setShowGiveawayClaims(g.id);
    setClaimsPage(0);
    fetchClaims(g.id, 0);
  };

  useEffect(() => {
    if (showGiveawayClaims) {
      fetchClaims(showGiveawayClaims, claimsPage);
    }
  }, [claimsPage, fetchClaims, showGiveawayClaims]);

  const handleToggleBonus = (val: boolean) => {
    setConfirmModal({ visible: true, action: val });
  };

  const confirmBonusToggle = async () => {
    const val = confirmModal.action;
    setConfirmModal({ visible: false, action: val });
    setBonusActive(val);
    
    // Auto-save the config immediately so the audit gets tracked right now
    try {
      setSaving(true);
      const updates = { 
        [SETTING_KEYS.WELCOME_BONUS_ACTIVE]: val, 
        [SETTING_KEYS.WELCOME_BONUS_AMOUNT]: String(bonusAmount) 
      };
      const res = await fetch(`${API_URL}/admin/settings`, {
        method: 'PATCH',
        headers: { 
          'Content-Type': 'application/json', 
          Authorization: `Bearer ${token}`,
          'x-platform': 'web'
        },
        body: JSON.stringify(updates)
      });
      if (res.ok) {
        fetchConfig(); // Reload to populate the audit table immediately
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => { fetchConfig(); }, [fetchConfig]);

  const handleSave = async () => {
    // Client-side validations
    if (bonusActive) {
      const parsed = parseFloat(bonusAmount);
      if (isNaN(parsed) || parsed < 0) {
        showAlert('Validation Error', 'Welcome Bonus Amount must be a positive number or 0.');
        return;
      }
    }
    if (referralEnabled) {
      const parsed = parseFloat(referralBonusAmount);
      if (isNaN(parsed) || parsed < 0) {
        showAlert('Validation Error', 'Referral Bonus Amount must be a positive number or 0.');
        return;
      }
    }
    const parsedMinWithdraw = parseFloat(minWithdrawal);
    if (isNaN(parsedMinWithdraw) || parsedMinWithdraw <= 0) {
      showAlert('Validation Error', 'Minimum Withdrawal must be a positive number.');
      return;
    }
    const parsedMinDeposit = parseFloat(minDeposit);
    if (isNaN(parsedMinDeposit) || parsedMinDeposit <= 0) {
      showAlert('Validation Error', 'Minimum Deposit must be a positive number.');
      return;
    }
    if (manualApproval) {
      const parsedThreshold = parseFloat(autoPayoutThreshold);
      if (isNaN(parsedThreshold) || parsedThreshold <= 0) {
        showAlert('Validation Error', 'Auto-Payout Threshold must be a positive number.');
        return;
      }
      const parsedMaxWithdrawAmount = parseFloat(maxWithdrawAmount);
      if (isNaN(parsedMaxWithdrawAmount) || parsedMaxWithdrawAmount <= 0) {
        showAlert('Validation Error', 'Maximum Withdrawal Hard Limit must be a positive number.');
        return;
      }
      const parsedMaxWithdrawCount = parseInt(maxWithdrawCount, 10);
      if (isNaN(parsedMaxWithdrawCount) || parsedMaxWithdrawCount <= 0) {
        showAlert('Validation Error', 'Daily Transaction Count Limit must be a positive integer.');
        return;
      }
    }

    try {
      setSaving(true);
      const updates = { 
        [SETTING_KEYS.WELCOME_BONUS_ACTIVE]: bonusActive, 
        [SETTING_KEYS.WELCOME_BONUS_AMOUNT]: String(bonusAmount),
        [SETTING_KEYS.SYSTEM_EMERGENCY_LOCKOUT]: emergencyLock,
        [SETTING_KEYS.MOBILE_APP_LOCKOUT]: mobileAppLock,
        [SETTING_KEYS.ROOMS_LOCKED]: roomsLocked,
        [SETTING_KEYS.MIN_WITHDRAW_AMOUNT]: String(minWithdrawal),
        [SETTING_KEYS.MIN_DEPOSIT_AMOUNT]: String(minDeposit),
        [SETTING_KEYS.SHOW_ONLINE_COUNT]: showOnlineCount,
        [SETTING_KEYS.IS_MANUAL_APPROVAL_ENABLED]: manualApproval,
        [SETTING_KEYS.AUTO_PAYOUT_THRESHOLD]: String(autoPayoutThreshold),
        [SETTING_KEYS.MAX_DAILY_WITHDRAW_AMOUNT]: String(maxWithdrawAmount),
        [SETTING_KEYS.MAX_DAILY_WITHDRAW_COUNT]: String(maxWithdrawCount),
        [SETTING_KEYS.REFERRAL_ENABLED]: referralEnabled,
        [SETTING_KEYS.REFERRAL_BONUS_AMOUNT]: String(referralBonusAmount)
      };
      const res = await fetch(`${API_URL}/admin/settings`, {
        method: 'PATCH',
        headers: { 
          'Content-Type': 'application/json', 
          Authorization: `Bearer ${token}`,
          'x-platform': 'web'
        },
        body: JSON.stringify(updates)
      });
      if (res.ok) {
        fetchConfig(); // Reload to populate audit table
        showAlert('Configuration Saved', 'The system settings have been successfully updated across all nodes.');
      } else {
        const d = await res.json();
        showAlert('Error', d.error || 'Failed to update configuration.');
      }
    } catch (e) {
      showAlert('Error', 'Network request failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!editDisplayName.trim() || !editUsername.trim()) {
      showAlert('Validation', 'Display name and username are required.');
      return;
    }
    try {
      setProfileSaving(true);
      const res = await fetch(`${API_URL}/user/profile`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'x-platform': 'web',
        },
        body: JSON.stringify({ display_name: editDisplayName.trim(), username: editUsername.trim() }),
      });
      const data = await res.json();
      if (res.ok) {
        setEditingProfile(false);
        showAlert('Profile Updated', 'Your profile has been updated successfully.');
      } else {
        showAlert('Error', data.error || 'Failed to update profile.');
      }
    } catch (e) {
      showAlert('Error', 'Network request failed.');
    } finally {
      setProfileSaving(false);
    }
  };

  if (loading) return <View style={{flex:1, justifyContent:'center', alignItems:'center'}}><ActivityIndicator size="large" color={C.primary}/></View>;

  return (
    <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ padding: isMobile ? 14 : 24 }}>
      <View style={[styles.pageHeader, isMobile && { flexDirection: 'column', alignItems: 'flex-start', gap: 16, marginTop: 4, marginBottom: 20 }]}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[styles.pageTitle, isMobile && { fontSize: 24 }]}>{(t as any)('System Configuration')}</Text>
          <Text style={styles.pageSub}>{(t as any)('Manage security thresholds, financial limits, and administrator account settings.')}</Text>
        </View>
        <TouchableOpacity style={[styles.saveBtn, saving && { opacity: 0.7 }, isMobile && { width: '100%' as any, justifyContent: 'center' }]} onPress={handleSave} disabled={saving}>
          {saving ? <ActivityIndicator size="small" color="#fff" /> : <Ionicons name="save-outline" size={16} color="#fff" />}
          <Text style={styles.saveTxt}>{(t as any)('Save Settings')}</Text>
        </TouchableOpacity>
      </View>

      <View style={{ marginBottom: isMobile ? 20 : 32 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
           {['Security Protocols', 'Financial Operations', 'Admin Profile'].map(tab => (
              <TouchableOpacity 
                 key={tab} 
                 onPress={() => setActiveTab(tab)}
                 style={{ 
                    paddingHorizontal: isMobile ? 14 : 18, paddingVertical: 10, minHeight: 42, justifyContent: 'center', borderRadius: 12, 
                    backgroundColor: activeTab === tab ? C.primary : C.surfaceContainerLow, 
                    borderWidth: 1, borderColor: activeTab === tab ? C.primary : C.border 
                 }}
              >
                 <Text style={{ color: activeTab === tab ? '#FFFFFF' : C.onSurfaceVariant, fontSize: isMobile ? 12 : 13, fontWeight: '800' }}>{t(tab as any) || tab}</Text>
              </TouchableOpacity>
           ))}
        </View>
      </View>

      <View style={[styles.settingsGrid, isMobile && { flexDirection: 'column' }]}>
        
        {/* Promotional Campaigns Tab */}
        {activeTab === 'Promotional Campaigns' && (
          <>
            {/* New Giveaway Manager */}
        <View style={[styles.card, glass, { borderColor: 'rgba(0, 218, 243, 0.3)', borderTopWidth: 4, borderTopColor: C.primary }]}>
          <View style={[styles.cardHeader, { borderBottomColor: 'rgba(166,140,255,0.2)' }]}>
            <View style={styles.cardHeaderIcon}>
              <Ionicons name="rocket" size={20} color={C.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.cardTitle, { color: C.primary }]}>{(t as any)('Promotional Giveaways')}</Text>
              <Text style={styles.cardSubTitle}>Advanced Acquisition & Retention Engine</Text>
            </View>
            <TouchableOpacity style={styles.addGiveawayBtn} onPress={() => setShowCreateGiveaway(true)}>
              <Ionicons name="add" size={18} color="#ffffff" />
              <Text style={styles.addGiveawayTxt}>New Promotion</Text>
            </TouchableOpacity>
          </View>

          {giveaways.length === 0 ? (
            <View style={{ padding: 40, alignItems: 'center' }}>
              <Ionicons name="gift-outline" size={48} color={C.onSurfaceVariant} style={{ opacity: 0.4 }} />
              <Text style={{ color: C.onSurfaceVariant, marginTop: 12 }}>No active promotions found.</Text>
            </View>
          ) : (
            <View style={{ gap: 16 }}>
              {giveaways.map((g, i) => (
                <View key={i} style={styles.giveawayItem}>
                   <View style={styles.giveawayInfo}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <Text style={styles.giveawayTitle}>{g.title}</Text>
                        <View style={[styles.giveawayBadge, { backgroundColor: g.status === 'ACTIVE' ? 'rgba(0,218,243,0.1)' : 'rgba(253,111,133,0.1)' }]}>
                           <Text style={[styles.giveawayBadgeTxt, { color: g.status === 'ACTIVE' ? C.secondary : C.error }]}>{g.status}</Text>
                        </View>
                      </View>
                      <Text style={styles.giveawayMeta}>{g.type} • {g.amount} ETB • {g.claim_count} claims</Text>
                   </View>
                   <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TouchableOpacity style={styles.giveawayActionBtn} onPress={() => openClaims(g)}>
                         <Ionicons name="stats-chart" size={14} color={C.onSurfaceVariant} />
                      </TouchableOpacity>
                      <TouchableOpacity 
                        style={[styles.giveawayActionBtn, { borderColor: 'rgba(253,111,133,0.2)' }]} 
                        onPress={() => handleDeleteGiveaway(g.id)}
                      >
                         <Ionicons name="trash-outline" size={14} color={C.error} />
                      </TouchableOpacity>
                   </View>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Acquisition Campaigns (Migrated UI) */}
        <View style={[styles.card, glass, { borderColor: 'rgba(0,218,243,0.3)', borderTopWidth: 4, borderTopColor: C.secondary }]}>
          <View style={[styles.cardHeader, { borderBottomColor: 'rgba(0,218,243,0.2)' }]}>
            <View style={styles.cardHeaderIcon}>
              <Ionicons name="gift" size={20} color={C.secondary} />
            </View>
            <View>
              <Text style={[styles.cardTitle, { color: C.secondary }]}>{(t as any)('Global Legacy Toggles')}</Text>
              <Text style={styles.cardSubTitle}>Quick master switches for simple incentives</Text>
            </View>
          </View>

          <View style={styles.settingRow}>
            <View style={{ flex: 1, minWidth: 0, paddingRight: 14 }}>
              <Text style={styles.settingName}>{(t as any)('Legacy Welcome Bonus')}</Text>
              <Text style={styles.settingDesc}>{(t as any)('Traditional 1-click toggle for platform-wide registration bonus.')}</Text>
            </View>
            <View style={{ flexShrink: 0 }}>
              <Switch
                value={bonusActive}
                accessibilityLabel="Legacy Welcome Bonus"
                onValueChange={handleToggleBonus}
                thumbColor={bonusActive ? C.secondary : '#ffffff'}
                trackColor={{ false: isDark ? 'rgba(255,255,255,0.14)' : '#CBD5E1', true: 'rgba(0,218,243,0.3)' }}
              />
            </View>
          </View>

          {bonusActive && (
            <View style={[styles.actionRow, isMobile && { flexDirection: 'column', alignItems: 'flex-start', gap: 12 }, { borderTopWidth: 1, borderTopColor: C.border, paddingTop: 20 }]}>
              <View style={isMobile ? { width: '100%' as any } : { flex: 1, minWidth: 0, paddingRight: 20 }}>
                <Text style={styles.settingName}>Welcome Bonus Amount</Text>
                <Text style={styles.settingDesc}>Welcome bonus amount in ETB credited to new users upon registration.</Text>
              </View>
              <View style={[styles.inputWrap, isMobile && { width: '100%' as any }]}>
                <Text style={styles.currencyPrefix}>ETB</Text>
                <TextInput
                  style={styles.inputField}
                  value={bonusAmount}
                  onChangeText={setBonusAmount}
                  keyboardType="numeric"
                  returnKeyType="done"
                />
              </View>
            </View>
          )}
        </View>

        {/* Referral System Card */}
        <View style={[styles.card, glass, { borderColor: C.success + '4d', borderTopWidth: 4, borderTopColor: C.success }]}>
          <View style={[styles.cardHeader, { borderBottomColor: 'rgba(16,185,129,0.2)' }]}>
            <View style={styles.cardHeaderIcon}>
              <Ionicons name="share-social" size={20} color={C.success} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.cardTitle, { color: C.success }]}>Referral System</Text>
              <Text style={styles.cardSubTitle}>Share & Earn — User Acquisition Engine</Text>
            </View>
          </View>

          <View style={[styles.settingRow, isMobile && { flexDirection: 'column', alignItems: 'flex-start', gap: 12 }]}>
            <View style={isMobile ? { width: '100%' as any } : { flex: 1, minWidth: 0, paddingRight: 20 }}>
              <Text style={styles.settingName}>Enable Referral System</Text>
              <Text style={styles.settingDesc}>When enabled, users can share a referral link. New users who register via the link earn the referrer a non-withdrawable bonus.</Text>
            </View>
            <View style={[{flexDirection: 'row', alignItems: 'center', gap: 12}, isMobile && { width: '100%', justifyContent: 'space-between' }]}>
              <TouchableOpacity onPress={() => setReferralModalVisible(true)} style={[styles.btnSecondary, { paddingHorizontal: 12, paddingVertical: 8 }]}>
                <Ionicons name="stats-chart" size={14} color={C.success} />
                <Text style={[styles.btnSecondaryText, { color: C.success }]}>Detailed Metrics</Text>
              </TouchableOpacity>

              <Switch
                value={referralEnabled}
                accessibilityLabel="Enable Referral System"
                onValueChange={setReferralEnabled}
                thumbColor={referralEnabled ? C.success : '#ffffff'}
                trackColor={{ false: isDark ? 'rgba(255,255,255,0.14)' : '#CBD5E1', true: 'rgba(16,185,129,0.3)' }}
              />
            </View>
          </View>

          {referralEnabled && (
            <View style={[styles.actionRow, isMobile && { flexDirection: 'column', alignItems: 'flex-start', gap: 12 }, { borderTopWidth: 1, borderTopColor: C.border, paddingTop: 20 }]}>
              <View style={isMobile ? { width: '100%' as any } : { flex: 1, minWidth: 0, paddingRight: 20 }}>
                <Text style={styles.settingName}>Referral Bonus Amount</Text>
                <Text style={styles.settingDesc}>Non-withdrawable bonus credited to the referrer per new user sign-up.</Text>
              </View>
              <View style={[styles.inputWrap, isMobile && { width: '100%' as any }]}>
                <Text style={styles.currencyPrefix}>ETB</Text>
                <TextInput
                  style={styles.inputField}
                  value={referralBonusAmount}
                  onChangeText={setReferralBonusAmount}
                  keyboardType="numeric"
                  returnKeyType="done"
                />
              </View>
            </View>
          )}
        </View>

          </>
        )}

        {/* Security Protocols Tab */}
        {activeTab === 'Security Protocols' && (
          <>
            {/* Security Protocols */}
        <View style={[styles.card, glass, isMobile && { minWidth: 0, width: '100%' as any, padding: 16 }, { 
          borderColor: 'rgba(253,111,133,0.3)', borderTopWidth: 4, borderTopColor: C.error,
          opacity: isSuperAdmin ? 1 : 0.4 
        }]}>
          <View style={[styles.cardHeader, { borderBottomColor: 'rgba(253,111,133,0.2)', flexWrap: 'wrap', gap: 12 }]}>
            <View style={[styles.cardHeaderIcon, { borderColor: 'rgba(253,111,133,0.2)' }]}>
              <Ionicons name="shield-half" size={20} color={C.error} />
            </View>
            <View style={{ flex: 1, minWidth: 150 }}>
              <Text style={[styles.cardTitle, { color: C.error }]}>{(t as any)('Security Protocols')}</Text>
              <Text style={styles.cardSubTitle}>Immediate system response controls</Text>
            </View>
            {!isSuperAdmin && (
              <View style={{ marginLeft: 'auto', backgroundColor: 'rgba(253,111,133,0.1)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 4 }}>
                 <Text style={{ color: C.error, fontSize: 10, fontWeight: '900' }}>SUPER ADMIN ONLY</Text>
              </View>
            )}
          </View>

          <View style={styles.settingRow}>
            <View style={{ flex: 1, minWidth: 0, paddingRight: 14 }}>
              <Text style={styles.settingName}>{(t as any)('System Emergency Lockout')}</Text>
              <Text style={styles.settingDesc}>{(t as any)('Instantly suspend all games, deposits, and withdrawals. Only admin functions will remain accessible.')}</Text>
            </View>
            <View style={{ flexShrink: 0 }}>
              <Switch
                value={emergencyLock}
                accessibilityLabel="System Emergency Lockout"
                onValueChange={isSuperAdmin ? setEmergencyLock : () => {}}
                disabled={!isSuperAdmin}
                thumbColor={emergencyLock ? C.error : '#ffffff'}
                trackColor={{ false: isDark ? 'rgba(255,255,255,0.14)' : '#CBD5E1', true: 'rgba(253,111,133,0.3)' }}
              />
            </View>
          </View>

          <View style={[styles.settingRow, { borderBottomWidth: 0 }]}>
            <View style={{ flex: 1, minWidth: 0, paddingRight: 14 }}>
              <Text style={styles.settingName}>{(t as any)('Mobile App Access')}</Text>
              <Text style={styles.settingDesc}>{(t as any)('If enabled, mobile app traffic will be blocked globally. Users will be instructed to use the website version.')}</Text>
            </View>
            <View style={{ flexShrink: 0 }}>
              <Switch
                value={mobileAppLock}
                accessibilityLabel="Mobile App Access"
                onValueChange={isSuperAdmin ? setMobileAppLock : () => {}}
                disabled={!isSuperAdmin}
                thumbColor={mobileAppLock ? C.error : '#ffffff'}
                trackColor={{ false: isDark ? 'rgba(255,255,255,0.14)' : '#CBD5E1', true: 'rgba(253,111,133,0.3)' }}
              />
            </View>
          </View>
        </View>

          {/* Game Rooms Lock Card */}
          <View style={[styles.card, glass, isMobile && { minWidth: 0, width: '100%' as any, padding: 16 }, {
            borderColor: 'rgba(253,111,133,0.3)', borderTopWidth: 4, borderTopColor: C.error,
            opacity: isSuperAdmin ? 1 : 0.4
          }]}>
            <View style={[styles.cardHeader, { borderBottomColor: 'rgba(253,111,133,0.2)', flexWrap: 'wrap', gap: 12 }]}>
              <View style={[styles.cardHeaderIcon, { borderColor: 'rgba(253,111,133,0.2)' }]}>
                <Ionicons name="lock-closed" size={20} color={C.error} />
              </View>
              <View style={{ flex: 1, minWidth: 150 }}>
                <Text style={[styles.cardTitle, { color: C.error }]}>{'Game Rooms Lock'}</Text>
                <Text style={styles.cardSubTitle}>Globally disable all game rooms (R1, R2, R3)</Text>
              </View>
              {!isSuperAdmin && (
                <View style={{ marginLeft: 'auto', backgroundColor: 'rgba(253,111,133,0.1)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 4 }}>
                  <Text style={{ color: C.error, fontSize: 10, fontWeight: '900' }}>SUPER ADMIN ONLY</Text>
                </View>
              )}
            </View>

            <View style={[styles.settingRow, { borderBottomWidth: 0 }]}>
              <View style={{ flex: 1, minWidth: 0, paddingRight: 14 }}>
                <Text style={styles.settingName}>{'Game Rooms Lock'}</Text>
                <Text style={styles.settingDesc}>{'When ON, all game rooms (R1, R2, R3) are globally disabled. No new games can be started or joined by any user. Existing ongoing games are not affected.'}</Text>
              </View>
              <View style={{ flexShrink: 0 }}>
                <Switch
                  value={roomsLocked}
                  accessibilityLabel="Game Rooms Lock"
                  onValueChange={isSuperAdmin ? setRoomsLocked : () => {}}
                  disabled={!isSuperAdmin}
                  thumbColor={roomsLocked ? C.error : '#ffffff'}
                  trackColor={{ false: isDark ? 'rgba(255,255,255,0.14)' : '#CBD5E1', true: 'rgba(253,111,133,0.3)' }}
                />
              </View>
            </View>

            {roomsLocked && (
              <View style={{ marginTop: 12, backgroundColor: 'rgba(253,111,133,0.07)', padding: 14, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(253,111,133,0.2)' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <Ionicons name="warning" color={C.error} size={14} />
                  <Text style={{ color: C.error, fontWeight: '700', fontSize: 13 }}>Rooms are currently LOCKED</Text>
                </View>
                <Text style={{ color: C.onSurfaceVariant, fontSize: 12, lineHeight: 18 }}>
                  All users will see a lock message when trying to enter any game room. Toggle OFF and save to restore access.
                </Text>
              </View>
            )}
          </View>

          <View style={[styles.settingRow, { width: '100%' as any, borderTopWidth: 1, borderTopColor: C.border, borderBottomWidth: 0, paddingTop: 20 }]}>
            <View style={{ flex: 1, minWidth: 0, paddingRight: 14 }}>
              <Text style={styles.settingName}>{(t as any)('Organic Growth Metrics')}</Text>
              <Text style={styles.settingDesc}>{(t as any)('If enabled, users will see the actual number of players currently active on the platform. If disabled, a simulated "fake" high-activity count is shown.')}</Text>
            </View>
            <View style={{ flexShrink: 0 }}>
              <Switch
                value={showOnlineCount}
                accessibilityLabel="Organic Growth Metrics"
                onValueChange={setShowOnlineCount}
                thumbColor={showOnlineCount ? C.primary : '#ffffff'}
                trackColor={{ false: isDark ? 'rgba(255,255,255,0.14)' : '#CBD5E1', true: 'rgba(255,23,68,0.3)' }}
              />
            </View>
          </View>

          </>
        )}

        {/* Financial Operations Tab */}
        {activeTab === 'Financial Operations' && (
          <>
            {/* Financial Operations */}
        <View style={[styles.card, glass, isMobile && { minWidth: 0, width: '100%' as any, padding: 16 }, { borderColor: 'rgba(0, 218, 243, 0.3)', borderTopWidth: 4, borderTopColor: C.primary }]}>
          <View style={[styles.cardHeader, { borderBottomColor: 'rgba(166,140,255,0.2)', flexWrap: 'wrap', gap: 12 }]}>
            <View style={[styles.cardHeaderIcon, { borderColor: C.border }]}>
              <Ionicons name="cash-outline" size={20} color={C.primary} />
            </View>
            <View style={{ flex: 1, minWidth: 150 }}>
              <Text style={[styles.cardTitle, { color: C.primary }]}>{(t as any)('Financial Operations')}</Text>
              <Text style={styles.cardSubTitle}>Manage processing limits and house cuts</Text>
            </View>
          </View>

          <View style={[styles.actionRow, isMobile && { flexDirection: 'column', alignItems: 'flex-start', gap: 12 }]}>
            <View style={isMobile ? { width: '100%' as any } : { flex: 1, minWidth: 0, paddingRight: 20 }}>
              <Text style={styles.settingName}>{(t as any)('Minimum Withdrawal')}</Text>
              <Text style={styles.settingDesc}>{(t as any)('The lowest amount users can transfer to their bank.')}</Text>
            </View>
            <View style={[styles.inputWrap, isMobile && { width: '100%' as any }]}>
              <Text style={styles.currencyPrefix}>ETB</Text>
              <TextInput
                style={styles.inputField}
                value={minWithdrawal}
                onChangeText={setMinWithdrawal}
                keyboardType="numeric"
                returnKeyType="done"
              />
            </View>
          </View>

          <View style={[styles.actionRow, isMobile && { flexDirection: 'column', alignItems: 'flex-start', gap: 12 }, { borderTopWidth: 1, borderTopColor: C.border, paddingTop: 20 }]}>
            <View style={isMobile ? { width: '100%' as any } : { flex: 1, minWidth: 0, paddingRight: 20 }}>
              <Text style={styles.settingName}>{(t as any)('Minimum Deposit')}</Text>
              <Text style={styles.settingDesc}>{(t as any)('The lowest top-up amount available via Chapa.')}</Text>
            </View>
            <View style={[styles.inputWrap, isMobile && { width: '100%' as any }]}>
              <Text style={styles.currencyPrefix}>ETB</Text>
              <TextInput
                style={styles.inputField}
                value={minDeposit}
                onChangeText={setMinDeposit}
                keyboardType="numeric"
                returnKeyType="done"
              />
            </View>
          </View>
        </View>

        {/* Master Security Switch */}
        <View style={[styles.card, glass, isMobile && { minWidth: 0, width: '100%' as any, padding: 16 }, { 
          borderColor: 'rgba(255,87,87,0.3)', borderTopWidth: 4, borderTopColor: C.error,
          opacity: isSuperAdmin ? 1 : 0.6 
        }]}>
          <View style={[styles.cardHeader, { borderBottomColor: 'rgba(255,87,87,0.1)', flexWrap: 'wrap', gap: 12 }]}>
            <View style={[styles.cardHeaderIcon, { borderColor: 'rgba(255,87,87,0.2)' }]}>
              <Ionicons name="shield-checkmark" size={16} color={C.error} />
            </View>
            <View style={{ flex: 1, minWidth: 150 }}>
              <Text style={[styles.cardTitle, { color: C.error }]}>{(t as any)('Master Security Switch')}</Text>
              <Text style={styles.cardSubTitle}>Anti-Money Laundering (AML) Rules</Text>
            </View>
            {!isSuperAdmin && (
              <View style={{ marginLeft: 'auto', backgroundColor: 'rgba(253,111,133,0.1)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 4 }}>
                 <Text style={{ color: C.error, fontSize: 10, fontWeight: '900' }}>SUPER ADMIN ONLY</Text>
              </View>
            )}
          </View>

          <View style={styles.settingRow}>
            <View style={{ flex: 1, minWidth: 0, paddingRight: 14 }}>
              <Text style={styles.settingName}>{(t as any)('Manual Approval Mode')}</Text>
              <Text style={styles.settingDesc}>{(t as any)('If ON, high-risk withdrawals will bypass auto-payout and drop into the PENDING tab requiring your manual approval.')}</Text>
            </View>
            <View style={{ flexShrink: 0 }}>
              <Switch
                value={manualApproval}
                accessibilityLabel="Manual Approval Mode"
                onValueChange={isSuperAdmin ? setManualApproval : () => {}}
                disabled={!isSuperAdmin}
                thumbColor={manualApproval ? C.error : '#ffffff'}
                trackColor={{ false: isDark ? 'rgba(255,255,255,0.14)' : '#CBD5E1', true: 'rgba(255,87,87,0.3)' }}
              />
            </View>
          </View>
          
          {manualApproval && (
            <>
              <View style={[styles.actionRow, isMobile && { flexDirection: 'column', alignItems: 'flex-start', gap: 12 }, { borderTopWidth: 1, borderTopColor: C.border, paddingTop: 20 }]}>
                <View style={isMobile ? { width: '100%' as any } : { flex: 1, minWidth: 0, paddingRight: 20 }}>
                  <Text style={styles.settingName}>{(t as any)('Auto-Payout Threshold (Master Approval)')}</Text>
                  <Text style={styles.settingDesc}>{(t as any)('Withdrawals above this amount instantly drop into PENDING for manual review.')}</Text>
                </View>
                <View style={[styles.inputWrap, isMobile && { width: '100%' as any }]}>
                  <Text style={styles.currencyPrefix}>ETB</Text>
                  <TextInput
                    style={styles.inputField}
                    value={autoPayoutThreshold}
                    onChangeText={isSuperAdmin ? setAutoPayoutThreshold : undefined}
                    keyboardType="numeric"
                    returnKeyType="done"
                    editable={isSuperAdmin}
                  />
                </View>
              </View>

              <View style={[styles.actionRow, isMobile && { flexDirection: 'column', alignItems: 'flex-start', gap: 12 }, { borderTopWidth: 1, borderTopColor: C.border, paddingTop: 20 }]}>
                <View style={isMobile ? { width: '100%' as any } : { flex: 1, minWidth: 0, paddingRight: 20 }}>
                  <Text style={styles.settingName}>{(t as any)('Maximum Withdrawal Hard Limit')}</Text>
                  <Text style={styles.settingDesc}>{(t as any)('The absolute maximum cap a user can hit per 24 hours.')}</Text>
                </View>
                <View style={[styles.inputWrap, isMobile && { width: '100%' as any }]}>
                  <Text style={styles.currencyPrefix}>ETB</Text>
                  <TextInput
                    style={styles.inputField}
                    value={maxWithdrawAmount}
                    onChangeText={isSuperAdmin ? setMaxWithdrawAmount : undefined}
                    keyboardType="numeric"
                    returnKeyType="done"
                    editable={isSuperAdmin}
                  />
                </View>
              </View>

              <View style={[styles.actionRow, isMobile && { flexDirection: 'column', alignItems: 'flex-start', gap: 12 }, { borderTopWidth: 1, borderTopColor: C.border, paddingTop: 20 }]}>
                <View style={isMobile ? { width: '100%' as any } : { flex: 1, minWidth: 0, paddingRight: 20 }}>
                  <Text style={styles.settingName}>{(t as any)('Daily Transaction Count Limit')}</Text>
                  <Text style={styles.settingDesc}>{(t as any)('Max automated withdrawals per user per day.')}</Text>
                </View>
                <View style={[styles.inputWrap, isMobile && { width: '100%' as any }]}>
                  <Text style={styles.currencyPrefix}>Tx</Text>
                  <TextInput
                    style={styles.inputField}
                    value={maxWithdrawCount}
                    onChangeText={isSuperAdmin ? setMaxWithdrawCount : undefined}
                    keyboardType="numeric"
                    returnKeyType="done"
                    editable={isSuperAdmin}
                  />
                </View>
              </View>

              <View style={{ marginTop: 16, backgroundColor: 'rgba(255,87,87,0.05)', padding: 16, borderRadius: 12 }}>
                 <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                   <Ionicons name="information-circle" color={C.error} size={16} />
                   <Text style={{ color: C.error, fontWeight: '600' }}>Active Static Rules</Text>
                 </View>
                 <Text style={{ color: C.onSurfaceVariant, fontSize: 13, lineHeight: 20 }}>
                   • 100% Wagering Requirement enforced.{'\n'}
                   • Withdrawal numbers MUST match registered account phone number.{'\n'}
                   • 1-Hour cooldown between withdrawal capabilities.
                 </Text>
              </View>
            </>
          )}
        </View>

          </>
        )}

        {/* Admin Profile Tab */}
        {activeTab === 'Admin Profile' && (
          <View style={[styles.card, glass, { padding: 0, overflow: 'hidden', minWidth: isMobile ? 0 : 320, width: isMobile ? '100%' as any : undefined, maxWidth: isMobile ? '100%' : 480 }]}>
            <LinearGradient colors={[C.surfaceContainerHigh, C.surfaceContainer]} style={[styles.passportHeader, isMobile && { padding: 18 }]}>
              <View style={styles.passportTop}>
                <Text style={[styles.passportBrand, { color: C.onSurface }]}>Admin Profile</Text>
                <TouchableOpacity
                  onPress={() => setEditingProfile(!editingProfile)}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel={editingProfile ? 'Cancel editing profile' : 'Edit profile'}
                  style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Ionicons name={editingProfile ? 'close' : 'create-outline'} size={20} color={C.onSurfaceVariant} />
                </TouchableOpacity>
              </View>

              {editingProfile ? (
                <View style={{ padding: isMobile ? 8 : 24, gap: 16 }}>
                  <View>
                    <Text style={[styles.formLabel, { color: C.onSurfaceVariant }]}>Display Name</Text>
                    <TextInput
                      style={[styles.formInput, { backgroundColor: C.surfaceContainerHighest, borderColor: C.border, color: C.onSurface }]}
                      value={editDisplayName}
                      onChangeText={setEditDisplayName}
                      placeholder="Enter display name"
                      placeholderTextColor={C.onSurfaceVariant}
                    />
                  </View>
                  <View>
                    <Text style={[styles.formLabel, { color: C.onSurfaceVariant }]}>Username</Text>
                    <TextInput
                      style={[styles.formInput, { backgroundColor: C.surfaceContainerHighest, borderColor: C.border, color: C.onSurface }]}
                      value={editUsername}
                      onChangeText={setEditUsername}
                      placeholder="Enter username"
                      placeholderTextColor={C.onSurfaceVariant}
                      autoCapitalize="none"
                    />
                  </View>
                  <View style={{ flexDirection: 'row', gap: 12, marginTop: 8 }}>
                    <TouchableOpacity
                      style={[styles.saveBtn, { flex: 1, justifyContent: 'center', opacity: profileSaving ? 0.7 : 1 }]}
                      onPress={handleSaveProfile}
                      disabled={profileSaving}
                    >
                      {profileSaving ? <ActivityIndicator size="small" color="#fff" /> : <Ionicons name="save-outline" size={16} color="#fff" />}
                      <Text style={styles.saveTxt}>Save Changes</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.saveBtn, { flex: 1, justifyContent: 'center', backgroundColor: C.surfaceContainerHighest, borderWidth: 1, borderColor: C.border }]}
                      onPress={() => setEditingProfile(false)}
                    >
                      <Text style={[styles.saveTxt, { color: C.onSurface }]}>Cancel</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <View style={[styles.passportBody, isMobile && { flexDirection: 'column', alignItems: 'flex-start', gap: 16 }]}>
                  <View style={styles.passportAvatarWrap}>
                    <Image source={require('../../../assets/images/icon.jpg')} style={styles.passportAvatar} />
                  </View>
                  <View style={styles.passportInfo}>
                    <View style={styles.passportField}>
                      <Text style={[styles.passportLabel, { color: C.onSurfaceVariant }]}>Display Name</Text>
                      <Text style={[styles.passportValue, { color: C.onSurface }]}>{user?.display_name || user?.username || '—'}</Text>
                    </View>
                    <View style={styles.passportField}>
                      <Text style={[styles.passportLabel, { color: C.onSurfaceVariant }]}>Username</Text>
                      <Text style={[styles.passportValue, { color: C.onSurface }]}>{user?.username || '—'}</Text>
                    </View>
                    <View style={styles.passportField}>
                      <Text style={[styles.passportLabel, { color: C.onSurfaceVariant }]}>Phone</Text>
                      <Text style={[styles.passportValue, { color: C.onSurface }]}>{user?.number || '—'}</Text>
                    </View>
                    <View style={styles.passportField}>
                      <Text style={[styles.passportLabel, { color: C.onSurfaceVariant }]}>Role</Text>
                      <Text style={[styles.passportValue, { color: C.primary }]}>{user?.role === 'superadmin' ? 'Super Admin' : 'Admin'}</Text>
                    </View>
                  </View>
                </View>
              )}
            </LinearGradient>

            {!editingProfile && (
              <View style={{ padding: 24, gap: 16, borderTopWidth: 1, borderTopColor: C.border }}>
                <TouchableOpacity style={styles.profileActionBtn} onPress={() => setShowSecurityInfo(true)}>
                  <Ionicons name="shield-checkmark" size={18} color={C.primary} />
                  <Text style={[styles.profileActionTxt, { color: C.onSurface }]}>Review Security Protocols</Text>
                  <Ionicons name="chevron-forward" size={16} color={C.onSurfaceVariant} style={{ marginLeft: 'auto' }} />
                </TouchableOpacity>
                <TouchableOpacity style={styles.profileActionBtn} onPress={() => switchLanguage()}>
                  <Ionicons name="globe" size={18} color={C.secondary} />
                  <Text style={[styles.profileActionTxt, { color: C.onSurface }]}>Language: {language === 'am' ? 'Amharic' : 'English'}</Text>
                  <Ionicons name="swap-horizontal" size={16} color={C.onSurfaceVariant} style={{ marginLeft: 'auto' }} />
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}

      </View>
      <View style={{ height: 40 }} />

      {/* Create Giveaway Modal */}
      <Modal visible={showCreateGiveaway} transparent animationType="slide" onRequestClose={() => setShowCreateGiveaway(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { maxWidth: 600 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>New Campaign</Text>
              <TouchableOpacity
                onPress={() => setShowCreateGiveaway(false)}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Close campaign modal"
                style={{ width: 38, height: 38, alignItems: 'center', justifyContent: 'center' }}
              >
                <Ionicons name="close" size={24} color={C.onSurfaceVariant} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ padding: isMobile ? 16 : 24 }}>
               <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Campaign Title</Text>
                  <TextInput 
                    style={styles.formInput} 
                    placeholder="e.g. Easter Giveaway" 
                    placeholderTextColor={C.onSurfaceVariant}
                    value={newGiveaway.title}
                    onChangeText={t => setNewGiveaway(p => ({...p, title: t}))}
                  />
               </View>
               <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Amount (ETB)</Text>
                  <TextInput 
                    style={styles.formInput} 
                    keyboardType="numeric"
                    value={newGiveaway.amount}
                    onChangeText={t => setNewGiveaway(p => ({...p, amount: t}))}
                  />
               </View>
               <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Target Type</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                     {['NEW_USER', 'PROMOCODE', 'DIRECT'].map(type => (
                       <TouchableOpacity 
                         key={type} 
                         style={[styles.typeBtn, newGiveaway.type === type && styles.typeBtnActive]}
                         onPress={() => setNewGiveaway(p => ({...p, type}))}
                       >
                          <Text style={[styles.typeBtnTxt, newGiveaway.type === type && { color: '#ffffff' }]}>{type}</Text>
                       </TouchableOpacity>
                     ))}
                  </View>
               </View>
               {newGiveaway.type === 'PROMOCODE' && (
                 <View style={styles.formGroup}>
                    <Text style={styles.formLabel}>Promo Code</Text>
                    <TextInput 
                      style={styles.formInput} 
                      placeholder="e.g. WELCOME100" 
                      placeholderTextColor={C.onSurfaceVariant}
                      value={newGiveaway.promo_code}
                      onChangeText={t => setNewGiveaway(p => ({...p, promo_code: t.toUpperCase()}))}
                    />
                 </View>
               )}
               <View style={{ flexDirection: 'row', gap: 16 }}>
                 <View style={[styles.formGroup, { flex: 1 }]}>
                    <Text style={styles.formLabel}>Start Date</Text>
                    <TextInput style={styles.formInput} value={newGiveaway.starts_at} onChangeText={t => setNewGiveaway(p => ({...p, starts_at: t}))} />
                 </View>
                 <View style={[styles.formGroup, { flex: 1 }]}>
                    <Text style={styles.formLabel}>End Date (Optional)</Text>
                    <TextInput style={styles.formInput} value={newGiveaway.ends_at} onChangeText={t => setNewGiveaway(p => ({...p, ends_at: t}))} />
                 </View>
               </View>
               <TouchableOpacity style={styles.submitBtn} onPress={handleCreateGiveaway}>
                  <Text style={styles.submitBtnTxt}>Initialize Campaign</Text>
               </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Giveaway Claims Modal */}
      {/* Giveaway Claims Modal — Refactored for massive traffic */}
      <Modal visible={!!showGiveawayClaims} transparent animationType="fade" onRequestClose={() => setShowGiveawayClaims(null)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { maxWidth: 900, height: '85%' }]}>
            <View style={[styles.modalHeader, { backgroundColor: C.surfaceContainerLow }]}>
              <View style={{ flex: 1, minWidth: 0, paddingRight: 8 }}>
                <Text style={styles.modalTitle}>Giveaway Analytics</Text>
                {giveawayMeta && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginTop: 4 }}>
                    <Text style={{ color: C.secondary, fontSize: 12, fontWeight: '800' }}>#{giveawayMeta.promo_code}</Text>
                    <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: C.onSurfaceVariant }} />
                    <Text style={{ color: C.onSurfaceVariant, fontSize: 12 }}>{giveawayMeta.title}</Text>
                  </View>
                )}
              </View>
              <TouchableOpacity
                onPress={() => setShowGiveawayClaims(null)}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Close giveaway analytics"
                style={{ width: 38, height: 38, alignItems: 'center', justifyContent: 'center' }}
              >
                <Ionicons name="close" size={24} color={C.onSurfaceVariant} />
              </TouchableOpacity>
            </View>

            <View style={{ flex: 1, backgroundColor: C.surface }}>
              {/* Meta Stats Row */}
              {giveawayMeta && (
                <View style={[{ flexDirection: 'row', padding: 24, gap: 24, borderBottomWidth: 1, borderBottomColor: C.border }, isMobile && { flexDirection: 'column', padding: 14, gap: 10 }]}>
                  <View style={{ flex: 1, backgroundColor: C.surfaceContainerLow, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: C.border }}>
                    <Text style={{ color: C.onSurfaceVariant, fontSize: 10, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 1 }}>Total Claims</Text>
                    <Text style={{ color: C.onSurface, fontSize: 24, fontWeight: '900', marginTop: 4 }}>{claimsTotal}</Text>
                  </View>
                  <View style={{ flex: 1, backgroundColor: C.surfaceContainerLow, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: C.border }}>
                    <Text style={{ color: C.secondary, fontSize: 10, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 1 }}>Total Disbursed</Text>
                    <Text style={{ color: C.onSurface, fontSize: 24, fontWeight: '900', marginTop: 4 }}>ETB {(claimsTotal * (giveawayMeta.amount || 0)).toLocaleString()}</Text>
                  </View>
                  <View style={{ flex: 1, backgroundColor: C.surfaceContainerLow, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: C.border }}>
                    <Text style={{ color: C.onSurfaceVariant, fontSize: 10, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 1 }}>Started At</Text>
                    <Text style={{ color: C.onSurface, fontSize: 16, fontWeight: '800', marginTop: 8 }}>{giveawayMeta.starts_at ? new Date(giveawayMeta.starts_at).toLocaleDateString() : 'N/A'}</Text>
                  </View>
                </View>
              )}

              <View style={{ flex: 1, padding: isMobile ? 14 : 24 }}>
                <View style={[styles.searchBox, { marginBottom: 20, width: '100%' }]}>
                  <Ionicons name="search" size={16} color={C.onSurfaceVariant} />
                  <TextInput 
                    style={styles.searchInput} 
                    placeholder="Filter current view..." 
                    placeholderTextColor={C.onSurfaceVariant}
                    value={claimsSearch}
                    onChangeText={setClaimsSearch}
                  />
                </View>

                {loadingClaims ? (
                  <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                    <ActivityIndicator color={C.primary} size="large" />
                    <Text style={{ color: C.onSurfaceVariant, marginTop: 12, fontWeight: '700' }}>Synchronizing Claim Matrix...</Text>
                  </View>
                ) : (
                  <View style={{ flex: 1 }}>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                      <View style={{ minWidth: 700 }}>
                        {/* Table Header */}
                        <View style={{ flexDirection: 'row', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.border, paddingHorizontal: 8 }}>
                          <Text style={{ flex: 2, color: C.onSurfaceVariant, fontSize: 10, fontWeight: '900', textTransform: 'uppercase' }}>User Identity</Text>
                          <Text style={{ flex: 1.5, color: C.onSurfaceVariant, fontSize: 10, fontWeight: '900', textTransform: 'uppercase' }}>Phone Number</Text>
                          <Text style={{ flex: 1, color: C.onSurfaceVariant, fontSize: 10, fontWeight: '900', textTransform: 'uppercase' }}>Amount</Text>
                          <Text style={{ flex: 1.5, color: C.onSurfaceVariant, fontSize: 10, fontWeight: '900', textTransform: 'uppercase' }}>Claimed At</Text>
                          <Text style={{ flex: 1, color: C.onSurfaceVariant, fontSize: 10, fontWeight: '900', textTransform: 'uppercase', textAlign: 'right' }}>Status</Text>
                        </View>

                        <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={true}>
                          {claimsList
                            .filter(c => (c.username||'').toLowerCase().includes(claimsSearch.toLowerCase()) || (c.number||'').includes(claimsSearch))
                            .map((c, i) => (
                              <View key={i} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: C.border, paddingHorizontal: 8 }}>
                                <Text style={{ flex: 2, color: C.onSurface, fontSize: 13, fontWeight: '700' }}>{c.username || 'Unknown'}</Text>
                                <Text style={{ flex: 1.5, color: C.onSurfaceVariant, fontSize: 13 }}>{c.number}</Text>
                                <Text style={{ flex: 1, color: C.secondary, fontSize: 13, fontWeight: '800' }}>{giveawayMeta?.amount || '0'} ETB</Text>
                                <Text style={{ flex: 1.5, color: C.onSurfaceVariant, fontSize: 12 }}>{new Date(c.claimed_at).toLocaleString()}</Text>
                                <View style={{ flex: 1, alignItems: 'flex-end' }}>
                                   <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: isDark ? 'rgba(52,211,153,0.1)' : 'rgba(22,158,108,0.12)', borderWidth: 1, borderColor: isDark ? 'rgba(52,211,153,0.2)' : 'rgba(22,158,108,0.3)' }}>
                                      <Text style={{ color: C.success, fontSize: 9, fontWeight: '900' }}>SUCCESS</Text>
                                   </View>
                                </View>
                              </View>
                            ))}
                          {claimsList.length === 0 && (
                            <Text style={{ color: C.onSurfaceVariant, textAlign: 'center', marginTop: 40, fontSize: 14 }}>No claim records manifests in this sector.</Text>
                          )}
                        </ScrollView>
                      </View>
                    </ScrollView>
                  </View>
                )}
              </View>

              {/* Pagination Controls */}
              <View style={{ padding: isMobile ? 14 : 20, borderTopWidth: 1, borderTopColor: C.border, flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between', alignItems: 'center', backgroundColor: C.surfaceContainerLow }}>
                <Text style={{ color: C.onSurfaceVariant, fontSize: 12 }}>Showing {claimsList.length} of {claimsTotal} claims</Text>
                <View style={{ flexDirection: 'row', gap: 12 }}>
                   <TouchableOpacity 
                     disabled={claimsPage === 0} 
                     onPress={() => setClaimsPage(p => p - 1)}
                     style={{ paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, opacity: claimsPage === 0 ? 0.3 : 1 }}
                   >
                     <Text style={{ color: C.onSurface, fontSize: 12, fontWeight: '700' }}>Previous</Text>
                   </TouchableOpacity>
                   <TouchableOpacity 
                     disabled={(claimsPage + 1) * claimsLimit >= claimsTotal} 
                     onPress={() => setClaimsPage(p => p + 1)}
                     style={{ paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10, backgroundColor: C.primary, opacity: (claimsPage + 1) * claimsLimit >= claimsTotal ? 0.3 : 1 }}
                   >
                     <Text style={{ color: '#ffffff', fontSize: 12, fontWeight: '700' }}>Next</Text>
                   </TouchableOpacity>
                </View>
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* Custom Confirmation Modal */}
      <Modal transparent visible={confirmModal.visible} animationType="fade" onRequestClose={() => setConfirmModal({ visible: false, action: false })}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'center', alignItems: 'center', padding: 20 }}>
          <View style={{ width: 340, maxWidth: '100%' as any, backgroundColor: C.surface, borderRadius: 16, padding: 24, borderWidth: 1, borderColor: C.border }}>
            <View style={{ alignItems: 'center', marginBottom: 16 }}>
              <Ionicons name="warning-outline" size={40} color={confirmModal.action ? C.primary : C.error} />
            </View>
            <Text style={{ color: C.onSurface, fontSize: 18, fontWeight: 'bold', textAlign: 'center', marginBottom: 8 }}>
              {confirmModal.action ? 'Enable Giveaway?' : 'Disable Giveaway?'}
            </Text>
            <Text style={{ color: C.onSurfaceVariant, fontSize: 13, textAlign: 'center', marginBottom: 24 }}>
              Are you sure you want to turn {confirmModal.action ? 'ON' : 'OFF'} the Welcome Bonus engine? This will immediately take effect.
            </Text>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <TouchableOpacity style={{ flex: 1, paddingVertical: 12, minHeight: 44, justifyContent: 'center', backgroundColor: C.surfaceContainerLowest, borderRadius: 8, alignItems: 'center', borderWidth: 1, borderColor: C.border }} onPress={() => setConfirmModal({ visible: false, action: false })}>
                <Text style={{ color: C.onSurface, fontWeight: 'bold' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={{ flex: 1, paddingVertical: 12, minHeight: 44, justifyContent: 'center', backgroundColor: confirmModal.action ? C.primary : C.error, borderRadius: 8, alignItems: 'center' }} onPress={confirmBonusToggle}>
                <Text style={{ color: '#ffffff', fontWeight: 'bold' }}>Confirm</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Security Protocols Documentation Modal */}
      <Modal transparent visible={showSecurityInfo} animationType="slide" onRequestClose={() => setShowSecurityInfo(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'center', alignItems: 'center', padding: 20 }}>
          <View style={{ width: '100%', maxWidth: 500, backgroundColor: C.surface, borderRadius: 16, padding: isMobile ? 20 : 32, borderWidth: 1, borderColor: C.border }}>
            <View style={{ alignItems: 'center', marginBottom: 24 }}>
              <Ionicons name="shield-checkmark" size={48} color={C.error} />
              <Text style={{ color: C.onSurface, fontSize: 22, fontWeight: 'bold', marginTop: 12, textAlign: 'center' }}>Security Protocols</Text>
            </View>
            <ScrollView style={{ maxHeight: 400 }} showsVerticalScrollIndicator={true}>
              <Text style={{ color: C.onSurfaceVariant, fontSize: 14, lineHeight: 22, marginBottom: 16 }}>
                <Text style={{ color: C.onSurface, fontWeight: 'bold' }}>1. System Emergency Lockout:</Text>{'\n'}
                When enabled, the entire platform goes into maintenance mode. All ongoing game sessions, user logins, and financial transactions (deposits/withdrawals) are immediately suspended. Only Super Administrators can bypass this screen. Use this during critical incidents or scheduled deep maintenance.
              </Text>
              <Text style={{ color: C.onSurfaceVariant, fontSize: 14, lineHeight: 22, marginBottom: 16 }}>
                <Text style={{ color: C.onSurface, fontWeight: 'bold' }}>2. Mobile App Traffic Control:</Text>{'\n'}
                Rejects all incoming API requests carrying the "x-platform: mobile" header. Users will see a prompt redirecting them to the Web App. This is used if the mobile bundle gets compromised or requires a forced update while the Web app remains functional.
              </Text>
              <Text style={{ color: C.onSurfaceVariant, fontSize: 14, lineHeight: 22, marginBottom: 16 }}>
                <Text style={{ color: C.onSurface, fontWeight: 'bold' }}>3. Data Cascading Rules:</Text>{'\n'}
                Users deleted from the Administration Matrix automatically trigger a database cascade. This permanently drops their Game Logs, Bonus Logs, Wallet ledgers, and Active Sessions. Actions are logged in the System Audit tracker but user recovery becomes impossible.
              </Text>
            </ScrollView>
            <TouchableOpacity 
              style={{ marginTop: 24, paddingVertical: 14, minHeight: 44, backgroundColor: C.primary, borderRadius: 8, alignItems: 'center', justifyContent: 'center' }} 
              onPress={() => setShowSecurityInfo(false)}
            >
              <Text style={{ color: '#ffffff', fontWeight: 'bold' }}>Acknowledge</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <ReferralDetailsModal 
        visible={referralModalVisible} 
        onClose={() => setReferralModalVisible(false)} 
        token={token || ""} 
      />

    </ScrollView>
  );
}

const getStyles = (C: any, isDark: boolean, isMobile: boolean) => {
  const bgSurface = isDark ? '#0c1424' : '#ffffff';
  const bgCard = isDark ? '#080e1b' : '#f8fafc';
  const borderColor = isDark ? 'rgba(255, 255, 255, 0.08)' : '#e2e8f0';
  const textPrimary = isDark ? '#ffffff' : '#0f172a';
  const textSecondary = isDark ? '#94a3b8' : '#64748b';

  return StyleSheet.create({
    pageHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 40, marginTop: 24 },
    pageTitle: { color: textPrimary, fontSize: 32, fontWeight: '900', letterSpacing: -0.5 },
    pageSub: { color: textSecondary, fontSize: 14, marginTop: 4, fontWeight: '600' },
    saveBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.primary, paddingHorizontal: 20, paddingVertical: 10, minHeight: 42, borderRadius: 8 },
    saveTxt: { color: '#ffffff', fontSize: 14, fontWeight: '700' },
    settingsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 24, maxWidth: 1200 },
    card: isMobile
      ? { width: '100%', borderRadius: 12, padding: 16, borderWidth: 1, borderColor, backgroundColor: bgSurface }
      : { flex: 1, minWidth: 320, borderRadius: 12, padding: 24, borderWidth: 1, borderColor, backgroundColor: bgSurface },
    cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 24, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: borderColor },
    cardHeaderIcon: { width: 36, height: 36, borderRadius: 8, backgroundColor: bgCard, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor },
    cardTitle: { color: textPrimary, fontSize: 18, fontWeight: '700', letterSpacing: 0.5 },
    cardSubTitle: { color: textSecondary, fontSize: 12, marginTop: 2, fontWeight: '500' },

    settingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 18, borderBottomWidth: 1, borderBottomColor: borderColor },
    settingName: { color: textPrimary, fontSize: 15, fontWeight: '700', marginBottom: 4 },
    settingDesc: { color: textSecondary, fontSize: 12, maxWidth: 450, lineHeight: 20 },

    actionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 18 },
    inputWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: bgCard, paddingHorizontal: 16, borderRadius: 8, borderWidth: 1, borderColor },
    currencyPrefix: { color: textSecondary, fontSize: 13, fontWeight: '700', marginRight: 8 },
    inputField: { flex: 1, minWidth: 90, height: 44, color: textPrimary, fontSize: 18, fontWeight: '700', ...Platform.select({ web: { outlineStyle: 'none' as any } }) },

    logContainer: { marginTop: 24, padding: 20, backgroundColor: bgCard, borderRadius: 10, borderWidth: 1, borderColor },
    logHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 },
    logHeaderTitle: { color: textSecondary, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1 },
    logEmpty: { color: textSecondary, fontSize: 13, textAlign: 'center', paddingVertical: 10 },
    logItem: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
    logIndicator: { width: 4, height: 16, borderRadius: 2 },
    logAction: { color: textPrimary, fontSize: 13, fontWeight: '700' },
    logDetails: { color: textSecondary, fontSize: 11, marginTop: 2 },
    logTime: { color: textSecondary, fontSize: 11, fontWeight: '600' },

    passportHeader: { padding: 32, position: 'relative' },
    passportPattern: { ...StyleSheet.absoluteFillObject, opacity: 0.03, backgroundColor: 'rgba(255,255,255,0.1)' },
    passportTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
    passportBrand: { color: textSecondary, fontSize: 9, fontWeight: '700', letterSpacing: 2 },
    passportChip: { width: 32, height: 24, borderRadius: 4, backgroundColor: 'rgba(255,215,0,0.15)', borderWidth: 1, borderColor: 'rgba(255,215,0,0.2)' },
    passportBody: { flexDirection: 'row', gap: 32, alignItems: 'center' },
    passportAvatarWrap: { position: 'relative' },
    passportAvatar: { width: 100, height: 100, borderRadius: 10, backgroundColor: bgCard, borderWidth: 1, borderColor },
    passportLiveBadge: { position: 'absolute', bottom: -8, left: 0, right: 0, backgroundColor: '#FF2D55', paddingVertical: 2, borderRadius: 4, alignItems: 'center' },
    passportLiveText: { color: '#ffffff', fontSize: 7, fontWeight: '700' },
    passportInfo: { flex: 1, gap: 16 },
    passportField: { gap: 2 },
    passportLabel: { color: textSecondary, fontSize: 8, fontWeight: '700', letterSpacing: 1 },
    passportValue: { color: textPrimary, fontSize: 15, fontWeight: '700', letterSpacing: 0.5 },
    passportFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 32, paddingTop: 16, borderTopWidth: 1, borderTopColor: borderColor },
    passportSerial: { color: textSecondary, fontSize: 10, fontWeight: '700', letterSpacing: 2 },
    profileActionBtn: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16, backgroundColor: bgCard, borderRadius: 8, borderWidth: 1, borderColor },
    profileActionTxt: { color: textPrimary, fontSize: 14, fontWeight: '700' },
    searchBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: bgCard, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor },
    searchInput: { flex: 1, color: textPrimary, fontSize: 13, height: 20 },

    addGiveawayBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.primary, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8 },
    addGiveawayTxt: { color: '#ffffff', fontSize: 12, fontWeight: '700' },

    giveawayItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: bgCard, padding: 16, borderRadius: 8, borderWidth: 1, borderColor },
    giveawayInfo: { flex: 1 },
    giveawayTitle: { color: textPrimary, fontSize: 15, fontWeight: '700' },
    giveawayMeta: { color: textSecondary, fontSize: 12, marginTop: 4 },
    giveawayBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
    giveawayBadgeTxt: { fontSize: 10, fontWeight: '700' },
    giveawayActionBtn: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: bgCard, borderWidth: 1, borderColor },

    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'center', alignItems: 'center', padding: 20 },
    modalContent: { width: '100%', backgroundColor: bgSurface, borderRadius: 12, borderWidth: 1, borderColor, overflow: 'hidden' },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: borderColor },
    modalTitle: { color: textPrimary, fontSize: 18, fontWeight: '700' },

    formGroup: { marginBottom: 20 },
    formLabel: { color: textSecondary, fontSize: 12, fontWeight: '600', marginBottom: 8 },
    formInput: { backgroundColor: bgCard, borderWidth: 1, borderColor, borderRadius: 8, height: 46, paddingHorizontal: 16, color: textPrimary, fontSize: 14 },

    typeBtn: { flex: 1, minWidth: 90, height: 40, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: bgCard, borderWidth: 1, borderColor },
    typeBtnActive: { backgroundColor: C.primary, borderColor: C.primary },
    typeBtnTxt: { color: textSecondary, fontSize: 11, fontWeight: '700' },

    submitBtn: { backgroundColor: C.primary, height: 48, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginTop: 20 },
    submitBtnTxt: { color: '#ffffff', fontSize: 15, fontWeight: '700' },

    claimRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: borderColor },
    claimUser: { color: textPrimary, fontSize: 14, fontWeight: '700' },
    claimPhone: { color: textSecondary, fontSize: 12 },
    claimTime: { color: textSecondary, fontSize: 11 },
    btnSecondary: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      borderWidth: 1,
      borderColor,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 12,
      backgroundColor: bgCard,
    },
    btnSecondaryText: {
      color: textPrimary,
      fontSize: 12,
      fontWeight: '700',
    },
  });
};
