import { NextResponse } from 'next/server';
import { resendPreregVerification } from '@/lib/prereg';
import { checkAdminAuth } from '@/lib/admin-auth';

export const runtime = 'nodejs';

export async function POST(request: Request, { params }: { params: { id: string } }) {
  const auth = await checkAdminAuth(request);
  if (auth === 'not_configured') return NextResponse.json({ error: 'admin_not_configured' }, { status: 503 });
  if (auth === 'unauthorized') return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const id = Number(params.id);
  if (!Number.isSafeInteger(id) || id <= 0 || id > 2147483647) {
    return NextResponse.json({ error: 'invalid_id' }, { status: 400 });
  }

  try {
    const result = await resendPreregVerification(id);
    if (result.success) return NextResponse.json(result);
    const statuses = { not_found: 404, already_verified: 409, cooldown: 429, send_failed: 502 };
    return NextResponse.json({ error: result.error }, { status: statuses[result.error] });
  } catch (err) {
    console.error('admin verification resend failed:', err);
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
