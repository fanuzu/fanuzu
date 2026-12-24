import { ensureSchema, getPool } from './db';

export type AdminAuthResult = 'ok' | 'not_configured' | 'unauthorized';

// After this many wrong passwords from one IP, further attempts are
// rejected outright (without even comparing the supplied password) until
// the lockout expires — there was previously no limit at all, so
// ADMIN_PASSWORD could be brute-forced with unlimited guesses.
const MAX_ATTEMPTS = 8;
const LOCKOUT_MINUTES = 15;

// Vercel's edge network appends the real client IP as the first entry of
// x-forwarded-for; this header isn't attacker-controllable the way it
// would be on a server that faces the raw internet directly.
function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return request.headers.get('x-real-ip') ?? 'unknown';
}

// Shared by every /api/admin/* route. Fails closed: with no ADMIN_PASSWORD
// set, every request is 'not_configured' rather than falling through to
// open access. A locked-out IP gets 'unauthorized' unconditionally — same
// result as a wrong password, so no caller needs to handle a new case —
// without even checking whether the supplied password is actually correct,
// so a lockout can't be bypassed by eventually guessing right.
export async function checkAdminAuth(request: Request): Promise<AdminAuthResult> {
  const configured = process.env.ADMIN_PASSWORD;
  if (!configured) return 'not_configured';
  const supplied = request.headers.get('x-admin-password');

  // Every /api/admin/* route calls this BEFORE its own try/catch (so a
  // wrong/missing password short-circuits before touching anything else),
  // which means this function must never throw — an unhandled rejection
  // here would surface as Next's generic error page instead of that
  // route's normal structured JSON, for every admin route at once.
  try {
    const ip = getClientIp(request);
    await ensureSchema();
    const pool = getPool();

    const { rows } = await pool.query<{ fail_count: number; locked_until: string | null }>(
      'SELECT fail_count, locked_until FROM admin_login_attempts WHERE ip = $1',
      [ip]
    );
    const existing = rows[0];
    if (existing?.locked_until && new Date(existing.locked_until) > new Date()) {
      return 'unauthorized';
    }

    if (supplied === configured) {
      if (existing) {
        await pool.query('DELETE FROM admin_login_attempts WHERE ip = $1', [ip]);
      }
      return 'ok';
    }

    const failCount = (existing?.fail_count ?? 0) + 1;
    const lockedUntil = failCount >= MAX_ATTEMPTS ? new Date(Date.now() + LOCKOUT_MINUTES * 60_000) : null;
    await pool.query(
      `INSERT INTO admin_login_attempts (ip, fail_count, locked_until, last_attempt_at)
       VALUES ($1, $2, $3, now())
       ON CONFLICT (ip) DO UPDATE SET fail_count = $2, locked_until = $3, last_attempt_at = now()`,
      [ip, failCount, lockedUntil]
    );
    return 'unauthorized';
  } catch (err) {
    // Best-effort lockout bookkeeping: if the DB is briefly unreachable,
    // the route's own query would fail the same way right after this
    // returns anyway — but failing HERE would do it as an unhandled
    // exception instead of that route's normal JSON error. Falling back to
    // a plain password comparison keeps that contract intact and stays
    // fail-closed (still requires the correct password); it only costs the
    // brute-force lockout itself for the rare, transient window the DB is
    // unreachable, never open access.
    console.error('admin lockout check failed, falling back to plain password check:', err);
    return supplied === configured ? 'ok' : 'unauthorized';
  }
}
