import React from 'react';
import { useRouter } from 'expo-router';
import { colors } from '../theme/tokens';
import { useFeatures } from '../context/FeatureContext';
import { PlatformStatusScreen } from '../components/PlatformStatusScreen';

export default function MaintenanceScreen() {
  const router = useRouter();
  const { refreshFeatures } = useFeatures();

  const checkService = async () => {
    await refreshFeatures();
    router.replace('/');
  };

  return (
    <PlatformStatusScreen
      icon="construct-outline"
      title="XOET is under maintenance"
      description="We are making updates to the platform. Check again in a moment."
      actionLabel="Check service status"
      accentColor={colors.primary}
      onAction={() => { void checkService(); }}
    />
  );
}
