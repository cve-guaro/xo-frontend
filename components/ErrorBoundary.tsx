import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { Button } from './ui';
import { colors, radius, space, type } from '../theme/tokens';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallbackTitle?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    const msg = String(error?.message || error || '');
    console.error('[ErrorBoundary]', msg, info?.componentStack);

    // Self-heal stale deploy chunk mismatches once per session
    if (
      Platform.OS === 'web' &&
      typeof window !== 'undefined' &&
      /unexpected token '<'|requiring unknown module|chunkloaderror|loading chunk|failed to fetch dynamically imported module/i.test(msg)
    ) {
      try {
        if (!window.sessionStorage.getItem('xoet_chunk_reload')) {
          window.sessionStorage.setItem('xoet_chunk_reload', '1');
          void this.clearCachesAndReload();
        }
      } catch {}
    }
  }

  clearCachesAndReload = async () => {
    try {
      if ('caches' in window) {
        const keys = await window.caches.keys();
        await Promise.all(keys.map((k) => window.caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.update().catch(() => {})));
      }
    } catch {}
    window.location.reload();
  };

  handleReload = () => {
    this.setState({ hasError: false });
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      try { window.sessionStorage.removeItem('xoet_chunk_reload'); } catch {}
      void this.clearCachesAndReload();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <View style={s.container}>
          <View style={s.card}>
            <Text style={s.title}>{this.props.fallbackTitle || 'Something went wrong'}</Text>
            <Text style={s.body}>
              The screen hit an unexpected error. Reload to restore your session safely.
            </Text>
            <Button label="Reload screen" onPress={this.handleReload} size="md" fullWidth />
          </View>
        </View>
      );
    }
    return this.props.children;
  }
}

const s = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bgDeep,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xl,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.xl,
    gap: space.md,
  },
  title: {
    ...type.title,
    color: colors.text,
  },
  body: {
    ...type.bodySm,
    color: colors.textMuted,
    lineHeight: 19,
  },
});
