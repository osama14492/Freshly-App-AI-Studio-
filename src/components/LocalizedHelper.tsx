import React from 'react';
import { Anchor, Coffee, Compass, Droplets, LifeBuoy, Shell, Ship, Sun, Waves } from 'lucide-react';
import { CafeSettings, ExclusiveDeal, Language, MenuCategory, MenuItem } from '../types/cafe';
import { DEFAULT_PROMO_AD } from '../data/seedData';

export function resolveAssetUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('//')
  ) {
    return trimmed;
  }
  const base = import.meta.env.BASE_URL || '/';
  let resolved = trimmed;
  if (trimmed.startsWith('/')) {
    if (base === '/' || !trimmed.startsWith(base)) {
      resolved = `${base}${trimmed.slice(1)}`;
    }
  }
  if (resolved.includes('/freshly-images/') && !resolved.includes('?')) {
    resolved = `${resolved}?v=20261227c`;
  }
  return resolved;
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
    .replace(/FRESHLY/gi, 'Celiano')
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
}

export function getPromoAdTitle(settings: CafeSettings, lang: Language): string {
  const customAr = settings.promoAdTitleAr?.trim();
  const customEn = settings.promoAdTitleEn?.trim();
  const customFr = settings.promoAdTitleFr?.trim();
  const customDe = settings.promoAdTitleDe?.trim();
  const customRu = settings.promoAdTitleRu?.trim();
  const hasAnyCustom = Boolean(customAr || customEn || customFr || customDe || customRu);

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
}

export function getPromoAdDesc(settings: CafeSettings, lang: Language): string {
  const customAr = settings.promoAdDescAr?.trim();
  const customEn = settings.promoAdDescEn?.trim();
  const customFr = settings.promoAdDescFr?.trim();
  const customDe = settings.promoAdDescDe?.trim();
  const customRu = settings.promoAdDescRu?.trim();
  const hasAnyCustom = Boolean(customAr || customEn || customFr || customDe || customRu);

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
}

export function getPromoAdImages(settings: CafeSettings): string[] {
  if (settings.promoAdImages === undefined) {
    return [...DEFAULT_PROMO_AD.images];
  }
  return settings.promoAdImages.filter((u) => typeof u === 'string' && u.trim().length > 0);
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
