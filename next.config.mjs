/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Baseline hardening only — no Content-Security-Policy here yet. CSP needs
  // every external host already in use (GA4, Meta/TikTok/X pixels, Google
  // Fonts) enumerated and tested live first; shipping one blind risks
  // silently breaking the ad conversion tracking real ad spend depends on.
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          // No page on this site is meant to be framed by another origin.
          { key: 'X-Frame-Options', value: 'DENY' },
          // Stops a response from being executed/rendered as a different
          // content type than what the server declared.
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          // Full referrer only same-origin; cross-origin requests (incl.
          // the ad pixels) get just the origin, never the full path/query
          // (which can carry ref codes, UTM params, etc).
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          // Denies browser features this site never uses; camera/
          // microphone/geolocation are all already handled server-side
          // (Vercel's geo header) or not used at all.
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
