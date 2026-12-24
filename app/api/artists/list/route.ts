import { NextResponse } from 'next/server';
import { getVerifiedArtistCounts } from '@/lib/artist-registry';

export const runtime = 'nodejs';

// Public, unauthenticated: just the registry's artist names, so
// ArtistSelect.tsx can show every admin-promoted custom artist (see
// lib/artist-registry.ts's createArtistFromCustomName) alongside the
// hardcoded POPULAR_ARTISTS grid — without this, a promoted artist only
// ever became visible in the admin registry and public ranking, never as
// a tappable option for the *next* fan typing the same name. Reuses
// getVerifiedArtistCounts (already public-safe — same function backs
// /api/prereg/ranking) purely for its artist_name list; the counts
// themselves aren't used here.
export async function GET() {
  try {
    const counts = await getVerifiedArtistCounts();
    return NextResponse.json({ artists: counts.map((c) => c.artist) });
  } catch (err) {
    console.error('public artist list failed:', err);
    return NextResponse.json({ artists: [] }, { status: 500 });
  }
}
