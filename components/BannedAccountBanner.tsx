import React from 'react';
import { Linking } from 'react-native';
import { useAuth } from '../context/authContext';
import SystemTopBanner from './SystemTopBanner';

export const TELEGRAM_SUPPORT_URL = 'https://t.me/xoethiopia1';

export function isAccountBanned(user: any): boolean {
  if (!user || user.banned !== true) return false;
  if (user.ban_type === 'temporary' && user.banned_until) {
    const untilMs = new Date(user.banned_until).getTime();
    if (!Number.isNaN(untilMs) && Date.now() >= untilMs) return false;
  }
  return true;
}

function formatBanExpiry(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function BannedAccountBanner() {
  const { user, language } = useAuth();
  if (!isAccountBanned(user)) return null;

  const isEN = language !== 'am';
  const isTemp = (user as any)?.ban_type === 'temporary';
  const untilStr = formatBanExpiry((user as any)?.banned_until);
  const reason = (user as any)?.ban_reason;

  const title = isTemp
    ? isEN
      ? `Account temporarily banned${untilStr ? ` until ${untilStr}` : ''}`
      : `መለያዎ ለጊዜው ታግዷል${untilStr ? ` እስከ ${untilStr}` : ''}`
    : isEN
    ? 'Account permanently banned'
    : 'መለያዎ በቋሚነት ታግዷል';

  const body = isEN
    ? `You can't access withdrawal or deposit and also can't play any game.${reason ? ` Reason: ${reason}.` : ''}`
    : `ገንዘብ ማውጣት፣ ማስገባት፣ መገለጫ ማስተካከል እና ማንኛውንም ጨዋታ መጫወት አይችሉም።${reason ? ` ምክንያት: ${reason}።` : ''}`;

  const handleSupport = () => {
    Linking.openURL(TELEGRAM_SUPPORT_URL).catch(() => {});
  };

  return (
    <SystemTopBanner
      variant={isTemp ? 'amber' : 'red'}
      title={title}
      subtitle={body}
      actionLabel={isEN ? 'Contact Support' : 'ድጋፍ ያግኙ'}
      onActionPress={handleSupport}
      dismissible={false}
      iconName="information-circle-outline"
    />
  );
}
