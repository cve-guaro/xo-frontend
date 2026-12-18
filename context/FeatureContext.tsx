import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';

import { API_URL } from '../config';

interface FeatureContextType {
  features: Record<string, any>;
  isEmergencyLocked: boolean;
  isMaintenanceMode: boolean;
  lockdownWhitelist: string[];
  refreshFeatures: () => Promise<void>;
  loading: boolean;
}

const FeatureContext = createContext<FeatureContextType>({
  features: {},
  isEmergencyLocked: false,
  isMaintenanceMode: false,
  lockdownWhitelist: [],
  refreshFeatures: async () => {},
  loading: true,
});

export const useFeatures = () => useContext(FeatureContext);

export const FeatureProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [features, setFeatures] = useState<Record<string, any>>({});
  const [isEmergencyLocked, setIsEmergencyLocked] = useState(false);
  const [isMaintenanceMode, setIsMaintenanceMode] = useState(false);
  const [lockdownWhitelist, setLockdownWhitelist] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const refreshFeatures = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/api/features`);
      if (res.ok) {
        const data = await res.json();
        const { system_emergency_lockout, maintenance_mode, lockdown_whitelist, ...rest } = data;
        setFeatures(rest);
        setIsEmergencyLocked(system_emergency_lockout === true || system_emergency_lockout === 'true');
        setIsMaintenanceMode(maintenance_mode === true || maintenance_mode === 'true');
        setLockdownWhitelist(Array.isArray(lockdown_whitelist) ? lockdown_whitelist : []);
      }
    } catch (e) {
      console.warn('[FeatureContext] Failed to fetch features', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshFeatures();
    // Poll every 2 minutes, skipping background tabs on web
    const interval = setInterval(() => {
      if (Platform.OS === 'web' && typeof document !== 'undefined' && document.hidden) return;
      refreshFeatures();
    }, 120000);
    return () => clearInterval(interval);
  }, [refreshFeatures]);

  const value = useMemo(
    () => ({ features, isEmergencyLocked, isMaintenanceMode, lockdownWhitelist, refreshFeatures, loading }),
    [features, isEmergencyLocked, isMaintenanceMode, lockdownWhitelist, refreshFeatures, loading]
  );

  return (
    <FeatureContext.Provider value={value}>
      {children}
    </FeatureContext.Provider>
  );
};
