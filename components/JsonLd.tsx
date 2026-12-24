// Server component — renders one <script type="application/ld+json">.
// data can carry fan-typed text (an artist's own artistName, including
// ones promoted from a free-text "custom artist" field — see
// lib/artist-registry.ts's createArtistFromCustomName): JSON.stringify
// does NOT escape "</", so a name containing literal "</script><script>…"
// would otherwise close this tag early and run as real markup. Escaping
// every "<" to \u003c (valid inside a JSON string, never rendered back by
// JSON.parse or structured-data consumers) closes that off entirely.
export default function JsonLd({ data }: { data: object }) {
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
