import type { Metadata, Viewport } from 'next';
import { LANGS, type Lang } from './i18n';
import { HREFLANG_TAG, OG_LOCALE, localePath } from './locale';
import { buildStructuredData, buildEventStructuredData } from './structured-data';
import { SITE_URL } from './site';

export { SITE_URL };

// The site-wide default share-link image (app/opengraph-image.png, a
// static 1024x1024 file — not Next's auto-wired file-convention image,
// which turned out NOT to reliably compose with this file's own
// generateMetadata once the app moved to route groups: no og:image tag
// at all was being emitted for the plain home page. Stated explicitly
// here instead, so every page's metadata is self-contained and correct
// regardless of that file-convention's scoping behavior.
const DEFAULT_OG_IMAGE = { url: `${SITE_URL}/opengraph-image.png`, width: 1024, height: 1024 };

// Shared by every route group's root layout — Next 14 moved themeColor
// off the `metadata` export (deprecated there) onto this separate one.
export const siteViewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#080914',
};

// Short, locale-appropriate title/description per language — previously
// the root layout hardcoded a single Korean title + English description
// for every visitor regardless of language. These double as the OG/
// Twitter card copy. Phrasing follows the confirmed 9-language brand
// slogan table (ranking-section subtitle unification).
const SEO_META: Record<Lang, { title: string; description: string; artistTitle: (artist: string) => string; artistDescription: (artist: string) => string }> = {
  ko: {
    title: "FANUZU | 같은 최애, 함께하는 팬심",
    description: "같은 최애를 좋아하는 팬들과 함께 팬덤 행성을 키워요. 무료 사전등록으로 팬덤의 응원 광고 도전에 참여하세요.",
    artistTitle: (artist) => `FANUZU | ${artist} 팬덤에 함께해요`,
    artistDescription: (artist) => `${artist}를 응원하는 팬들과 함께해요. 무료 사전등록하고 우리 팬덤의 행성을 함께 키워요.`,
  },
  en: {
    title: "FANUZU | Same Bias, One Fandom",
    description: "Meet fans who love the same K-pop artist. Pre-register for free and grow your shared fandom planet together.",
    artistTitle: (artist) => `FANUZU | Join ${artist}’s fandom`,
    artistDescription: (artist) => `Calling all ${artist} fans! Pre-register for free and grow your shared fandom planet together.`,
  },
  ja: {
    title: "FANUZU | 同じ推し、同じ想い。",
    description: "同じ推しを応援する仲間とつながり、ひとつのファンダムの星を育てよう。今すぐ無料で事前登録。",
    artistTitle: (artist) => `FANUZU | ${artist}推しのみんな、集合！`,
    artistDescription: (artist) => `${artist}を応援する仲間と一緒に。無料で事前登録して、みんなでファンダムの星を育てよう。`,
  },
  es: {
    title: "FANUZU | Un mismo bias, un mismo fandom",
    description: "Encuentra fans de tu mismo artista K-pop. Preinscríbete gratis y hagan crecer juntos el planeta de su fandom.",
    artistTitle: (artist) => `FANUZU | Únete al fandom de ${artist}`,
    artistDescription: (artist) => `¡Fans de ${artist}, únanse! Preinscríbete gratis y haz crecer el planeta del fandom con otros fans.`,
  },
  zhHans: {
    title: "FANUZU | 同一个爱豆，同一份热爱",
    description: "和喜欢同一个爱豆的同担相聚，一起培育粉丝星球。免费预注册，为爱豆一起应援！",
    artistTitle: (artist) => `FANUZU | ${artist} 的粉丝集合啦！`,
    artistDescription: (artist) => `和喜欢 ${artist} 的同担一起加入，免费预注册，共同培育粉丝星球。`,
  },
  zhHant: {
    title: "FANUZU | 同一個本命，同一份心意",
    description: "和喜歡同一本命的同好相聚，一起培育粉絲星球。免費預先登記，為本命一起應援！",
    artistTitle: (artist) => `FANUZU | ${artist} 的粉絲集合啦！`,
    artistDescription: (artist) => `和喜歡 ${artist} 的同好一起加入，免費預先登記，共同培育粉絲星球。`,
  },
  id: {
    title: "FANUZU | Satu Bias, Satu Fandom",
    description: "Temukan fans yang mendukung artis K-pop yang sama. Pra-daftar gratis dan tumbuhkan planet fandom bersama.",
    artistTitle: (artist) => `FANUZU | Fans ${artist}, merapat!`,
    artistDescription: (artist) => `Gabung bersama sesama fans ${artist}. Pra-daftar gratis dan tumbuhkan planet fandom bareng di FANUZU.`,
  },
  fil: {
    title: "FANUZU | Iisang Bias, Iisang Fandom",
    description: "Makipag-connect sa kapwa fans ng iisang K-pop artist. Mag-pre-register nang libre at palaguin ang fandom planet together.",
    artistTitle: (artist) => `FANUZU | ${artist} fans, assemble!`,
    artistDescription: (artist) => `Mag-pre-register nang libre kasama ang kapwa fans ng ${artist}. Sama-sama nating palaguin ang fandom planet.`,
  },
  th: {
    title: "FANUZU | เมนเดียวกัน แฟนด้อมเดียวกัน",
    description: "เจอเพื่อนแฟนคลับ K-POP ที่ชอบศิลปินคนเดียวกัน ลงทะเบียนล่วงหน้าฟรี แล้วมาช่วยกันให้ดาวของแฟนด้อมเติบโต",
    artistTitle: (artist) => `FANUZU | แฟน ๆ ${artist} มารวมตัวกัน!`,
    artistDescription: (artist) => `มาซัพพอร์ต ${artist} กับเพื่อนแฟนคลับ ลงทะเบียนล่วงหน้าฟรี แล้วมาช่วยกันให้ดาวของแฟนด้อมเติบโต`,
  },
};

