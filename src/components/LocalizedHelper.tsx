import React from 'react';
import { Anchor, Coffee, Compass, Droplets, LifeBuoy, Shell, Ship, Sun, Waves } from 'lucide-react';
import { CafeSettings, ExclusiveDeal, Language, MenuCategory, MenuItem } from '../types/cafe';
import { DEFAULT_PROMO_AD } from '../data/seedData';

export const CELIANO_IMAGE_VERSION = 'celiano3';

export const LOCAL_CELIANO_IMAGE_IDS: ReadonlySet<string> = new Set([
  'ad_brown_sugar', 'ad_milk_tea', 'ad_taro_milk_tea', 'ad_tiger_milk_tea',
  'en_mix_classic', 'en_mix_hazelnut', 'en_mix_mango',
  'fj_apple', 'fj_banana_milk', 'fj_cantaloupe', 'fj_lemon_mint', 'fj_mango',
  'fj_orange', 'fj_pomegranate', 'fj_strawberry', 'fj_watermelon',
  'fp_large', 'fp_medium', 'fp_small',
  'fr_caramel', 'fr_caramel_cookies', 'fr_choc_hazelnut', 'fr_chocolate',
  'fr_classic', 'fr_hazelnut', 'fr_lotus', 'fr_oreo', 'fr_pistachio',
  'hd_american', 'hd_cappuccino', 'hd_caramel_latte', 'hd_double_macchiato',
  'hd_french', 'hd_hot_chocolate', 'hd_hot_matcha', 'hd_latte',
  'hd_pistachio_latte', 'hd_spanish_latte', 'hd_turkish',
  'ic_caramel', 'ic_caramel_hazelnut', 'ic_chocolate', 'ic_classic',
  'ic_hazelnut', 'ic_latte', 'ic_mocha', 'ic_pistachio', 'ic_spanish',
  'it_apple', 'it_blueberry', 'it_classic', 'it_lemon', 'it_mango',
  'it_orange', 'it_passion', 'it_peach', 'it_strawberry',
  'mc_blueberry', 'mc_caramel', 'mc_classic', 'mc_coconut', 'mc_espresso',
  'mc_mango', 'mc_pistachio', 'mc_strawberry', 'mc_vanilla',
  'mj_blue_ocean', 'mj_blueberry', 'mj_classic', 'mj_kiwi', 'mj_mango',
  'mj_orange', 'mj_peach', 'mj_pineapple', 'mj_red_bull', 'mj_red_sea',
  'mj_strawberry', 'mj_winter_light',
  'ms_blueberry', 'ms_caramel', 'ms_chocolate', 'ms_kiwi', 'ms_lotus',
  'ms_mango', 'ms_mixberry', 'ms_oreo', 'ms_passion', 'ms_pina',
  'ms_pineapple', 'ms_pistachio', 'ms_strawberry',
  'sd_coke_coffee', 'sd_coke_triple', 'sd_lipton_can', 'sd_nescafe_can',
  'sd_pepsi_zero', 'sd_pringles', 'sd_redbull_can',
  'sm_banana', 'sm_blueberry', 'sm_cantaloupe', 'sm_kiwi_lemon_mint',
  'sm_lemon_mint', 'sm_mango', 'sm_mixberry', 'sm_passion', 'sm_peach',
  'sm_peach_orange', 'sm_pineapple', 'sm_strawberry', 'sm_taste_of_love',
  'sm_watermelon',
]);

