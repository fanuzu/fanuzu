// Shared by AttributionTracker.tsx (captures + fires the visit ping once)
// and PreregFormContent.tsx (reads it back to prefill the form). Plain
// module, no 'use client' needed — every export here only ever touches
// browser storage, so it's inert during SSR and only does anything once a
// client component calls it inside an effect.
import { localePath } from '@/lib/locale';
import type { Lang } from '@/lib/i18n';

export const ATTRIBUTION_KEY = 'fanuzu_attribution';
const VISIT_TRACKED_KEY = 'fanuzu_visit_tracked';
const AUTO_OPENED_KEY = 'fanuzu_prereg_auto_opened';
// Persistent (no TTL, no per-session reset) — once this browser has
// completed a registration, the modal never needs to auto-open on it again.
// Unlike AUTO_OPENED_KEY, this isn't about "once per tab session"; it's
// "this device is done," permanently. The explicit CTA button still opens
// the modal for someone who deliberately wants to register a second email
// from the same device (e.g. helping a friend) — only the unprompted
// pop-open is suppressed.
const REGISTERED_KEY = 'fanuzu_registered';
const MY_REFERRAL_CODE_KEY = 'fanuzu_my_referral_code';
// Referral program spec section 13: an invite link's ref/artist/UTM params
// stay usable for 30 days after landing, not forever — someone who clicked a
// link once in January shouldn't still be crediting that referrer in June.
const ATTRIBUTION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface Attribution {
  referralCode?: string;
  artist?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmTerm?: string;
  utmContent?: string;
  capturedAt: string;
}

export function captureFromUrl(): { attribution: Omit<Attribution, 'capturedAt'>; hasAnyParam: boolean } {
  const params = new URLSearchParams(window.location.search);
  const attribution = {
    // ?code= is a fandom base-partner link (see lib/base-partners.ts) —
    // shares the same input field as a personal ?ref= code, so it prefills
    // the same way. ?ref= wins on the rare chance both are present.
    referralCode: params.get('ref') || params.get('code') || undefined,
    artist: params.get('artist') || undefined,
    utmSource: params.get('utm_source') || undefined,
    utmMedium: params.get('utm_medium') || undefined,
    utmCampaign: params.get('utm_campaign') || undefined,
    utmTerm: params.get('utm_term') || undefined,
    utmContent: params.get('utm_content') || undefined,
  };
  const hasAnyParam = Object.values(attribution).some(Boolean);
  return { attribution, hasAnyParam };
}

// A ?code= link names a fandom, not a specific artist string — resolved
// server-side (lib/base-partners.ts) so the only thing a visitor's own link
// reveals is the fandom it belongs to, never the partner's identity or
// target/count. Returns null on any invalid/inactive code or network error,
// in which case the code still prefills the form (above) but doesn't
// auto-select an artist.
export async function resolveBaseCodeArtist(code: string): Promise<string | null> {
  try {
    const res = await fetch(`/api/base-code/${encodeURIComponent(code)}`);
    const data = await res.json();
    return data.valid && typeof data.fandom === 'string' ? data.fandom : null;
  } catch {
    return null;
  }
}

