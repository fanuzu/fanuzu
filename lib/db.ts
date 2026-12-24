import { createHash } from 'crypto';
import { Pool, type PoolClient } from 'pg';

declare global {
  // eslint-disable-next-line no-var
  var __fanuzuPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __fanuzuMigration: Promise<void> | undefined;
}

function createPool(): Pool {
  const raw = process.env.DATABASE_URL;
  if (!raw) {
    throw new Error(
      'DATABASE_URL is not set. Point it at your Postgres/Supabase connection string (see .env.example).'
    );
  }

  // A `sslmode` query param leads pg-connection-string to derive its own TLS
  // options from the URL (recent pg versions treat sslmode=require as an
  // alias for verify-full — see the SECURITY WARNING it logs). That derived
  // config fights the explicit `ssl` option below and rejects Supabase's
  // pooler cert with SELF_SIGNED_CERT_IN_CHAIN. Stripping it here makes the
  // `ssl` option below the single source of truth.
  const url = new URL(raw);
  url.searchParams.delete('sslmode');
  // Supabase's shared session pooler (5432) reserves a backend connection
  // per client, which exhausts its session limit during serverless bursts.
  // Transaction mode (6543) reuses backend connections between transactions.
  // Convert only the known managed pooler hostname; leave direct/local/
  // dedicated and custom Postgres connections untouched. Credentials,
  // database name and all other connection parameters remain unchanged.
  if (/(^|\.)pooler\.supabase\.com$/i.test(url.hostname) &&
      (!url.port || url.port === '5432')) {
    url.port = '6543';
  }
  const connectionString = url.toString();

  const isLocal = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  const useSsl = !isLocal || process.env.PGSSL === 'true';

  return new Pool({
    connectionString,
    ssl: useSsl ? { rejectUnauthorized: false } : undefined,
    max: 2,
    idleTimeoutMillis: 5000,
    connectionTimeoutMillis: 15000,
  });
}

const SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS preregistrations (
    id SERIAL PRIMARY KEY,
    email TEXT NOT NULL,
    artist_name_input TEXT NOT NULL,
    artist_name_normalized TEXT NOT NULL,
    fandom_name TEXT,
    fan_since_year TEXT,
    language TEXT,
    referral_code_input TEXT,
    referred_by_id INTEGER REFERENCES preregistrations(id),
    reward_amount INTEGER NOT NULL,
    age_confirmed BOOLEAN NOT NULL,
    privacy_consent BOOLEAN NOT NULL,
    artist_join_order INTEGER NOT NULL,
    origin_100_eligible BOOLEAN NOT NULL,
    origin_100_number INTEGER,
    referral_code TEXT NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  CREATE UNIQUE INDEX IF NOT EXISTS idx_prereg_email ON preregistrations (lower(email));
  CREATE INDEX IF NOT EXISTS idx_prereg_artist ON preregistrations (artist_name_normalized);

  -- Consent audit trail (doc section 4/5/6): which document version was
  -- agreed to and when, plus marketing opt-in tracked separately from the
  -- two required consents so it can never block registration.
  ALTER TABLE preregistrations ADD COLUMN IF NOT EXISTS email_normalized TEXT;
  ALTER TABLE preregistrations ADD COLUMN IF NOT EXISTS terms_version TEXT;
  ALTER TABLE preregistrations ADD COLUMN IF NOT EXISTS privacy_version TEXT;
  ALTER TABLE preregistrations ADD COLUMN IF NOT EXISTS terms_accepted_at TIMESTAMPTZ;
  ALTER TABLE preregistrations ADD COLUMN IF NOT EXISTS privacy_accepted_at TIMESTAMPTZ;
  ALTER TABLE preregistrations ADD COLUMN IF NOT EXISTS marketing_consent BOOLEAN NOT NULL DEFAULT false;
  ALTER TABLE preregistrations ADD COLUMN IF NOT EXISTS marketing_consent_at TIMESTAMPTZ;
  -- Both flip to false once the full app pays out POP on first login —
  -- no such flow exists yet, so every row is created pending.
  ALTER TABLE preregistrations ADD COLUMN IF NOT EXISTS reward_pending BOOLEAN NOT NULL DEFAULT true;
  ALTER TABLE preregistrations ADD COLUMN IF NOT EXISTS referrer_reward_pending BOOLEAN NOT NULL DEFAULT false;

  UPDATE preregistrations SET email_normalized = lower(email) WHERE email_normalized IS NULL;

  CREATE TABLE IF NOT EXISTS pop_reward_ledger (
    id SERIAL PRIMARY KEY,
    preregistration_id INTEGER NOT NULL REFERENCES preregistrations(id),
    reward_type TEXT NOT NULL,
    amount INTEGER NOT NULL,
    related_preregistration_id INTEGER REFERENCES preregistrations(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  -- Minimal per-IP rate limiting (doc section 17). One row per attempt
  -- (success or failure); submitPreregistration counts recent rows for the
  -- caller's IP before doing any real work.
  CREATE TABLE IF NOT EXISTS rate_limit_log (
    id SERIAL PRIMARY KEY,
    ip TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  CREATE INDEX IF NOT EXISTS idx_rate_limit_ip_time ON rate_limit_log (ip, created_at);

  -- Artist registry, kept deliberately separate from preregistrations: this
  -- is the gate that decides whether an artist gets the OFFICIAL badge and
  -- licensed logo/photo assets on the site. Every artist starts unofficial
  -- with no license — nothing unlocks until an admin flips these fields
  -- after a real agency agreement is in place. logo_license and
  -- image_license are independent of official_status on purpose: a
  -- partnership can be confirmed before asset licensing paperwork clears,
  -- and we never want to render an asset we don't have documented rights to
  -- just because official_status looks good.
  CREATE TABLE IF NOT EXISTS artists (
    id SERIAL PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    artist_name TEXT NOT NULL,
    fandom_name TEXT,
    agency TEXT,
    official_status TEXT NOT NULL DEFAULT 'unofficial'
      CHECK (official_status IN ('unofficial', 'pending', 'official')),
    logo_license BOOLEAN NOT NULL DEFAULT false,
    logo_url TEXT,
    image_license BOOLEAN NOT NULL DEFAULT false,
    hero_image_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  -- Nullable, and only ever set by looking up an existing artists row (never
  -- auto-created) — see lib/prereg.ts. Custom "Other" entries a fan types in
  -- stay unlinked until an admin formally adds that artist to the registry.
  ALTER TABLE preregistrations ADD COLUMN IF NOT EXISTS artist_id INTEGER REFERENCES artists(id);

  -- Seed the preset grid (lib/artists.ts POPULAR_ARTISTS) so the registry
  -- has a row to look up from day one. ON CONFLICT DO NOTHING so re-running
  -- this on every deploy never clobbers an admin's later edits.
  INSERT INTO artists (slug, artist_name, fandom_name, agency) VALUES
    ('bts', 'BTS', 'ARMY', 'HYBE'),
    ('blackpink', 'BLACKPINK', 'BLINK', 'YG Entertainment'),
    ('seventeen', 'SEVENTEEN', 'CARAT', 'PLEDIS Entertainment'),
    ('stray kids', 'Stray Kids', 'STAY', 'JYP Entertainment'),
    ('aespa', 'aespa', 'MY', 'SM Entertainment'),
    ('ive', 'IVE', 'DIVE', 'Starship Entertainment'),
    ('nct', 'NCT', 'NCTzen', 'SM Entertainment'),
    ('enhypen', 'ENHYPEN', 'ENGENE', 'BELIFT LAB'),
    ('twice', 'TWICE', 'ONCE', 'JYP Entertainment'),
    ('babymonster', 'BABYMONSTER', 'MONSTIEZ', 'YG Entertainment')
  ON CONFLICT (slug) DO NOTHING;

  -- Picker refresh: NCT and TWICE dropped off POPULAR_ARTISTS (their rows
  -- above are left as-is — harmless, and any existing pre-registrations
  -- still point at them), these 8 replace/join them. fandom_name/agency
  -- left NULL where not confidently known rather than guessed; an admin
  -- can fill them in later from the Artist registry screen.
  INSERT INTO artists (slug, artist_name, fandom_name, agency) VALUES
    ('ateez', 'ATEEZ', 'ATINY', 'KQ Entertainment'),
    ('le sserafim', 'LE SSERAFIM', 'FEARNOT', 'SOURCE MUSIC'),
    ('riize', 'RIIZE', 'BRIIZE', 'SM Entertainment'),
    ('boynextdoor', 'BOYNEXTDOOR', 'DOR', 'KOZ Entertainment'),
    ('illit', 'ILLIT', NULL, 'BELIFT LAB'),
    ('tws', 'TWS', NULL, 'PLEDIS Entertainment'),
    ('cortis', 'CORTIS', NULL, NULL),
    ('hearts2hearts', 'Hearts2Hearts', NULL, 'SM Entertainment')
  ON CONFLICT (slug) DO NOTHING;

  -- Picker refresh: A2O LITE and RESCENE added. fandom_name/agency left NULL
  -- where not confidently known rather than guessed; an admin can fill them
  -- in later from the Artist registry screen.
  INSERT INTO artists (slug, artist_name, fandom_name, agency) VALUES
    ('a2o lite', 'A2O LITE', NULL, NULL),
    ('rescene', 'RESCENE', NULL, NULL)
  ON CONFLICT (slug) DO NOTHING;

  -- Whether this registry row should appear in the public ArtistSelect
  -- picker (see app/api/artists/list and createArtistFromCustomName in
  -- lib/artist-registry.ts), separate from POPULAR_ARTISTS and separate
  -- from merely *existing* in the registry. Needed because the seed rows
  -- above are NOT the same set as "safe to show": NCT and TWICE still have
  -- rows (kept so old pre-registrations keep their artist_id) even though
  -- they were deliberately dropped from POPULAR_ARTISTS — without this
  -- flag, the public picker resurfaced them as if an admin had just
  -- promoted them, which nobody did.
  ALTER TABLE artists ADD COLUMN IF NOT EXISTS publicly_listed BOOLEAN NOT NULL DEFAULT false;

  -- One-time (but harmless to re-run) backfill: every row outside this
  -- fixed legacy slug set got there through createArtistFromCustomName,
  -- i.e. an admin's actual "등록하기" click — the only rows this flag
  -- should resurrect.
  UPDATE artists SET publicly_listed = true
  WHERE slug NOT IN (
    'bts', 'blackpink', 'seventeen', 'stray kids', 'aespa', 'ive', 'nct', 'enhypen', 'twice', 'babymonster',
    'ateez', 'le sserafim', 'riize', 'boynextdoor', 'illit', 'tws', 'cortis', 'hearts2hearts', 'a2o lite', 'rescene'
  );

  -- Fandom-level querying (admin CSV export, per-artist breakdown) leans on
  -- this join constantly — preregistrations was only indexed on the raw
  -- normalized name before artist_id existed.
  CREATE INDEX IF NOT EXISTS idx_prereg_artist_id ON preregistrations (artist_id);

  -- Attribution: which UTM parameters and/or invite link brought this
  -- registration in. Captured client-side on landing (see
  -- components/landing/AttributionTracker.tsx) and submitted along with the
  -- form — first-touch, not last-touch, so a fan who browses around before
  -- registering is still credited to whatever link/campaign first brought
  -- them in.
  ALTER TABLE preregistrations ADD COLUMN IF NOT EXISTS utm_source TEXT;
  ALTER TABLE preregistrations ADD COLUMN IF NOT EXISTS utm_medium TEXT;
  ALTER TABLE preregistrations ADD COLUMN IF NOT EXISTS utm_campaign TEXT;
  ALTER TABLE preregistrations ADD COLUMN IF NOT EXISTS utm_term TEXT;
  ALTER TABLE preregistrations ADD COLUMN IF NOT EXISTS utm_content TEXT;
  ALTER TABLE preregistrations ADD COLUMN IF NOT EXISTS landing_path TEXT;
  CREATE INDEX IF NOT EXISTS idx_prereg_utm_source ON preregistrations (utm_source);

  -- Country, read from Vercel's edge geo header (ISO 3166-1 alpha-2, e.g.
  -- "KR") at submission time — never asked of the fan directly, so it adds
  -- zero friction to the form. Null off-Vercel or whenever Vercel can't
  -- geolocate the request.
  ALTER TABLE preregistrations ADD COLUMN IF NOT EXISTS country TEXT;
  CREATE INDEX IF NOT EXISTS idx_prereg_country ON preregistrations (country);

  -- Every landing hit that carries a referral code and/or UTM params, logged
  -- before we know whether it converts — this is what makes click-through
  -- and conversion-rate-per-referrer measurable, not just raw signup counts.
  -- One row per browser session (deduped client-side), not per pageview.
  CREATE TABLE IF NOT EXISTS link_visits (
    id SERIAL PRIMARY KEY,
    referral_code TEXT,
    artist_param TEXT,
    utm_source TEXT,
    utm_medium TEXT,
    utm_campaign TEXT,
    utm_term TEXT,
    utm_content TEXT,
    landing_path TEXT,
    referrer TEXT,
    ip TEXT,
    user_agent TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  CREATE INDEX IF NOT EXISTS idx_link_visits_code ON link_visits (referral_code);
  CREATE INDEX IF NOT EXISTS idx_link_visits_time ON link_visits (created_at);
  CREATE INDEX IF NOT EXISTS idx_link_visits_utm_source ON link_visits (utm_source);

  -- Referral program spec section 6/9: structure for matching a pre-registration
  -- to the real FANUZU account created after app launch, and for tracking that
  -- registrant's own signup reward through to actual payout. Nothing here pays
  -- out POP by itself — every row is created 'pending' and stays that way until
  -- a post-launch matching flow (which doesn't exist yet) flips it.
  ALTER TABLE preregistrations ADD COLUMN IF NOT EXISTS app_user_id TEXT;
  ALTER TABLE preregistrations ADD COLUMN IF NOT EXISTS matched_at TIMESTAMPTZ;
  ALTER TABLE preregistrations ADD COLUMN IF NOT EXISTS reward_status TEXT NOT NULL DEFAULT 'pending';
  ALTER TABLE preregistrations ADD COLUMN IF NOT EXISTS reward_paid_at TIMESTAMPTZ;
  DO $$ BEGIN
    ALTER TABLE preregistrations ADD CONSTRAINT preregistrations_reward_status_check
      CHECK (reward_status IN ('pending', 'eligible', 'paid', 'rejected'));
  EXCEPTION WHEN duplicate_object THEN NULL;
  END $$;
  CREATE UNIQUE INDEX IF NOT EXISTS idx_prereg_app_user_id ON preregistrations (app_user_id) WHERE app_user_id IS NOT NULL;

  -- Referral program spec section 7: a normalized relationship row per
  -- successful referral, kept alongside (not instead of) preregistrations
  -- .referred_by_id — this is what makes per-referrer aggregation (count,
  -- ranking, reward status) a straight query instead of a self-join, and
  -- gives referral rewards their own payout lifecycle independent of the
  -- referred user's own signup reward. The UNIQUE on referred_preregistration_id
  -- enforces "one referrer per user" at the DB level, not just in application code.
  CREATE TABLE IF NOT EXISTS referrals (
    id SERIAL PRIMARY KEY,
    referrer_preregistration_id INTEGER NOT NULL REFERENCES preregistrations(id),
    referred_preregistration_id INTEGER NOT NULL UNIQUE REFERENCES preregistrations(id),
    referral_code TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'eligible', 'paid', 'rejected')),
    reward_amount_referrer INTEGER NOT NULL DEFAULT 100,
    reward_amount_referred INTEGER NOT NULL DEFAULT 100,
    reward_paid_at TIMESTAMPTZ
  );
  CREATE INDEX IF NOT EXISTS idx_referrals_referrer ON referrals (referrer_preregistration_id);
  CREATE INDEX IF NOT EXISTS idx_referrals_code ON referrals (referral_code);

  -- Fandom-base-account invite codes (X/Twitter fan accounts), distinct from
  -- the personal per-registrant codes above: one base partner can be shared
  -- by an unlimited number of fans, carries no "self-referral" concept, and
  -- is tracked separately so admin can see which base account is actually
  -- driving sign-ups for a given fandom. code is matched case-insensitively
  -- (see idx_base_partners_code) so a fan typing lowercase still matches.
  CREATE TABLE IF NOT EXISTS base_partners (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    x_handle TEXT,
    fandom TEXT NOT NULL,
    code TEXT NOT NULL,
    target_count INTEGER,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  CREATE UNIQUE INDEX IF NOT EXISTS idx_base_partners_code ON base_partners (upper(code));
  CREATE INDEX IF NOT EXISTS idx_base_partners_fandom ON base_partners (fandom);

  -- Nullable: only set when the invite code entered at sign-up resolved to a
  -- base partner rather than another fan's personal code (see
  -- lib/prereg.ts). ip is new here too — previously only logged per-attempt
  -- in rate_limit_log, never persisted on the successful registration itself,
  -- which made "same IP, several sign-ups in a short window" unanswerable
  -- without this column. Already covered by the existing privacy policy's
  -- IP/fraud-detection disclosure (lib/legal-content.ts), so no copy change
  -- needed.
  ALTER TABLE preregistrations ADD COLUMN IF NOT EXISTS base_partner_id INTEGER REFERENCES base_partners(id);
  ALTER TABLE preregistrations ADD COLUMN IF NOT EXISTS ip TEXT;
  CREATE INDEX IF NOT EXISTS idx_prereg_base_partner ON preregistrations (base_partner_id);
  CREATE INDEX IF NOT EXISTS idx_prereg_ip_created ON preregistrations (ip, created_at);

  -- Optional public per-fandom pre-registration goal (doc: public progress
  -- bar, flagged off by default via SHOW_FANDOM_PROGRESS). Deliberately its
  -- own arbitrary admin-set number, independent of any individual base
  -- partner's own target_count above.
  ALTER TABLE artists ADD COLUMN IF NOT EXISTS prereg_goal INTEGER;

  -- Ranking-event safety (fandom-ranking review): email ownership
  -- verification and a manual admin exclusion flag. Neither blocks base
  -- registration, the POP reward, or the PRE-REG BADGE — they only gate
  -- what's allowed to count toward a public ranking/progress number that
  -- has real money (ad-budget rewards) attached. See getVerifiedArtistCounts
  -- / getFandomProgress in lib/artist-registry.ts.
  ALTER TABLE preregistrations ADD COLUMN IF NOT EXISTS email_verify_token TEXT;
  ALTER TABLE preregistrations ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ;
  ALTER TABLE preregistrations ADD COLUMN IF NOT EXISTS email_resend_at TIMESTAMPTZ;
  CREATE UNIQUE INDEX IF NOT EXISTS idx_prereg_verify_token ON preregistrations (email_verify_token) WHERE email_verify_token IS NOT NULL;
  ALTER TABLE preregistrations ADD COLUMN IF NOT EXISTS excluded_from_ranking BOOLEAN NOT NULL DEFAULT false;

  -- Admin-configured fandom ranking event (Phase 2 of the ranking-event
  -- review): one row per event. A fresh event starts 'draft' (not shown
  -- anywhere), admin flips it 'active' to go live, and 'finalized' freezes
  -- its standing into ranking_event_results below so the public ranking
  -- never moves again after the event ends, no matter what later happens to
  -- the underlying registrations (deletions, re-verification, etc).
  CREATE TABLE IF NOT EXISTS ranking_events (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    start_at TIMESTAMPTZ,
    end_at TIMESTAMPTZ,
    visibility_mode TEXT NOT NULL DEFAULT 'manual' CHECK (visibility_mode IN ('manual', 'auto')),
    is_visible BOOLEAN NOT NULL DEFAULT false,
    -- false = only count registrations created at/after start_at (a fresh
    -- cohort for this event); true = count every eligible registration ever
    -- made, including ones from before the event existed.
    include_existing_registrants BOOLEAN NOT NULL DEFAULT true,
    reward_first INTEGER NOT NULL DEFAULT 0,
    reward_second INTEGER NOT NULL DEFAULT 0,
    reward_third INTEGER NOT NULL DEFAULT 0,
    reward_fourth_to_tenth INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'finalized')),
    finalized_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  -- Written once, at finalize time (see finalizeRankingEvent) — a frozen
  -- snapshot, never recomputed, which is the whole point of freezing.
  CREATE TABLE IF NOT EXISTS ranking_event_results (
    id SERIAL PRIMARY KEY,
    ranking_event_id INTEGER NOT NULL REFERENCES ranking_events(id),
    artist_id INTEGER NOT NULL REFERENCES artists(id),
    artist_name TEXT NOT NULL,
    rank INTEGER NOT NULL,
    count INTEGER NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  CREATE INDEX IF NOT EXISTS idx_ranking_event_results_event ON ranking_event_results (ranking_event_id);

  -- GENESIS review section 4: core terms (rewards/window/registrant-
  -- inclusion) are locked once an event leaves 'draft' (see
  -- lib/ranking-events.ts's CoreFieldsLockedError), but an admin can still
  -- force one through with a required reason — this is that history, kept
  -- forever, never editable itself.
  CREATE TABLE IF NOT EXISTS ranking_event_audit_log (
    id SERIAL PRIMARY KEY,
    ranking_event_id INTEGER NOT NULL REFERENCES ranking_events(id),
    changed_fields JSONB NOT NULL,
    reason TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  CREATE INDEX IF NOT EXISTS idx_ranking_event_audit_log_event ON ranking_event_audit_log (ranking_event_id);

  -- Brute-force lockout for the shared ADMIN_PASSWORD (see
  -- lib/admin-auth.ts's checkAdminAuth) — there was previously no limit at
  -- all on failed attempts. One row per client IP; fail_count resets to 0
  -- on any correct password, and crossing MAX_ATTEMPTS sets locked_until
  -- instead of growing forever.
  CREATE TABLE IF NOT EXISTS admin_login_attempts (
    ip TEXT PRIMARY KEY,
    fail_count INTEGER NOT NULL DEFAULT 0,
    locked_until TIMESTAMPTZ,
    last_attempt_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
`;

// Cached across hot-reloads/invocations within the same process so we don't
// reopen the pool (or re-run the idempotent schema check) on every call.
export function getPool(): Pool {
  if (!global.__fanuzuPool) {
    global.__fanuzuPool = createPool();
  }
  return global.__fanuzuPool;
}

// A process-local promise cannot coordinate cold starts across serverless
// containers. Persist the exact schema version in the database so readers
// normally perform only a cheap read, not repeated CREATE/ALTER operations.
// A changed schema script automatically gets a new version.
const SCHEMA_VERSION = createHash('sha256').update(SCHEMA_SQL).digest('hex');

async function schemaVersionApplied(db: Pool | PoolClient): Promise<boolean> {
  const check = await db.query<{ present: boolean }>(
    "SELECT to_regclass('public.fanuzu_schema_migrations') IS NOT NULL AS present"
  );
  if (!check.rows[0]?.present) return false;
  const result = await db.query(
    'SELECT 1 FROM public.fanuzu_schema_migrations WHERE version = $1',
    [SCHEMA_VERSION]
  );
  return result.rows.length > 0;
}

async function runSchemaMigration(): Promise<void> {
  const pool = getPool();
  if (await schemaVersionApplied(pool)) return;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Serialize migration attempts across containers/prod deployments.
    // Transaction-scoped advisory locks work through the transaction pooler.
    await client.query("SELECT pg_advisory_xact_lock(hashtext('fanuzu_schema_migration'))");
    // A peer may have finished while this transaction waited for the lock.
    if (!(await schemaVersionApplied(client))) {
      await client.query(`
        CREATE TABLE IF NOT EXISTS public.fanuzu_schema_migrations (
          version TEXT PRIMARY KEY,
          applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `);
      await client.query(SCHEMA_SQL);
      await client.query(
        'INSERT INTO public.fanuzu_schema_migrations (version) VALUES ($1) ON CONFLICT DO NOTHING',
        [SCHEMA_VERSION]
      );
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// A previous deployment may still be serving reads when the first migration
// runs. Retry only explicit PostgreSQL concurrency failures; do not disguise
// configuration or schema errors as successful initialization.
async function runSchemaMigrationWithRetry(): Promise<void> {
  for (let attempt = 0; ; attempt++) {
    try {
      await runSchemaMigration();
      return;
    } catch (err) {
      const code = (err as { code?: string }).code;
      if (attempt >= 2 || (code !== '40P01' && code !== '40001')) throw err;
      await new Promise<void>((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
    }
  }
}

export function ensureSchema(): Promise<void> {
  if (!global.__fanuzuMigration) {
    global.__fanuzuMigration = runSchemaMigrationWithRetry().catch((err) => {
      // Don't cache a failed migration forever for this container's
      // lifetime — a transient error (e.g. losing the deadlock race once)
      // should let the next call try again instead of every request
      // failing until the next cold start.
      global.__fanuzuMigration = undefined;
      throw err;
    });
  }
  return global.__fanuzuMigration;
}
