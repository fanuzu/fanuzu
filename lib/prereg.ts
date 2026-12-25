import { randomUUID } from 'crypto';
import { ensureSchema, getPool } from './db';
import { LANGS, type Lang } from './i18n';
import { sendPreregConfirmationEmail, sendReferralNotificationEmail } from './email';
import { storedPreregLang } from './prereg-localization';
import { normalizeArtistSlug } from './artists';
import { getArtistBySlug } from './artist-registry';
import { findBasePartnerByCode } from './base-partners';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://fanuzu.co.kr';

function resolveLang(value: string): Lang {
  return (LANGS as readonly string[]).includes(value) ? (value as Lang) : 'en';
}

// Doc section 17: minimal per-IP rate limiting. Generous enough that a
// legitimate user retrying a typo'd form never hits it, tight enough to
// slow down a scripted flood.
const RATE_LIMIT_WINDOW_MINUTES = 10;
const RATE_LIMIT_MAX_ATTEMPTS = 8;

export interface PreregRequestBody {
  artistName?: unknown;
  fandomName?: unknown;
  email?: unknown;
  fanSince?: unknown;
  language?: unknown;
  referralCode?: unknown;
  age14Consent?: unknown;
  termsConsent?: unknown;
  privacyConsent?: unknown;
  marketingConsent?: unknown;
  termsVersion?: unknown;
  privacyVersion?: unknown;
  termsAcceptedAt?: unknown;
  privacyAcceptedAt?: unknown;
  marketingConsentAt?: unknown;
  utmSource?: unknown;
  utmMedium?: unknown;
  utmCampaign?: unknown;
  utmTerm?: unknown;
  utmContent?: unknown;
  landingPath?: unknown;
}

// Matches the 6-language error taxonomy in lib/i18n.ts's `errors` resource
// (doc section 23) — the client looks up a localized message by this code.
export type PreregErrorCode =
  | 'invalid_email'
  | 'email_already_registered'
  | 'invalid_referral'
  | 'self_referral_not_allowed'
  | 'required_consent'
  | 'rate_limit';

export interface PreregSuccess {
  success: true;
  preregistrationOrder: number;
  artistJoinOrder: number;
  rewardAmount: number;
  referralApplied: boolean;
  preregBadgeEligible: boolean;
  preregBadgeNumber: number | null;
  referralCode: string;
}

export interface PreregFailure {
  success: false;
  error: PreregErrorCode;
  message: string;
}

// Powers the live "N founders so far" count shown when a fan picks an
// artist in the pre-registration flow, before they've submitted anything.
// Counts by name, not by artist_id, so it works for custom "Other" names
// that aren't in the artists registry yet.
export async function getArtistFounderCount(artistName: string): Promise<number> {
  await ensureSchema();
  const pool = getPool();
  const normalized = normalizeArtistSlug(artistName);
  const { rows } = await pool.query<{ count: string }>(
    'SELECT COUNT(*) AS count FROM preregistrations WHERE artist_name_normalized = $1',
    [normalized]
  );
  return Number(rows[0].count);
}

// Backs the admin stats page: how many pre-registrations each artist has,
// most-registered first. artist_name_input keeps the first-seen casing for
// display (e.g. "BTS" not "bts") while grouping is done on the normalized name.
export async function getArtistCounts(): Promise<{ artist: string; count: number }[]> {
  await ensureSchema();
  const pool = getPool();
  const { rows } = await pool.query<{ artist: string; count: string }>(
    `SELECT (array_agg(artist_name_input ORDER BY id))[1] AS artist, COUNT(*) AS count
     FROM preregistrations
     GROUP BY artist_name_normalized
     ORDER BY COUNT(*) DESC`
  );
  return rows.map((r) => ({ artist: r.artist, count: Number(r.count) }));
}

