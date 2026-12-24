// Server-only: everything that touches the artists table. Never import this
// from a client component — import lib/artists.ts instead for the
// client-safe constants (POPULAR_ARTISTS, normalizeArtistSlug).
import { ensureSchema, getPool } from './db';
import { normalizeArtistSlug } from './artists';

export type OfficialStatus = 'unofficial' | 'pending' | 'official';

export interface ArtistRecord {
  id: number;
  slug: string;
  artistName: string;
  fandomName: string | null;
  agency: string | null;
  officialStatus: OfficialStatus;
  logoLicense: boolean;
  logoUrl: string | null;
  imageLicense: boolean;
  heroImageUrl: string | null;
  preregGoal: number | null;
  // Whether this row shows up in the public ArtistSelect picker (see
  // app/api/artists/list) — distinct from merely existing in the registry.
  // See the migration comment in lib/db.ts for why that distinction exists.
  publiclyListed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ArtistWithCount extends ArtistRecord {
  preregCount: number;
}

// What the public-facing UI is allowed to know about an artist. Deliberately
// narrower than ArtistRecord — a component that only has an ArtistBadge
// physically cannot render an unlicensed logo, because there's no field to
// read it from.
export interface ArtistBadge {
  isOfficial: boolean;
  logoUrl: string | null;
  heroImageUrl: string | null;
}

interface ArtistRow {
  id: number;
  slug: string;
  artist_name: string;
  fandom_name: string | null;
  agency: string | null;
  official_status: OfficialStatus;
  logo_license: boolean;
  logo_url: string | null;
  image_license: boolean;
  hero_image_url: string | null;
  prereg_goal: number | null;
  publicly_listed: boolean;
  created_at: string;
  updated_at: string;
}

function mapRow(row: ArtistRow): ArtistRecord {
  return {
    id: row.id,
    slug: row.slug,
    artistName: row.artist_name,
    fandomName: row.fandom_name,
    agency: row.agency,
    officialStatus: row.official_status,
    logoLicense: row.logo_license,
    logoUrl: row.logo_url,
    imageLicense: row.image_license,
    heroImageUrl: row.hero_image_url,
    preregGoal: row.prereg_goal,
    publiclyListed: row.publicly_listed,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getArtistBySlug(name: string): Promise<ArtistRecord | null> {
  await ensureSchema();
  const pool = getPool();
  const slug = normalizeArtistSlug(name);
  const { rows } = await pool.query<ArtistRow>('SELECT * FROM artists WHERE slug = $1', [slug]);
  return rows[0] ? mapRow(rows[0]) : null;
}

// The gate this whole table exists for: an OFFICIAL badge or a licensed
// asset URL only ever comes out of this function, and only when the
// matching license flag is true. official_status alone never unlocks an
// asset — a confirmed partnership and cleared asset licensing are tracked
// (and gated) independently.
export function getArtistBadge(artist: ArtistRecord | null): ArtistBadge {
  if (!artist) return { isOfficial: false, logoUrl: null, heroImageUrl: null };
  return {
    isOfficial: artist.officialStatus === 'official',
    logoUrl: artist.logoLicense ? artist.logoUrl : null,
    heroImageUrl: artist.imageLicense ? artist.heroImageUrl : null,
  };
}

// Admin-only: every registry row plus how many fans have pre-registered for
// it (including registrations for custom-typed names that got linked to
// this row after the fact — see updateArtist / the admin "link" flow).
export async function listArtistsWithCounts(): Promise<ArtistWithCount[]> {
  await ensureSchema();
  const pool = getPool();
  const { rows } = await pool.query<ArtistRow & { prereg_count: string }>(
    `SELECT a.*, COUNT(p.id) AS prereg_count
     FROM artists a
     LEFT JOIN preregistrations p ON p.artist_id = a.id
     GROUP BY a.id
     ORDER BY a.artist_name ASC`
  );
  return rows.map((r) => ({ ...mapRow(r), preregCount: Number(r.prereg_count) }));
}

export interface FandomProgressRow {
  fandom: string;
  count: number;
  goal: number;
}

// Public (behind the SHOW_FANDOM_PROGRESS flag — see
// app/api/prereg/fandom-progress): only the fandoms an admin has given a
// goal to, and only the artist name + aggregate count — never a base
// partner's or individual's data (doc requirement 6). The count only
// includes rows that pass the same "safe to show publicly" bar as
// getVerifiedArtistCounts below (verified email, not admin-excluded) —
// see that function's comment for why.
export async function getFandomProgress(): Promise<FandomProgressRow[]> {
  await ensureSchema();
  const pool = getPool();
  const { rows } = await pool.query<{ artist_name: string; prereg_goal: number; count: string }>(
    `SELECT a.artist_name, a.prereg_goal, COUNT(p.id) AS count
     FROM artists a
     LEFT JOIN preregistrations p
       ON p.artist_id = a.id AND p.email_verified_at IS NOT NULL AND p.excluded_from_ranking = false
     WHERE a.prereg_goal IS NOT NULL
     GROUP BY a.id
     ORDER BY a.artist_name ASC`
  );
  return rows.map((r) => ({ fandom: r.artist_name, count: Number(r.count), goal: r.prereg_goal }));
}

export interface VerifiedArtistCount {
  artist: string;
  count: number;
}

// Backs any PUBLIC ranking (see app/api/prereg/ranking) — deliberately
// separate from lib/prereg.ts's getArtistCounts (which admin stats use and
// which intentionally counts everything, unfiltered, for operational
// visibility). A ranking with real rewards attached needs a stricter bar:
//   - email_verified_at IS NOT NULL — unverified rows can't be confirmed to
//     be a real, owned inbox (see verifyPreregEmail).
//   - artist_id IS NOT NULL — only registrations linked to a registry artist
//     count, so the same fandom typed under different free-text spellings
//     can't fragment into separate ranking entries (or an admin can't yet
//     merge a typo'd entry into the right one). A fan's own registration,
//     reward, and badge are completely unaffected either way — this only
//     affects whether their tap is visible in the public ranking.
//   - excluded_from_ranking = false — an admin's manual fraud/test flag.
//
// LEFT JOIN (not JOIN) deliberately includes every registry artist, even
// ones with zero qualifying registrations — so a fan searching for an
// artist that just hasn't taken off yet still finds it (ranking-event
// review item 4) rather than a search that looks broken. Ties are broken
// by whoever reached that count first (earliest of their qualifying rows),
// falling back to artist name for the true all-zero group so the order is
// fully deterministic rather than whatever Postgres feels like returning.
export async function getVerifiedArtistCounts(): Promise<VerifiedArtistCount[]> {
  await ensureSchema();
  const pool = getPool();
  const { rows } = await pool.query<{ artist_name: string; count: string }>(
    `SELECT a.artist_name, COUNT(p.id) AS count
     FROM artists a
     LEFT JOIN preregistrations p
       ON p.artist_id = a.id AND p.email_verified_at IS NOT NULL AND p.excluded_from_ranking = false
     GROUP BY a.id
     ORDER BY COUNT(p.id) DESC, MAX(p.created_at) ASC NULLS LAST, a.artist_name ASC`
  );
  return rows.map((r) => ({ artist: r.artist_name, count: Number(r.count) }));
}

export interface PromotedArtist {
  artist: ArtistRecord;
  // How many existing preregistrations (typed before this row existed,
  // left unlinked per the doc comment on preregistrations.artist_id) just
  // got linked and therefore started counting toward the public ranking.
  linkedCount: number;
}

// Promotes a fan-typed custom artist name — one that never matched an
// existing row via getArtistBySlug (see lib/prereg.ts), so it stayed
// invisible to the public ranking — into a real registry row, from the
// admin's "아티스트별 사전등록" list. Deliberately a manual, one-at-a-time
// admin action rather than automatic on every custom submission: the same
// fandom typed under different spellings would otherwise fragment into
// separate competing ranking entries with no way to merge them back (see
// getVerifiedArtistCounts), and this is a cash-prize ranking — anyone
// could otherwise spin up a junk/offensive entry with zero review.
// ON CONFLICT is a no-op update (not DO NOTHING) so it still returns the
// row if two admins promote the same name at once, rather than erroring.
export async function createArtistFromCustomName(rawName: string): Promise<PromotedArtist> {
  await ensureSchema();
  const pool = getPool();
  const name = rawName.trim();
  const slug = normalizeArtistSlug(name);

  // publicly_listed: true both on insert and on an existing-row conflict —
  // an admin clicking "등록하기" is an explicit decision this name belongs
  // in the public picker now, even if the slug happened to collide with an
  // old row that wasn't publicly listed (e.g. a retired POPULAR_ARTISTS
  // entry — see the lib/db.ts migration comment).
  const { rows } = await pool.query<ArtistRow>(
    `INSERT INTO artists (slug, artist_name, publicly_listed)
     VALUES ($1, $2, true)
     ON CONFLICT (slug) DO UPDATE SET publicly_listed = true
     RETURNING *`,
    [slug, name]
  );
  const artist = mapRow(rows[0]);

  const result = await pool.query(
    `UPDATE preregistrations SET artist_id = $1
     WHERE artist_name_normalized = $2 AND artist_id IS NULL`,
    [artist.id, slug]
  );

  return { artist, linkedCount: result.rowCount ?? 0 };
}

// Backs the public GET /api/artists/list that ArtistSelect.tsx fetches to
// show admin-promoted custom artists alongside POPULAR_ARTISTS. Only rows
// with publicly_listed = true — NOT every registry row, which would also
// resurface rows kept around purely for data integrity (old
// pre-registrations' artist_id) after being deliberately dropped from the
// picker, like NCT/TWICE. See the lib/db.ts migration comment.
export async function getPubliclyListedArtistNames(): Promise<string[]> {
  await ensureSchema();
  const pool = getPool();
  const { rows } = await pool.query<{ artist_name: string }>(
    'SELECT artist_name FROM artists WHERE publicly_listed = true ORDER BY artist_name ASC'
  );
  return rows.map((r) => r.artist_name);
}

export interface ArtistUpdateInput {
  fandomName?: string | null;
  agency?: string | null;
  officialStatus?: OfficialStatus;
  logoLicense?: boolean;
  logoUrl?: string | null;
  imageLicense?: boolean;
  heroImageUrl?: string | null;
  // Arbitrary admin-set target for the optional public progress bar (see
  // app/api/prereg/fandom-progress) — null hides this fandom from it.
  preregGoal?: number | null;
}

// Admin-only: partial update, `updated_at` bumped automatically. Never
// touches slug/artist_name — renaming an artist post-launch is a bigger
// decision than this form should make casually.
export async function updateArtist(id: number, input: ArtistUpdateInput): Promise<ArtistRecord | null> {
  await ensureSchema();
  const pool = getPool();

  const fields: string[] = [];
  const values: unknown[] = [];
  let i = 1;
  const set = (col: string, val: unknown) => {
    fields.push(`${col} = $${i++}`);
    values.push(val);
  };
  if (input.fandomName !== undefined) set('fandom_name', input.fandomName);
  if (input.agency !== undefined) set('agency', input.agency);
  if (input.officialStatus !== undefined) set('official_status', input.officialStatus);
  if (input.logoLicense !== undefined) set('logo_license', input.logoLicense);
  if (input.logoUrl !== undefined) set('logo_url', input.logoUrl);
  if (input.imageLicense !== undefined) set('image_license', input.imageLicense);
  if (input.heroImageUrl !== undefined) set('hero_image_url', input.heroImageUrl);
  if (input.preregGoal !== undefined) set('prereg_goal', input.preregGoal);

  if (fields.length === 0) {
    const { rows } = await pool.query<ArtistRow>('SELECT * FROM artists WHERE id = $1', [id]);
    return rows[0] ? mapRow(rows[0]) : null;
  }

  fields.push('updated_at = now()');
  values.push(id);
  const { rows } = await pool.query<ArtistRow>(
    `UPDATE artists SET ${fields.join(', ')} WHERE id = $${i} RETURNING *`,
    values
  );
  return rows[0] ? mapRow(rows[0]) : null;
}

export interface ArtistLandingData {
  artist: ArtistRecord;
  badge: ArtistBadge;
  // Only populated when SHOW_FANDOM_PROGRESS is on AND an admin set this
  // artist's preregGoal — same public gate getFandomProgress already
  // uses elsewhere (app/api/prereg/fandom-progress), reused here rather
  // than inventing a second rule for when raw numbers are safe to show.
  progress: { count: number; goal: number } | null;
  // Artist landing pages exist only for registry rows, never fabricated
  // from arbitrary free-text input — but a brand-new row with nothing
  // attached yet (no official status, no fandom name, no registrations)
  // still shouldn't be indexed as if it were a real content page.
  hasRealContent: boolean;
}

// Single data loader for the public artist landing page
// (app/(home)/artists/[slug], app/(intl)/[locale]/artists/[slug]) —
// returns null when the slug doesn't match a registry row, which the
// caller turns into a 404 rather than ever synthesizing a page for an
// artist nobody on the team has added.
export async function getArtistLandingData(urlSlugOrName: string): Promise<ArtistLandingData | null> {
  const artist = await getArtistBySlug(urlSlugOrName);
  if (!artist) return null;

  const badge = getArtistBadge(artist);

  let progress: ArtistLandingData['progress'] = null;
  if (process.env.SHOW_FANDOM_PROGRESS === 'true' && artist.preregGoal !== null) {
    const fandoms = await getFandomProgress();
    const match = fandoms.find((f) => f.fandom === artist.artistName);
    if (match) progress = { count: match.count, goal: match.goal };
  }

  const counts = await getVerifiedArtistCounts();
  const countEntry = counts.find((c) => c.artist === artist.artistName);
  const hasRealContent = artist.officialStatus !== 'unofficial' || !!artist.fandomName || (countEntry?.count ?? 0) > 0;

  return { artist, badge, progress, hasRealContent };
}
