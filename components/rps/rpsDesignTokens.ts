// components/rps/rpsDesignTokens.ts
// Exact visual tokens from the rock-paper-scissors-ui-design specification
export const rpsPalette = {
  gold: '#F59E0B',
  goldBright: '#FBBF24',
  goldDeep: '#D97706',
  goldSoft: 'rgba(245, 158, 11, 0.18)',
  goldBorder: 'rgba(245, 158, 11, 0.55)',
  crimson: '#ff2d4d',
  crimsonDeep: '#c2153a',
  crimsonSoft: 'rgba(255, 45, 77, 0.15)',
  crimsonBorder: 'rgba(255, 45, 77, 0.45)',
  cyan: '#00e5ff',
  cyanDeep: '#00a9bd',
  cyanSoft: 'rgba(0, 229, 255, 0.13)',
  void: '#08070f',
  void2: '#100e1d',
  offwhite: '#f4f1ea',
  ink: '#0b0a14',
  line: 'rgba(244, 241, 234, 0.12)',
  lineSoft: 'rgba(244, 241, 234, 0.07)',
  textDim: 'rgba(244, 241, 234, 0.62)',
  textFaint: 'rgba(244, 241, 234, 0.38)',
  surface: 'rgba(244, 241, 234, 0.05)',
  surface2: 'rgba(244, 241, 234, 0.09)',
  handInk: 'rgba(8, 7, 15, 0.22)',
} as const;

export function getInitials(name: string): string {
  const cleaned = String(name || 'P').trim();
  if (!cleaned) return 'P';
  const parts = cleaned.split(/[\s_]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}
