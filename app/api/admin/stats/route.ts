import { NextResponse } from 'next/server';
import { getArtistCounts } from '@/lib/prereg';
import { checkAdminAuth } from '@/lib/admin-auth';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  const auth = await checkAdminAuth(request);
  if (auth === 'not_configured') {
    return NextResponse.json({ error: 'admin_not_configured' }, { status: 503 });
  }
  if (auth === 'unauthorized') {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  try {
    const counts = await getArtistCounts();
    const total = counts.reduce((sum, c) => sum + c.count, 0);
    return NextResponse.json({ counts, total });
  } catch (err) {
    console.error('admin stats query failed:', err);
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