export function readAttribution(): Attribution | null {
  try {
    const raw = localStorage.getItem(ATTRIBUTION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Attribution;
    const capturedAt = new Date(parsed.capturedAt).getTime();
    if (Number.isNaN(capturedAt) || Date.now() - capturedAt > ATTRIBUTION_TTL_MS) {
      localStorage.removeItem(ATTRIBUTION_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

// First-touch only: never overwrites an existing record with a later,
// organic (param-less) visit.
export function writeAttributionIfAbsent(attribution: Omit<Attribution, 'capturedAt'>): void {
  try {
    if (localStorage.getItem(ATTRIBUTION_KEY)) return;
    const full: Attribution = { ...attribution, capturedAt: new Date().toISOString() };
    localStorage.setItem(ATTRIBUTION_KEY, JSON.stringify(full));
  } catch {}
}

// One visit event per browser tab session, regardless of whether this
// particular pageview carried params — still counted as traffic volume in
// /api/admin/analytics.
export function hasTrackedVisitThisSession(): boolean {
  try {
    return sessionStorage.getItem(VISIT_TRACKED_KEY) === '1';
  } catch {
    return true; // fail closed: if sessionStorage is unavailable, don't fire repeatedly
  }
}

export function markVisitTrackedThisSession(): void {
  try {
    sessionStorage.setItem(VISIT_TRACKED_KEY, '1');
  } catch {}
}

// The prereg modal auto-opens on landing, but only once per tab session —
// otherwise every refresh after someone closes it would pop it right back up.
export function hasAutoOpenedThisSession(): boolean {
  try {
    return sessionStorage.getItem(AUTO_OPENED_KEY) === '1';
  } catch {
    return true; // fail closed: if sessionStorage is unavailable, don't force it open repeatedly
  }
}

export function markAutoOpenedThisSession(): void {
  try {
    sessionStorage.setItem(AUTO_OPENED_KEY, '1');
  } catch {}
}

export function hasRegisteredOnThisDevice(): boolean {
  try {
    return localStorage.getItem(REGISTERED_KEY) === '1';
  } catch {
    return false;
  }
}

export function markRegisteredOnThisDevice(): void {
  try {
    localStorage.setItem(REGISTERED_KEY, '1');
  } catch {}
}

// Fired right after saveMyReferralCode writes the code, so any surface
// that read it earlier in the same tab (e.g. RankingSection, mounted
// above the registration form it's reacting to) can pick it up live
// instead of only on next page load — a 'storage' event wouldn't fire
// here since that only reaches *other* tabs, not this one.
const MY_REFERRAL_CODE_EVENT = 'fanuzu:my-referral-code';

// A fan's own referral code, so any "invite friends" surface elsewhere on
// the site (not just the one-time post-signup result screen) can build a
// real, trackable share link for someone who has already registered on
// this device — see RankingSection's locked-state invite button.
export function saveMyReferralCode(code: string): void {
  try {
    localStorage.setItem(MY_REFERRAL_CODE_KEY, code);
    window.dispatchEvent(new CustomEvent(MY_REFERRAL_CODE_EVENT, { detail: code }));
  } catch {}
}

// Subscribes to that event; returns an unsubscribe function for useEffect cleanup.
export function onMyReferralCodeSaved(cb: (code: string) => void): () => void {
  const handler = (e: Event) => cb((e as CustomEvent<string>).detail);
  window.addEventListener(MY_REFERRAL_CODE_EVENT, handler);
  return () => window.removeEventListener(MY_REFERRAL_CODE_EVENT, handler);
}

export function getMyReferralCode(): string | null {
  try {
    return localStorage.getItem(MY_REFERRAL_CODE_KEY);
  } catch {
    return null;
  }
}

// Same URL shape PreregFormContent's result-screen share buttons already
// build — pulled out here so a second "invite friends" surface (the
// ranking section's locked-state button) can build an identical,
// correctly-attributed link without duplicating this logic.
export function buildReferralShareUrl(code: string, artistName?: string, lang?: Lang): URL {
  const shareUrl = new URL(lang ? localePath(lang) : '/', window.location.origin);
  shareUrl.searchParams.set('ref', code);
  if (artistName) shareUrl.searchParams.set('artist', artistName);
  shareUrl.searchParams.set('utm_source', 'referral');
  shareUrl.searchParams.set('utm_medium', 'share');
  shareUrl.searchParams.set('utm_campaign', 'invite_code');
  return shareUrl;
}

export interface FandomInvitationDetails {
  artist: string;
  code: string;
}

// Code possession is not authentication. Only the public fandom association
// is used to reopen a shareable invitation; no account data is requested.
export async function lookupFandomInvitation(code: string): Promise<FandomInvitationDetails | null> {
  const normalized = code.trim().toUpperCase();
  if (!/^[A-Z0-9]{6,12}$/.test(normalized)) return null;
  const res = await fetch(`/api/prereg/invitation?ref=${encodeURIComponent(normalized)}`, { cache: 'no-store' });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('Invitation unavailable');
  const data = await res.json();
  return data.valid === true && typeof data.artist === 'string' && data.artist.trim() && data.code === normalized
    ? { artist: data.artist, code: normalized }
    : null;
}
