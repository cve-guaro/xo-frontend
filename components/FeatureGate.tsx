import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useFeatures } from '../context/FeatureContext';
import { useAuth } from '../context/authContext';
import { AnimatedXoetLogo } from './ui/AnimatedXoetLogo';
import { AdaptiveLoadingState } from './SkeletonLoading';
import { colors } from '../theme/tokens';
import { PlatformStatusScreen } from './PlatformStatusScreen';

export const FeatureGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isEmergencyLocked, lockdownWhitelist, loading } = useFeatures();
  const { user } = useAuth();

  // Allow bypass for superadmin and maintenance roles even if they are not explicitly in whitelist,
  // since the backend `Security.js` also allows them.
  const isMaintenanceAdmin = user?.role === 'superadmin' || user?.role === 'maintenance' || user?.role === 'maintenance_admin';

  // Check if user is in the whitelist by phone number or username
  const isWhitelisted = (() => {
    if (!user || !lockdownWhitelist.length) return false;
    const userNumber = (user as any)?.number ? String((user as any).number).replace(/\+/g, '') : '';
    const username = user?.username || '';
    return lockdownWhitelist.some(entry => {
      const clean = String(entry).replace(/\+/g, '');
      return (userNumber && clean === userNumber) || (username && clean === username);
    });
  })();

  if (loading) {
    return (
      <AdaptiveLoadingState label="Still preparing XOET">
        <View style={styles.loadingContainer}>
          <AnimatedXoetLogo maxWidth={240} />
          <Text style={styles.loadingText} accessibilityLiveRegion="polite">
            Preparing XOET…
          </Text>
        </View>
      </AdaptiveLoadingState>
    );
  }

  if (isEmergencyLocked && !isMaintenanceAdmin && !isWhitelisted) {
    return <EmergencyLockoutScreen />;
  }

  return <>{children}</>;
};

const EmergencyLockoutScreen = () => {
  const { refreshFeatures } = useFeatures();

  return (
    <PlatformStatusScreen
      icon="construct-outline"
      title="XOET is under maintenance"
      description="We are making updates to the platform. Check again in a moment."
      actionLabel="Check service status"
      accentColor={colors.primary}
      onAction={() => { void refreshFeatures(); }}
    />
  );
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    backgroundColor: '#04040a',
  },
  loadingText: {
    color: '#94a3b8',
    fontSize: 14,
    fontWeight: '500',
  },
});
