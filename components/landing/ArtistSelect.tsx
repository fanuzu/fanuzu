'use client';

import { useEffect, useState } from 'react';
import { useLang } from '@/components/providers/LangProvider';
import { POPULAR_ARTISTS, normalizeArtistSlug } from '@/lib/artists';
import ArtistRanking from './ArtistRanking';
import ArtistPlanetName from './ArtistPlanetName';

const pillStyle: React.CSSProperties = {
  position: 'relative',
  background: 'linear-gradient(160deg,rgba(255,255,255,.07),rgba(255,255,255,.02))',
  border: '1px solid rgba(255,255,255,.12)',
  borderRadius: 14,
  padding: '17px 10px',
  color: '#F5F3FF',
  fontSize: 'clamp(12px,3.6vw,14.5px)',
  fontWeight: 700,
  fontFamily: 'inherit',
  cursor: 'pointer',
  textAlign: 'center',
  overflowWrap: 'anywhere',
  wordBreak: 'break-word',
  transition: 'transform .15s ease, box-shadow .15s ease, border-color .15s ease',
};

const newBadgeStyle: React.CSSProperties = {
  position: 'absolute',
  top: -7,
  right: -7,
  background: 'linear-gradient(135deg,#FF7DDD,#9675F5)',
  color: '#080914',
  fontSize: 9.5,
  fontWeight: 800,
  letterSpacing: '.04em',
  padding: '3px 7px',
  borderRadius: 999,
  boxShadow: '0 2px 6px rgba(0,0,0,.35)',
};

export default function ArtistSelect({
  onConfirm,
  headingId,
  onOpenInvitation,
}: {
  onConfirm: (artist: string) => void;
  headingId?: string;
  onOpenInvitation?: () => void;
}) {
  const { tr } = useLang();
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customText, setCustomText] = useState('');
  // POPULAR_ARTISTS renders instantly (no server round trip, no hydration
  // risk — identical on server and first client render). Anything an
  // admin has since promoted from a fan's free-typed "custom artist" name
  // (see lib/artist-registry.ts's createArtistFromCustomName) only lives
  // in the DB registry, so it's fetched after mount and appended here —
  // without this, a promoted name stayed invisible to every fan after the
  // one who originally typed it, only ever reachable again through "다른
  // 우주에서 오셨나요" custom input.
  const [extraArtists, setExtraArtists] = useState<string[]>([]);
  useEffect(() => {
    fetch('/api/artists/list')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { artists?: string[] } | null) => {
        if (!data?.artists) return;
        const known = new Set(POPULAR_ARTISTS.map(normalizeArtistSlug));
        setExtraArtists(data.artists.filter((name) => !known.has(normalizeArtistSlug(name))));
      })
      .catch(() => {});
  }, []);
  const displayedArtists = [...POPULAR_ARTISTS, ...extraArtists];

  return (
    <div style={{ maxWidth: 640, margin: '0 auto', textAlign: 'center' }}>
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 8,
          background: 'rgba(255,125,221,.1)',
          border: '1px solid rgba(255,125,221,.3)',
          padding: '7px 14px',
          borderRadius: 999,
          fontSize: 11.5,
          letterSpacing: '.08em',
          color: '#FF7DDD',
          fontWeight: 700,
          marginBottom: 18,
        }}
      >
        <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#FF7DDD', flex: '0 0 auto' }} />
        {tr.prereg.statusBadge}
      </div>
      <h2
        id={headingId}
        className="gradient-text headline-font"
        style={{
          fontSize: 'clamp(28px,4.6vw,38px)',
          lineHeight: 1.3,
          fontWeight: 800,
          margin: '0 0 12px',
          backgroundImage: 'linear-gradient(90deg,#F5F3FF,var(--planet-a1) 60%,var(--planet-a2))',
        }}
      >
        ✨ {tr.prereg.selectTitle}
      </h2>
      <p style={{ fontSize: 14.5, color: '#B8AFC4', margin: '0 0 22px' }}>{tr.prereg.selectSub}</p>

      {onOpenInvitation && (
        <button type="button" onClick={onOpenInvitation} style={{ display: 'inline-flex', margin: '0 0 20px', background: 'rgba(255,125,221,.08)', border: '1px solid rgba(255,125,221,.25)', borderRadius: 999, color: '#D8C9FF', fontWeight: 650, padding: '10px 16px', fontSize: 13, lineHeight: 1.4, cursor: 'pointer', fontFamily: 'inherit' }}>
          {tr.prereg.openInvitation}
        </button>
      )}

      <ArtistRanking />

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit,minmax(120px,1fr))',
          gap: 10,
          textAlign: 'left',
        }}
      >
        {displayedArtists.map((artist, i) => (
          <button
            key={artist}
            onClick={() => onConfirm(artist)}
            className="artist-pill"
            style={{ ...pillStyle, animation: `fadeUp .4s ease-out ${Math.min(i, 12) * 0.03}s both` }}
          >
            {/* extraArtists are exactly the ones a fan couldn't have tapped
                before — they only just got promoted from someone's custom-
                typed name (see lib/artist-registry.ts's
                createArtistFromCustomName) — worth flagging so returning
                fans notice their fandom showed up. */}
            {extraArtists.includes(artist) && <span style={newBadgeStyle}>NEW</span>}
            <ArtistPlanetName artist={artist} />
          </button>
        ))}
        <button
          onClick={() => setShowCustomInput(true)}
          className="artist-pill"
          style={{
            ...pillStyle,
            color: '#B8AFC4',
            border: '1px dashed rgba(255,255,255,.16)',
            animation: `fadeUp .4s ease-out ${Math.min(displayedArtists.length, 12) * 0.03}s both`,
          }}
        >
          {tr.prereg.selectOther}
        </button>
      </div>

      {showCustomInput && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (customText.trim()) onConfirm(customText.trim());
          }}
          style={{ display: 'flex', gap: 10, marginTop: 16 }}
        >
          <input
            type="text"
            autoFocus
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            placeholder={tr.prereg.artistPlaceholder}
            style={{
              flex: 1,
              background: 'rgba(255,255,255,.06)',
              border: '1px solid rgba(255,255,255,.14)',
              borderRadius: 12,
              padding: '13px 16px',
              color: '#F5F3FF',
              fontSize: 14.5,
              fontFamily: 'inherit',
              outline: 'none',
            }}
          />
          <button
            type="submit"
            disabled={!customText.trim()}
            style={{
              background: 'linear-gradient(135deg,#FF7DDD,#9675F5)',
              color: '#080914',
              fontWeight: 700,
              fontSize: 14,
              padding: '13px 22px',
              border: 'none',
              borderRadius: 12,
              cursor: 'pointer',
              fontFamily: 'inherit',
              opacity: customText.trim() ? 1 : 0.5,
              whiteSpace: 'nowrap',
            }}
          >
            {tr.prereg.selectConfirm}
          </button>
        </form>
      )}
    </div>
  );
}
