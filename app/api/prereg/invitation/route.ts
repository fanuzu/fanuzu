import { NextResponse } from 'next/server';
import { ensureSchema, getPool } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Personal referral codes are designed to be shared publicly. This lookup
// exposes only the associated public artist name and the code supplied by
// the caller; no email, identity, registration status, counts or rewards.
export async function GET(request: Request) {
  const code = new URL(request.url).searchParams.get('ref')?.trim().toUpperCase() ?? '';
  const headers = { 'Cache-Control': 'no-store' };
  if (!/^[A-Z0-9]{6,12}$/.test(code)) {
    return NextResponse.json({ valid: false }, { status: 404, headers });
  }
  try {
    await ensureSchema();
    const { rows } = await getPool().query<{ artist_name_input: string }>(
      'SELECT artist_name_input FROM preregistrations WHERE referral_code = $1 LIMIT 1',
      [code],
    );
    if (!rows[0]?.artist_name_input) {
      return NextResponse.json({ valid: false }, { status: 404, headers });
    }
    return NextResponse.json({ valid: true, artist: rows[0].artist_name_input, code }, { headers });
  } catch (error) {
    console.error('invitation lookup failed:', error);
    return NextResponse.json({ valid: false }, { status: 503, headers });
  }
}
