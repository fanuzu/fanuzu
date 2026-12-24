// Client-safe: constants and pure functions only. Anything that touches the
// database lives in lib/artist-registry.ts instead — this file gets
// imported by client components (ArtistSelect.tsx), and pulling in lib/db's
// `pg` import here would drag Node-only modules (tls, net...) into the
// browser bundle.

// Proper nouns — group names stay identical across every locale, same as
// how the rest of the site treats stylized English brand terms.
export const POPULAR_ARTISTS: string[] = [
  'BTS',
  'BLACKPINK',
  'TWICE',
  'Stray Kids',
  'SEVENTEEN',
  'aespa',
  'IVE',
  'ENHYPEN',
  'ATEEZ',
  'LE SSERAFIM',
  'BABYMONSTER',
  'RIIZE',
  'BOYNEXTDOOR',
  'ILLIT',
  'TWS',
  'CORTIS',
  'Hearts2Hearts',
  'A2O LITE',
  'RESCENE',
];

// Same normalization preregistrations.artist_name_normalized has always
// used — artists.slug is written with this so a fan's typed-in artist name
// and the registry row for that artist line up without a separate mapping
// table.
export function normalizeArtistSlug(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

// URL-path form of the same normalization (artists.slug keeps spaces,
// which can't go in a URL path segment) — used by the artist landing
// pages (/[locale]/artists/[slug]). Reversible back to the DB slug by
// swapping hyphens for spaces, which is exact as long as no artist name
// itself contains a literal hyphen (true of the current registry).
export function toUrlSlug(name: string): string {
  return normalizeArtistSlug(name).replace(/\s+/g, '-');
}

export function fromUrlSlug(segment: string): string {
  return segment.replace(/-/g, ' ');
}
