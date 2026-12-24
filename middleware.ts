import { NextResponse, type NextRequest } from 'next/server';
import { LOCALE_SEGMENT } from '@/lib/locale';

import { campaignLang, isPreregLang } from '@/lib/prereg-localization';

// Only act on ambiguous bare entry points with an explicit marketing campaign
// or a visitor's chosen language cookie. Untargeted crawler URLs remain Korean.
export const config = {
  matcher: ['/', '/ranking'],
};

export function middleware(req: NextRequest) {
  // A verification redirect to the Korean root is an explicit locale choice.
  if (req.nextUrl.searchParams.has('emailVerified')) return NextResponse.next();
  const saved = req.cookies.get('fanuzu_lang')?.value;
  const chosen = campaignLang(req.nextUrl.searchParams.get('utm_campaign'))
    ?? (isPreregLang(saved) ? saved : undefined);
  if (!chosen) return NextResponse.next();

  const segment = LOCALE_SEGMENT[chosen];
  if (!segment) return NextResponse.next();

  const url = req.nextUrl.clone();
  url.pathname = `/${segment}${req.nextUrl.pathname === '/ranking' ? '/ranking' : ''}`;
  // Temporary redirect, retaining all attribution/referral parameters.
  return NextResponse.redirect(url, 307);
}