export const LEGACY_CATEGORY_IMAGE_MAP: Record<string, string> = {
  milkshake: `/freshly-images/ms_chocolate.webp?v=${CELIANO_IMAGE_VERSION}`,
  iced_coffee: `/freshly-images/ic_caramel.webp?v=${CELIANO_IMAGE_VERSION}`,
  fresh_juice: `/freshly-images/fj_orange.webp?v=${CELIANO_IMAGE_VERSION}`,
  fruit_platters: `/freshly-images/fp_large.webp?v=${CELIANO_IMAGE_VERSION}`,
  matcha: `/freshly-images/mc_classic.webp?v=${CELIANO_IMAGE_VERSION}`,
  frappe: `/freshly-images/fr_caramel_cookies.webp?v=${CELIANO_IMAGE_VERSION}`,
  iced_tea: `/freshly-images/it_peach.webp?v=${CELIANO_IMAGE_VERSION}`,
  smoothie: `/freshly-images/sm_strawberry.webp?v=${CELIANO_IMAGE_VERSION}`,
  mojito: `/freshly-images/mj_blue_ocean.webp?v=${CELIANO_IMAGE_VERSION}`,
  hot_drinks: `/freshly-images/hd_turkish.webp?v=${CELIANO_IMAGE_VERSION}`,
  soft_drinks: `/freshly-images/sd_nescafe_can.webp?v=${CELIANO_IMAGE_VERSION}`,
  asian_drinks: `/freshly-images/ad_brown_sugar.webp?v=${CELIANO_IMAGE_VERSION}`,
  energy_refresh: `/freshly-images/en_mix_mango.webp?v=${CELIANO_IMAGE_VERSION}`,
};

const LEGACY_PROMO_POSTER_NEEDLE = 'file_00000000c0008210884520b6743cbdb6_f48a8b9c.png';

const LEGACY_ASSET_REPLACEMENTS: Array<[string, string]> = [
  ['freshly_fruit_cup_small', `/freshly-images/fp_small.webp?v=${CELIANO_IMAGE_VERSION}`],
  ['freshly_fruit_cup_medium', `/freshly-images/fp_medium.webp?v=${CELIANO_IMAGE_VERSION}`],
  ['freshly_fruit_cup_large', `/freshly-images/fp_large.webp?v=${CELIANO_IMAGE_VERSION}`],
  [LEGACY_PROMO_POSTER_NEEDLE, `/freshly-images/hd_hot_chocolate.webp?v=${CELIANO_IMAGE_VERSION}`],
  ['file_0000000088608210911f78cc4e6ecc48_94c6287f.png', `/freshly-images/hd_spanish_latte.webp?v=${CELIANO_IMAGE_VERSION}`],
  ['file_00000000f6dc82109999bd48ca0a34c1_c0dc9d44.png', `/freshly-images/ic_spanish.webp?v=${CELIANO_IMAGE_VERSION}`],
];

export function stampCelianoImageVersion(url: string): string {
  if (!url.includes('/freshly-images/') || url.endsWith('.jpg') || url.includes('printed_table_qr')) {
    return url;
  }
  const [pathPart, queryPart] = url.split('?');
  if (!queryPart) {
    return `${pathPart}?v=${CELIANO_IMAGE_VERSION}`;
  }
  const params = new URLSearchParams(queryPart);
  params.set('v', CELIANO_IMAGE_VERSION);
  return `${pathPart}?${params.toString()}`;
}

export function normalizeCelianoImageUrl(url?: string, entityId?: string): string {
  const trimmed = (url || '').trim();
  const cleanId = (entityId || '').trim().toLowerCase();

  // Explicit category override (Fruit Platters always uses fp_large.webp?v=celiano3)
  if (cleanId && cleanId in LEGACY_CATEGORY_IMAGE_MAP) {
    const isStaleOrLocal =
      !trimmed ||
      trimmed.startsWith('data:image/') ||
      trimmed.includes('/src/assets/images/') ||
      trimmed.includes('/freshly-images/') ||
      trimmed.includes('/assets/aistudio/');
    if (isStaleOrLocal) {
      return LEGACY_CATEGORY_IMAGE_MAP[cleanId];
    }
  }

  // Explicit drink ID override: map empty, legacy local, or stale embedded FRESHLY base64 images to /freshly-images/<id>.webp?v=celiano3
  if (cleanId && LOCAL_CELIANO_IMAGE_IDS.has(cleanId)) {
    const isStaleOrLocal =
      !trimmed ||
      trimmed.startsWith('data:image/') ||
      trimmed.includes('/src/assets/images/') ||
      trimmed.includes('/freshly-images/') ||
      trimmed.includes('/assets/aistudio/');
    if (isStaleOrLocal) {
      return `/freshly-images/${cleanId}.webp?v=${CELIANO_IMAGE_VERSION}`;
    }
  }

  // Explicit legacy asset path remaps
  if (trimmed) {
    for (const [needle, replacement] of LEGACY_ASSET_REPLACEMENTS) {
      if (trimmed.includes(needle)) {
        return replacement;
      }
    }
    if (trimmed.includes('/src/assets/images/freshly_')) {
      if (cleanId && LOCAL_CELIANO_IMAGE_IDS.has(cleanId)) {
        return `/freshly-images/${cleanId}.webp?v=${CELIANO_IMAGE_VERSION}`;
      }
      if (trimmed.includes('fruit')) {
        return `/freshly-images/fp_large.webp?v=${CELIANO_IMAGE_VERSION}`;
      }
      return `/freshly-images/hd_spanish_latte.webp?v=${CELIANO_IMAGE_VERSION}`;
    }
  }

  if (trimmed.includes('/freshly-images/')) {
    return stampCelianoImageVersion(trimmed);
  }

  return trimmed;
}

