import React from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button } from './ui/Button/Button';
import { colors, metrics, radius, space, type } from '../theme/tokens';

interface PlatformStatusScreenProps {
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
  accentColor: string;
  actionVariant?: 'primary' | 'danger';
  code?: string;
  icon?: keyof typeof Ionicons.glyphMap;
}

export function PlatformStatusScreen({
  title,
  description,
  actionLabel,
  onAction,
  accentColor,
  actionVariant = 'primary',
  code,
  icon,
}: PlatformStatusScreenProps) {
  return (
    <View style={styles.root}>
      <View style={styles.panel}>
        {code ? (
          <Text
            accessibilityLabel={`${code} error`}
            style={[type.statusCode, styles.code, { color: accentColor }]}
          >
            {code}
          </Text>
        ) : icon ? (
          <Ionicons
            name={icon}
            size={metrics.tileIconSize}
            color={accentColor}
            style={styles.icon}
            accessible={false}
          />
        ) : null}
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        <Text style={styles.description}>
          {description}
        </Text>
        <Button
          label={actionLabel}
          onPress={onAction}
          variant={actionVariant}
          size="lg"
          fullWidth
          style={styles.action}
        />
      </View>
    </View>
  );
}

const styles = {
  root: {
    flex: 1,
    justifyContent: 'center' as const,
    backgroundColor: colors.bgDeep,
    paddingHorizontal: space.lg,
    paddingVertical: space.xxxl,
  },
  panel: {
    alignItems: 'center' as const,
    alignSelf: 'center' as const,
    width: '100%' as const,
    maxWidth: 480,
    padding: space.xxxl,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
  },
  code: {
    marginBottom: space.xl,
  },
  icon: {
    marginBottom: space.xl,
  },
  title: {
    color: colors.text,
    fontSize: type.display.fontSize,
    fontWeight: type.titleSm.fontWeight,
    textAlign: 'center' as const,
  },
  description: {
    color: colors.textSoft,
    fontSize: type.body.fontSize,
    fontWeight: type.body.fontWeight,
    lineHeight: type.body.fontSize * 1.5,
    textAlign: 'center' as const,
    marginTop: space.md,
  },
  action: {
    marginTop: space.xxl,
  },
};
