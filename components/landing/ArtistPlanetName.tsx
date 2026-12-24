// Display-only brand suffix. Never use this component's text as an artist ID,
// signup payload, URL slug, or ranking key.
export default function ArtistPlanetName({ artist }: { artist: string }) {
  return (
    <span style={{ display: 'inline-block', maxWidth: '100%', minWidth: 0, whiteSpace: 'normal', overflowWrap: 'anywhere', lineHeight: 1.3 }}>
      {artist}{' '}
      <span style={{ color: '#B39AE8', fontSize: 'max(10px, .75em)', fontWeight: 700, letterSpacing: '.07em', whiteSpace: 'nowrap' }}>PLANET</span>
    </span>
  );
}
