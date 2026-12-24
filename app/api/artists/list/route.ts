import { NextResponse } from 'next/server';
import { getPubliclyListedArtistNames } from '@/lib/artist-registry';

export const runtime = 'nodejs';

// Public, unauthenticated: just the admin-promoted custom artist names
// (see lib/artist-registry.ts's createArtistFromCustomName), so
// ArtistSelect.tsx can show them alongside the hardcoded POPULAR_ARTISTS
// grid — without this, a promoted artist only ever became visible in the
// admin registry and public ranking, never as a tappable option for the
// *next* fan typing the same name. Deliberately NOT every registry row
// (getVerifiedArtistCounts) — that also includes rows kept only for data
// integrity after being retired from POPULAR_ARTISTS (e.g. NCT, TWICE),
// which would otherwise resurface here as if someone had just promoted them.
export async function GET() {
  try {
    const artists = await getPubliclyListedArtistNames();
    return NextResponse.json({ artists });
  } catch (err) {
    console.error('public artist list failed:', err);
    return NextResponse.json({ artists: [] }, { status: 500 });
  }
}