// Referral program spec section 4: 6-8 chars, uppercase letters + digits only,
// no personal info, and excludes characters that are easy to misread when a
// fan is typing someone else's code off a screenshot or a screen share —
// O/0, I/1, and L are all dropped from the pool.
const REFERRAL_CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const REFERRAL_CODE_LENGTH = 8;

function randomReferralCode(): string {
  let code = '';
  for (let i = 0; i < REFERRAL_CODE_LENGTH; i++) {
    code += REFERRAL_CODE_CHARS[Math.floor(Math.random() * REFERRAL_CODE_CHARS.length)];
  }
  return code;
}

async function generateReferralCode(): Promise<string> {
  const pool = getPool();
  for (let attempt = 0; attempt < 25; attempt++) {
    const code = randomReferralCode();
    const { rows } = await pool.query('SELECT 1 FROM preregistrations WHERE referral_code = $1', [code]);
    if (rows.length === 0) return code;
  }
  // Astronomically unlikely fallback: widen with a base36 time suffix so collisions can't persist.
  return `${randomReferralCode().slice(0, 4)}${Date.now().toString(36).toUpperCase()}`.slice(0, REFERRAL_CODE_LENGTH + 4);
}

function fail(error: PreregErrorCode, message: string): PreregFailure {
  return { success: false, error, message };
}