export function resolveAssetUrl(url?: string, entityId?: string): string {
  const normalized = normalizeCelianoImageUrl(url, entityId);
  if (!normalized) return '';
  if (
    normalized.startsWith('http://') ||
    normalized.startsWith('https://') ||
    normalized.startsWith('data:') ||
    normalized.startsWith('blob:') ||
    normalized.startsWith('//')
  ) {
    return normalized;
  }
  const base = import.meta.env.BASE_URL || '/';
  let resolved = normalized;
  if (normalized.startsWith('/')) {
    if (base === '/' || !normalized.startsWith(base)) {
      resolved = `${base}${normalized.slice(1)}`;
    }
  }
  return stampCelianoImageVersion(resolved);
}

export function getCategoryName(cat: MenuCategory, lang: Language): string {
  switch (lang) {
    case 'ar':
      return cat.nameAr;
    case 'fr':
      return cat.nameFr;
    case 'de':
      return cat.nameDe;
    case 'ru':
      return cat.nameRu;
    default:
      return cat.nameEn;
  }
}

export function getItemName(item: MenuItem, lang: Language): string {
  switch (lang) {
    case 'ar':
      return item.nameAr;
    case 'fr':
      return item.nameFr;
    case 'de':
      return item.nameDe;
    case 'ru':
      return item.nameRu;
    default:
      return item.nameEn;
  }
}

