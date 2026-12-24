import type { Lang } from './i18n';
import { LOCALE_SEGMENT } from './locale';

export function isPreregLang(value: unknown): value is Lang {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(LOCALE_SEGMENT, value);
}

// These are the live pre-registration campaign IDs. Explicit locale URLs
// stay authoritative; only a bare entry URL is localized by middleware.
export function campaignLang(campaign: string | null | undefined): Lang | undefined {
  switch (campaign?.trim().toLowerCase()) {
    case 'fanuzu_genesis_jp': return 'ja';
    case 'fanuzu_genesis_tw': return 'zhHant';
    default: return undefined;
  }
}

// Older campaigns arrived at the Korean root. Recover their targeted locale
// for resends and old verification links, without modifying stored language.
export function storedPreregLang(language: unknown, campaign?: string | null): Lang {
  if (isPreregLang(language) && language !== 'ko') return language;
  return campaignLang(campaign) ?? (isPreregLang(language) ? language : 'en');
}