// hreflang + canonical for a given page (home or /ranking), every language
// pointing at its own real URL — the bug being fixed is every language
// pointing at the same URL, which search engines treat as a no-op signal.
// x-default points at the unprefixed root: that's the URL a
// language-less/unmatched visitor actually lands on (doc section 20).
export function buildAlternates(lang: Lang, subpath: string = ''): Metadata['alternates'] {
  const languages: Record<string, string> = {};
  for (const l of LANGS) {
    languages[HREFLANG_TAG[l]] = SITE_URL + localePath(l, subpath);
  }
  languages['x-default'] = SITE_URL + (subpath || '/');
  return {
    canonical: SITE_URL + localePath(lang, subpath),
    languages,
  };
}

// Shared by buildLandingMetadata and buildPageStructuredData so the two
// never quietly drift apart (e.g. a title changed in one but not the
// other, so the page and its JSON-LD disagree about its own name).
export function resolvePageCopy({ lang, subpath, artist }: { lang: Lang; subpath: '' | '/ranking'; artist?: string }) {
  const meta = SEO_META[lang];
  const title = artist ? meta.artistTitle(artist) : meta.title;
  const description = artist ? meta.artistDescription(artist) : meta.description;
  // Absolute, not metadataBase-relative: a statically prerendered locale
  // page (next build's SSG pass has no real request host) would otherwise
  // bake in "http://localhost:3000/api/og" as the og:image URL.
  const ogImage = artist
    ? `${SITE_URL}/api/og?artist=${encodeURIComponent(artist)}`
    : subpath === '/ranking'
    ? `${SITE_URL}/api/og`
    : undefined;
  const url = SITE_URL + localePath(lang, subpath);
  return { title, description, url, ogImage };
}

export function buildLandingMetadata({
  lang,
  subpath,
  artist,
}: {
  lang: Lang;
  subpath: '' | '/ranking';
  artist?: string;
}): Metadata {
  const { title, description, url, ogImage } = resolvePageCopy({ lang, subpath, artist });
  const alternateLocales = LANGS.filter((l) => l !== lang).map((l) => OG_LOCALE[l]);

  return {
    title,
    description,
    alternates: buildAlternates(lang, subpath),
    openGraph: {
      title,
      description,
      url,
      siteName: 'FANUZU',
      type: 'website',
      locale: OG_LOCALE[lang],
      alternateLocale: alternateLocales,
      images: ogImage ? [{ url: ogImage, width: 1200, height: 630 }] : [DEFAULT_OG_IMAGE],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImage ?? DEFAULT_OG_IMAGE.url],
    },
  };
}

export function buildPageStructuredData({ lang, subpath, artist }: { lang: Lang; subpath: '' | '/ranking'; artist?: string }) {
  const { title, description, url } = resolvePageCopy({ lang, subpath, artist });
  return buildStructuredData({ lang, url, title, description });
}

// For the new, templated page types (artist landing pages, ranking-event
// pages) — unlike home/ranking's fixed SEO_META copy, title/description
// here are computed by the caller from per-template copy (see
// lib/artist-landing-copy.ts) since they're parameterized by an artist
// name or event, not one of the 9 fixed strings above.
export function buildGenericMetadata({
  lang,
  subpath,
  title,
  description,
  ogImage,
  noindex,
}: {
  lang: Lang;
  subpath: string;
  title: string;
  description: string;
  ogImage?: string;
  noindex?: boolean;
}): Metadata {
  const url = SITE_URL + localePath(lang, subpath);
  const alternateLocales = LANGS.filter((l) => l !== lang).map((l) => OG_LOCALE[l]);

  return {
    title,
    description,
    alternates: buildAlternates(lang, subpath),
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      title,
      description,
      url,
      siteName: 'FANUZU',
      type: 'website',
      locale: OG_LOCALE[lang],
      alternateLocale: alternateLocales,
      images: ogImage ? [{ url: ogImage, width: 1200, height: 630 }] : [DEFAULT_OG_IMAGE],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImage ?? DEFAULT_OG_IMAGE.url],
    },
  };
}

export function buildGenericStructuredData({
  lang,
  subpath,
  title,
  description,
  about,
}: {
  lang: Lang;
  subpath: string;
  title: string;
  description: string;
  about?: string;
}) {
  const url = SITE_URL + localePath(lang, subpath);
  return buildStructuredData({ lang, url, title, description, about });
}

export function buildEventPageStructuredData({
  lang,
  subpath,
  title,
  description,
  startAt,
  endAt,
  state,
}: {
  lang: Lang;
  subpath: string;
  title: string;
  description: string;
  startAt: string | null;
  endAt: string | null;
  state: 'upcoming' | 'active' | 'ended_pending' | 'finalized';
}) {
  const url = SITE_URL + localePath(lang, subpath);
  return buildEventStructuredData({ lang, url, title, description, startAt, endAt, state });
}