function parseDate(value: unknown): Date | null {
  if (typeof value !== 'string') return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Validates and persists a pre-registration, mirroring the server-side checks
 * called out in the product brief: rate limiting, email format + dedup,
 * referral code validity + self-referral, required terms/privacy consent
 * (marketing consent is optional and never blocks registration), artist join
 * order, and reward reservation (50 POP base / 100 POP with a valid
 * referral, plus a 100 POP ledger entry for the referrer). Every valid
 * registration earns the PRE-REG BADGE — the earlier ORIGIN 100 policy
 * (first 100 registrations only) was retired in favor of a badge for
 * everyone who pre-registers.
 */
export async function submitPreregistration(
  body: PreregRequestBody,
  ip: string,
  country: string | null = null
): Promise<PreregSuccess | PreregFailure> {
  await ensureSchema();
  const pool = getPool();

  const { rows: rateRows } = await pool.query<{ count: string }>(
    `SELECT COUNT(*) AS count FROM rate_limit_log WHERE ip = $1 AND created_at > now() - interval '${RATE_LIMIT_WINDOW_MINUTES} minutes'`,
    [ip]
  );
  if (Number(rateRows[0].count) >= RATE_LIMIT_MAX_ATTEMPTS) {
    return fail('rate_limit', 'Too many attempts. Please try again shortly.');
  }
  await pool.query('INSERT INTO rate_limit_log (ip) VALUES ($1)', [ip]);

  const artistName = typeof body.artistName === 'string' ? body.artistName.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  const fandomName = typeof body.fandomName === 'string' ? body.fandomName.trim() : '';
  const fanSince = typeof body.fanSince === 'string' ? body.fanSince.trim() : '';
  const language = typeof body.language === 'string' ? body.language.trim() : '';
  const referralCodeInput = typeof body.referralCode === 'string' ? body.referralCode.trim() : '';
  const age14Consent = body.age14Consent === true;
  const termsConsent = body.termsConsent === true;
  const privacyConsent = body.privacyConsent === true;
  const marketingConsent = body.marketingConsent === true;
  const termsVersion = typeof body.termsVersion === 'string' ? body.termsVersion : null;
  const privacyVersion = typeof body.privacyVersion === 'string' ? body.privacyVersion : null;
  const termsAcceptedAt = parseDate(body.termsAcceptedAt);
  const privacyAcceptedAt = parseDate(body.privacyAcceptedAt);
  const marketingConsentAt = parseDate(body.marketingConsentAt);
  const utmSource = typeof body.utmSource === 'string' ? body.utmSource.trim().slice(0, 200) : '';
  const utmMedium = typeof body.utmMedium === 'string' ? body.utmMedium.trim().slice(0, 200) : '';
  const utmCampaign = typeof body.utmCampaign === 'string' ? body.utmCampaign.trim().slice(0, 200) : '';
  const utmTerm = typeof body.utmTerm === 'string' ? body.utmTerm.trim().slice(0, 200) : '';
  const utmContent = typeof body.utmContent === 'string' ? body.utmContent.trim().slice(0, 200) : '';
  const landingPath = typeof body.landingPath === 'string' ? body.landingPath.trim().slice(0, 200) : '';

  if (!artistName || !email || !age14Consent || !termsConsent || !privacyConsent) {
    return fail('required_consent', 'Artist name, email, and all required consents are needed.');
  }
  if (!EMAIL_RE.test(email)) {
    return fail('invalid_email', 'Enter a valid email address.');
  }

  const emailNormalized = email.toLowerCase();
  const dupe = await pool.query('SELECT 1 FROM preregistrations WHERE email_normalized = $1', [emailNormalized]);
  if (dupe.rows.length > 0) {
    return fail('email_already_registered', 'This email has already pre-registered.');
  }

  // A code may resolve to either a personal referral (another fan's own
  // code) or a fandom base-account code (lib/base-partners.ts) — personal
  // codes are checked first since they're the more specific match. An
  // inactive base code is deliberately treated as if no code were entered
  // at all: a fandom base account that gets deactivated shouldn't suddenly
  // start throwing errors for anyone who still has the old link saved.
  let referrer: { id: number; email: string } | null = null;
  let basePartnerId: number | null = null;
  if (referralCodeInput) {
    const { rows } = await pool.query<{ id: number; email: string }>(
      'SELECT id, email FROM preregistrations WHERE referral_code = $1',
      [referralCodeInput.toUpperCase()]
    );
    const row = rows[0];
    if (row) {
      if (row.email.toLowerCase() === emailNormalized) {
        return fail('self_referral_not_allowed', 'You cannot use your own referral code.');
      }
      referrer = row;
    } else {
      const basePartner = await findBasePartnerByCode(referralCodeInput);
      if (!basePartner) {
        return fail('invalid_referral', "We couldn't find that referral code.");
      }
      if (basePartner.isActive) {
        basePartnerId = basePartner.id;
      }
    }
  }

  const artistNameNormalized = normalizeArtistSlug(artistName);
  // Every valid pre-registration earns the PRE-REG BADGE now (no more
  // first-100-only ORIGIN 100 gate) — eligible is always true, and the
  // badge number is just this fan's own join order.
  const preregBadgeEligible = true;

  const rewardAmount = referrer || basePartnerId ? 100 : 50;
  const referralCode = await generateReferralCode();
  const emailVerifyToken = randomUUID();

  // Only ever links to an existing registry row (see lib/artists.ts) — a
  // custom "Other" name a fan typed in never auto-creates one. An admin has
  // to formally add it before it can carry an OFFICIAL badge or licensed art.
  const registryArtist = await getArtistBySlug(artistName);

  const client = await pool.connect();
  let preregistrationId: number;
  let artistJoinOrder: number;
  try {
    await client.query('BEGIN');

    // Serializes concurrent registrations for the same artist so the
    // count-then-insert below can't race: two requests landing at the same
    // instant used to be able to read the same COUNT and get the same join
    // order. pg_advisory_xact_lock blocks the second transaction until the
    // first commits/rolls back, and releases itself automatically either way.
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [artistNameNormalized]);

    const { rows: countRows } = await client.query<{ count: string }>(
      'SELECT COUNT(*) AS count FROM preregistrations WHERE artist_name_normalized = $1',
      [artistNameNormalized]
    );
    artistJoinOrder = Number(countRows[0].count) + 1;

    const insertResult = await client.query<{ id: number }>(
      `INSERT INTO preregistrations (
         email, email_normalized, artist_name_input, artist_name_normalized, artist_id, fandom_name, fan_since_year, language,
         referral_code_input, referred_by_id, reward_amount, age_confirmed, privacy_consent,
         terms_version, privacy_version, terms_accepted_at, privacy_accepted_at,
         marketing_consent, marketing_consent_at,
         artist_join_order, origin_100_eligible, origin_100_number, referral_code, email_verify_token,
         utm_source, utm_medium, utm_campaign, utm_term, utm_content, landing_path, country,
         base_partner_id, ip
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32,$33)
       RETURNING id`,
      [
        email,
        emailNormalized,
        artistName,
        artistNameNormalized,
        registryArtist ? registryArtist.id : null,
        fandomName || null,
        fanSince || null,
        language || null,
        referralCodeInput || null,
        referrer ? referrer.id : null,
        rewardAmount,
        age14Consent,
        privacyConsent,
        termsVersion,
        privacyVersion,
        termsAcceptedAt,
        privacyAcceptedAt,
        marketingConsent,
        marketingConsentAt,
        artistJoinOrder,
        preregBadgeEligible,
        artistJoinOrder,
        referralCode,
        emailVerifyToken,
        utmSource || null,
        utmMedium || null,
        utmCampaign || null,
        utmTerm || null,
        utmContent || null,
        landingPath || null,
        country,
        basePartnerId,
        ip,
      ]
    );
    preregistrationId = insertResult.rows[0].id;

    const ledgerRewardType = referrer
      ? 'PREREGISTRATION_REFERRAL'
      : basePartnerId
      ? 'PREREGISTRATION_BASE_REFERRAL'
      : 'PREREGISTRATION_BASIC';
    await client.query(
      `INSERT INTO pop_reward_ledger (preregistration_id, reward_type, amount, related_preregistration_id)
       VALUES ($1,$2,$3,$4)`,
      [preregistrationId, ledgerRewardType, rewardAmount, referrer ? referrer.id : null]
    );

    if (referrer) {
      await client.query(
        `INSERT INTO pop_reward_ledger (preregistration_id, reward_type, amount, related_preregistration_id)
         VALUES ($1,'REFERRER_REWARD',100,$2)`,
        [referrer.id, preregistrationId]
      );
      await client.query(
        'UPDATE preregistrations SET referrer_reward_pending = true WHERE id = $1',
        [referrer.id]
      );
      // Normalized relationship row (spec section 7) — this is what admin's
      // per-referrer aggregation and any future ranking/campaign feature
      // reads from, kept independent of each side's own reward_status.
      await client.query(
        `INSERT INTO referrals (referrer_preregistration_id, referred_preregistration_id, referral_code, reward_amount_referrer, reward_amount_referred)
         VALUES ($1,$2,$3,100,100)`,
        [referrer.id, preregistrationId, referralCodeInput.toUpperCase()]
      );
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    // The plain SELECT check above (line ~198) only catches a duplicate
    // submitted sequentially, after an earlier one has already committed —
    // two requests for the same email landing close enough together (a
    // double-click, a retried request) can both pass that check before
    // either commits, then collide here on idx_prereg_email's unique index
    // instead. That used to bubble up as an uncaught 500; this treats it
    // exactly like the sequential case the SELECT already handles cleanly.
    const pgErr = err as { code?: string; constraint?: string };
    if (pgErr.code === '23505' && pgErr.constraint === 'idx_prereg_email') {
      return fail('email_already_registered', 'This email has already pre-registered.');
    }
    throw err;
  } finally {
    client.release();
  }

  try {
    await sendPreregConfirmationEmail({
      to: email,
      lang: resolveLang(language),
      artistName,
      rewardAmount,
      referralCode,
      hasRef: !!referrer,
      verifyUrl: verificationUrl(emailVerifyToken, resolveLang(language)),
    });
  } catch (err) {
    console.error('sendPreregConfirmationEmail failed:', err);
  }

  return {
    success: true,
    preregistrationOrder: preregistrationId,
    artistJoinOrder,
    rewardAmount,
    referralApplied: !!referrer,
    preregBadgeEligible,
    preregBadgeNumber: artistJoinOrder,
    referralCode,
  };
}

function verificationUrl(token: string, lang: Lang): string {
  const url = new URL('/api/prereg/verify', SITE_URL);
  url.searchParams.set('token', token);
  url.searchParams.set('lang', lang);
  return url.toString();
}

export type ResendVerificationResult =
  | { success: true; lang: Lang }
  | { success: false; error: 'not_found' | 'already_verified' | 'cooldown' | 'send_failed' };

// Admin-only entry point. Atomically claim a resend slot for an unverified
// row, preserving its original token, referral and all registration/reward data.
export async function resendPreregVerification(id: number): Promise<ResendVerificationResult> {
  await ensureSchema();
  const pool = getPool();
  const { rows } = await pool.query<{
    email: string; language: string | null; utm_campaign: string | null;
    artist_name_input: string; reward_amount: number; referral_code: string;
    referred_by_id: number | null; email_verify_token: string;
  }>(
    `UPDATE preregistrations
       SET email_resend_at = now(), email_verify_token = COALESCE(email_verify_token, $2)
     WHERE id = $1 AND email_verified_at IS NULL
       AND (email_resend_at IS NULL OR email_resend_at < now() - interval '10 minutes')
     RETURNING email, language, utm_campaign, artist_name_input, reward_amount,
               referral_code, referred_by_id, email_verify_token`,
    [id, randomUUID()]
  );
  const row = rows[0];
  if (!row) {
    const existing = await pool.query<{ email_verified_at: string | null }>(
      'SELECT email_verified_at FROM preregistrations WHERE id = $1', [id]
    );
    if (!existing.rows[0]) return { success: false, error: 'not_found' };
    return { success: false, error: existing.rows[0].email_verified_at ? 'already_verified' : 'cooldown' };
  }
  const lang = storedPreregLang(row.language, row.utm_campaign);
  try {
    await sendPreregConfirmationEmail({
      to: row.email,
      lang,
      artistName: row.artist_name_input,
      rewardAmount: row.reward_amount,
      referralCode: row.referral_code,
      hasRef: row.referred_by_id !== null,
      verifyUrl: verificationUrl(row.email_verify_token, lang),
    });
    return { success: true, lang };
  } catch (err) {
    // Keep cooldown after an ambiguous delivery failure to avoid duplicates.
    console.error('admin verification resend failed:', err);
    return { success: false, error: 'send_failed' };
  }
}

export interface VerifyEmailResult {
  lang?: Lang;
  // Token matched a registration at all.
  verified: boolean;
  // This call is what set email_verified_at (it was previously null) — false
  // for an already-verified token, so re-clicking an old email link is
  // harmless rather than an error. Ad-performance tracking (see
  // app/api/prereg/verify/route.ts) keys its one-shot conversion event off
  // this flag specifically, so the same registration can never fire a
  // platform conversion twice no matter how many times the link is clicked.
  firstVerify: boolean;
  // This registration's own marketing_consent, so the verify route can
  // gate the ad conversion event on it without a second query.
  marketingConsent: boolean;
}

// Flips email_verified_at the first time a fan clicks the link in their
// confirmation email (see sendPreregConfirmationEmail's verifyUrl) — this is
// what gates a registration toward a public ranking/progress count (see
// getVerifiedArtistCounts / getFandomProgress in lib/artist-registry.ts), not
// toward the base POP reward or PRE-REG BADGE, which neither need nor wait
// on it. SELECT ... FOR UPDATE inside a transaction so two near-simultaneous
// clicks of the same link can't both observe "not yet verified" and both
// report firstVerify: true.
export async function verifyPreregEmail(token: string): Promise<VerifyEmailResult> {
  await ensureSchema();
  const pool = getPool();
  const client = await pool.connect();
  let notifyReferrer: { email: string; language: string | null; artistName: string } | null = null;
  try {
    await client.query('BEGIN');
    const { rows } = await client.query<{
      id: number; email_verified_at: string | null; marketing_consent: boolean; language: string | null;
      utm_campaign: string | null; referred_by_id: number | null;
    }>(
      'SELECT id, email_verified_at, marketing_consent, language, utm_campaign, referred_by_id FROM preregistrations WHERE email_verify_token = $1 FOR UPDATE',
      [token]
    );
    const row = rows[0];
    if (!row) {
      await client.query('ROLLBACK');
      return { verified: false, firstVerify: false, marketingConsent: false };
    }
    const alreadyVerified = row.email_verified_at !== null;
    if (!alreadyVerified) {
      await client.query('UPDATE preregistrations SET email_verified_at = now() WHERE id = $1', [row.id]);

      // Gated on firstVerify specifically (and resolved here, inside the
      // same FOR UPDATE transaction) so neither a never-verified throwaway
      // signup nor a repeat click of the same link ever notifies the
      // referrer — only an actual first-time verified referral does.
      if (row.referred_by_id) {
        const { rows: referrerRows } = await client.query<{ email: string; language: string | null; artist_name_input: string }>(
          'SELECT email, language, artist_name_input FROM preregistrations WHERE id = $1',
          [row.referred_by_id]
        );
        if (referrerRows[0]) {
          notifyReferrer = {
            email: referrerRows[0].email,
            language: referrerRows[0].language,
            artistName: referrerRows[0].artist_name_input,
          };
        }
      }
    }
    await client.query('COMMIT');

    if (notifyReferrer) {
      try {
        await sendReferralNotificationEmail({
          to: notifyReferrer.email,
          lang: resolveLang(notifyReferrer.language ?? ''),
          artistName: notifyReferrer.artistName,
        });
      } catch (err) {
        console.error('sendReferralNotificationEmail failed:', err);
      }
    }

    return { verified: true, firstVerify: !alreadyVerified, marketingConsent: row.marketing_consent, lang: storedPreregLang(row.language, row.utm_campaign) };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Admin-only, privacy/spam removal (doc-less feature: no spec, built on
 * request). Deletes one pre-registration and everything that would
 * otherwise leave a dangling foreign key pointing at it:
 *  - other rows' referred_by_id (they keep their own registration, they
 *    just lose credit for having been referred by this person)
 *  - `referrals` rows where this id is either side of the relationship
 *  - `pop_reward_ledger` rows for this id or crediting a referral to it
 * Returns false if no row with that id existed.
 */
export async function deleteRegistration(id: number): Promise<boolean> {
  await ensureSchema();
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('UPDATE preregistrations SET referred_by_id = NULL WHERE referred_by_id = $1', [id]);
    await client.query(
      'DELETE FROM referrals WHERE referrer_preregistration_id = $1 OR referred_preregistration_id = $1',
      [id]
    );
    await client.query(
      'DELETE FROM pop_reward_ledger WHERE preregistration_id = $1 OR related_preregistration_id = $1',
      [id]
    );
    const result = await client.query('DELETE FROM preregistrations WHERE id = $1', [id]);
    await client.query('COMMIT');
    return (result.rowCount ?? 0) > 0;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// Admin-only: pulls a fraudulent/test row out of ranking-event counts
// (getVerifiedArtistCounts / getRankingStandingsForEvent) without deleting
// it — the registration, its POP reward, and its PRE-REG BADGE are
// untouched either way. Returns false if no row with that id exists.
export async function setExcludedFromRanking(id: number, excluded: boolean): Promise<boolean> {
  await ensureSchema();
  const pool = getPool();
  const result = await pool.query('UPDATE preregistrations SET excluded_from_ranking = $1 WHERE id = $2', [
    excluded,
    id,
  ]);
  return (result.rowCount ?? 0) > 0;
}
