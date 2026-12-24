import { NextResponse } from 'next/server';
import { createArtistFromCustomName } from '@/lib/artist-registry';
import { checkAdminAuth } from '@/lib/admin-auth';
import { submitArtistUrls } from '@/lib/indexnow';
import { toUrlSlug } from '@/lib/artists';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const auth = await checkAdminAuth(request);
  if (auth === 'not_configured') {
    return NextResponse.json({ error: 'admin_not_configured' }, { status: 503 });
  }
  if (auth === 'unauthorized') {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'malformed_body' }, { status: 400 });
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name) {
    return NextResponse.json({ error: 'invalid_name' }, { status: 400 });
  }

  try {
    const { artist, linkedCount } = await createArtistFromCustomName(name);
    // IndexNow, same reasoning as the [id] PATCH route's own call — this
    // artist's landing page just went from "doesn't exist" to real.
    submitArtistUrls(toUrlSlug(artist.artistName));
    return NextResponse.json({ artist, linkedCount });
  } catch (err) {
    console.error('admin artist promote failed:', err);
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