export function formatBrandDisplay(raw?: string | null, fallback = 'Celiano'): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return fallback;
  return trimmed
    .replace(/FRESHLY\s*[·•\-–—]?\s*PREMIER\s+BEVER(?:I|A)DGE\s+CO\.?/gi, 'Celiano')
    .replace(/FRESHLY\s+MENU/gi, 'CELIANO MENU')
    .replace(/Warmth\s+Tastes\s+Better\s+at\s+Freshly/gi, 'Warmth Tastes Better at Celiano')
    .replace(/\b(at|from|by|in|with)\s+freshly\b/gi, '$1 Celiano')
    .replace(/\bFreshly(?='s\b)/g, 'Celiano')
    .replace(
      /\bFreshly\b(?!\s+(?:crafted|made|brewed|squeezed|baked|roasted|ground|blended|prepared|pressed|cut|picked|steeped|toasted|whisked|poured|whipped|served|mixed|harvested)\b)/gi,
      'Celiano'
    )
    .replace(/فريشلي/g, 'سيليانو')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function stripCategoryPrefix(name: string): string {
  const trimmed = (name || '').trim();
  const idx = trimmed.indexOf(':');
  if (idx > 0 && idx < 28 && idx < trimmed.length - 2) {
    return trimmed.slice(idx + 1).trim();
  }
  return trimmed;
}

export function getItemDesc(item: MenuItem, lang: Language): string {
  switch (lang) {
    case 'ar':
      return item.descAr;
    case 'fr':
      return item.descFr;
    case 'de':
      return item.descDe;
    case 'ru':
      return item.descRu;
    default:
      return item.descEn;
  }
}

export function getDealTitle(deal: ExclusiveDeal, lang: Language): string {
  const raw = (() => {
    switch (lang) {
      case 'ar':
        return deal.titleAr;
      case 'fr':
        return deal.titleFr;
      case 'de':
        return deal.titleDe;
      case 'ru':
        return deal.titleRu;
      default:
        return deal.titleEn;
    }
  })();
  return formatBrandDisplay(raw, raw);
}

export function getPromoAdTitle(settings: CafeSettings, lang: Language): string {
  const customAr = settings.promoAdTitleAr?.trim();
  const customEn = settings.promoAdTitleEn?.trim();
  const customFr = settings.promoAdTitleFr?.trim();
  const customDe = settings.promoAdTitleDe?.trim();
  const customRu = settings.promoAdTitleRu?.trim();
  const hasAnyCustom = Boolean(customAr || customEn || customFr || customDe || customRu);

  const picked = (() => {
    switch (lang) {
      case 'ar':
        return customAr || customEn || (hasAnyCustom ? '' : DEFAULT_PROMO_AD.titleAr);
      case 'fr':
        return customFr || customEn || customAr || (hasAnyCustom ? '' : DEFAULT_PROMO_AD.titleFr);
      case 'de':
        return customDe || customEn || customAr || (hasAnyCustom ? '' : DEFAULT_PROMO_AD.titleDe);
      case 'ru':
        return customRu || customEn || customAr || (hasAnyCustom ? '' : DEFAULT_PROMO_AD.titleRu);
      default:
        return customEn || customAr || (hasAnyCustom ? '' : DEFAULT_PROMO_AD.titleEn);
    }
  })();

  return formatBrandDisplay(picked, '');
}

export function getPromoAdDesc(settings: CafeSettings, lang: Language): string {
  const customAr = settings.promoAdDescAr?.trim();
  const customEn = settings.promoAdDescEn?.trim();
  const customFr = settings.promoAdDescFr?.trim();
  const customDe = settings.promoAdDescDe?.trim();
  const customRu = settings.promoAdDescRu?.trim();
  const hasAnyCustom = Boolean(customAr || customEn || customFr || customDe || customRu);

  const picked = (() => {
    switch (lang) {
      case 'ar':
        return customAr || customEn || (hasAnyCustom ? '' : DEFAULT_PROMO_AD.descAr);
      case 'fr':
        return customFr || customEn || customAr || (hasAnyCustom ? '' : DEFAULT_PROMO_AD.descFr);
      case 'de':
        return customDe || customEn || customAr || (hasAnyCustom ? '' : DEFAULT_PROMO_AD.descDe);
      case 'ru':
        return customRu || customEn || customAr || (hasAnyCustom ? '' : DEFAULT_PROMO_AD.descRu);
      default:
        return customEn || customAr || (hasAnyCustom ? '' : DEFAULT_PROMO_AD.descEn);
    }
  })();

  return formatBrandDisplay(picked, '');
}

export function getPromoAdImages(settings: CafeSettings): string[] {
  if (settings.promoAdImages === undefined) {
    return [...DEFAULT_PROMO_AD.images];
  }
  const rawList = settings.promoAdImages.filter(
    (u) => typeof u === 'string' && u.trim().length > 0
  );
  // If Firestore still stores the untouched legacy FRESHLY promo poster batch, serve Celiano promo visuals instead.
  const hasLegacyFreshlyPoster = rawList.some((u) => u.includes(LEGACY_PROMO_POSTER_NEEDLE));
  if (hasLegacyFreshlyPoster) {
    return [...DEFAULT_PROMO_AD.images];
  }
  return rawList.map((u) => normalizeCelianoImageUrl(u));
}

export const MaritimeIcon: React.FC<{ name: string; className?: string }> = ({
  name,
  className = 'w-4 h-4',
}) => {
  switch (name) {
    case 'Waves':
      return <Waves className={className} />;
    case 'Droplets':
      return <Droplets className={className} />;
    case 'Compass':
      return <Compass className={className} />;
    case 'Anchor':
      return <Anchor className={className} />;
    case 'Ship':
      return <Ship className={className} />;
    case 'Shell':
      return <Shell className={className} />;
    case 'LifeBuoy':
      return <LifeBuoy className={className} />;
    case 'Sun':
      return <Sun className={className} />;
    default:
      return <Coffee className={className} />;
  }
};
